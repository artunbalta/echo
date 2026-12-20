import * as THREE from "three";

/** A single view for all mobile batches, captured after the player has
 * moved the camera. Coordinates here are world metres, not tile indices. */
export class VillageView {
  readonly eye = new THREE.Frustum();
  private readonly clip = new THREE.Matrix4();
  private readonly ray = new THREE.Vector3();
  private readonly support = new THREE.Vector3();
  private light: THREE.Frustum | null = null;

  update(camera: THREE.Camera, key: THREE.DirectionalLight | null) {
    camera.updateMatrixWorld();
    this.eye.setFromProjectionMatrix(
      this.clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    this.light = null;
    if (!key?.castShadow) return;
    key.updateWorldMatrix(true, false);
    key.target.updateWorldMatrix(true, false);
    key.shadow.updateMatrices(key);
    this.light = key.shadow.getFrustum();
    this.ray
      .setFromMatrixPosition(key.target.matrixWorld)
      .sub(this.support.setFromMatrixPosition(key.matrixWorld))
      .normalize();
  }

  /** An offscreen object can still cast into the picture. Clip its entire
   * swept box against the eye planes along the sun rays. The support corner
   * may differ per plane, which only enlarges the set. Leave two metres for
   * filtered shadow taps, bias and rounding at the boundary. */
  casts(box: THREE.Box3) {
    if (!this.light || !this.light.intersectsBox(box)) return false;
    let enter = 0,
      exit = Infinity;
    for (const plane of this.eye.planes) {
      const n = plane.normal;
      const point = this.support.set(
        n.x >= 0 ? box.max.x : box.min.x,
        n.y >= 0 ? box.max.y : box.min.y,
        n.z >= 0 ? box.max.z : box.min.z,
      );
      const d = plane.distanceToPoint(point) + 2;
      const speed = n.dot(this.ray);
      if (speed > 0) enter = Math.max(enter, -d / speed);
      else if (speed < 0) exit = Math.min(exit, -d / speed);
      else if (d < 0) return false;
      if (exit < enter) return false;
    }
    return true;
  }
}

type Block = { bounds: THREE.Box3; first: number; size: number; mask: number };

/** Partition static world-space triangles once. Keep all source attributes
 * in the original order for painting, canopy shade and gameplay. A block
 * includes each complete crossing triangle, never just its centroid. */
export function staticVisibility(mesh: THREE.Mesh, metres: number) {
  const geo = mesh.geometry;
  const position = geo.getAttribute("position");
  const source = geo.index?.array;
  const length = source?.length ?? position.count;
  const Index = position.count <= 65535 ? Uint16Array : Uint32Array;
  const packed = new Index(length);
  const output = new Index(length);
  const cells = new Map<number, Block>();
  const blocks: Block[] = [];
  const triangles = new Uint32Array(length / 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < length; i += 3) {
    const a = source ? source[i]! : i;
    // Coordinates stay within the local region (well under 65536 blocks).
    const key = Math.floor(position.getX(a) / metres) * 65536 + Math.floor(position.getZ(a) / metres);
    let block = cells.get(key);
    if (!block) {
      block = { bounds: new THREE.Box3(), first: blocks.length, size: 0, mask: -1 };
      cells.set(key, block);
      blocks.push(block);
    }
    triangles[i / 3] = block.first;
    block.size += 3;
    for (let k = i; k < i + 3; k++) {
      const j = source ? source[k]! : k;
      output[k] = j;
      block.bounds.expandByPoint(v.fromBufferAttribute(position, j));
    }
  }
  let total = 0;
  for (const block of blocks) {
    block.first = total;
    total += block.size;
    block.size = 0;
    block.bounds.expandByScalar(0.01);
  }
  for (let i = 0; i < length; i += 3) {
    const block = blocks[triangles[i / 3]!]!;
    const o = block.first + block.size;
    packed[o] = output[i]!;
    packed[o + 1] = output[i + 1]!;
    packed[o + 2] = output[i + 2]!;
    block.size += 3;
  }
  const index = new THREE.BufferAttribute(output, 1).setUsage(THREE.DynamicDrawUsage);
  geo.setIndex(index);
  // [eye only | shared | shadow only]. Both passes read contiguous ranges
  // of the same index buffer. No additional draw calls or duplicate VBOs.
  let eyeCount = length,
    shadowStart = 0,
    shadowCount = length;
  mesh.onBeforeShadow = () => geo.setDrawRange(shadowStart, shadowCount);
  mesh.onAfterShadow = () => geo.setDrawRange(0, eyeCount);
  return (view: VillageView) => {
    let changed = false,
      eyeOnly = 0,
      shared = 0,
      shadowOnly = 0;
    for (const block of blocks) {
      const mask = (view.eye.intersectsBox(block.bounds) ? 1 : 0) | (view.casts(block.bounds) ? 2 : 0);
      if (mask !== block.mask) changed = true;
      block.mask = mask;
      if (mask === 1) eyeOnly += block.size;
      if (mask === 2) shadowOnly += block.size;
      if (mask === 3) shared += block.size;
    }
    if (!changed) return;
    eyeCount = eyeOnly + shared;
    shadowStart = eyeOnly;
    shadowCount = shared + shadowOnly;
    geo.setDrawRange(0, eyeCount);
    let main = 0,
      both = eyeOnly,
      shadow = eyeCount;
    for (const block of blocks) {
      if (!block.mask) continue;
      let at = block.mask === 1 ? main : block.mask === 3 ? both : shadow;
      const end = block.first + block.size;
      for (let j = block.first; j < end; j++) output[at++] = packed[j]!;
      if (block.mask === 1) main = at;
      else if (block.mask === 3) both = at;
      else shadow = at;
    }
    index.clearUpdateRanges();
    if (shadow > 0) {
      index.addUpdateRange(0, shadow);
      index.needsUpdate = true;
    }
  };
}

// Rearrange all per-instance attributes together. [in view | shadow only |
// unused] lets the shadow draw extend the main prefix without another VBO.
// The caller writes the complete, animated flock afresh before each call.
export function partitionFlock(
  view: VillageView,
  mesh: THREE.InstancedMesh,
  pose: THREE.InstancedBufferAttribute,
  radius: number,
) {
  let main = 0,
    total = 0;
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, transform);
    body.center.set(0, 0.27, 0).applyMatrix4(transform);
    body.radius = radius * transform.getMaxScaleOnAxis();
    const visible = view.eye.intersectsSphere(body);
    if (!visible && !view.casts(body.getBoundingBox(envelope))) continue;
    if (i !== total) {
      swap(mesh.instanceMatrix, i, total);
      swap(pose, i, total);
      if (mesh.instanceColor) swap(mesh.instanceColor, i, total);
    }
    if (visible) {
      if (main !== total) {
        swap(mesh.instanceMatrix, main, total);
        swap(pose, main, total);
        if (mesh.instanceColor) swap(mesh.instanceColor, main, total);
      }
      main++;
    }
    total++;
  }
  mesh.count = main;
  mesh.visible = total !== 0;
  return total;
}
const transform = new THREE.Matrix4(),
  body = new THREE.Sphere(),
  envelope = new THREE.Box3();
function swap(attribute: THREE.InstancedBufferAttribute, left: number, right: number) {
  const { array, itemSize } = attribute;
  const a = left * itemSize,
    b = right * itemSize;
  for (let k = 0; k < itemSize; k++) {
    const value = array[a + k]!;
    array[a + k] = array[b + k]!;
    array[b + k] = value;
  }
}

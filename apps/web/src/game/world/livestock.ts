import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { partitionFlock, type VillageView } from "./visibility";
import type { LayerContext } from "./PlanetWorld";
import type { NearAnimal } from "./animalsLayer";

type Kind = NearAnimal["kind"];
const files = { dog: "golden-retriever", goat: "goat", hen: "chicken" };
function free(g: GLTF) {
  g.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material;
    o.geometry.dispose();
    m.dispose();
    if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
    for (const t of new Set([m.map, m.roughnessMap, m.metalnessMap, m.normalMap])) {
      t?.dispose();
      t?.image?.close?.();
    }
  });
}

/** One full textured mesh per species, even in the loose hen encounter. The
 * pose attribute is per animal, so it survives regrouping and has no pool cap. */
function flock(ctx: LayerContext, g: GLTF, kind: "hen" | "goat") {
  const hen = kind === "hen";
  g.scene.updateMatrixWorld(true);
  const part = g.scene.getObjectByName(files[kind]) as THREE.Mesh<
    THREE.BufferGeometry,
    THREE.MeshStandardMaterial
  >;
  const geometry = part.geometry;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  for (const mat of [part.material, depth]) {
    mat.customProgramCacheKey = () => "echo-flock-" + kind;
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "attribute vec4 motion;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
        #include <begin_vertex>
        vec3 p=position;
        float swing=motion.x*sign(p.x)*${hen ? "1." : "sign(p.z)"};
        float ankle=1.-smoothstep(-.88,-.39,p.y);
        p.z+=swing*.17*ankle;
        p.y+=max(0.,swing)*.09*ankle;
        vec2 pivot=vec2(.0,.27);
        vec2 neck=p.yz-pivot;
        float influence=smoothstep(.12,.58,p.z);
        float angle=motion.y*1.59*influence;
        float c=cos(angle),s=sin(angle);
        p.yz=pivot+mat2(c,s,-s,c)*neck;
        p.x+=motion.w*influence*.078;
        p.y-=motion.z*min(.48,max(0.,p.y+.9)*.8);
        p.z+=.041*abs(motion.x)*influence;
        transformed=p;
      `,
        );
    };
  }
  // Neck rotation preserves radius about its pivot. The extra .81 covers
  // the ankle swing (.20), look (.078), lying down (.48) and gait (.041).
  geometry.computeBoundingSphere();
  const sphere = geometry.boundingSphere!;
  const radius = sphere.radius + sphere.center.distanceTo(new THREE.Vector3(0, .27, 0)) + .81;
  let poses: THREE.InstancedBufferAttribute;
  let main = 0, shadow = 0;
  function build(capacity: number) {
    const batch = new THREE.InstancedMesh(geometry, part.material, capacity);
    poses = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("motion", poses);
    batch.name = "animals:" + kind;
    batch.count = 0;
    batch.frustumCulled = false;
    batch.castShadow = batch.receiveShadow = true;
    batch.customDepthMaterial = depth;
    if (ctx.mobileView) {
      batch.onBeforeShadow = () => { batch.count = shadow; };
      batch.onAfterShadow = () => { batch.count = main; };
    }
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    ctx.scene.add(batch);
    return batch;
  }
  let batch = build(32);
  const stamp = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    tint = new THREE.Color();
  return {
    cull(view: VillageView) {
      shadow = partitionFlock(view, batch, poses, radius);
      main = batch.count;
    },
    reset() {
      batch.count = 0;
    },
    add(
      matrix: THREE.Matrix4,
      heading: number,
      time: number,
      moving: boolean,
      eating: boolean,
      down: number,
      phase: number,
    ) {
      if (batch.count === poses.count) {
        const prev = batch,
          old = poses;
        batch = build(old.count * 2);
        batch.count = prev.count;
        batch.instanceMatrix.array.set(prev.instanceMatrix.array);
        poses.array.set(old.array);
        if (prev.instanceColor) {
          batch.setColorAt(0, tint);
          batch.instanceColor!.array.set(prev.instanceColor.array);
        }
        prev.removeFromParent();
        prev.dispose();
      }
      const i = batch.count++;
      const gait = time * (hen ? 14 : 8),
        wave = Math.sin(gait);
      const look = Math.sin(time * 2.8 + 0.85 * Math.sin(time * 1.3));
      const peck = hen ? Math.max(0, wave) ** 2 : 0.9 + 0.057 * wave;
      const individual = Math.sin(phase * 31.41);
      poses.setXYZW(i, moving ? wave * (hen ? 0.56 : 1) : 0, eating ? peck : 0.03 * look, down, look);
      stamp.makeRotationY(heading + Math.PI / 2).setPosition(at.setFromMatrixPosition(matrix));
      stamp.scale(at.setScalar(1 + individual * 0.064));
      batch.setMatrixAt(i, stamp.multiply(part.matrixWorld));
      batch.setColorAt(i, tint.setRGB(0.93 + individual * 0.11, 0.9 + individual * 0.1, 0.84 + individual * 0.14));
      poses.needsUpdate = batch.instanceMatrix.needsUpdate = batch.instanceColor!.needsUpdate = true;
    },
    dispose() {
      batch.removeFromParent();
      batch.dispose();
      depth.dispose();
    },
  };
}

function model(g: GLTF) {
  const kind = "dog";
  const root = clone(g.scene);
  const mesh = root.getObjectByName(files[kind]) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.material = mesh.material.clone();
  const mixer = new THREE.AnimationMixer(root);
  const clips = g.animations.map((a) =>
    mixer!
      .clipAction(a)
      .setEffectiveWeight(a.name === "idle" ? 1 : 0)
      .play(),
  );
  return {
    root,
    pose(
      matrix: THREE.Matrix4,
      heading: number,
      time: number,
      moving: boolean,
      eating: boolean,
      down: number,
      dt: number,
    ) {
      root.position.setFromMatrixPosition(matrix);
      root.rotation.y = heading + Math.PI / 2;
      const target = down > 0.45 ? "sit" : moving ? "walk" : eating ? "eat" : "idle";
      for (const action of clips) {
        const w = action.getClip().name === target ? 1 : 0;
        action.setEffectiveWeight(THREE.MathUtils.lerp(action.getEffectiveWeight(), w, 1 - Math.exp(-dt * 13)));
      }
      mixer!.update(dt);
    },
    dispose() {
      root.removeFromParent();
      mixer?.stopAllAction();
      mesh.customDepthMaterial?.dispose();
      mesh.material.dispose();
      if (mesh instanceof THREE.SkinnedMesh) mesh.skeleton.dispose();
    },
  };
}

export function livestock(ctx: LayerContext) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const loaded = new Map<Kind, GLTF>(),
    pending = new Set<Kind>();
  const pool: ReturnType<typeof model>[] = [];
  const flocks = new Map<Kind, ReturnType<typeof flock>>();
  const missing = new Set<Kind>();
  let count = 0;
  const request = (kind: Kind) => {
    if (typeof document === "undefined" || pending.has(kind)) return;
    pending.add(kind);
    void loader
      .loadAsync("/world/game-" + files[kind] + ".glb")
      .then((data) => {
        if (disposed) {
          free(data);
          return;
        }
        if (kind !== "dog") flocks.set(kind, flock(ctx, data, kind));
        loaded.set(kind, data);
      })
      .catch(() => missing.add(kind));
  };
  const p = new THREE.Vector3();
  let disposed = false,
    dt = 0;
  request("hen");
  request("goat");
  return {
    cull(view: VillageView) {
      for (const flock of flocks.values()) flock.cull(view);
    },
    begin(delta: number) {
      dt = delta;
      count = 0;
      for (const animal of pool) animal.root.visible = false;
      for (const batch of flocks.values()) batch.reset();
    },
    draw(
      kind: Kind,
      matrix: THREE.Matrix4,
      heading: number,
      time: number,
      moving: boolean,
      eating: boolean,
      down: number,
      phase = 0,
    ) {
      if (typeof document === "undefined") return false;
      const dist = p.setFromMatrixPosition(matrix).distanceToSquared(ctx.camera.position);
      if (kind !== "dog") {
        if (dist > 95 * 95) return true;
        if (missing.has(kind)) return false;
        flocks.get(kind)?.add(matrix, heading, time, moving, eating, down, phase);
        return true;
      }
      if (dist > 46 * 46) return false;
      const g = loaded.get(kind);
      if (!g) {
        request(kind);
        return false;
      }
      const i = count++;
      const animal = pool[i] ?? (pool[i] = model(g));
      if (!animal.root.parent) ctx.scene.add(animal.root);
      animal.root.visible = true;
      animal.pose(matrix, heading, time, moving, eating, down, dt);
      return true;
    },
    dispose() {
      disposed = true;
      for (const animal of pool) animal.dispose();
      for (const f of flocks.values()) f.dispose();
      for (const g of loaded.values()) free(g);
    },
  };
}

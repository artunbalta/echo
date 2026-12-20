import * as THREE from "three";
import { DEFAULT_GLOBE_OPTIONS } from "@echo/planet";
import atlas from "./atlas.json";

/** A small displaced sphere with fine relief sampled per pixel. The relief
 * and the surface tones come from the same field as the village. */
export function paperTerrain(bytes: Uint8Array<ArrayBuffer>) {
  const { width, height } = atlas;
  const map = new THREE.DataTexture(bytes, width, height, THREE.RGFormat);
  map.wrapS = THREE.RepeatWrapping;
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  // Keep displacement in the geometry so a CPU raycast sees the same
  // silhouette as the GPU. Each vertex falls between four texel centres.
  const geometry = new THREE.SphereGeometry(1, width / 4, height / 4);
  const { position, uv } = geometry.attributes;
  const scale = DEFAULT_GLOBE_OPTIONS.reliefScale / (255 * 4);
  for (let i = 0; i < position.count; i++) {
    // SphereGeometry offsets polar UVs half a segment outside [0,1].
    const u = (Math.round(uv.getX(i) * width) + width) % width;
    const v = Math.round(uv.getY(i) * height);
    const x0 = (u + width - 1) % width, x1 = u % width;
    const y0 = Math.max(0, v - 1) * width, y1 = Math.min(height - 1, v) * width;
    const radius = 1 + scale * (bytes[2 * (y0 + x0)] + bytes[2 * (y0 + x1)] +
      bytes[2 * (y1 + x0)] + bytes[2 * (y1 + x1)]);
    position.setXYZ(i, position.getX(i) * radius, position.getY(i) * radius, position.getZ(i) * radius);
  }
  const material = new THREE.ShaderMaterial({
    uniforms: {
      atlas: { value: map },
      relief: { value: DEFAULT_GLOBE_OPTIONS.reliefScale },
      texel: { value: new THREE.Vector2(1 / width, 1 / height) },
    },
    vertexShader: `
      varying vec2 st;
      varying vec3 direction;
      void main(){
        st = uv;
        direction = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      uniform float relief;
      uniform vec2 texel;
      uniform mat3 normalMatrix;
      varying vec2 st;
      varying vec3 direction;
      void main(){
        vec3 n = normalize(direction);
        float parallel = max(0.04, length(n.xz));
        vec3 east = vec3(n.z, 0., -n.x) / parallel;
        vec3 north = cross(n, east);
        // An eastward texel covers less ground towards the poles.
        float dx = texture2D(atlas, st + vec2(texel.x, 0.)).r - texture2D(atlas, st - vec2(texel.x, 0.)).r;
        float dy = texture2D(atlas, st + vec2(0., texel.y)).r - texture2D(atlas, st - vec2(0., texel.y)).r;
        vec3 slope = (east * dx / parallel + north * dy) * relief / (6.2831853 * texel.y);
        vec3 surface = normalize(normalMatrix * (n - slope));
        float key = max(0., dot(surface, normalize(vec3(3., 2.4, 4.))));
        float bounce = max(0., dot(surface, normalize(vec3(-4., -1., -2.))));
        float light = 0.085 + 0.048 * surface.y + 0.60 * key + 0.17 * bounce;
        float tone = texture2D(atlas, st).g;
        gl_FragColor = vec4(vec3(tone * tone * light), 1.);
        #include <colorspace_fragment>
      }`,
  });
  material.addEventListener("dispose", () => map.dispose());
  return new THREE.Mesh(geometry, material);
}

/** Pick the nearest *visible triangle*, including on the steep side of a mountain.
 * SphereGeometry stores adjacent triangles together along parallels. Bounding
 * short strips keeps pointer events from scanning the entire surface. */
export function surfacePicker(geometry: THREE.SphereGeometry) {
  const positions = geometry.attributes.position;
  const indices = geometry.index!.array;
  const strips: { box: THREE.Box3; start: number; end: number }[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ray = new THREE.Ray(), hit = new THREE.Vector3(), nearest = new THREE.Vector3();
  const stride = 3 * 64;
  for (let start = 0; start < indices.length; start += stride) {
    const end = Math.min(start + stride, indices.length);
    const box = new THREE.Box3();
    for (let j = start; j < end; j++) box.expandByPoint(a.fromBufferAttribute(positions, indices[j]));
    strips.push({ box, start, end });
  }
  return (origin: THREE.Vector3, direction: THREE.Vector3) => {
    ray.set(origin, direction).direction.normalize();
    let closest = Infinity;
    for (const { box, start, end } of strips) {
      if (!ray.intersectsBox(box)) continue;
      for (let j = start; j < end; j += 3) {
        a.fromBufferAttribute(positions, indices[j]);
        b.fromBufferAttribute(positions, indices[j + 1]);
        c.fromBufferAttribute(positions, indices[j + 2]);
        if (!ray.intersectTriangle(a, b, c, true, hit)) continue;
        const distance = origin.distanceToSquared(hit);
        if (distance < closest) {
          closest = distance;
          nearest.copy(hit);
        }
      }
    }
    return closest === Infinity ? null : { direction: nearest.normalize().toArray() };
  };
}

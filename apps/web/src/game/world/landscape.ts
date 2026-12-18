import * as THREE from "three";
import type { RegionScene, VillagePlan } from "@echo/planet";

/** The rendered lattice, not another sample of the procedural planet. A single copy
 * supplies water depth and keeps tiny vegetation rooted on the actual triangles. */
export function relief(scene: RegionScene) {
  const step = scene.resolution;
  const half = Math.ceil(scene.extentM / step) + 2;
  const n = 2 * half + 1;
  const heights = new Float32Array(n * n).fill(-60);
  for (const { positions: p } of scene.chunks) {
    for (let i = 0; i < p.length; i += 3) {
      heights[(half + Math.round(p[i + 2] / step)) * n + half + Math.round(p[i] / step)] = p[i + 1];
    }
  }
  const texture = new THREE.DataTexture(heights, n, n, THREE.RedFormat, THREE.FloatType);
  texture.needsUpdate = true;
  function surface(x: number, z: number) {
    const u = x / step + half,
      v = z / step + half;
    const i = Math.floor(u),
      j = Math.floor(v);
    if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return -60;
    const k = j * n + i,
      a = u - i,
      b = v - j;
    return a + b <= 1
      ? heights[k] * (1 - a - b) + a * heights[k + 1] + b * heights[k + n]
      : heights[k + n + 1] * (a + b - 1) + (1 - b) * heights[k + 1] + (1 - a) * heights[k + n];
  }
  return { texture, surface, step, half };
}

/** A cartographic print of the plan in scene metres. Red is compacted earth,
 * green ambient occlusion, blue lamplight, alpha the ground kept free of grass. */
export function villagePrint(plan?: VillagePlan) {
  const size = plan ? 768 : 1;
  const span = 192;
  const x0 = (plan?.centre.x ?? 0) - span / 2,
    z0 = -(plan?.centre.y ?? 0) - span / 2;
  const data = new Uint8Array(size * size * 4);
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  const uv = new THREE.Vector3(x0, z0, 1 / span);
  const stamp = (x: number, z: number, r: number, channel: number, intensity = 1, core = 0.35) => {
    const u = ((x - x0) * size) / span,
      v = ((z - z0) * size) / span,
      rad = (r * size) / span;
    for (let j = Math.max(1, Math.floor(v - rad)); j < Math.min(size - 1, v + rad); j++) {
      for (let i = Math.max(1, Math.floor(u - rad)); i < Math.min(size - 1, u + rad); i++) {
        const k = 4 * (j * size + i) + channel;
        const d = ((i + 0.5 - u) ** 2 + (j + 0.5 - v) ** 2) / (rad * rad);
        data[k] = Math.max(data[k], 255 * intensity * (1 - THREE.MathUtils.smoothstep(d, core * core, 1)));
      }
    }
  };
  if (plan) {
    for (const [a, b] of plan.paths) {
      const steps = Math.max(1, Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) * 1.5));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        stamp(a.x + (b.x - a.x) * t, -a.y - (b.y - a.y) * t, 1.65 + 0.22 * Math.sin(i * 0.31 + a.x), 0);
      }
    }
    stamp(plan.centre.x, -plan.centre.y, 4.8, 0, 0.9);
    stamp(plan.centre.x, -plan.centre.y, 1.9, 1, 0.9);
  }
  // Called by the house builder so that empty plots stay clear and lamps
  // move with the actual windows, including those on the rear wall.
  function house(x: number, y: number, heading: number, depth: number, width: number) {
    const c = Math.cos(heading),
      s = Math.sin(heading);
    for (let a = -depth / 2; a <= depth / 2 + 0.01; a += depth / Math.ceil(depth)) {
      for (let b = -width / 2; b <= width / 2 + 0.01; b += width / Math.ceil(width)) {
        const px = x + a * c + b * s,
          pz = -y - a * s + b * c;
        stamp(px, pz, 1.65, 1, 0.86, 0.1);
        stamp(px, pz, 0.9, 3);
      }
    }
  }
  function lamp(x: number, z: number) {
    stamp(x, z, 4.5, 2, 1, 0);
  }
  function clearance(x: number, z: number) {
    const i = Math.floor(((x - x0) * size) / span),
      j = Math.floor(((z - z0) * size) / span);
    if (i < 0 || i >= size || j < 0 || j >= size) return 0;
    const k = (i + j * size) * 4;
    return Math.max(data[k], data[k + 3]) / 255;
  }
  texture.needsUpdate = true;
  return { texture, uv, clearance, house, lamp };
}

export type Landscape = { ground: ReturnType<typeof relief>; print: ReturnType<typeof villagePrint> };

/** A seamless, mipmapped sheet of mottled pigment, stone joints and fine sand.
 * Sampling this also supplies the slopes of the two travelling wave fields. */
export function pigment() {
  let state = 127;
  const random = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const noise = new Float32Array(size * size);
  for (let cells = 4; cells <= 128; cells *= 2) {
    const tile = Float32Array.from({ length: cells * cells }, random);
    const at = (x: number, y: number) => tile[(y % cells) * cells + (x % cells)];
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const u = (i * cells) / size,
          v = (j * cells) / size,
          x = Math.floor(u),
          y = Math.floor(v);
        const a = THREE.MathUtils.smoothstep(u - x, 0, 1),
          b = THREE.MathUtils.smoothstep(v - y, 0, 1);
        noise[j * size + i] +=
          ((at(x, y) * (1 - a) + at(x + 1, y) * a) * (1 - b) +
            (at(x, y + 1) * (1 - a) + at(x + 1, y + 1) * a) * b -
            0.5) *
          Math.pow(4 / cells, 0.65);
      }
  }
  const n = 13,
    centres = Float32Array.from({ length: n * n * 2 }, random);
  const byte = (v: number) => Math.min(255, Math.max(0, Math.round(255 * v)));
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const k = j * size + i,
        u = (i * n) / size,
        v = (j * n) / size;
      let near = 10,
        next = 10,
        tone = 0;
      for (let y = Math.floor(v) - 1; y <= Math.floor(v) + 1; y++)
        for (let x = Math.floor(u) - 1; x <= Math.floor(u) + 1; x++) {
          const idx = 2 * (((y + n) % n) * n + ((x + n) % n));
          const dx = u - x - 0.12 - centres[idx] * 0.76,
            dy = v - y - 0.12 - centres[idx + 1] * 0.76;
          const d = dx * dx + dy * dy;
          if (d < near) {
            next = near;
            near = d;
            tone = centres[idx];
          } else next = Math.min(next, d);
        }
      data[k * 4] = byte(0.5 + noise[k] * 0.78);
      data[k * 4 + 1] = byte(Math.min(1, (Math.sqrt(next) - Math.sqrt(near)) * 7) * (0.45 + tone * 0.5));
      data[k * 4 + 2] = byte(random());
      data[k * 4 + 3] = byte(0.5 + 6 * (noise[j * size + ((i + 1) % size)] - noise[k]));
    }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

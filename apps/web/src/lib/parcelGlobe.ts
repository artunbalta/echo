/**
 * The planet drawn with one parcel marked on it, on the server (DECISIONS C115): for a parcel's link
 * preview, where no browser is there to draw it, and beside the words that say a parcel is held.
 *
 * The same planet as the landing's. It reads the same atlas (`game/planet/atlas.json`) and repeats the
 * arithmetic of its shader (`paperTerrain.ts`) for each pixel of a flat disc: relief from the neighbouring
 * heights, the two lights, the surface tone. So a mountain in the preview is the mountain on the globe.
 * North is up, and the planet is turned so that the parcel sits a little left of the middle, high or low
 * as it lies north or south.
 */
import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { DEFAULT_GLOBE_OPTIONS, cellCentre } from "@echo/planet";
import { isValidCell } from "h3-js";

import atlas from "@/game/planet/atlas.json";

type V = [number, number, number];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v: V): V => {
  const n = Math.hypot(...v);
  return [v[0] / n, v[1] / n, v[2] / n];
};
const KEY = unit([3, 2.4, 4]);
const BOUNCE = unit([-4, -1, -2]);

/** Written out, not read from `atlas.url`, so that the build can see which file this needs. A test holds the two together. */
const ATLAS_FILE = path.join(process.cwd(), "public/assets/globe-a2cb97c1760b.bin");

let loaded: Promise<Uint8Array> | null = null;
function bytes(): Promise<Uint8Array> {
  loaded ??= readFile(ATLAS_FILE)
    .then((b) => (b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b))
    .catch((err: Error) => {
      loaded = null;
      throw err;
    });
  return loaded;
}

/** Where the parcel lands on the disc: 0 to 1 across and down. */
export interface Globe {
  rgba: Buffer;
  size: number;
  x: number;
  y: number;
}

/** The parcel's mark: a white dot with a black ring, which reads on land and sea alike. */
export const mark = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#000" stroke-width="${r * 0.5}"/>`;

/** Whether a name in an address is a parcel at all. */
export const isParcel = (cell: string) => /^[0-9a-f]{15}$/.test(cell) && isValidCell(cell);

/** A square of `size` pixels holding the planet edge to edge, clear outside it. */
export async function parcelGlobe(cell: string, size: number): Promise<Globe> {
  const map = await bytes();
  const { width, height } = atlas;
  const { direction } = cellCentre(cell);
  const at = direction as V;
  // Look from a little east of the parcel and nearer the equator than it is, so north stays up.
  const lat = Math.asin(Math.max(-1, Math.min(1, at[1]))) * 0.62;
  const turn = Math.atan2(at[0], at[2]) + 0.36;
  const front: V = [Math.sin(turn) * Math.cos(lat), Math.sin(lat), Math.cos(turn) * Math.cos(lat)];
  const right: V = [Math.cos(turn), 0, -Math.sin(turn)];
  const up: V = [
    front[1] * right[2] - front[2] * right[1],
    front[2] * right[0] - front[0] * right[2],
    front[0] * right[1] - front[1] * right[0],
  ];

  const sample = (u: number, v: number, channel: 0 | 1) => {
    const x = u * width - 0.5,
      y = Math.max(0, Math.min(height - 1, v * height - 0.5));
    const x0 = Math.floor(x),
      y0 = Math.floor(y),
      fx = x - x0,
      fy = y - y0;
    const a = ((x0 % width) + width) % width,
      b = (a + 1) % width,
      c = y0 * width,
      d = Math.min(height - 1, y0 + 1) * width;
    const top = map[2 * (c + a) + channel]! * (1 - fx) + map[2 * (c + b) + channel]! * fx;
    const bottom = map[2 * (d + a) + channel]! * (1 - fx) + map[2 * (d + b) + channel]! * fx;
    return (top * (1 - fy) + bottom * fy) / 255;
  };

  const rgba = Buffer.alloc(size * size * 4);
  const r = size / 2;
  const du = 1 / width,
    dv = 1 / height;
  const steep = DEFAULT_GLOBE_OPTIONS.reliefScale / (2 * Math.PI * dv);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let sx = (px + 0.5 - r) / r,
        sy = (r - py - 0.5) / r;
      const out = Math.hypot(sx, sy);
      // A soft edge one pixel wide.
      const cover = Math.max(0, Math.min(1, (1 - out) * r + 0.5));
      if (!cover) continue;
      if (out > 0.999) {
        sx *= 0.999 / out;
        sy *= 0.999 / out;
      }
      const sz = Math.sqrt(1 - sx * sx - sy * sy);
      const n: V = [
        right[0] * sx + up[0] * sy + front[0] * sz,
        right[1] * sx + up[1] * sy + front[1] * sz,
        right[2] * sx + up[2] * sy + front[2] * sz,
      ];
      const u = (Math.atan2(n[2], -n[0]) / (2 * Math.PI) + 1) % 1;
      const v = Math.asin(Math.max(-1, Math.min(1, n[1]))) / Math.PI + 0.5;
      const parallel = Math.max(0.04, Math.hypot(n[0], n[2]));
      const east: V = [n[2] / parallel, 0, -n[0] / parallel];
      const north: V = [n[1] * east[2] - n[2] * east[1], n[2] * east[0] - n[0] * east[2], n[0] * east[1] - n[1] * east[0]];
      const dx = ((sample(u + du, v, 0) - sample(u - du, v, 0)) * steep) / parallel;
      const dy = (sample(u, v + dv, 0) - sample(u, v - dv, 0)) * steep;
      const ground: V = [n[0] - east[0] * dx - north[0] * dy, n[1] - east[1] * dx - north[1] * dy, n[2] - east[2] * dx - north[2] * dy];
      const surface = unit([dot(ground, right), dot(ground, up), dot(ground, front)]);
      const light = 0.085 + 0.048 * surface[1] + 0.6 * Math.max(0, dot(surface, KEY)) + 0.17 * Math.max(0, dot(surface, BOUNCE));
      const tone = sample(u, v, 1);
      const linear = Math.max(0, Math.min(1, tone * tone * light));
      const shade = Math.round(255 * (linear <= 0.0031308 ? linear * 12.92 : 1.055 * linear ** (1 / 2.4) - 0.055));
      const o = 4 * (py * size + px);
      rgba[o] = rgba[o + 1] = rgba[o + 2] = shade;
      rgba[o + 3] = Math.round(255 * cover);
    }
  }
  return { rgba, size, x: 0.5 + dot(at, right) / 2, y: 0.5 - dot(at, up) / 2 };
}

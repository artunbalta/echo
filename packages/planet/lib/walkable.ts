/**
 * Walkability, the spawn point, the region bound, and connectivity (contract, plan §4).
 *
 * Four facts the whole rebuild rests on, in one file so the client and the server cannot drift:
 *
 *   1. Walkable means LAND, nothing else. Gameplay stays (x, y) on a flat plane; height is visual
 *      only and slope is never a gate (decision Q10). `walkableAt` is therefore `isLand` plus the
 *      region bound, and it is the predicate the mover checks before every step, on both sides.
 *
 *   2. A parcel is assignable when 15% of it is dry, which says nothing about its centre. 2.69%
 *      of the shipped planet's assignable parcels have a submerged centre. `spawnPointFor` finds a
 *      dry point INSIDE the parcel deterministically: it walks the cell's own descendants whose
 *      centre lies in the parcel (H3 children are only approximately nested), centre first and
 *      then nearest first, and takes the first that is land. The walkable test proves this for
 *      every one of those parcels.
 *
 *   3. The built world is finite and hexagonal. The scene builds the anchor cell and its k rings;
 *      `regionBound` is that exact union of hexagons in the anchor frame, so the edge of the
 *      built ground is the edge of the walkable world, and the placer never scatters past it.
 *
 *   4. "Reachable" means a flood fill over walkable ground joins two points, not that both are
 *      dry. Two banks of a channel are dry.
 *
 * DEPARTURE FROM THE FROZEN CONTRACT, recorded here so the two do not silently disagree, which is
 * the failure mode the plan's D1 to D34 list is entirely made of. Section 4 specified that
 * walkability would quantise the normalised height to 1e-6 before comparing it to the threshold,
 * as a cross-engine guard. It does not, and should not: rounding does not remove the straddle
 * risk, it moves it from "within one ulp of sea level" to "within one ulp of a rounding boundary",
 * which is no rarer and is arbitrary as well. The land test is a plain sign test in terrain.ts
 * (isLandHeight), shared by the registry, the biome table and the globe, and the cross-engine
 * guarantee is the goldens spec that runs the planet in Chromium, WebKit and Firefox
 * (apps/web/tests/e2e/goldens.spec.ts).
 */

import {
  cellToBoundary,
  cellToCenterChild,
  cellToChildren,
  cellToLatLng,
  cellToParent,
  getResolution,
  gridDisk,
  latLngToCell,
} from "h3-js";

import { latLngToVec3, type Vec3 } from "./geo.js";
import { createTangentPatch, type TangentPatch } from "./scene.js";
import { hashString, isLand, type Calibration, type TerrainField } from "./terrain.js";

// ── the region ──────────────────────────────────────────────────────────────────

export interface RegionBound {
  /** Radius of a circle that contains the whole region, for quick rejects and mask extents. */
  readonly radiusM: number;
  /** Exact membership in the anchor patch's local metres. */
  contains(x: number, y: number): boolean;
}

/** A plain circle. Tests and single-parcel scenes use it; the built world uses `regionBound`. */
export function circleBound(radiusM: number): RegionBound {
  const r2 = radiusM * radiusM;
  return { radiusM, contains: (x, y) => x * x + y * y <= r2 };
}

function insideConvex(polygon: ReadonlyArray<readonly [number, number]>, x: number, y: number): boolean {
  let sign = 0;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]!;
    const b = polygon[(i + 1) % polygon.length]!;
    const cross = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    if (cross === 0) continue;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return polygon.length >= 3;
}

/**
 * The union of the anchor cell and its `k` rings, as polygons in the anchor's tangent frame.
 * A point is in the region when it is inside any of them. The gnomonic projection keeps every
 * cell convex, so membership is a sign test per edge.
 */
export function regionBound(cell: string, k: number, radiusKm: number): RegionBound & {
  /** Index in gridDisk order. A negative index is outside the union. */
  locate(x: number, y: number): number;
} {
  const anchor = createTangentPatch(cell, radiusKm);
  const polygons: Array<{ index: number; points: [number, number][]; x0: number; y0: number; x1: number; y1: number }> = [];
  let radiusM = 0;
  for (const [index, c] of gridDisk(cell, k).entries()) {
    const polygon: Array<[number, number]> = [];
    for (const [lat, lng] of cellToBoundary(c)) {
      const local = anchor.toLocal(latLngToVec3(lat, lng));
      if (local === null) continue;
      polygon.push([local[0], local[1]]);
      radiusM = Math.max(radiusM, Math.hypot(local[0], local[1]));
    }
    if (polygon.length >= 3) {
      const xs = polygon.map(([x]) => x), ys = polygon.map(([, y]) => y);
      polygons.push({ index, points: polygon, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) });
    }
  }
  const r2 = radiusM * radiusM;
  function locate(x: number, y: number) {
    if (x * x + y * y > r2) return -1;
    for (const p of polygons) {
      if (x < p.x0 || x > p.x1 || y < p.y0 || y > p.y1) continue;
      if (insideConvex(p.points, x, y)) return p.index;
    }
    return -1;
  }
  return { radiusM, locate, contains: (x, y) => locate(x, y) >= 0 };
}

// ── walkability ─────────────────────────────────────────────────────────────────

/** Can a person stand at this local coordinate. Land, and inside the built region. */
export function walkableAt(
  patch: TangentPatch,
  field: TerrainField,
  seaLevel: number,
  x: number,
  y: number,
  bound?: RegionBound,
): boolean {
  if (bound && !bound.contains(x, y)) return false;
  return isLand(field, seaLevel, patch.toDirection(x, y));
}

// ── the spawn ───────────────────────────────────────────────────────────────────

export interface SpawnPoint {
  /** The parcel this spawn belongs to. */
  cell: string;
  /** The descendant cell whose centre is the spawn point. */
  childCell: string;
  /** Resolution steps below the parcel the search had to go. 3 for every parcel measured so far. */
  depth: number;
  lat: number;
  lng: number;
  direction: Vec3;
  /** The spawn in the parcel's own tangent frame, metres east and north of the parcel centre. */
  x: number;
  y: number;
}

export interface SpawnOptions {
  /** First resolution offset to search. Depth 3 is 343 candidates per hexagon. */
  depth?: number;
  /** Last resolution offset to try before giving up. Depth 5 is 16,807 candidates. */
  maxDepth?: number;
}

/**
 * A dry point inside the parcel, chosen the same way every time.
 *
 * Candidates are the parcel's descendants whose centre resolves back to the parcel (about 6% of
 * H3 children stick out of their parent; those are skipped, so "inside" is enforced here and not
 * only observed by a test). Order: the centre child first, then by distance from the centre in the
 * parcel's tangent frame, ties by a hash of the child's id. Returns null only for a parcel with no
 * dry descendant to `maxDepth`, which an assignable parcel cannot be.
 */
export function spawnPointFor(
  cell: string,
  field: TerrainField,
  calibration: Calibration,
  radiusKm: number,
  options: SpawnOptions = {},
): SpawnPoint | null {
  const res = getResolution(cell);
  const first = options.depth ?? 3;
  const last = options.maxDepth ?? 5;
  if (first < 1 || last < first) throw new RangeError(`bad spawn depths ${first}..${last}`);
  const patch = createTangentPatch(cell, radiusKm);

  for (let depth = first; depth <= last; depth++) {
    const childRes = res + depth;
    if (childRes > 15) break;
    const centre = cellToCenterChild(cell, childRes);
    const candidates = cellToChildren(cell, childRes)
      .filter((c) => c !== centre)
      .map((c) => {
        const [lat, lng] = cellToLatLng(c);
        return { c, lat, lng };
      })
      .filter(({ lat, lng }) => latLngToCell(lat, lng, res) === cell)
      .map(({ c, lat, lng }) => {
        const local = patch.toLocal(latLngToVec3(lat, lng)) ?? [Infinity, Infinity];
        return { c, d2: local[0] * local[0] + local[1] * local[1], h: hashString(c) };
      })
      .sort((a, b) => a.d2 - b.d2 || a.h - b.h)
      .map((e) => e.c);
    for (const child of [centre, ...candidates]) {
      const [lat, lng] = cellToLatLng(child);
      if (latLngToCell(lat, lng, res) !== cell) continue;
      const direction = latLngToVec3(lat, lng);
      if (!isLand(field, calibration.seaLevel, direction)) continue;
      const local = patch.toLocal(direction);
      if (local === null) continue;
      return { cell, childCell: child, depth, lat, lng, direction, x: local[0], y: local[1] };
    }
  }
  return null;
}

/** True when the spawn's descendant cell really sits under the parcel it was searched for. */
export function spawnInsideParcel(spawn: SpawnPoint): boolean {
  const res = getResolution(spawn.cell);
  return cellToParent(spawn.childCell, res) === spawn.cell && latLngToCell(spawn.lat, spawn.lng, res) === spawn.cell;
}

// ── connectivity ────────────────────────────────────────────────────────────────

export interface ConnectOptions {
  /** Grid spacing in metres. Coarser is faster; finer sees narrow causeways. */
  stepM: number;
  /** Half width of the square the search may explore, in metres. */
  extentM: number;
  /** Give up after this many grid nodes, so a bad predicate cannot hang a test. */
  maxNodes?: number;
}

/**
 * Can you walk from `a` to `b`. A flood fill over a square grid of `walkable`, four-connected.
 *
 * An endpoint is represented by the nearest walkable node among the four grid nodes around it,
 * so a point on dry ground a metre from a node is not lost to rounding. If none of the four is
 * walkable the point is not on walkable ground at this resolution and the answer is false.
 */
export function connected(
  walkable: (x: number, y: number) => boolean,
  a: readonly [number, number],
  b: readonly [number, number],
  options: ConnectOptions,
): boolean {
  const { stepM, extentM } = options;
  if (!(stepM > 0) || !(extentM > 0)) throw new RangeError("stepM and extentM must be positive");
  const size = Math.floor((2 * extentM) / stepM) + 1;
  const inside = (i: number, j: number) => i >= 0 && j >= 0 && i < size && j < size;
  const at = (i: number, j: number) => walkable(-extentM + i * stepM, -extentM + j * stepM);

  const snap = (p: readonly [number, number]): [number, number] | null => {
    const fi = (p[0] + extentM) / stepM;
    const fj = (p[1] + extentM) / stepM;
    let best: [number, number] | null = null;
    let bestD = Infinity;
    for (const i of [Math.floor(fi), Math.ceil(fi)]) {
      for (const j of [Math.floor(fj), Math.ceil(fj)]) {
        if (!inside(i, j) || !at(i, j)) continue;
        const d = Math.hypot(i - fi, j - fj);
        if (d < bestD) {
          bestD = d;
          best = [i, j];
        }
      }
    }
    return best;
  };

  const start = snap(a);
  const goal = snap(b);
  if (!start || !goal) return false;
  const [ai, aj] = start;
  const [bi, bj] = goal;

  const visited = new Uint8Array(size * size);
  const queue = new Int32Array(size * size);
  let head = 0;
  let tail = 0;
  queue[tail++] = aj * size + ai;
  visited[aj * size + ai] = 1;
  const limit = options.maxNodes ?? size * size;
  while (head < tail) {
    const k = queue[head++]!;
    if (head > limit) return false;
    const i = k % size;
    const j = (k - i) / size;
    if (i === bi && j === bj) return true;
    const next: Array<[number, number]> = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]];
    for (const [ni, nj] of next) {
      if (!inside(ni, nj)) continue;
      const nk = nj * size + ni;
      if (visited[nk]) continue;
      visited[nk] = 1;
      if (at(ni, nj)) queue[tail++] = nk;
    }
  }
  return false;
}

// ── where the water is ──────────────────────────────────────────────────────────

export interface WaterSighting {
  /** The wet point, in the patch's own frame: metres east and north of its origin. */
  x: number;
  y: number;
  /** Straight-line distance from the point that was asked about, metres. */
  distanceM: number;
}

export interface WaterSearchOptions {
  /** How far to look, metres. Default 1,600. */
  rangeM?: number;
  /**
   * Spacing between samples, metres. Default 8. It bounds the error twice over: rings are this
   * far apart and samples along a ring are this far apart, so the answer is within about one step
   * of the true nearest wet point.
   */
  stepM?: number;
}

/**
 * The nearest water to a point on a patch, or null if there is none within range.
 *
 * WHY THIS IS IN THE SHARED LIBRARY. A person arriving on a coastal parcel was put down facing a
 * fixed compass heading, and on both shipped coastal routes the sea was behind them: measured, the
 * sea contributed 0 pixels of 1,024,000 to the frame the game gives you, on a parcel that is 45%
 * ocean with its shore 226 m away. Which way the sea is, is a fact about the terrain, so it is
 * computed here, next to isLand and spawnPointFor, rather than in a renderer. The server places
 * players too.
 *
 * The search is rings outward from the point, so the FIRST ring holding water wins and the answer
 * is the nearest one rather than the first one some scan order happened to reach. Samples are
 * spaced `stepM` apart along each ring as well as between rings, which is what makes the two
 * errors the same size. It is `isLand` that decides, not a biome label, so this agrees with the
 * registry and the drawn waterline to the point.
 *
 * Cost is the area searched: 1,600 m at 8 m spacing is about 125,000 field evaluations, 90 ms in
 * node. Callers that only care about water a person could SEE should pass their own fog distance.
 */
export function nearestWaterFrom(
  patch: TangentPatch,
  field: TerrainField,
  seaLevel: number,
  fromX: number,
  fromY: number,
  options: WaterSearchOptions = {},
): WaterSighting | null {
  const rangeM = options.rangeM ?? 1600;
  const stepM = options.stepM ?? 8;
  if (!(rangeM > 0) || !(stepM > 0)) throw new RangeError("rangeM and stepM must be positive");

  const wet = (x: number, y: number): boolean => {
    const direction = patch.toDirection(x, y);
    return !isLand(field, seaLevel, direction);
  };
  if (wet(fromX, fromY)) return { x: fromX, y: fromY, distanceM: 0 };

  const rings = Math.ceil(rangeM / stepM);
  for (let k = 1; k <= rings; k++) {
    const radius = k * stepM;
    // Arc spacing at most stepM, and never fewer than eight headings, so a ring close in is still
    // a ring and not a cross.
    const count = Math.max(8, Math.ceil((2 * Math.PI * radius) / stepM));
    let best: WaterSighting | null = null;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const x = fromX + Math.cos(angle) * radius;
      const y = fromY + Math.sin(angle) * radius;
      if (!wet(x, y)) continue;
      // Walk back along this heading to the waterline, so the distance is the shore's and not the
      // ring's. The bracket is one step wide and eight halvings of it is 3 cm.
      let dry = radius - stepM;
      let sea = radius;
      for (let h = 0; h < 8; h++) {
        const mid = (dry + sea) / 2;
        if (wet(fromX + Math.cos(angle) * mid, fromY + Math.sin(angle) * mid)) sea = mid;
        else dry = mid;
      }
      // Ties inside one ring go to the lowest heading index, which is a fixed order and not a
      // hash: two runs of the same seed give the same shore.
      if (best === null || sea < best.distanceM) {
        best = { x: fromX + Math.cos(angle) * sea, y: fromY + Math.sin(angle) * sea, distanceM: sea };
      }
    }
    if (best) return best;
  }
  return null;
}

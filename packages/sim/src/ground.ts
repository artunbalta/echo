/**
 * The ground of one village on one day: where a body can stand, what stands in its way, and how to get from here to
 * there (C119).
 *
 * THE BROWSER'S OWN RECIPE. The village, the mask, the scatter and its exclusions are made by the same functions of
 * `@echo/planet`, called the same way `PlanetWorld`, `scatterLayer` and `villageStations` call them, so a tree stands
 * here where it stands on the screen. What stops a body is copied from the layers that stop it: classes whose collider
 * is at least a shoulder high (`scatterLayer.SHOULDER_HEIGHT_M`), the houses, the well and the mine's heap
 * (`villageGeometry`'s footprints), all asked with the body's 0.35 m. `tests/browser.test.ts` holds the two together.
 *
 * WHAT IS LEFT OUT: the insides of houses. A door here is a door: it is knocked on, not walked through.
 *
 * SHARED. A ground is worked out once for a cell and a day and lent to every village opened on it. Nothing in it moves.
 */
import {
  ASSET_CLASSES, BIOMES, DEFAULT_REGION_OPTIONS, DEFAULT_SCENE_OPTIONS, LAND_BIOMES, SCATTER_FALLOFF, classesForBiomes, createSceneHeight, createTangentPatch, navGraph, placeAssets, plotState, regionBound,
  route, sampleBiomeMask, scatterRef, spawnFalloff, stallOf, verbsOf, villageAt, walkableAt,
  type BiomeMask, type NavGraph, type PlacedAsset, type SettledParcel, type Settlement, type VillagePlan,
} from "@echo/planet";
import { kindNo } from "@echo/brain";
import { footprintToLocalM } from "@echo/shared";
import { flip, planetOf, type Planet, type Point } from "./planet.js";

/** `playerLayer.bodyRadiusM`, `PLANET.tileM`, `scatterLayer`'s shoulder, its clearing and its plot. */
export const BODY_M = 0.35;
export const TILE_M = 1.6;
const SHOULDER_M = 1.7;
const SPAWN_CLEAR_M = 3.5;
const PLOT: ReadonlyArray<readonly [number, number]> = [[-6, 0], [6, 0], [8, 6], [6, 12], [-6, 12], [-8, 6]];
/** The scatter stops this far from the arrival, so nothing solid stands outside the grid below. */
const HALF_M = 520;
const CELL_M = 4;
const CELLS = (2 * HALF_M) / CELL_M;
const LOOK_M = 8;
const LOOKS = (2 * HALF_M) / LOOK_M;

/** A box in the way: its middle, the way it runs, and half its size along and across. */
export interface Box {
  x: number;
  y: number;
  c: number;
  s: number;
  along: number;
  across: number;
}
const boxOf = (lx: number, ly: number, heading: number, along: number, across: number): Box => ({ x: lx, y: flip(ly), c: Math.cos(heading), s: flip(Math.sin(heading)), along, across });
export const inBox = (b: Box, x: number, y: number, r: number): boolean => {
  const dx = x - b.x, dy = y - b.y;
  return Math.abs(dx * b.c + dy * b.s) < b.along + r && Math.abs(-dx * b.s + dy * b.c) < b.across + r;
};

/** A village as it can be handed from one thread to another: people, houses, where one arrives, and what conversations changed. */
export type Built = Omit<SettledParcel, "ground">;

/** What a cell is made of, whatever the day: the dear part, kept for as long as the process lives. */
interface Cell {
  planet: Planet;
  cell: string;
  patch: ReturnType<typeof createTangentPatch>;
  bound: ReturnType<typeof regionBound>;
  mask: BiomeMask;
  /** The same height the village was laid out on: below 0 is sea. Planet-local metres. */
  height(x: number, y: number): number;
  present: (typeof LAND_BIOMES)[number][];
  /** Distance to the border, 40 m to a square. */
  edge: Float32Array;
  edgeN: number;
}
const EDGE_M = 40;
const cells = new Map<string, Cell>();

/** Chamfer 3-4, in metres: how far every square is from the nearest one that is true, and which one that is. */
function distances(n: number, stepM: number, is: (i: number, j: number) => boolean): { d: Float32Array; near: Int32Array } {
  const d = new Float32Array(n * n).fill(1e6), near = new Int32Array(n * n).fill(-1);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (is(i, j)) (d[j * n + i] = 0), (near[j * n + i] = j * n + i);
  const A = stepM, B = (stepM * 4) / 3;
  const from = (k: number, q: number, m: number) => {
    if (d[q] + m < d[k]) (d[k] = d[q] + m), (near[k] = near[q]);
  };
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      if (i) from(k, k - 1, A);
      if (j) from(k, k - n, A), i && from(k, k - n - 1, B), i < n - 1 && from(k, k - n + 1, B);
    }
  for (let j = n - 1; j >= 0; j--)
    for (let i = n - 1; i >= 0; i--) {
      const k = j * n + i;
      if (i < n - 1) from(k, k + 1, A);
      if (j < n - 1) from(k, k + n, A), i < n - 1 && from(k, k + n + 1, B), i && from(k, k + n - 1, B);
    }
  return { d, near };
}

function cellOf(planet: Planet, cell: string): Cell {
  const key = `${planet.seed}/${cell}`;
  let c = cells.get(key);
  if (c) return c;
  const { field, calibration, radiusKm } = planet;
  const patch = createTangentPatch(cell, radiusKm), bound = regionBound(cell, 1, radiusKm);
  const mask = sampleBiomeMask(patch, field, calibration, bound.radiusM, 10);
  const height = createSceneHeight(patch, field, calibration, { heightScaleM: DEFAULT_SCENE_OPTIONS.heightScaleM, resolution: DEFAULT_REGION_OPTIONS.resolution });
  // `scatterLayer.landBiomesIn`: which land this cell holds, in the table's order
  const seen = new Set<number>();
  for (let j = 0; j < mask.size; j++)
    for (let i = 0; i < mask.size; i++) {
      const b = mask.biomes[j * mask.size + i];
      if (!seen.has(b) && bound.contains(-mask.extentM + i * mask.stepM, -mask.extentM + j * mask.stepM)) seen.add(b);
    }
  const held = new Set([...seen].map((b) => BIOMES[b]));
  const edgeN = Math.ceil((2 * (bound.radiusM + EDGE_M)) / EDGE_M) + 1, r = ((edgeN - 1) * EDGE_M) / 2;
  const edge = distances(edgeN, EDGE_M, (i, j) => !bound.contains(i * EDGE_M - r, j * EDGE_M - r)).d;
  cells.set(key, (c = { planet, cell, patch, bound, mask, height, present: LAND_BIOMES.filter((b) => held.has(b)), edge, edgeN }));
  return c;
}

/** `scatterLayer.clearing`: a disc as the polygon the placer takes. */
const clearing = (x: number, y: number, radiusM: number): [number, number][] => {
  const r = radiusM / Math.cos(Math.PI / 8);
  return Array.from({ length: 8 }, (_, i) => [x + r * Math.cos((i / 8) * Math.PI * 2), y + r * Math.sin((i / 8) * Math.PI * 2)]);
};

/** Everything that grows and lies about, as rows: the prompt and the sense read them by the square. */
export interface Props {
  n: number;
  x: Float64Array;
  y: Float64Array;
  /** `@echo/brain`'s number of the class, and the class. */
  kind: Uint16Array;
  cls: string[];
  /** Planet-local, as placed: what `scatterRef` names a thing by. */
  placed: readonly PlacedAsset[];
}

/** `senseLayer`: the sea and the border are looked for this far, and are "none" beyond it. */
const LOOKED_FOR_M = 128;
const NONE_M = 999;
const WATER_M = 2;
const WATER_HALF = 320;
const WATERS = (2 * WATER_HALF) / WATER_M + 1;
const BLOCK = 32;

export class Ground {
  readonly settlement: Settlement;
  readonly plan: VillagePlan;
  readonly arrival: { x: number; y: number; heading: number };
  readonly centre: Point;
  readonly props: Props;
  /** Houses, the well and the mine: the boxes. `round` are the trees and boulders: x, y, r. */
  readonly boxes: Box[];
  readonly round: Float64Array;
  /** Where the stall stands on a market day (`Village` says when). */
  readonly stall: Box;
  readonly nav: NavGraph;
  private c: Cell;
  private ox: number;
  private oy: number;
  /** For every 4 m square: where its solids begin in `solidList` (a round one is its number, a box is -1 - its number). */
  private solidAt: Int32Array;
  private solidList: Int32Array;
  private lookAt: Int32Array;
  private lookList: Int32Array;
  private refs: (string | undefined)[];
  private squares = new Map<number, Uint8Array>();
  private wet: Int32Array | null = null;

  /** `village`: the one the page has already built, less its own height function, which no worker can be sent. */
  constructor(planet: Planet, readonly cell: string, readonly day: number, village?: Built) {
    const c = (this.c = cellOf(planet, cell));
    const parcel = village ?? villageAt(planet.seed, cell, planet.field, planet.calibration, planet.radiusKm, { commons: planet.commons, day, k: 1 });
    if (!parcel) throw new Error(`no village on ${cell} on day ${day}`);
    const { settlement, plan, spawn } = parcel;
    this.settlement = settlement;
    this.plan = plan;
    this.arrival = { x: spawn.x, y: flip(spawn.y), heading: Math.atan2(flip(plan.arrivalFacing.y), plan.arrivalFacing.x) };
    this.centre = { x: plan.centre.x, y: flip(plan.centre.y) };
    this.ox = this.arrival.x - HALF_M;
    this.oy = this.arrival.y - HALF_M;

    // ── what grows ───────────────────────────────────────────────────────────
    const classes = classesForBiomes(c.present);
    const { placed } = placeAssets(c.mask, classes, planet.seed, {
      footprints: [footprintToLocalM(spawn, PLOT, TILE_M), clearing(spawn.x, spawn.y, SPAWN_CLEAR_M), ...plan.clearings.map((q) => clearing(q.x, q.y, q.radiusM))],
      paths: plan.paths.map(([a, b]) => ({ a: [a.x, a.y] as const, b: [b.x, b.y] as const, widthM: 2.4 })),
      sightlines: [],
    }, {
      heightScaleM: DEFAULT_SCENE_OPTIONS.heightScaleM,
      bound: c.bound,
      densityScale: spawnFalloff(spawn.x, spawn.y, SCATTER_FALLOFF.fullM, SCATTER_FALLOFF.farM, SCATTER_FALLOFF.farFactor, SCATTER_FALLOFF.cutoffM),
    });
    const n = placed.length, props: Props = (this.props = { n, x: new Float64Array(n), y: new Float64Array(n), kind: new Uint16Array(n), cls: [], placed });
    const size = new Map(ASSET_CLASSES.map((k) => [k.id, k.collider && k.collider.heightM >= SHOULDER_M ? k.collider.radiusM : 0]));
    const round: number[] = [];
    placed.forEach((p, i) => {
      props.x[i] = p.x;
      props.y[i] = flip(p.y);
      props.cls.push(p.classId);
      props.kind[i] = verbsOf(p.classId).length ? kindNo(p.classId) : 0;
      const r = (size.get(p.classId) ?? 0) * p.scale;
      if (r) round.push(p.x, flip(p.y), r);
    });
    this.refs = new Array(n);
    this.round = Float64Array.from(round);

    // ── what is built ────────────────────────────────────────────────────────
    const boxes: Box[] = (this.boxes = []);
    for (const p of plan.plots) {
      const state = plotState(settlement, p, settlement.throughDay);
      if (state !== null && state !== "foundation") boxes.push(boxOf(p.x, p.y, p.facing, p.depthM / 2 + 0.2, p.widthM / 2 + 0.2));
    }
    boxes.push(boxOf(plan.centre.x, plan.centre.y, 0, 1.1, 1.1));
    const m = plan.mine;
    if (m) boxes.push(boxOf(m.x - Math.cos(m.heading) * 2.6, m.y - Math.sin(m.heading) * 2.6, m.heading, 1.7, 3.2));
    const s = stallOf(plan);
    this.stall = boxOf(s.x, s.y, s.heading, 0.45, 1.3);
    this.nav = navGraph(plan);

    // ── and where each of them is ────────────────────────────────────────────
    const solids = this.sorted(CELLS, CELL_M, this.round.length / 3 + boxes.length, (i, put) => {
      const k = i - this.round.length / 3;
      if (k < 0) return put(this.round[i * 3], this.round[i * 3 + 1], this.round[i * 3 + 2] + 0.75, i);
      const b = boxes[k];
      put(b.x, b.y, Math.hypot(b.along, b.across) + 0.75, -1 - k);
    });
    this.solidAt = solids.at;
    this.solidList = solids.list;
    const looks = this.sorted(LOOKS, LOOK_M, n, (i, put) => (props.kind[i] ? put(props.x[i], props.y[i], 0, i) : undefined));
    this.lookAt = looks.at;
    this.lookList = looks.list;
  }

  /** Things put into squares, one flat list: twice over, once to count and once to write. */
  private sorted(n: number, stepM: number, count: number, each: (i: number, put: (x: number, y: number, r: number, v: number) => void) => void): { at: Int32Array; list: Int32Array } {
    const at = new Int32Array(n * n + 1);
    const over = (f: (k: number, v: number) => void) => {
      const put = (x: number, y: number, r: number, v: number) => {
        const i0 = Math.max(0, Math.floor((x - r - this.ox) / stepM)), i1 = Math.min(n - 1, Math.floor((x + r - this.ox) / stepM));
        const j0 = Math.max(0, Math.floor((y - r - this.oy) / stepM)), j1 = Math.min(n - 1, Math.floor((y + r - this.oy) / stepM));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * n + i, v);
      };
      for (let i = 0; i < count; i++) each(i, put);
    };
    over((k) => at[k + 1]++);
    for (let k = 0; k < n * n; k++) at[k + 1] += at[k];
    const list = new Int32Array(at[n * n]), next = at.slice();
    over((k, v) => (list[next[k]++] = v));
    return { at, list };
  }

  // ── where a body can be ────────────────────────────────────────────────────

  /** The dock's deck (`playerLayer.deckAt`): planks over the water are floor. */
  onDeck(x: number, y: number): boolean {
    const d = this.plan.dock;
    if (!d) return false;
    const dx = x - d.root.x, dy = flip(y) - d.root.y, c = Math.cos(d.heading), s = Math.sin(d.heading);
    const t = dx * c + dy * s;
    return t >= -2.4 && t <= d.lengthM - 0.1 && Math.abs(dy * c - dx * s) <= 0.96;
  }
  /** Floor: land of this village, or the dock. */
  walkable(x: number, y: number): boolean {
    const { field, calibration } = this.c.planet;
    return walkableAt(this.c.patch, field, calibration.seaLevel, x, flip(y), this.c.bound) || this.onDeck(x, y);
  }
  /** Is something built or grown in the way of a body this wide? */
  solid(x: number, y: number, r = BODY_M): boolean {
    const i = Math.floor((x - this.ox) / CELL_M), j = Math.floor((y - this.oy) / CELL_M);
    if (i < 0 || j < 0 || i >= CELLS || j >= CELLS) return false;
    const k = j * CELLS + i, { round, boxes, solidList } = this;
    for (let q = this.solidAt[k]; q < this.solidAt[k + 1]; q++) {
      const v = solidList[q];
      if (v < 0) {
        if (inBox(boxes[-1 - v], x, y, r)) return true;
      } else {
        const dx = x - round[v * 3], dy = y - round[v * 3 + 1], d = r + round[v * 3 + 2];
        if (dx * dx + dy * dy < d * d) return true;
      }
    }
    return false;
  }
  /** The ground's height, metres; below 0 is sea. */
  height(x: number, y: number): number {
    return this.c.height(x, flip(y));
  }

  /** Half-metre squares, worked out a block at a time as they are asked for: 1 a body fits, 2 with room to spare. */
  private square(i: number, j: number): number {
    const bi = i >> 5, bj = j >> 5, key = (bi + 32768) * 65536 + (bj + 32768);
    let b = this.squares.get(key);
    if (!b) {
      b = new Uint8Array(BLOCK * BLOCK);
      for (let v = 0; v < BLOCK; v++)
        for (let u = 0; u < BLOCK; u++) {
          const x = (bi * BLOCK + u) / 2, y = (bj * BLOCK + v) / 2;
          if (this.walkable(x, y) && !this.solid(x, y)) b[v * BLOCK + u] = this.solid(x, y, 0.6) || inBox(this.stall, x, y, 0.5) ? 1 : 2;
        }
      this.squares.set(key, b);
    }
    return b[(j & 31) * BLOCK + (i & 31)];
  }
  /** Can a body stand here? What the sense's feelers ask: the nearest half metre. */
  readonly open = (x: number, y: number): boolean => this.square(Math.round(x * 2), Math.round(y * 2)) > 0;

  // ── how far ────────────────────────────────────────────────────────────────

  /** To the border of the land one may walk on; 999 where that is further than anybody looks, as for the sea. */
  edgeM(x: number, y: number): number {
    const { edge, edgeN } = this.c, r = ((edgeN - 1) * EDGE_M) / 2;
    const i = Math.round((x + r) / EDGE_M), j = Math.round((flip(y) + r) / EDGE_M);
    const d = i < 0 || j < 0 || i >= edgeN || j >= edgeN ? 0 : edge[j * edgeN + i];
    return d < LOOKED_FOR_M ? d : NONE_M;
  }
  /** To the nearest sea, and where that is (`at`): two metres fine round the village, the mask's ten beyond, where it has no place. */
  waterM(x: number, y: number, at?: Point): number {
    const x0 = this.centre.x - WATER_HALF, y0 = this.centre.y - WATER_HALF;
    this.wet ??= distances(WATERS, WATER_M, (i, j) => this.height(x0 + i * WATER_M, y0 + j * WATER_M) < 0).near;
    const i = Math.round((x - x0) / WATER_M), j = Math.round((y - y0) / WATER_M);
    let d = this.c.mask.waterDistanceAt(x, flip(y));
    if (at) at.x = at.y = NaN;
    if (i >= 0 && j >= 0 && i < WATERS && j < WATERS) {
      const k = this.wet[j * WATERS + i];
      if (k < 0) return NONE_M;
      const wx = x0 + (k % WATERS) * WATER_M, wy = y0 + Math.floor(k / WATERS) * WATER_M;
      d = Math.hypot(wx - x, wy - y);
      if (at) (at.x = wx), (at.y = wy);
    }
    return d < LOOKED_FOR_M ? d : NONE_M;
  }

  // ── what stands about ──────────────────────────────────────────────────────

  /** The name the world calls a prop by. */
  propRef(i: number): string {
    const p = this.props.placed[i];
    return (this.refs[i] ??= scatterRef(p.classId, p.x, p.y));
  }
  /** The props in the squares round a point, as the prompt looks for them (`interactLayer`: its own 8 m square and the eight round it). */
  around(x: number, y: number, rM: number, f: (i: number, d: number) => void): void {
    const { props, lookAt, lookList, ox, oy } = this;
    const i0 = Math.max(0, Math.floor((x - rM - ox) / LOOK_M)), i1 = Math.min(LOOKS - 1, Math.floor((x + rM - ox) / LOOK_M));
    const j0 = Math.max(0, Math.floor((y - rM - oy) / LOOK_M)), j1 = Math.min(LOOKS - 1, Math.floor((y + rM - oy) / LOOK_M));
    for (let j = j0; j <= j1; j++)
      for (let q = lookAt[j * LOOKS + i0]; q < lookAt[j * LOOKS + i1 + 1]; q++) {
        const i = lookList[q], dx = props.x[i] - x, dy = props.y[i] - y, d = dx * dx + dy * dy;
        if (d <= rM * rM) f(i, Math.sqrt(d));
      }
  }

  // ── from here to there ─────────────────────────────────────────────────────

  /** Straight from a to b without anything in the way. `room` 2 keeps clear of corners, 1 lets a body brush past. */
  clear(a: Point, b: Point, room = 2): boolean {
    const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / 0.25);
    for (let k = 1; k <= n; k++) if (this.square(Math.round((a.x + ((b.x - a.x) * k) / n) * 2), Math.round((a.y + ((b.y - a.y) * k) / n) * 2)) < room) return false;
    return true;
  }
  /** The nearest place to (x, y) a body can stand at, no further than `farM`; null when there is none. */
  standBy(x: number, y: number, farM = 4, toward?: Point): Point | null {
    const ci = Math.round(x * 2), cj = Math.round(y * 2), n = Math.ceil(farM * 2);
    if (this.square(ci, cj) === 2) return { x, y };
    let best: Point | null = null, top = Infinity;
    for (let j = -n; j <= n; j++)
      for (let i = -n; i <= n; i++) {
        const d = Math.hypot(i, j) / 2;
        if (d > farM || d >= top) continue;
        const v = this.square(ci + i, cj + j);
        if (!v) continue;
        const px = (ci + i) / 2, py = (cj + j) / 2;
        const s = d + (v === 1 ? 0.4 : 0) + (toward ? 0.15 * Math.hypot(px - toward.x, py - toward.y) : 0);
        if (s < top) (top = s), (best = { x: px, y: py });
      }
    return best;
  }
  /**
   * The way from a to b: the corners to walk to, b last. First straight, then the villagers' own way round the houses
   * (`nav.route`), and where trees, the sea or the stall are in that too, a search over half-metre squares. `[]` when
   * there is no way within reach.
   */
  way(a: Point, b: Point): Point[] {
    const end = this.standBy(b.x, b.y, 4, a);
    if (!end) return [];
    if (this.clear(a, end)) return [end];
    const via = route(this.nav, { x: a.x, y: flip(a.y) }, { x: end.x, y: flip(end.y) }).map((p) => ({ x: p.x, y: flip(p.y) }));
    if (via.length) {
      let at = a, ok = true;
      for (const p of [...via, end]) (ok &&= this.clear(at, p)), (at = p);
      if (ok) return [...via, end];
    }
    return this.search(a, end);
  }

  /** The same way as the villagers take, along the roads, though straight across would do; `[]` where something stands in it or it is more than `most` times as long. */
  byRoad(a: Point, b: Point, most = 1.5): Point[] {
    const end = this.standBy(b.x, b.y, 4, a);
    if (!end) return [];
    const way = [...route(this.nav, { x: a.x, y: flip(a.y) }, { x: end.x, y: flip(end.y) }).map((p) => ({ x: p.x, y: flip(p.y) })), end];
    let at = a, m = 0;
    for (const p of way) {
      if (!this.clear(at, p)) return [];
      m += Math.hypot(p.x - at.x, p.y - at.y);
      at = p;
    }
    return m <= most * Math.hypot(end.x - a.x, end.y - a.y) + 2 ? way : [];
  }

  private search(a: Point, b: Point): Point[] {
    // a window round both, no more than W squares wide
    const ai = Math.round(a.x * 2), aj = Math.round(a.y * 2), bi = Math.round(b.x * 2), bj = Math.round(b.y * 2);
    const i0 = Math.round((ai + bi) / 2) - W / 2, j0 = Math.round((aj + bj) / 2) - W / 2;
    const at = (i: number, j: number) => (j - j0) * W + (i - i0);
    if (Math.abs(ai - bi) > W - 8 || Math.abs(aj - bj) > W - 8) return [];
    const goal = at(bi, bj), start = at(ai, aj);
    stamp++;
    heapN = 0;
    cost[start] = 0;
    from[start] = -1;
    seenAt[start] = stamp;
    push(start, 0);
    let left = 60000;
    while (heapN && left--) {
      const k = pop();
      if (shut[k] === stamp) continue;
      shut[k] = stamp;
      if (k === goal) break;
      const i = (k % W) + i0, j = Math.floor(k / W) + j0;
      if (i <= i0 || j <= j0 || i >= i0 + W - 1 || j >= j0 + W - 1) continue;
      for (let q = 0; q < 8; q++) {
        const di = DI[q], dj = DJ[q], v = this.square(i + di, j + dj);
        if (!v || (q > 3 && (!this.square(i + di, j) || !this.square(i, j + dj)))) continue;
        const m = k + dj * W + di;
        if (shut[m] === stamp) continue;
        const g = cost[k] + (q > 3 ? Math.SQRT2 : 1) * (v === 1 ? 3 : 1);
        if (seenAt[m] === stamp && g >= cost[m]) continue;
        seenAt[m] = stamp;
        cost[m] = g;
        from[m] = k;
        const hx = Math.abs(i + di - bi), hy = Math.abs(j + dj - bj);
        push(m, g + Math.max(hx, hy) + 0.414 * Math.min(hx, hy));
      }
    }
    if (shut[goal] !== stamp) return [];
    const raw: Point[] = [];
    for (let k = goal; k >= 0; k = from[k]) raw.push({ x: ((k % W) + i0) / 2, y: (Math.floor(k / W) + j0) / 2 });
    raw.reverse();
    raw[raw.length - 1] = b;
    // pulled tight, as a person cuts the corners of a way they can see
    const out: Point[] = [];
    let here: Point = a, k = 0;
    while (k < raw.length - 1) {
      let far = k + 1;
      for (let step = raw.length - 1 - k; step > 1; step = Math.floor(step * 0.7)) if (this.clear(here, raw[k + step]) || (step < 8 && this.clear(here, raw[k + step], 1))) { far = k + step; break; }
      k = far;
      out.push((here = raw[k]));
    }
    return out;
  }
}

// one set of sheets for every search: a process searches one way at a time
const W = 512;
const cost = new Float32Array(W * W), from = new Int32Array(W * W), seenAt = new Int32Array(W * W), shut = new Int32Array(W * W);
let stamp = 0;
const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];
let heapK = new Int32Array(1 << 16), heapV = new Float32Array(1 << 16), heapN = 0;
function push(k: number, v: number): void {
  if (heapN === heapK.length) {
    const a = new Int32Array(heapN * 2), b = new Float32Array(heapN * 2);
    a.set(heapK), b.set(heapV);
    heapK = a, heapV = b;
  }
  let i = heapN++;
  while (i) {
    const p = (i - 1) >> 1;
    if (heapV[p] <= v) break;
    heapV[i] = heapV[p], heapK[i] = heapK[p];
    i = p;
  }
  heapV[i] = v, heapK[i] = k;
}
function pop(): number {
  const top = heapK[0], v = heapV[--heapN], k = heapK[heapN];
  let i = 0;
  for (;;) {
    let c = 2 * i + 1;
    if (c >= heapN) break;
    if (c + 1 < heapN && heapV[c + 1] < heapV[c]) c++;
    if (heapV[c] >= v) break;
    heapV[i] = heapV[c], heapK[i] = heapK[c];
    i = c;
  }
  heapV[i] = v, heapK[i] = k;
  return top;
}

const KEPT = 24;
const grounds = new Map<string, Ground>();
/** The ground of a cell on a day: worked out once, and the last two dozen kept. */
export function groundOf(cell: string, day: number, seed?: string): Ground {
  const planet = planetOf(seed), key = `${planet.seed}/${cell}/${day}`;
  let g = grounds.get(key);
  if (g) grounds.delete(key);
  else g = new Ground(planet, cell, day);
  grounds.set(key, g);
  if (grounds.size > KEPT) grounds.delete(grounds.keys().next().value!);
  return g;
}

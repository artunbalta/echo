/**
 * The village as a map: what stands where, as plain lines and places, taken from the same ground the walkers walk on
 * (`@echo/sim`). Made in the worker, drawn by the page (draw.ts). Metres, x to the east, y to the south.
 */
import { G, groupOf } from '@echo/brain';
import { flip, type Village } from '@echo/sim';

export interface Chart {
  name: string;
  /** Where the map ends, from its middle. */
  half: number;
  centre: [number, number];
  /** x, y, cos, sin, half length, half width, and 1 where somebody lives, 0 for a ruin. The door is at the +length end. */
  houses: number[][];
  well: [number, number];
  benches: number[][];
  fields: number[][];
  graves: number[][];
  paths: number[][];
  dock: number[] | null;
  /** x, y, radius. */
  trees: Float32Array;
  /** x, y of what is low: bushes, reeds, flowers; and of stones. */
  low: Float32Array;
  stones: Float32Array;
  /** The sea: closed lines round it, and lines in it that run along the shore. */
  sea: Float32Array[];
  waves: Float32Array[];
}

const STEP = 2;

export function chartOf(v: Village, half = 150): Chart {
  const g = v.ground, { plan } = g, { x: cx, y: cy } = g.centre;
  const n = Math.ceil((2 * half) / STEP) + 1, at = (i: number, j: number) => j * n + i;
  // heights on a grid, with a rim of land so every shore closes
  const h = new Float32Array(n * n).fill(1);
  for (let j = 1; j < n - 1; j++)
    for (let i = 1; i < n - 1; i++) h[at(i, j)] = g.height(cx - half + i * STEP, cy - half + j * STEP);
  const place = (u: number, w: number): [number, number] => [cx - half + u * STEP, cy - half + w * STEP];
  const sea = loops(h, n, 0, place);
  // how far out: from each wet place to the nearest shore
  const shore = sea.flatMap((l) => {
    const out: [number, number][] = [];
    for (let i = 0; i + 1 < l.length; i += 2) if (Math.abs(l[i] - cx) < half - 3 && Math.abs(l[i + 1] - cy) < half - 3) out.push([l[i], l[i + 1]]);
    return out;
  });
  const out = new Float32Array(n * n).fill(1);
  if (shore.length)
    for (let j = 1; j < n - 1; j++)
      for (let i = 1; i < n - 1; i++) {
        if (h[at(i, j)] >= 0) continue;
        const [x, y] = place(i, j);
        let d = 1e9;
        for (const [a, b] of shore) d = Math.min(d, (a - x) ** 2 + (b - y) ** 2);
        out[at(i, j)] = -Math.sqrt(d);
      }
  const inside = (l: Float32Array): Float32Array[] => {
    // the rim is not a shore: lines stop there
    const parts: number[][] = [[]];
    for (let i = 0; i + 1 < l.length; i += 2) {
      if (Math.abs(l[i] - cx) < half - 5 && Math.abs(l[i + 1] - cy) < half - 5) parts.at(-1)!.push(l[i], l[i + 1]);
      else if (parts.at(-1)!.length) parts.push([]);
    }
    return parts.filter((p) => p.length > 8).map((p) => Float32Array.from(p));
  };
  const waves = [2.6, 6, 10.5, 16.5].flatMap((m) => loops(out, n, -m, place).flatMap(inside));

  const trees: number[] = [], low: number[] = [], stones: number[] = [], { props } = g;
  for (let i = 0; i < props.n; i++) {
    const x = props.x[i], y = props.y[i];
    if (Math.abs(x - cx) > half || Math.abs(y - cy) > half) continue;
    const group = groupOf(props.kind[i]), big = 0.8 + 0.5 * ((i * 0.618) % 1);
    if (group === G.tree) trees.push(x, y, 1.5 * big);
    else if (group === G.plant) low.push(x, y);
    else if (props.kind[i]) stones.push(x, y);
  }
  const d = plan.dock;
  return {
    name: plan.name,
    half,
    centre: [cx, cy],
    houses: g.boxes.slice(0, plan.plots.length).filter((b) => b.along > 1.5).map((b) => [b.x, b.y, b.c, b.s, b.along, b.across, 1]),
    well: [cx, cy],
    benches: plan.benches.map((b) => [b.x, flip(b.y), flip(b.heading)]),
    fields: plan.fields.map((f) => [f.x, flip(f.y), flip(f.heading), f.lengthM, f.widthM]),
    graves: v.things.filter((t) => t.id === 'grave').map((t) => [t.x, t.y]),
    paths: plan.paths.map(([a, b]) => [a.x, flip(a.y), b.x, flip(b.y)]),
    dock: d && [d.root.x, flip(d.root.y), d.tip.x, flip(d.tip.y)],
    trees: Float32Array.from(trees),
    low: Float32Array.from(low),
    stones: Float32Array.from(stones),
    sea,
    waves,
  };
}

/** The closed lines along which a grid of numbers passes `level`, what is below it on the left hand. */
function loops(f: Float32Array, n: number, level: number, place: (i: number, j: number) => [number, number]): Float32Array[] {
  const next = new Map<number, number>(), point = new Map<number, [number, number]>();
  // an edge by its nearer corner and the way it runs: 2k to the east, 2k + 1 to the south
  const cross = (i: number, j: number, down: boolean): number => {
    const k = j * n + i, id = 2 * k + (down ? 1 : 0);
    if (!point.has(id)) {
      const a = f[k], b = f[down ? k + n : k + 1], t = Math.max(0.02, Math.min(0.98, (level - a) / (b - a)));
      point.set(id, place(down ? i : i + t, down ? j + t : j));
    }
    return id;
  };
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const k = j * n + i, a = f[k] < level, b = f[k + 1] < level, c = f[k + n + 1] < level, d = f[k + n] < level;
      if (a === b && b === c && c === d) continue;
      const top = () => cross(i, j, false), right = () => cross(i + 1, j, true), under = () => cross(i, j + 1, false), left = () => cross(i, j, true);
      const go = (p: number, q: number) => next.set(p, q);
      const key = (a ? 8 : 0) | (b ? 4 : 0) | (c ? 2 : 0) | (d ? 1 : 0);
      if (key === 8) go(top(), left());
      else if (key === 4) go(right(), top());
      else if (key === 2) go(under(), right());
      else if (key === 1) go(left(), under());
      else if (key === 12) go(right(), left());
      else if (key === 6) go(under(), top());
      else if (key === 3) go(left(), right());
      else if (key === 9) go(top(), under());
      else if (key === 7) go(left(), top());
      else if (key === 11) go(top(), right());
      else if (key === 13) go(right(), under());
      else if (key === 14) go(under(), left());
      else if (key === 10) go(top(), left()), go(under(), right());
      else if (key === 5) go(right(), top()), go(left(), under());
    }
  const out: Float32Array[] = [];
  while (next.size) {
    const start = next.keys().next().value!, line: number[] = [];
    for (let at: number | undefined = start; at !== undefined && next.has(at); ) {
      const to: number = next.get(at)!;
      line.push(...point.get(at)!);
      next.delete(at);
      at = to;
    }
    if (line.length > 6) out.push(Float32Array.from(smooth(line)));
  }
  return out;
}
/** A grid's corners taken off: each point half way to the middle of its neighbours. */
function smooth(l: number[]): number[] {
  const n = l.length / 2, out = new Array<number>(l.length);
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n;
    for (const c of [0, 1]) out[2 * i + c] = 0.5 * l[2 * i + c] + 0.25 * (l[2 * a + c] + l[2 * b + c]);
  }
  return out;
}

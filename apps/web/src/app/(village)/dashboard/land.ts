/**
 * A village as the ground for somebody's life (C145). Everything the desk shows happens in the one world there is: a real
 * village of the planet, by the sea for whoever lives by the sea. What a life adds to it stands on the old foundations the
 * village has standing empty, so nothing is put where a villager lives or walks. This file only knows where things are.
 */
import { blocked, clearWalk, navGraph, plotState, route, type NavGraph, type SettledParcel, type VillagePlan } from '@echo/planet';
import { plain } from './life';

/** Local metres of the village, x east and y north. */
export type V = { x: number; y: number };
/** `facing` is the way its door looks, 0 east and a quarter turn north. */
export type Site = { key: string; x: number; y: number; facing: number; depthM: number; widthM: number; /** Across, from its middle to its door. */ door: number };
/** Where a camera stands and what it looks at; heights are above the ground there. `half` is what has to fit, metres to each side. */
export type Eye = { from: V; up: number; aim: V; high: number; half: readonly [number, number] };

/** The villages lives are shown in: two by the sea and two away from it, so that somebody who moves is somewhere else. */
export const SEA = ['8455425ffffffff', '84dcee5ffffffff'] as const, INLAND = ['8484e9dffffffff', '8499483ffffffff'] as const;
const COAST = 'istanbul izmir antalya mersin samsun trabzon mugla canakkale ordu zonguldak kocaeli hatay aydin balikesir giresun rize sinop bartin kastamonu artvin tekirdag yalova adana bodrum fethiye kas cesme ayvalik marmaris kusadasi alanya datca foca urla barselona lizbon napoli atina marsilya amsterdam kopenhag stockholm oslo helsinki dublin nice valencia malaga venedik cenova selanik sydney vancouver'.split(' ');
export const bySea = (city: string) => !city || COAST.includes(plain(city));
/** The village for the city they live in, and the one for the city they may move to. */
export function villagesOf(home: string, away: string): [string, string] {
  const here = bySea(home) ? SEA[0] : INLAND[0], list = bySea(away) ? SEA : INLAND; return [here, list[0] === here ? list[1] : list[0]];
}

const gap = (a: V, b: V) => Math.hypot(a.x - b.x, a.y - b.y), dir = (a: V, b: V) => Math.atan2(b.y - a.y, b.x - a.x), turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const from = (s: { x: number; y: number; facing: number }, along: number, across: number): V => ({ x: s.x + Math.cos(s.facing) * along - Math.sin(s.facing) * across, y: s.y + Math.sin(s.facing) * along + Math.cos(s.facing) * across });
/** What is built where, the nearest foundations first. */
export const SPOTS = ['ev', 'is', 'kafe', 'kampus', 'dukkan', 'yeni', 'sahne'] as const;

export class Land {
  readonly plan: VillagePlan; readonly graph: NavGraph; readonly sea: boolean; readonly centre: V; /** Where the old houses stood, the best of them first. */ readonly free: Site[]; /** Where people live. */ readonly homes: Site[];
  /** Whether a tree stands between two points; known once the woods are planted. */
  trunk: ((a: V, b: V) => boolean) | null = null; /** Whether something built stands at a point of the air: porches, boards and eaves, which no plan has. */ solid: ((x: number, y: number, h: number) => boolean) | null = null; private readonly eyes = new Map<string, Eye>(); private readonly roads = new Map<string, V[]>(); private readonly stands = new Map<string, V>(); private readonly walks = new Map<number, { way: V[]; start: number }>();
  constructor(v: SettledParcel, readonly height: (x: number, y: number) => number) {
    const p = (this.plan = v.plan); this.graph = navGraph(p); this.sea = !!p.dock; this.centre = p.centre; const day = v.settlement.throughDay;
    const site = (q: VillagePlan['plots'][number], more: number): Site => ({ key: 'p' + q.index, x: q.x, y: q.y, facing: q.facing, depthM: q.depthM + more, widthM: q.widthM + more, door: 0 }), far = (s: Site) => gap(s, p.centre);
    const good = (s: Site) => { const step = from(s, s.depthM / 2 + 1.4, 0), out = from(s, s.depthM / 2 + 7.5, 0), at = [step, from(s, s.depthM / 2 + 4, 2), from(s, s.depthM / 2 + 4, -2), out]; return at.every((q) => v.ground.standable(q.x, q.y) && !blocked(this.graph, q)) && Math.abs(this.height(out.x, out.y) - this.height(step.x, step.y)) < 2.4; };
    this.homes = p.plots.filter((q) => plotState(v.settlement, q, day) === 'lived').map((q) => site(q, 0)).sort((a, b) => far(a) - far(b));
    // A new house is a little bigger than the old one was, so that what is left of the old one is inside it.
    this.free = p.plots.filter((q) => plotState(v.settlement, q, day) !== 'lived').map((q) => { const s = site(q, 0.7); s.door = (q.index % 2 ? 1 : -1) * s.widthM * 0.13; return s; }).sort((a, b) => Number(good(b)) - Number(good(a)) || far(a) - far(b));
  }
  site(k: string): Site { const i = (SPOTS as readonly string[]).indexOf(k); return this.free[(i < 0 ? 0 : i) % this.free.length]; }
  /** Where one leaves from: the end of the dock, or the road out of the village. `in` is the last of the village, `out` is gone. */
  leave(): { in: V; out: V; facing: number } {
    const d = this.plan.dock; if (d) { const at = (m: number) => ({ x: d.root.x + Math.cos(d.heading) * m, y: d.root.y + Math.sin(d.heading) * m }); return { in: at(-1.5), out: at(d.lengthM - 1.6), facing: d.heading }; }
    const a = this.plan.arrival, h = dir(this.centre, a); return { in: { x: a.x - Math.cos(h) * 10, y: a.y - Math.sin(h) * 10 }, out: { x: a.x + Math.cos(h) * 2, y: a.y + Math.sin(h) * 2 }, facing: h };
  }
  /** The middle of a doorstep. */
  door(s: Site, out = 1.1): V { return from(s, s.depthM / 2 + out, s.door); }
  /** On the green, where both can be seen and neither the well nor a bench is in the way. */
  stand(a: V, b: V): V {
    const k = [a.x, a.y, b.x, b.y].map(Math.round).join(), had = this.stands.get(k); if (had) return had; const c = this.centre, R = this.plan.greenRadiusM; let best: V = { x: c.x + R / 2, y: c.y }, top = -Infinity;
    for (const r of [0.5, 0.75, 0.3, 1, 1.25].map((x) => x * R)) for (let i = 0; i < 24; i++) { const t = (i / 24) * 2 * Math.PI, p = { x: c.x + Math.cos(t) * r, y: c.y + Math.sin(t) * r }, ahead = (q: V) => Math.cos(turn(dir(p, q) - dir(p, c))), s = Number(clearWalk(this.graph, p, near(p, a, 9))) + Number(clearWalk(this.graph, p, near(p, b, 9))) - 1.4 * Math.max(0.2, ahead(a)) - 1.4 * Math.max(0.2, ahead(b)) - 3 * Number(this.plan.benches.some((x) => gap(x, p) < 2.2)) - 2 * [0, 0.5, 1].filter((m) => { const u = dir(p, a), e = behind(p, u + turn(dir(p, b) - u) * m), h = this.high(e) + 3.3; return !this.air(e, h) || !this.sight(e, h, p, this.high(p) + 1); }).length - 4 * Number(!this.air(p, this.high(p) + 1)) - 0.3 * Math.abs(r / R - 0.5) - 2.2 * Math.max(0, Math.abs(turn(dir(p, a) - dir(p, b))) - 1) - 2 * Number(Math.min(gap(p, a), gap(p, b)) < 5); if (s > top) { top = s; best = p; } } this.stands.set(k, best); return best;
  }
  /** The way on foot, round every house. */
  way(a: V, b: V): V[] { const k = [a.x, a.y, b.x, b.y].map((n) => n.toFixed(1)).join(','); let w = this.roads.get(k); if (!w) { if (this.roads.size > 400) this.roads.clear(); this.roads.set(k, (w = [a, ...route(this.graph, a, b), b])); } return w; }
  /** A stretch of road so many metres long, seen all the way from over the shoulder of whoever walks it, and as straight as there is. */
  stroll(long: number): { way: V[]; start: number } {
    const k = Math.round(long * 2), had = this.walks.get(k); if (had) return had; const a = this.plan.arrival, c = this.centre, far = { x: a.x + (c.x - a.x) * 0.12, y: a.y + (c.y - a.y) * 0.12 }, ev = this.door(this.site('ev'), 5), kafe = this.door(this.site('kafe'), 5), ways = [[far, ev], [ev, far], [far, kafe], [kafe, far], [ev, kafe], [kafe, ev]].map(([p, q]) => this.way(p, q)); let best = { way: ways[0], start: 0 }, top = -Infinity;
    for (const way of ways) { const len = way.reduce((s, q, i) => s + (i ? gap(q, way[i - 1]) : 0), 0); for (let start = 1; start + long < len - 1; start += 2) { let s = 0, last: number | null = null; for (let i = 0; i <= 5; i++) { const me = walk(way, start + (long * i) / 5), on = walk(way, start + (long * i) / 5 + 2), u = gap(me, on) > 0.4 ? dir(me, on) : me.to; if (!this.clear(behind(me, u), 3.1, me, 1.2)) s -= 1; if (last !== null) s -= 0.4 * Math.abs(turn(u - last)); last = u; } if (s > top) { top = s; best = { way, start }; } } }
    this.walks.set(k, best); return best;
  }
  /** Nothing between a camera and what it looks at. */
  clear(a: V, up: number, b: V, high: number) {
    const A = this.high(a) + up, B = this.high(b) + high; for (let i = 0; i <= 8; i++) { const k = i / 8, x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k; if (A + (B - A) * k < this.height(x, y) + 0.5) return false; }
    if (this.graph.obstacles.some((o) => (o.kind === 'circle' ? gap(o, a) < o.r + 0.6 : within(o, a, 0.8)))) return false; if (!clearWalk(this.graph, a, b) || this.trunk?.(a, b)) return false; const w = dir(a, b) + Math.PI / 2; return this.air(a, A) && [-1.3, 0, 1.3].every((m) => this.sight(a, A, { x: b.x + Math.cos(w) * m, y: b.y + Math.sin(w) * m }, B));
  }
  /** Room for a camera. */
  private air(p: V, h: number) { if (this.solid) for (let i = 0; i < 8; i++) for (const u of [-0.5, 0, 0.6]) if (this.solid(p.x + Math.cos((i * Math.PI) / 4) * 0.8, p.y + Math.sin((i * Math.PI) / 4) * 0.8, h + u)) return false; return true; }
  /** Heights here are of the world, not above the ground. */
  sight(a: V, A: number, b: V, B: number) { if (!this.solid) return true; const n = Math.ceil(gap(a, b) / 0.3); for (let i = 0; i < n - 3; i++) { const k = i / n; if (this.solid(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, A + (B - A) * k)) return false; } return true; }
  high(p: V) { return Math.max(0, this.height(p.x, p.y)); }
  /** The best place to watch something from: `look` is the way whoever is watched is looking. */
  eye(key: string, aim: V, look: number, half: readonly [number, number], far: readonly number[] = [11, 8.5, 6.5], up = 3, high = 1.25, turns: readonly number[] = [0.5, -0.5, 0.85, -0.85, 0.2, -0.2, 1.25, -1.25]): Eye {
    const had = this.eyes.get(key); if (had) return had; let first: Eye | null = null;
    // Between two houses there may be only one way in, or none but from above.
    for (const [ds, ts, us] of [[far, turns, [up, up + 1.8]], [far, [0.2, -0.2, 0, 0.4, -0.4, 0.7, -0.7, 1, -1, 1.4, -1.4], [up, up + 1.5, up + 3.5]], [[5.4, 4.6], [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3], [up, up + 2.5]]] as const) for (const d of ds) for (const t of ts) for (const u of us) { const a = look + t, e: Eye = { from: { x: aim.x + Math.cos(a) * d, y: aim.y + Math.sin(a) * d }, up: u, aim, high, half }; first ??= e; if (this.clear(e.from, u, aim, high)) { this.eyes.set(key, e); return e; } }
    this.eyes.set(key, first!); return first!;
  }
  /** The woods are planted: every view is looked for again. */
  planted(trunk: Land['trunk'], solid: Land['solid']) { this.trunk = trunk; this.solid = solid; this.eyes.clear(); this.stands.clear(); this.walks.clear(); }
  /** Whether a body would stand in a wall of something standing here now. */
  static within(s: Site, p: V, r: number) { const dx = p.x - s.x, dy = p.y - s.y, c = Math.cos(s.facing), q = Math.sin(s.facing); return Math.abs(dx * c + dy * q) < s.depthM / 2 + 0.2 + r && Math.abs(-dx * q + dy * c) < s.widthM / 2 + 0.2 + r; }
}
const within = (o: { x: number; y: number; ux: number; uy: number; halfAlong: number; halfAcross: number }, p: V, r: number) => { const dx = p.x - o.x, dy = p.y - o.y; return Math.abs(dx * o.ux + dy * o.uy) < o.halfAlong + r && Math.abs(-dx * o.uy + dy * o.ux) < o.halfAcross + r; };
const near = (a: V, b: V, m: number): V => { const d = gap(a, b) || 1, k = Math.min(1, m / d); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; };
/** Over the shoulder of somebody who looks that way. */
export const behind = (p: V, look: number): V => ({ x: p.x - Math.cos(look) * 6.4 - Math.sin(look) * 1.5, y: p.y - Math.sin(look) * 6.4 + Math.cos(look) * 1.5 });
/** So many metres down a way: where one is, and the way one is going. */
export function walk(w: V[], m: number): V & { to: number; done: boolean } {
  let left = Math.max(0, m); for (let i = 0; i + 1 < w.length; i++) { const d = gap(w[i], w[i + 1]); if (left <= d || i + 2 === w.length) { const k = d ? Math.min(1, left / d) : 1; return { x: w[i].x + (w[i + 1].x - w[i].x) * k, y: w[i].y + (w[i + 1].y - w[i].y) * k, to: d > 0.01 || !i ? dir(w[i], w[i + 1]) : dir(w[i - 1], w[i]), done: i + 2 === w.length && left >= d }; } left -= d; } return { ...w[0], to: 0, done: true };
}
export { gap, dir, turn };

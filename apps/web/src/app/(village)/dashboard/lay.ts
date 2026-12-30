/**
 * Where everything of theirs stands on the map (C147). Whatever is tied stands together: a school among those who study there, a
 * company among those who run it. The same memory always comes out the same, and one more person moves the others only a little.
 */
import { me, type Item } from './memory';

export type Spot = { x: number; y: number };
const GOLD = Math.PI * (3 - Math.sqrt(5));
export function settle(items: Item[], w: number, h: number, was?: Map<string, Spot>): Map<string, Spot> {
  const at = new Map(items.map((n, i) => [n.id, i])), ties: [number, number][] = [], near = items.map(() => new Set<number>());
  items.forEach((n, i) => { for (const l of n.links) { const j = at.get(l); if (j === undefined || j === i || near[i].has(j)) continue; near[i].add(j); near[j].add(i); ties.push([i, j]); } });
  const n = items.length, root = at.get(me) ?? 0, step = items.map(() => -1), order: number[] = [root], from = items.map(() => root); step[root] = 0;
  for (let q = 0; q < order.length; q++) for (const j of [...near[order[q]]].sort((a, b) => near[b].size - near[a].size || a - b)) if (step[j] < 0) { step[j] = step[order[q]] + 1; from[j] = order[q]; order.push(j); }
  for (let i = 0; i < n; i++) if (step[i] < 0) { step[i] = 1; order.push(i); }
  // Each branch is given a slice of the circle as wide as what hangs on it.
  const kids = items.map(() => [] as number[]), size = items.map(() => 1); for (const i of order) if (i !== root) kids[from[i]].push(i); for (const i of [...order].reverse()) if (i !== root) size[from[i]] += size[i];
  const X = new Float64Array(n), Y = new Float64Array(n), fresh = items.map(() => true), far = Math.max(...step, 1), wide = w * 0.43, high = (h - 150) * 0.46, mx = w * 0.5, my = (h - 50) * 0.5;
  const fan = (i: number, a: number, b: number) => { let t = a; for (const j of kids[i]) { const s = ((b - a) * size[j]) / Math.max(1, size[i] - 1), m = t + s / 2, r = (step[j] / far) * 0.86 + (kids[j].length ? 0 : 0.1); X[j] = mx + Math.cos(m) * wide * r; Y[j] = my + Math.sin(m) * high * r; fan(j, t, t + s); t += s; } };
  X[root] = mx; Y[root] = my; fan(root, -Math.PI / 2, 1.5 * Math.PI);
  items.forEach((it, i) => { const s = was?.get(it.id); if (s) { X[i] = s.x; Y[i] = s.y; fresh[i] = false; } else if (was?.size && i !== root) { const o = was.get(items[from[i]].id); if (o) { X[i] = o.x + Math.cos(i * GOLD) * 46; Y[i] = o.y + Math.sin(i * GOLD) * 46; } } });
  const half = items.map((it) => Math.min(24, it.title.length) * 3 + 7), long = Math.min(124, Math.max(60, Math.sqrt((w * h) / Math.max(8, n)) * 0.6)), rounds = n > 160 ? 140 : 260, settled = was?.size && fresh.every((x) => !x);
  for (let k = settled ? Math.floor(rounds * 0.7) : 0; k < rounds; k++) {
    const heat = 1 - k / rounds, dx = new Float64Array(n), dy = new Float64Array(n);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const x = X[i] - X[j] || 0.01 * (i - j), y = Y[i] - Y[j] || 0.013 * (j - i), d2 = x * x + y * y + 25, f = d2 > long * long * 9 ? 0 : (long * long * 0.13) / d2; dx[i] += x * f; dy[i] += y * f; dx[j] -= x * f; dy[j] -= y * f;
      // Two names may not be written over each other.
      const ox = half[i] + half[j] - Math.abs(x), oy = 31 - Math.abs(y); if (ox > 0 && oy > 0) { if (oy * 2.2 < ox) { const s = (y < 0 ? -oy : oy) * 0.42; dy[i] += s; dy[j] -= s; } else { const s = (x < 0 ? -ox : ox) * 0.3; dx[i] += s; dx[j] -= s; } }
    }
    for (const [i, j] of ties) { const x = X[j] - X[i], y = Y[j] - Y[i], d = Math.hypot(x, y) || 1, r = i === root || j === root ? 1.5 : 1, f = ((d - long * r) / d) * (r > 1 ? 0.09 : 0.16); dx[i] += x * f; dy[i] += y * f; dx[j] -= x * f; dy[j] -= y * f; }
    const cap = 4 + 26 * heat; for (let i = 0; i < n; i++) { if (i === root) continue; dx[i] += (mx - X[i]) * 0.008; dy[i] += (my - Y[i]) * 0.014; const m = Math.hypot(dx[i], dy[i]), c = m > cap ? cap / m : 1; X[i] = Math.min(w - half[i] - 6, Math.max(half[i] + 6, X[i] + dx[i] * c)); Y[i] = Math.min(h - 104, Math.max(40, Y[i] + dy[i] * c));
      // The buttons in the corners have their place too.
      if (X[i] + half[i] > w - 86 && Y[i] < 84) Y[i] = 84; /* On a phone the ball stands in the corner, with its buttons beside it. */ const [cw, ch] = w < 930 ? [170, 186] : [104, 172]; if (X[i] + half[i] > w - cw && Y[i] > h - ch) Y[i] = h - ch; }
  }
  return new Map(items.map((it, i) => [it.id, { x: X[i], y: Y[i] }]));
}

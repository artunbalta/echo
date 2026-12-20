import type { Way } from './types';

/** The sheet the way of a point is drawn on, and where the names go. Numbers only, so that it can be tested without a page. */
export const W = 440,
  H = 316;
/** Everybody stands in the middle, and there is this much room to each side. */
const REACH = { x: 148, y: 110 };
export type Spot = [x: number, y: number];
/** The sheets there are: each turn keeps one direction and swaps the other, until every one of them has been seen. */
export const sheet = (k: number): [across: number, upright: number] => [
  2 * Math.ceil(k / 2),
  2 * Math.floor(k / 2) + 1,
];
/** One length for every sheet, so that turning it changes what is seen and never how far the point has come. */
export function scaleOf(sides: Way['sides']): number {
  const far = (odd: number): number =>
    Math.max(0.55, ...sides.filter((_, i) => i % 2 === odd).flatMap((x) => x.m.map(Math.abs)));
  return Math.min(REACH.x / far(0), REACH.y / far(1));
}
export const round = (n: number): number => Math.round(n * 10) / 10;

type Box = [x0: number, y0: number, x1: number, y1: number];
export interface Sign {
  text: string[];
  x: number;
  y: number;
  side: 'start' | 'middle' | 'end';
}
export const LINE = 17;
export const box = (g: Sign, size: number): Box => {
  const w = Math.max(...g.text.map((x) => x.length)) * size * 0.5;
  const x0 = g.side === 'start' ? g.x : g.side === 'end' ? g.x - w : g.x - w / 2;
  return [x0, g.y - size * 0.8, x0 + w, g.y + size * 0.25 + LINE * (g.text.length - 1)];
};
/** A name on one line, and the same on two. */
const lines = (x: string): string[][] => {
  const w = x.split(' ');
  const long = (a: string[]): number => Math.max(...a.map((y) => y.length));
  const cut = w.slice(1).map((_, i) => [w.slice(0, i + 1).join(' '), w.slice(i + 1).join(' ')]);
  return [[x], ...cut.sort((a, b) => long(a) - long(b)).slice(0, 1)];
};
/** The way as a row of dots close together, which is what a name has to keep clear of. */
const dots = (pts: Spot[]): Spot[] =>
  pts.slice(1).flatMap(([x1, y1], i) => {
    const [x0, y0] = pts[i]!;
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3));
    return Array.from({ length: n + 1 }, (_, j): Spot => [
      x0 + ((x1 - x0) * j) / n,
      y0 + ((y1 - y0) * j) / n,
    ]);
  });
export const RING = 6;
/** The point's own name: on the outer side of it, away from where it came from, unless the way or the ring lies there. */
export function mineAt(pts: Spot[], i: number, ring?: Spot): Sign {
  const [x, y] = pts[i]!;
  const text = ['you'];
  const right: Sign = { text, x: x + 13, y: y + 5, side: 'start' };
  const left: Sign = { text, x: x - 13, y: y + 5, side: 'end' };
  const all: Sign[] = [
    ...(x < W / 2 ? [left, right] : [right, left]),
    { text, x, y: y - 15, side: 'middle' },
    { text, x, y: y + 27, side: 'middle' },
  ];
  const rim = ring
    ? Array.from({ length: 12 }, (_, j): Spot => [
        ring[0] + RING * Math.cos((j * Math.PI) / 6),
        ring[1] + RING * Math.sin((j * Math.PI) / 6),
      ])
    : [];
  const way = [...dots(pts.slice(0, i + 1)), ...rim];
  const cost = (g: Sign, k: number): number => {
    const [x0, y0, x1, y1] = box(g, 22);
    const out = x0 < 4 || x1 > W - 4 || y0 < 2 || y1 > H - 2;
    return +out * 100 + way.filter(([a, b]) => a > x0 - 1 && a < x1 + 1 && b > y0 && b < y1).length + k * 0.5;
  };
  return all.map((v, k) => ({ v, c: cost(v, k) })).sort((a, b) => a.c - b.c)[0]!.v;
}
/** Every name on a sheet goes where it covers neither the way nor another name. Worked out from the numbers alone, so it is the same on the server and here. */
export function signs(
  pts: Spot[],
  x: { hi: string; lo: string },
  y: { hi: string; lo: string },
  everybody: string,
  ring?: Spot,
): { start: Sign; ends: Sign[] } {
  const ox = W / 2,
    oy = H / 2;
  const [lx, ly] = pts.at(-1)!;
  const way = dots(pts);
  const taken: Box[] = [box(mineAt(pts, pts.length - 1, ring), 22), [lx - 9, ly - 9, lx + 9, ly + 9]];
  const best = (all: Sign[], size: number): Sign => {
    const cost = (g: Sign, i: number): number => {
      const [x0, y0, x1, y1] = box(g, size);
      const out = x0 < 6 || x1 > W - 6 || y0 < 3 || y1 > H - 3;
      const on = way.filter(([a, b]) => a > x0 - 3 && a < x1 + 3 && b > y0 - 2 && b < y1 + 2).length;
      const over = taken.filter((b) => x0 < b[2] + 3 && x1 > b[0] - 3 && y0 < b[3] && y1 > b[1]).length;
      const cut = +(x0 < ox && x1 > ox) + +(y0 < oy && y1 > oy);
      return +out * 100 + over * 40 + on * 2 + cut * 3 + (g.text.length - 1) * 2.5 + i * 0.1;
    };
    const g = all.map((v, i) => ({ v, c: cost(v, i) })).sort((a, b) => a.c - b.c)[0]!.v;
    taken.push(box(g, size));
    return g;
  };
  const start = best(
    [
      { x: ox - 10, y: oy - 11, side: 'end' as const },
      { x: ox - 10, y: oy + 22, side: 'end' as const },
      { x: ox + 10, y: oy + 22, side: 'start' as const },
      { x: ox + 10, y: oy - 11, side: 'start' as const },
    ].map((v) => ({ ...v, text: [everybody] })),
    20,
  );
  const ends: Sign[] = [];
  for (const [name, at, side] of [
    [x.hi, W - 11, 'end'],
    [x.lo, 11, 'start'],
  ] as const)
    if (name)
      ends.push(
        best(
          lines(name).flatMap((text) => [
            { text, x: at, side, y: oy - 9 - LINE * (text.length - 1) },
            { text, x: at, side, y: oy + 20 },
          ]),
          15,
        ),
      );
  for (const [name, low] of [
    [y.hi, false],
    [y.lo, true],
  ] as const)
    if (name)
      ends.push(
        best(
          lines(name).flatMap((text) => {
            const at = low ? H - 13 - LINE * (text.length - 1) : 22;
            return [
              { text, y: at, x: ox + 10, side: 'start' as const },
              { text, y: at, x: ox - 10, side: 'end' as const },
            ];
          }),
          15,
        ),
      );
  return { start, ends };
}

import s from './Ink.module.css';

/*
 * A small set of gouges. Every picture on the ferry is cut the same way: solid black shapes, white marks where the knife went,
 * and nothing else. No random numbers at render time, so the page printed by the server and the one in the browser are the same.
 */
export type P = [number, number];
/** top left, top right, bottom right, bottom left */
export type Quad = [P, P, P, P];
const n = (v: number): number => Math.round(v * 10) / 10;
export const chance = (seed: number): (() => number) => {
  let s = (seed * 7919 + 101) % 2147483647;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
};
const along = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** one cut: thick in the middle, gone at both ends */
export function cut(x1: number, y1: number, x2: number, y2: number, t = 1.3): string {
  const dx = x2 - x1,
    dy = y2 - y1,
    l = Math.hypot(dx, dy) || 1,
    ox = (-dy / l) * t,
    oy = (dx / l) * t,
    mx = (x1 + x2) / 2,
    my = (y1 + y2) / 2;
  return `M${n(x1)} ${n(y1)}Q${n(mx + ox)} ${n(my + oy)} ${n(x2)} ${n(y2)}Q${n(mx - ox)} ${n(my - oy)} ${n(x1)} ${n(y1)}z`;
}
/** the grain of a board: cuts from its left edge to its right one, broken here and there */
export function grain(q: Quad, rows: number, seed: number, t = 1.2, gap = 0.04): string {
  const r = chance(seed);
  let d = '';
  for (let i = 0; i < rows; i++) {
    const v = (i + 0.5 + (r() - 0.5) * 0.4) / rows,
      a = along(q[0], q[3], v),
      b = along(q[1], q[2], v),
      end = 0.97 - r() * 0.1;
    let u = 0.03 + r() * 0.1;
    while (u < end) {
      const to = Math.min(end, u + 0.16 + r() * 0.5);
      if (to - u > 0.05) {
        const p = along(a, b, u),
          z = along(a, b, to);
        d += cut(p[0], p[1], z[0], z[1], t * (0.5 + r() * 0.9));
      }
      u = to + gap + r() * 0.07;
    }
  }
  return d;
}
/** water, sand or a floor: loose marks, longer and further apart near the viewer */
export function sea(x: number, y: number, w: number, h: number, rows: number, seed: number, t = 1): string {
  const r = chance(seed);
  let d = '';
  for (let i = 0; i < rows; i++) {
    const f = rows < 2 ? 0 : i / (rows - 1),
      at = y + h * f ** 1.15,
      end = x + w - r() * 34 * f;
    let u = x + r() * 34 * f;
    while (u < end) {
      const l = (14 + r() * 44) * (0.6 + f * 0.9);
      d += cut(
        u,
        at + (r() - 0.5) * 1.6,
        Math.min(end, u + l),
        at + (r() - 0.5) * 1.6,
        t * (0.8 + f * 1.5 * (0.5 + r() * 0.8)),
      );
      u += l + (8 + r() * 42) * (0.35 + f * 1.1);
    }
  }
  return d;
}
export function rain(x: number, y: number, w: number, h: number, count: number, seed: number): string {
  const r = chance(seed);
  let d = '';
  for (let i = 0; i < count; i++) {
    const a = x + r() * w,
      b = y + r() * h,
      l = 6 + r() * 15;
    d += cut(a, b, a - l * 0.42, b + l, 0.7 + r() * 0.7);
  }
  return d;
}
const poly = (q: P[]): string => `M${q.map((p) => p.join(' ')).join('L')}z`;
export function Board({
  q,
  rows = 5,
  seed = 1,
  light,
  t,
  w = 1.8,
}: {
  q: Quad;
  rows?: number;
  seed?: number;
  light?: boolean;
  t?: number;
  w?: number;
}) {
  return (
    <g>
      <path d={poly(q)} fill={light ? '#fff' : '#000'} stroke="#000" strokeWidth={w} />
      {rows > 0 && <path d={grain(q, rows, seed, t)} fill={light ? '#000' : '#fff'} />}
    </g>
  );
}
/** a box in plain view: a front, a lid and a side */
export function Box({
  x,
  y,
  w,
  h,
  d = 14,
  seed = 3,
  light,
  rows = 5,
  slats,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  d?: number;
  seed?: number;
  light?: boolean;
  rows?: number;
  slats?: number;
}) {
  const k = d * 0.62,
    n = slats ?? 1,
    g = h / n;
  return (
    <g>
      <Board
        q={[
          [x + d, y - k],
          [x + w + d, y - k],
          [x + w, y],
          [x, y],
        ]}
        rows={3}
        seed={seed + 5}
        light
        t={0.8}
      />
      <path
        d={poly([
          [x + w, y],
          [x + w + d, y - k],
          [x + w + d, y + h - k],
          [x + w, y + h],
        ])}
      />
      <path
        d={grain(
          [
            [x + w + 1, y + 3],
            [x + w + d - 1, y - k + 3],
            [x + w + d - 1, y + h - k - 3],
            [x + w + 1, y + h - 3],
          ],
          Math.max(3, Math.round(h / 8)),
          seed + 9,
          0.9,
        )}
        fill="#fff"
      />
      {Array.from({ length: n }, (_, i) => (
        <Board
          key={i}
          q={[
            [x, y + i * g],
            [x + w, y + i * g],
            [x + w, y + (i + 1) * g - (n > 1 ? 1.6 : 0)],
            [x, y + (i + 1) * g - (n > 1 ? 1.6 : 0)],
          ]}
          rows={n > 1 ? 2 : rows}
          seed={seed + i}
          light={light}
        />
      ))}
    </g>
  );
}
export const Sea = ({
  y,
  h = 40,
  seed = 4,
  x = 0,
  w = 440,
  rows = 6,
  t,
}: {
  y: number;
  h?: number;
  seed?: number;
  x?: number;
  w?: number;
  rows?: number;
  t?: number;
}) => <path d={sea(x, y, w, h, rows, seed, t)} />;
/** the dark under something that stands on the ground */
export const Under = ({ x, y, w, seed = 6 }: { x: number; y: number; w: number; seed?: number }) => (
  <path d={cut(x - 6, y, x + w + 8, y + 0.6, 4.4) + sea(x - 16, y + 4, w + 44, 9, 3, seed, 1)} />
);

// The waterline of each background element sits at y=0 in its own coordinates.
export function Coast({ at }: { at: string }) {
  return (
    <g transform={at}>
      <path d="M0 0q14-1 27-5l18-3q6-6 14-5l2-3h7l4-3 9-2 9 2 8-1 14 4 22 2 7 3 10 1 14 5 23 2 14 2 37 1-213 1z" />
      <path d="M36-5v-5l5-3 5 2v3h6v-7l6-3 5 3 7 1v-7l4-2 5 1 1 4h6v-5h4l3 5 10-1 4 4h6v-3l5-1 4 2v5l7-2 4 1v3l3-1 1-6 5-3 6 4 12 1v8l6 1v-4l5-3 7 4v5l6-1 4 2v-3h6v4l5 1z" />
      <path d="M66-13q-3-4 1-21 3 9 1 21M103-14q-3-7 1-19 2 7 1 16M107-14q-1-6 1-13 3 8 1 13M111-12q-1-6 1-9 2 4 0 9M129-10q-3-8 0-15 3 7 1 15M158-7q-1-4 2-17 2 5 0 19" />
      <path d="M81-20l1-20h5l2 21M80-40l-1-2h11l-1 2M81-43v-4l3.5-3 4 3v4" />
      <path
        fill="#fff"
        d="M82-22l1-17h2v7l-1 1v7zM83-44v-2h3v2zM37-7v-3l4-2v5zm16-5v-3l4-1v4zm18-5v-4l3-1v3zm24 3v-3l6-1v4zm26 5v-5l3-1v5zm17-3v-4l4-2v5zm13 4v-6l4 1v6zM25-3l21-2 6-2 7 2-23 2zm31-6 8-2 14 1 11-2-25 4zm31 3 2-2h13l-6 2zm22-1h23l-11 1zm25 1h6l6 2-7-1zm24 2h18l-7 1zm-90 1 18-1 7 2z"
      />
    </g>
  );
}
export const Birds = ({ at }: { at: string }) => (
  <g transform={at}>
    <g className={s.gulls}>
      <path d="M-12-3q8-1 12 2Q5-7 16-7 7-6 1 1l-2.5.5Q-4-2-12-3m29 11q6-1 8 1 4-4 10-4-6 1-9 6l-2-.2q-2-2-7-2.8m21-11q4 0 6 1 3-2 8-2-4 1-7 3.5l-2 0z" />
    </g>
  </g>
);
export function Ferry({ at, still }: { at: string; still?: boolean }) {
  return (
    <g transform={at}>
      <g className={still ? undefined : s.keel}>
        <path
          stroke="#000"
          fill="none"
          strokeWidth="1.2"
          d="M8-23L46-71l46 35M48-70Q97-56 143-60T207-83l47 62M173-35l34-48M48-63l26 37m132-45-17 48"
        />
        <path d="M44-21l1-63h2l2 63zm-7-41 .5-2h19.5v1zm9-13-9-2-17 2 15-7 11-1zM205-24l1-74h2l1.5 74zm-9-45v-1.5h22l-.4 1zM207-94l7-2-7-2zM119-43l-4-42 17-1 6 43zM151-44v-23h3l1 25zm5-13v-3h4v-3h3v5zM108-49v-11h4v11zm-6-5h13v2h-13z" />
        <path fill="#fff" d="M118-74l14-1 1.5 10-14.5 1zM118-81h1l2 18h-1z" />
        <g className={s.smoke}>
          <path d="M121-88q-1-4-6-4l-18-1q-4 0-9-4l-14-3q12 1 23 2 9-2 13 1 18 2 18 9-4-4-14-5zM95-101l-20-3q16 0 24 2 19 1 21 5z" />
        </g>
        <path
          fill="#fff"
          stroke="#000"
          strokeWidth="1.8"
          d="M30-18l3-13 26-1v-13l30-1v-4h74v-9h27l1 15h18l1 12 17-1 3 15z"
        />
        <path d="M29-30l3-2 197-2 2 2-44 2zm27-13v-3h29v-5l76 .3v-8h-2v-2l34-.5v3h-2v12l20 1v2zm5 2h38v6H61zm44 0h67v6h-67zm72 0h29v6h-29zM34-28h37v8H34zm42 0h113v7H76zm118-1h32v7h-32z" />
        <path stroke="#fff" strokeWidth="1.8" strokeDasharray="2 6" d="M62-38h144M34-24h190M163-54h26" />
        <path stroke="#fff" strokeWidth="5.2" strokeDasharray="4.8 2.1" d="M166-54h22" />
        <path stroke="#fff" strokeWidth="1.3" d="M62-42h124M75-45h72M102-48l49 1M52-35l147 1" />
        <path
          fill="none"
          stroke="#000"
          strokeWidth="1.35"
          d="M15-22l14 1M11-27l21 3m196-1 21-5M226-28l20-5M239-32v8M179-61l-3-7m-13 1h21"
        />
        <path d="M2-24Q83-12 260-27l-10 9-9 14-32 3L30 1 14-6z" />
        <path fill="#fff" d="M12-20Q112-12 251-24l-4 3Q124-11 15-18zm10 10 32 7-18-1zm183 3 37-5-8 5z" />
        <path
          stroke="#fff"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray=".4 6"
          d="M50-11l64 2 87-4"
        />
      </g>
      <path d="M-14 0l32-3 48 2 100-2 24-1 58 1L268-6l-10 5 20 1-29 2-68-1-57 2L60 1 23 3zm3 6 37-2 15 1-13 2zm53 0 108-2-32 3zm110-1 77-2 25 1-42 3zm119-2 16-1-7 2zM25 10l60-2-20 3zm72 0 36-1 5 2zm50-1 66-1-12 2zm80 0 30-1-15 2z" />
    </g>
  );
}
export function Lemon({ at, leaf }: { at: string; leaf?: boolean }) {
  return (
    <g transform={at}>
      {leaf && <path d="M-10 2q-8-1-11-7 9 0 11 7zm1-1q-10-1-11-1 4 5 11 1" />}
      <path
        fill="#fff"
        stroke="#000"
        strokeWidth="1.55"
        d="M-13-1l3-.6C-7-9 3-10 9-4L13-3l.5 2-2 1C9 8-4 11-10 3l-3-1z"
      />
      <path d="M-10 0q5 6 12 4L0 6l5-1-1-1 6-4Q8 7 0 7q-8 1-10-7M-8-2l3-2-2 3zm4-3 1-1 2 1zm9 2h2L6-2zm3-1 2 1-2 1z" />
    </g>
  );
}
export const Bollard = ({ at }: { at?: string }) => (
  <g transform={at}>
    <path d="M-20 2l3-6 7-3q2-14-1-21l-6-2-1-9q19-5 35 0l-1 8-5 2q-4 13-1 21l7 4 1 6z" />
    <path fill="#fff" d="M-16-38q14-2 29 0l-20 3-8-1zM-7-28h3l-2 16zm1 19-1 5 16 1-21 1z" />
  </g>
);
/** Somebody in a long coat and a cap, seen a little from the side. `at` puts the soles of their shoes there. */
export function Someone({
  at,
  cap,
  hat,
  flip,
  hold,
}: {
  at: string;
  cap?: boolean;
  hat?: boolean;
  flip?: boolean;
  hold?: React.ReactNode;
}) {
  return (
    <g transform={at}>
      <g transform={flip ? 'scale(-1 1)' : undefined}>
        <path d="M-11-3l2-38-7-3 5-30q1-13 7-17l6-3 8 1q7 3 9 12l7 33-7 3 2 42h9l3 3H8L5-38 2-1v1h-15z" />
        <path d="M-6-95q-4-5-3-12 2-9 11-9 9 1 9 10l3 5-3 1v5q-1 3-7 2l-1 4-8 1z" />
        {cap && <path d="M-10-108q0-13 12-13 11 1 10 9l10 3-1 2-11-1-20 1z" />}
        {hat && <path d="M-18-109l9-2 1-12q9-4 17 0l1 11 9 3-9 2-19 0z" />}
        <path
          fill="#fff"
          d="M1-104l5-1 1 3-5 1zM8-100l-6 5 5-1zM-7-86l7-5 6 4-5 2-3-2zM-9-74l3-6-1 34-4 3zm9 6 1 26-2-20zm10-9 5 29-3 2zM-3-38l2 33-4 2zm11 2 3 31-4-30zM3-58l1 4-3-1zm0 11 1 4-3-1z"
        />
        {hold}
      </g>
    </g>
  );
}

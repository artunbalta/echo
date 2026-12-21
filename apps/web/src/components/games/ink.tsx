/**
 * What the games are drawn with (C138): black ink on white, hairlines, the site's type. Nothing moves that is not the
 * game. Every game's picture is 480 by 300; the page and the sheet of all of them scale it.
 */
import type { ReactNode } from 'react';
import type { Lang } from '@/lib/say';
import type { Ask } from './core';
import s from './Games.module.css';

export const W = 480;
export const H = 300;

/** What a game's picture is given. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface ViewProps<S = any> {
  st: S;
  /** The question now; null when the game is over. */
  ask: Ask | null;
  /** Whether an answer can be given now. */
  live: boolean;
  /**
   * Give answer `i` to the question now. `on`, the state the picture was drawn from, for a picture whose answers are
   * places in a list that changes as it is answered (the boxes still covered): a tap made on a picture that has since
   * been answered is let go, where it would otherwise land on another place in the new list.
   */
  give(i: number, on?: unknown): void;
  lang: Lang;
  /** Drawn small on the sheet of all games: nothing to press, nothing moving. */
  thumb?: boolean;
}

/** The picture's own frame. `label` is what a screen reader says it is. */
export function Stage({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={s.stage} role="img" aria-label={label}>
      {children}
    </svg>
  );
}

export type Mark = 'none' | 'hat' | 'cap' | 'bun' | 'scarf';

/** Somebody, as the village's silhouettes are: a head and a body, solid; a mark to tell neighbours apart. */
export function Figure({
  x,
  y,
  k = 1,
  flip = false,
  mark = 'none',
  hollow = false,
}: {
  x: number;
  y: number;
  k?: number;
  flip?: boolean;
  mark?: Mark;
  /** Drawn in outline: somebody not here now. */
  hollow?: boolean;
}) {
  const c = hollow ? s.paper : s.ink;
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -k : k} ${k})`}>
      <circle cx="0" cy="-47" r="11" className={c} />
      <path d="M-16 -31 Q0 -37 16 -31 L20 0 L-20 0 Z" className={c} />
      {mark === 'hat' ? <path d="M-17 -54 L17 -54 M-9 -54 L-8 -66 L8 -66 L9 -54" className={s.line} /> : null}
      {mark === 'cap' ? <path d="M-11 -52 Q0 -66 11 -52 L20 -51" className={s.line} /> : null}
      {mark === 'bun' ? <circle cx="0" cy="-62" r="5" className={c} /> : null}
      {mark === 'scarf' ? (
        <path d="M-12 -33 L12 -33 L10 -22" className={hollow ? s.line : s.whiteLine} />
      ) : null}
    </g>
  );
}

export const Coin = ({ x, y, r = 9, on = true }: { x: number; y: number; r?: number; on?: boolean }) => (
  <circle cx={x} cy={y} r={r} className={on ? s.ink : s.paper} />
);

/** A row of coins, centred on `x`. */
export const Coins = ({
  x,
  y,
  n,
  on = true,
  gap = 22,
  r = 9,
}: {
  x: number;
  y: number;
  n: number;
  on?: boolean;
  gap?: number;
  r?: number;
}) => (
  <g>
    {Array.from({ length: n }, (_, i) => (
      <Coin key={i} x={x + (i - (n - 1) / 2) * gap} y={y} on={on} r={r} />
    ))}
  </g>
);

export const Num = ({
  x,
  y,
  size = 28,
  children,
  white = false,
  anchor = 'middle',
}: {
  x: number;
  y: number;
  size?: number;
  children: ReactNode;
  white?: boolean;
  anchor?: 'start' | 'middle' | 'end';
}) => (
  <text
    x={x}
    y={y}
    fontSize={size}
    textAnchor={anchor}
    dominantBaseline="central"
    className={white ? s.white : s.num}
  >
    {children}
  </text>
);

/** A clock that fills over `ms`, from the moment it is drawn anew (`k`); `from` ms of it gone already. */
export const Ring = ({
  x,
  y,
  r,
  ms,
  k,
  from = 0,
}: {
  x: number;
  y: number;
  r: number;
  ms: number;
  k: string | number;
  from?: number;
}) => (
  <g key={k}>
    <circle cx={x} cy={y} r={r} className={s.hair} />
    <circle
      cx={x}
      cy={y}
      r={r}
      className={s.fill}
      pathLength={100}
      style={{
        animationDuration: `${ms}ms`,
        animationDelay: from > 0 ? `-${Math.min(from, ms)}ms` : undefined,
      }}
      transform={`rotate(-90 ${x} ${y})`}
    />
  </g>
);

/** A fish, nose to the left and tail to the right; `k` its size. */
export const Fish = ({ x, y, k = 1, on = true }: { x: number; y: number; k?: number; on?: boolean }) => (
  <path
    transform={`translate(${x} ${y}) scale(${k})`}
    d="M-14 0 Q-4 -9 8 -3 L15 -8 L13 0 L15 8 L8 3 Q-4 9 -14 0 Z"
    className={on ? s.ink : s.paper}
  />
);

/** A tap target over part of the picture: what the board's answers are given by. */
export function Hit({
  x,
  y,
  w,
  h,
  on,
  label,
  r = 0,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  on?: () => void;
  label: string;
  r?: number;
}) {
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={r}
      className={on ? s.hit : s.none}
      role={on ? 'button' : undefined}
      aria-label={label}
      tabIndex={on ? 0 : -1}
      onPointerDown={
        on
          ? (e) => {
              if (!e.isPrimary) return;
              e.preventDefault();
              on();
            }
          : undefined
      }
      onKeyDown={
        on
          ? (e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              on();
            }
          : undefined
      }
    />
  );
}

/** Words in the picture, small. */
export const Small = ({
  x,
  y,
  children,
  anchor = 'middle',
}: {
  x: number;
  y: number;
  children: ReactNode;
  anchor?: 'start' | 'middle' | 'end';
}) => (
  <text x={x} y={y} fontSize={14} textAnchor={anchor} dominantBaseline="central" className={s.small}>
    {children}
  </text>
);

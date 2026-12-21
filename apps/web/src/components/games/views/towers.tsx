'use client';

/**
 * Towers, drawn (C138): the picture to make, small, at the top, with its pegs above the big ones; the balls as they
 * stand, large, below. Tap a peg (or 1, 2, 3) and its top ball rises above it; tap a peg with room and it goes there.
 * The balls glide as the hand would move them; nothing else moves. The moves made and the fewest there are sit at the
 * top left, in two short lines, and a problem done shows what it paid beside the picture.
 */
import { useEffect, useId } from 'react';
import { sayIn } from '@/lib/say';
import { Hit, Num, Stage, type ViewProps } from '../ink';
import { ROOM, BEST, SOLVED, open, type Ball, type Pegs, type State } from '../rules/towers';
import s from '../Games.module.css';

/** The big pegs: where they stand, the board they stand on, a ball's size and the rise from one ball to the next. */
const X = [140, 240, 340] as const;
const BASE = 280;
const R = 19;
const STEP = 40;
/** Where a lifted ball is held: above its peg, clear of the tallest. */
const UP = 124;
/** The small picture's pegs, board, balls and rise. */
const GX = [196, 240, 284] as const;
const GBASE = 84;
const GR = 10.5;
const GSTEP = 22;

/** A ball, by its look: solid, white with a ring, striped. `clip` is a circle of its size. */
function Look({ ball, r, clip }: { ball: Ball; r: number; clip: string }) {
  if (ball === 0) return <circle r={r} className={s.ink} />;
  if (ball === 1)
    return (
      <g>
        <circle r={r} className={s.paper} />
        <circle r={r * 0.5} className={s.line} />
      </g>
    );
  const gap = r > 12 ? 7 : 4.6;
  return (
    <g>
      <circle r={r} className={s.paper} />
      <g clipPath={`url(#${clip})`}>
        {Array.from({ length: 9 }, (_, k) => {
          const d = (k - 4) * gap;
          return <line key={k} x1={d - r} y1={-r - 2} x2={d + r} y2={r + 2} className={s.thin} />;
        })}
      </g>
      <circle r={r} className={s.thin} />
    </g>
  );
}

/** The pegs and their board, at `x`, standing on `base`, a ball's rise `step` apart: thin rods on a heavier board. */
function Board({
  x,
  base,
  step,
  small,
}: {
  x: readonly number[];
  base: number;
  step: number;
  small?: boolean;
}) {
  const mid = (x[0]! + x[2]!) / 2,
    w = x[2]! - x[0]! + (small ? 48 : 130);
  return (
    <g>
      {x.map((px, j) => (
        <line
          key={j}
          x1={px}
          y1={base}
          x2={px}
          y2={base - step * ROOM[j]! - (small ? 5 : 10)}
          className={small ? s.thin : s.line}
        />
      ))}
      {small ? (
        <line x1={mid - w / 2} y1={base} x2={mid + w / 2} y2={base} className={s.line} />
      ) : (
        <rect x={mid - w / 2} y={base} width={w} height={6} className={s.ink} />
      )}
    </g>
  );
}

/** Where each ball is: on its peg, or in the hand above the peg it came from. */
function places(pegs: Pegs, held: State['held']): Map<Ball, readonly [number, number]> {
  const at = new Map<Ball, readonly [number, number]>();
  pegs.forEach((peg, j) => peg.forEach((b, h) => at.set(b, [X[j]!, BASE - R - 1 - STEP * h])));
  if (held) at.set(held.ball, [X[held.peg]!, UP]);
  return at;
}

export default function TowersView({ st, live, give, lang, thumb }: ViewProps<State>) {
  const t = sayIn(lang),
    id = useId().replace(/:/g, '');
  const at = places(st.pegs, st.held),
    playing = live && st.phase === 'play',
    over = st.phase !== 'play';
  const last = st.done[st.done.length - 1];
  const paid = st.phase === 'solved' && last ? (last.moves === last.least ? BEST : SOLVED) : 0;
  /** Whether a tap on peg `j` does something now: lift, put, or put back where the ball came from. */
  const can = (j: number) => open(st, j) || st.held?.peg === j;
  // the key of the peg a ball was lifted from puts it back: no move, so not among the answers on offer
  useEffect(() => {
    if (thumb || !playing || !st.held) return;
    const back = String(st.held.peg + 1),
      peg = st.held.peg;
    const down = (e: KeyboardEvent) => {
      if (e.key !== back || e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select, a, button')) return;
      e.preventDefault();
      give(peg);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  });
  return (
    <Stage
      label={t(
        'Three pegs with three balls, and above them a small picture of how they should stand',
        'Üç top dizili üç çubuk; üstte, topların nasıl durması gerektiğini gösteren küçük bir resim',
      )}
    >
      <defs>
        <clipPath id={`${id}b`}>
          <circle r={R} />
        </clipPath>
        <clipPath id={`${id}s`}>
          <circle r={GR} />
        </clipPath>
      </defs>
      {/* the picture to make */}
      <rect
        x={162}
        y={5}
        width={156}
        height={92}
        rx={6}
        className={st.phase === 'solved' ? s.thin : s.hair}
      />
      <Board x={GX} base={GBASE} step={GSTEP} small />
      {st.goal.map((peg, j) =>
        peg.map((b, h) => (
          <g key={`${j}-${h}`} transform={`translate(${GX[j]} ${GBASE - GR - 1 - GSTEP * h})`}>
            <Look ball={b} r={GR} clip={`${id}s`} />
          </g>
        )),
      )}
      {/* the moves made and the fewest there are, in two short lines that a phone can read */}
      {thumb ? null : (
        <g>
          <text x={16} y={26} fontSize={18} dominantBaseline="central" className={s.small}>
            {t('moves', 'hamle')} {st.moves}
          </text>
          <text x={16} y={50} fontSize={18} dominantBaseline="central" className={s.small}>
            {t('fewest', 'en az')} {st.least}
          </text>
        </g>
      )}
      {over ? (
        <Num x={360} y={50} size={26}>
          +{paid}
        </Num>
      ) : null}
      {/* the balls as they stand */}
      <Board x={X} base={BASE} step={STEP} />
      {([0, 1, 2] as const).map((b) => {
        const [x, y] = at.get(b) ?? [X[0], UP];
        return (
          <g key={b} className={s.grow} style={{ transform: `translate(${x}px, ${y}px)` }}>
            <Look ball={b} r={R} clip={`${id}b`} />
          </g>
        );
      })}
      {thumb
        ? null
        : X.map((px, j) => (
            <Hit
              key={j}
              x={j === 0 ? 0 : px - 50}
              y={96}
              w={j === 1 ? 100 : 190}
              h={204}
              label={t(`Peg ${j + 1}`, `${j + 1}. çubuk`)}
              on={playing && can(j) ? () => give(j) : undefined}
            />
          ))}
    </Stage>
  );
}

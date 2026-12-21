'use client';

/**
 * Lanterns, drawn (C138): nine lanterns where Corsi's blocks stand, unlit in outline. One lit is black with its rays;
 * a lantern tapped lights for a moment, as a block does under the finger. Below them, a line of dots as long as the
 * row: it fills as the row is shown, empties when it is your turn, and fills again as you tap. A wrong tap is crossed,
 * there and in the dots; a row held gets a tick.
 */
import { useEffect, useState } from 'react';
import { sayIn } from '@/lib/say';
import { Hit, Stage, type ViewProps } from '../ink';
import { AT, rowOf, type State } from '../rules/lanterns';
import s from '../Games.module.css';

/** How long a tapped lantern stays lit. */
const FLASH_MS = 300;
/** The line of dots: where it runs, and how far apart. */
const DOTS_Y = 284;
const GAP = 22;

/**
 * A lit lantern's eight rays, written out: worked out with sines here, the server and the page could write the last
 * digit differently, and the picture would not hydrate.
 */
const RAYS = [
  'M22.2 6.9 L31.4 10.8',
  'M9.2 21 L13 30.3',
  'M-9.2 21 L-13 30.3',
  'M-22.2 6.9 L-31.4 10.8',
  'M-22.2 -12.9 L-31.4 -16.8',
  'M-9.2 -27 L-13 -36.3',
  'M9.2 -27 L13 -36.3',
  'M22.2 -12.9 L31.4 -16.8',
] as const;

/** A lantern at `x`, `y`: a handle, a cap, the glass, a foot; the glass black and rays round it when lit. */
function Lantern({ x, y, lit, crossed }: { x: number; y: number; lit: boolean; crossed: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {lit ? RAYS.map((d, k) => <path key={k} d={d} className={s.line} />) : null}
      <path d="M-8 -19 Q0 -33 8 -19" className={s.thin} />
      <path d="M-11 -14 L-6 -20 H6 L11 -14 Z" className={s.ink} />
      <ellipse cx={0} cy={-2} rx={12} ry={13} className={lit ? s.ink : s.paper} />
      <rect x={-13} y={11} width={26} height={6} rx={2} className={s.ink} />
      {crossed ? <path d="M-22 -26 L22 18 M22 -26 L-22 18" className={s.line} /> : null}
    </g>
  );
}

export default function LanternsView({ st, live, give, lang, thumb }: ViewProps<State>) {
  const t = sayIn(lang);
  const row = rowOf(st),
    n = st.taps.length,
    last = st.taps[n - 1];
  // a lantern tapped lights for a moment
  const [flash, setFlash] = useState<number | null>(null);
  useEffect(() => {
    if (thumb || last === undefined || st.phase === 'wrong') {
      setFlash(null);
      return;
    }
    setFlash(last);
    const clock = setTimeout(() => setFlash(null), FLASH_MS);
    return () => clearTimeout(clock);
  }, [n, last, st.done.length, st.phase, thumb]);

  const showing = st.phase === 'show' && st.on ? row[st.j] : undefined;
  const tapping = live && st.phase === 'tap';
  // the line of dots: filled as far as the row has been shown, or tapped
  const filled =
    st.phase === 'show'
      ? st.j + 1
      : st.phase === 'tap' || st.phase === 'wrong'
        ? n
        : st.phase === 'right'
          ? row.length
          : 0;
  const x0 = 240 - ((row.length - 1) * GAP) / 2;
  return (
    <Stage
      label={t(
        'Nine lanterns; a row of them lights up, one at a time',
        'Dokuz fener; bir sırası tek tek yanıyor',
      )}
    >
      {AT.map(([x, y], k) => (
        <Lantern
          key={k}
          x={x}
          y={y}
          lit={showing === k || flash === k}
          crossed={st.phase === 'wrong' && last === k}
        />
      ))}
      {st.phase === 'over' && !thumb
        ? null
        : row.map((_, k) => {
            const cx = x0 + k * GAP;
            if (st.phase === 'wrong' && k === n - 1)
              return (
                <path
                  key={k}
                  d={`M${cx - 5} ${DOTS_Y - 5} L${cx + 5} ${DOTS_Y + 5} M${cx + 5} ${DOTS_Y - 5} L${cx - 5} ${DOTS_Y + 5}`}
                  className={s.line}
                />
              );
            return <circle key={k} cx={cx} cy={DOTS_Y} r={6} className={k < filled ? s.ink : s.paper} />;
          })}
      {st.phase === 'right' ? (
        <path d={`M${x0 + row.length * GAP + 2} ${DOTS_Y} l5 5 l10 -11`} className={s.line} />
      ) : null}
      {thumb
        ? null
        : AT.map(([x, y], k) => (
            <Hit
              key={k}
              x={x - 35}
              y={y - 41}
              w={70}
              h={70}
              r={35}
              label={t(`Lantern ${k + 1}`, `${k + 1}. fener`)}
              on={tapping ? () => give(k) : undefined}
            />
          ))}
    </Stage>
  );
}

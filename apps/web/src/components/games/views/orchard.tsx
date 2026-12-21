'use client';

/**
 * The orchard, drawn (C138): the basket at the left with the apples on offer now heaped on its rim, a cut apple where
 * the amount is not whole, and everything picked so far written big on it; the tree at the right with its ten apples,
 * unripe, and the wait under it. Choose the tree and the tree is the clock: the ring round its crown fills over the
 * wait while each apple fills, and then they fly to the basket. Take the apples now and they drop into it at once.
 */
import type { ReactNode } from 'react';
import { sayIn } from '@/lib/say';
import { Stage, type ViewProps } from '../ink';
import { LATER, Q, apples, offerOf, type State } from '../rules/orchard';
import s from '../Games.module.css';

const GROUND = 272;
/** The tree's crown, and where its ten apples hang: three, four and three. */
const CROWN = { x: 372, y: 116, r: 80 } as const;
const HANG = [
  [340, 78],
  [372, 70],
  [404, 78],
  [323, 112],
  [356, 108],
  [389, 108],
  [422, 112],
  [340, 146],
  [372, 152],
  [404, 146],
] as const;
/** The basket: its middle and its rim; and where the i-th apple going into it lands, behind its front, a handful. */
const BX = 120,
  RIM = 198;
const into = (i: number) => [BX + ((i % 5) - 2) * 14, 232 + Math.floor(i / 5) * 12] as const;

/** Where the k-th apple of a heap of `n` lies on the rim: rows of four, three, two and one, each row in the middle. */
function heap(n: number): (readonly [number, number])[] {
  const out: (readonly [number, number])[] = [];
  for (let row = 0, left = n; left > 0 && row < 4; row++) {
    const m = Math.min(4 - row, left);
    for (let i = 0; i < m; i++) out.push([BX + (i - (m - 1) / 2) * 24, RIM - 18 - row * 21]);
    left -= m;
  }
  return out;
}

/** A part of an apple, in quarters, cut from the top round the right. */
function wedge(part: number, r = 10) {
  const a = (part / Q) * 2 * Math.PI,
    x = r * Math.sin(a),
    y = -r * Math.cos(a);
  return `M0 0 L0 ${-r} A${r} ${r} 0 ${part > 2 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`;
}

/** An apple: whole and ripe, unripe (an outline), filling as the tree ripens it over `ms`, or a part of one. */
function Apple({
  look,
  part = Q,
  ms = 0,
}: {
  look: 'ripe' | 'unripe' | 'ripening';
  part?: number;
  ms?: number;
}) {
  return (
    <g>
      {part < Q ? (
        <>
          <circle r={10} className={s.hair} />
          <path d={wedge(part)} className={s.ink} />
        </>
      ) : look === 'ripe' ? (
        <circle r={10} className={s.ink} />
      ) : (
        <circle r={10} className={s.paper} />
      )}
      {look === 'ripening' ? (
        <circle
          r={5}
          className={s.fill}
          pathLength={100}
          transform="rotate(-90)"
          style={{ strokeWidth: 10, animationDuration: `${ms}ms`, display: 'inline' }}
        />
      ) : null}
      <path d="M0 -10 Q0.5 -15 4 -17" className={s.thin} />
    </g>
  );
}

/**
 * The tree's clock: the crown's edge fills over the wait. Drawn here rather than with `Ring`, and kept shown whatever
 * else the stylesheet calls `fill`: the sheet of all games has a `.fill` of its own, which hides what it is put on.
 */
const Clock = ({ ms }: { ms: number }) => (
  <g>
    <circle cx={CROWN.x} cy={CROWN.y} r={CROWN.r} className={s.hair} />
    <circle
      cx={CROWN.x}
      cy={CROWN.y}
      r={CROWN.r}
      className={s.fill}
      pathLength={100}
      style={{ animationDuration: `${ms}ms`, display: 'inline' }}
      transform={`rotate(-90 ${CROWN.x} ${CROWN.y})`}
    />
  </g>
);

/** Somewhere an apple is drawn, moved there smoothly when it moves (to the basket). */
const At = ({ x, y, children }: { x: number; y: number; children: ReactNode }) => (
  <g className={s.fly} style={{ transform: `translate(${x}px, ${y}px)` }}>
    {children}
  </g>
);

export default function OrchardView({ st, lang, thumb }: ViewProps<State>) {
  const t = sayIn(lang);
  const k = Math.min(st.k, st.delays.length - 1),
    delay = st.delays[k]!,
    over = st.k >= st.delays.length;
  // the amount on offer: while choosing, what is offered; after, what was taken (it is on its way to the basket)
  const choice = st.choices[k],
    offer = st.phase === 'choose' && !over ? offerOf(st) : (choice?.offer ?? 0);
  const took = st.phase === 'took',
    tree = choice?.waited && st.phase !== 'choose' ? st.phase : null;
  const pile = (st.phase === 'choose' && !over) || took ? heap(Math.ceil(offer / Q)) : [];
  const whole = Math.floor(offer / Q);

  return (
    <Stage
      label={t(
        'A basket with the apples on offer now, and a tree with ten apples that come after a wait',
        'Şimdi alınabilecek elmalarla bir sepet ve bir beklemeden sonra gelecek on elmalı bir ağaç',
      )}
    >
      <line x1={18} y1={GROUND} x2={462} y2={GROUND} className={s.thin} />

      {/* the tree: its trunk, its crown, and the wait; while it is waited, the crown is the clock */}
      <path
        d={`M${CROWN.x - 10} ${GROUND} L${CROWN.x - 5} ${CROWN.y + CROWN.r - 6} L${CROWN.x + 5} ${CROWN.y + CROWN.r - 6} L${CROWN.x + 10} ${GROUND} Z`}
        className={s.ink}
      />
      <circle cx={CROWN.x} cy={CROWN.y} r={CROWN.r} className={s.paper} />
      {tree === 'wait' && !thumb ? <Clock key={`w${st.k}`} ms={delay * 1000} /> : null}
      {over ? null : (
        <text
          x={CROWN.x + 56}
          y={236}
          fontSize={28}
          textAnchor="middle"
          dominantBaseline="central"
          className={s.num}
        >
          {t(`${delay} s`, `${delay} sn`)}
        </text>
      )}
      {HANG.map(([x, y], i) => {
        const gone = tree === 'picked',
          [ix, iy] = into(i);
        return (
          <At key={`t${st.k}-${i}`} x={gone ? ix : x} y={gone ? iy : y}>
            <Apple
              look={tree === 'wait' && !thumb ? 'ripening' : gone ? 'ripe' : 'unripe'}
              ms={delay * 1000}
            />
          </At>
        );
      })}

      {/* the apples on offer now, on the basket's rim: taken, they drop into it */}
      {pile.map(([x, y], i) => (
        <At key={`h${st.k}-${i}`} x={took ? into(i)[0] : x} y={took ? into(i)[1] : y}>
          <Apple look="ripe" part={i < whole ? Q : offer % Q} />
        </At>
      ))}
      {st.phase === 'choose' && !over ? (
        <text
          x={BX}
          y={(pile[pile.length - 1]?.[1] ?? RIM) - 38}
          fontSize={30}
          textAnchor="middle"
          dominantBaseline="central"
          className={s.num}
        >
          {apples(offer)}
        </text>
      ) : null}
      {took || tree === 'picked' ? (
        <text x={BX} y={120} fontSize={26} textAnchor="middle" dominantBaseline="central" className={s.num}>
          +{took ? apples(offer) : LATER}
        </text>
      ) : null}

      {/* the basket, in front of what drops into it, and all that has been picked */}
      <path
        d={`M${BX - 70} ${RIM} L${BX + 70} ${RIM} L${BX + 56} ${GROUND - 2} L${BX - 56} ${GROUND - 2} Z`}
        className={s.paper}
      />
      <line x1={BX - 76} y1={RIM} x2={BX + 76} y2={RIM} className={s.line} />
      <text x={BX} y={235} fontSize={38} textAnchor="middle" dominantBaseline="central" className={s.num}>
        {apples(st.basket)}
      </text>
    </Stage>
  );
}

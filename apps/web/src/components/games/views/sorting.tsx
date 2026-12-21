'use client';

/**
 * Sorting, drawn (C138): the four key cards across the top, the card to sort below them. Tap a key card (or 1 to 4)
 * and the card goes under it, with "Right" or "Wrong" on it for a moment; then the next card. Fills stand for the
 * test's colours: solid black, striped, white, dotted. Nothing else is said, and nothing says which rule is on.
 */
import { useId } from 'react';
import { sayIn } from '@/lib/say';
import { Hit, Stage, type ViewProps } from '../ink';
import { CARDS, KEYS, RULES, type Card, type State } from '../rules/sorting';
import s from '../Games.module.css';

/** A card's size; where the key cards stand; where a card waits to be sorted, and where it goes when it is. */
const W = 78;
const H = 100;
const KX = [90, 190, 290, 390] as const;
const KY = 66;
const HOME = [240, 232] as const;
const UNDER = 182;

/** The shapes, each about 30 across, centred: triangle, star, cross, circle. */
const SHAPES: readonly string[] = [
  'M0 -14.5 L14.5 11 L-14.5 11 Z',
  // the star, written out (worked out with sines, the server and the page could differ in the last digit)
  'M0.00 -14.80 L4.00 -4.30 L15.22 -3.74 L6.47 3.30 L9.40 14.14 L0.00 8.00 L-9.40 14.14 L-6.47 3.30 L-15.22 -3.74 L-4.00 -4.30 Z',
  'M-5.4 -14.4 H5.4 V-5.4 H14.4 V5.4 H5.4 V14.4 H-5.4 V5.4 H-14.4 V-5.4 H-5.4 Z',
  'M-13.8 0 A13.8 13.8 0 1 0 13.8 0 A13.8 13.8 0 1 0 -13.8 0 Z',
];
/** Where the shapes sit on a card of one, two, three and four. */
const SPOTS: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 0]],
  [
    [-14, -18],
    [14, 18],
  ],
  [
    [-17, -29],
    [0, 0],
    [17, 29],
  ],
  [
    [-17, -20],
    [17, -20],
    [-17, 20],
    [17, 20],
  ],
];

/** Stripes and dots, cut to a shape by its clip. */
const STRIPES = Array.from({ length: 9 }, (_, k) => (
  <line key={k} x1={(k - 4) * 6.5 - 18} y1={-18} x2={(k - 4) * 6.5 + 18} y2={18} className={s.thin} />
));
const DOTS = Array.from({ length: 49 }, (_, k) => {
  const row = Math.floor(k / 7),
    col = k % 7;
  return (
    <circle
      key={k}
      cx={(col - 3) * 5.6 + (row % 2) * 2.8 - 1.4}
      cy={(row - 3) * 5.4}
      r={1.7}
      className={s.num}
    />
  );
});

function Shape({ shape, fill, id }: { shape: number; fill: number; id: string }) {
  const d = SHAPES[shape]!;
  if (fill === 0) return <path d={d} className={s.ink} />;
  if (fill === 2) return <path d={d} className={s.paper} />;
  return (
    <g>
      <path d={d} className={s.paper} />
      <g clipPath={`url(#${id}c${shape})`}>{fill === 1 ? STRIPES : DOTS}</g>
      <path d={d} className={s.thin} />
    </g>
  );
}

/** A card, centred on 0, 0. */
function Face({ card, id }: { card: Card; id: string }) {
  return (
    <g>
      <rect x={-W / 2} y={-H / 2} width={W} height={H} rx={7} className={s.paper} />
      {SPOTS[card.n - 1]!.map(([x, y], k) => (
        <g key={k} transform={`translate(${x} ${y})`}>
          <Shape shape={card.shape} fill={card.fill} id={id} />
        </g>
      ))}
    </g>
  );
}

export default function SortingView({ st, live, give, lang, thumb }: ViewProps<State>) {
  const t = sayIn(lang),
    id = useId().replace(/:/g, '');
  // at the end no card waits: the last one stays where it was put
  const over = st.phase === 'sort' && (st.i >= CARDS || st.rule >= RULES.length),
    last = over ? st.sorts[st.sorts.length - 1] : undefined,
    card = over ? last?.card : st.deck[st.i],
    shown = st.phase === 'shown' ? st.sorts[st.sorts.length - 1] : undefined,
    sorting = live && st.phase === 'sort' && !over;
  const put = shown ?? last;
  const [x, y] = put ? [KX[put.key]!, UNDER] : HOME;
  return (
    <Stage
      label={t(
        'Four cards across the top, and a card to put with one of them',
        'Üstte yan yana dört kart, altta onlardan birinin yanına konacak bir kart',
      )}
    >
      <defs>
        {SHAPES.map((d, k) => (
          <clipPath key={k} id={`${id}c${k}`}>
            <path d={d} />
          </clipPath>
        ))}
      </defs>
      {KEYS.map((k, j) => (
        <g key={j} transform={`translate(${KX[j]} ${KY})`}>
          <Face card={k} id={id} />
        </g>
      ))}
      {card ? (
        <g key={last ? st.i - 1 : st.i} className={s.grow} style={{ transform: `translate(${x}px, ${y}px)` }}>
          <Face card={card} id={id} />
          {shown ? (
            <g>
              <rect
                x={-36}
                y={H / 2 - 14}
                width={72}
                height={28}
                rx={14}
                className={shown.right ? s.ink : s.paper}
              />
              <text
                x={0}
                y={H / 2}
                fontSize={17}
                textAnchor="middle"
                dominantBaseline="central"
                className={shown.right ? s.white : s.num}
              >
                {shown.right ? t('Right', 'Doğru') : t('Wrong', 'Yanlış')}
              </text>
            </g>
          ) : null}
        </g>
      ) : null}
      {thumb
        ? null
        : KX.map((kx, j) => (
            <Hit
              key={j}
              x={kx - 50}
              y={0}
              w={100}
              h={172}
              label={t(`Put it with card ${j + 1}`, `${j + 1}. kartın yanına koy`)}
              on={sorting ? () => give(j) : undefined}
            />
          ))}
    </Stage>
  );
}

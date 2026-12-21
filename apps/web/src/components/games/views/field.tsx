'use client';

/**
 * The common field, drawn (C138): the three neighbours stand along the far side of the field, told apart by what they
 * wear, each with their seeds so far written beside them; you stand on the near side, your ten seeds at your left and
 * your seeds so far at your right. What each puts in walks into the field in front of them, at the same moment for all; last season's
 * stays in grey while you choose, so you can see what the others did. When the field is in, each one's season, what
 * they kept and their quarter of the harvest, stands beside their seeds. A fine flies from whoever gives it.
 */
import { sayIn } from '@/lib/say';
import { Figure, Stage, type ViewProps } from '../ink';
import {
  COST,
  FINES_FROM,
  GROWS,
  MARKS,
  SEASONS,
  SEEDS,
  TAKES,
  said,
  seeds,
  type State,
} from '../rules/field';
import s from '../Games.module.css';

/** Where each one stands: you first (the near side), then the hat, the cap, the bun along the far side. */
const X = [240, 96, 240, 384] as const;
const FEET = [298, 86, 86, 86] as const;
/** The field, and where each one's seeds lie in it. */
const FIELD = { x: 24, y: 100, w: 432, h: 106 };
const PLOT_Y = [184, 125, 125, 125] as const;
/** Your hand and your seeds so far. */
const HAND_X = 128;
const HAND_Y = 272;
const MINE_X = 286;
const MINE_Y = 272;
/** Where a neighbour's seeds so far and season are written, beside them. */
const SIDE = 30;

type At = readonly [x: number, y: number, k: number];

/** Seed `i` of `n` in one's plot in the field: rows of five. */
function plot(who: number, i: number, n: number): At {
  const r = Math.floor(i / 5),
    inRow = Math.min(5, n - r * 5);
  return [X[who] + (i - r * 5 - (inRow - 1) / 2) * 11, PLOT_Y[who] - (n > 5 ? 5.5 : 0) + r * 11, 1];
}
/** Your seed `i` in your hand. */
const hand = (i: number): At => [HAND_X + (i - (SEEDS - 1) / 2) * 13, HAND_Y, 1];
/** A neighbour's seeds start in their hands, too small to see: nobody sees what the others put in until it is in. */
const held = (who: number): At => [X[who], FEET[who] - 22, 0];

const Seed = ({ at, gray = false }: { at: At; gray?: boolean }) => (
  <g className={s.fly} transform={`translate(${at[0]} ${at[1]}) scale(${at[2]})`}>
    <circle r={gray ? 4 : 4.5} className={gray ? s.gray : s.ink} />
  </g>
);

/** Where somebody's seeds so far are written, and the line under them. */
const total = (who: number): readonly [x: number, y: number, size: number] =>
  who === 0 ? [MINE_X, MINE_Y, 30] : [X[who] + SIDE, 44, 17];
const under = (who: number): readonly [x: number, y: number] =>
  who === 0 ? [MINE_X + 2, MINE_Y - 30] : [X[who] + SIDE, 66];
/** Where a fine lands on somebody: before them, the second a little further. */
const struck = (who: number, k: number): At =>
  who === 0 ? [MINE_X + 112 + k * 30, MINE_Y - 4, 1] : [X[who] - 44 - k * 30, 50, 1];

export default function FieldView({ st, lang }: ViewProps<State>) {
  const t = sayIn(lang),
    tr = lang === 'tr';
  const n = (x: number) => said(x, tr);
  // once it is over, the last season stays as it ended, and no new seeds are handed out
  const over = st.t >= SEASONS,
    season = st.seasons[st.t],
    last = st.phase === 'put' ? st.seasons[st.t - 1] : undefined,
    sown = st.phase !== 'put' && !!season,
    harvested = sown && st.phase !== 'sown',
    all = season ? season.put.reduce((a, b) => a + b, 0) : 0;
  const people = [0, 1, 2, 3] as const;

  return (
    <Stage
      label={t(
        'Three neighbours and you round a common field',
        'Ortak bir tarlanın çevresinde üç komşu ve sen',
      )}
    >
      {/* the field, ploughed */}
      <rect x={FIELD.x} y={FIELD.y} width={FIELD.w} height={FIELD.h} rx={6} className={s.paper} />
      {Array.from({ length: 8 }, (_, k) => (
        <line
          key={k}
          x1={FIELD.x + 12}
          x2={FIELD.x + FIELD.w - 12}
          y1={FIELD.y + 11 + k * 12}
          y2={FIELD.y + 11 + k * 12}
          className={s.hair}
        />
      ))}
      {/* the field's one rule, and once it has given, what it gave each */}
      <text
        x={FIELD.x + FIELD.w - 10}
        y={FIELD.y + FIELD.h + 16}
        fontSize={15}
        textAnchor="end"
        className={s.small}
      >
        {harvested ? `${all} × ${n(GROWS)} ÷ 4 = ${n((GROWS * all) / 4)}` : `× ${n(GROWS)} ÷ 4`}
      </text>

      {/* last season's seeds, in grey, while this season's are chosen; at the end, as they were */}
      {last
        ? people.map((who) => (
            <g key={`last${who}`}>
              {Array.from({ length: last.put[who]! }, (_, i) => (
                <Seed key={i} at={plot(who, i, last.put[who]!)} gray={!over} />
              ))}
              <text
                x={X[who] + 36}
                y={PLOT_Y[who]}
                fontSize={18}
                dominantBaseline="central"
                className={over ? s.num : s.gray}
              >
                {last.put[who]}
              </text>
            </g>
          ))
        : null}

      {/* this season's: yours from your hand, theirs from theirs, all at once */}
      {over
        ? null
        : Array.from({ length: SEEDS }, (_, i) => (
            <Seed
              key={`y${st.t}-${i}`}
              at={sown && i < season!.put[0]! ? plot(0, i, season!.put[0]!) : hand(i)}
            />
          ))}
      {over
        ? null
        : [1, 2, 3].map((who) =>
            Array.from({ length: SEEDS }, (_, i) => (
              <Seed
                key={`s${st.t}-${who}-${i}`}
                at={sown && i < season!.put[who]! ? plot(who, i, season!.put[who]!) : held(who)}
              />
            )),
          )}
      {sown
        ? people.map((who) => (
            <text
              key={`put${who}`}
              x={X[who] + 36}
              y={PLOT_Y[who]}
              fontSize={18}
              dominantBaseline="central"
              className={s.num}
            >
              {season!.put[who]}
            </text>
          ))
        : null}

      {/* the people, and what each has */}
      {people.map((who) => {
        const [x, y, size] = total(who),
          [ux, uy] = under(who);
        const kept = season ? SEEDS - season.put[who]! : 0,
          gave = st.phase === 'fined' ? season!.fines.filter((f) => f.by === who).length : 0;
        return (
          <g key={`p${who}`}>
            <Figure x={X[who]} y={FEET[who]} mark={who ? MARKS[who - 1] : 'none'} />
            <text x={x} y={y} fontSize={size} dominantBaseline="central" className={s.num}>
              {n(seeds(st.have[who]!))}
            </text>
            {harvested && st.phase !== 'fined' ? (
              <text x={ux} y={uy} fontSize={15} dominantBaseline="central" className={s.small}>
                +{n(kept + (GROWS * all) / 4)}
              </text>
            ) : null}
            {gave ? (
              <text x={ux} y={uy} fontSize={15} dominantBaseline="central" className={s.small}>
                −{gave * COST}
              </text>
            ) : null}
          </g>
        );
      })}

      {/* fines: each flies from whoever gives it to whoever gets it */}
      {st.t >= FINES_FROM && season && (st.phase === 'fine' || st.phase === 'fined')
        ? people.flatMap((by) =>
            people
              .filter((to) => to !== by)
              .map((to) => {
                const k =
                    st.phase === 'fined' ? season.fines.findIndex((f) => f.by === by && f.to === to) : -1,
                  nth = k < 0 ? 0 : season.fines.slice(0, k).filter((f) => f.to === to).length;
                const at: At = k < 0 ? [X[by], by ? 52 : 260, 0] : struck(to, nth);
                return (
                  <g
                    key={`f${st.t}-${by}-${to}`}
                    className={s.fly}
                    transform={`translate(${at[0]} ${at[1]}) scale(${at[2]})`}
                  >
                    <circle r={14} className={s.ink} />
                    <text fontSize={14} textAnchor="middle" dominantBaseline="central" className={s.white}>
                      −{TAKES}
                    </text>
                  </g>
                );
              }),
          )
        : null}
    </Stage>
  );
}

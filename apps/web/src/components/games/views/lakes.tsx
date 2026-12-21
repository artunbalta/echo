'use client';

/**
 * Two lakes, drawn (C138): a lake at each side, the fisher on the spit of land between them, and under each lake what
 * it has given today, one number a cast, the newest at the bottom, as the Horizon task showed its own. The four casts
 * made for you are cast by a fisher in outline, somebody not you; yours by the fisher in ink. The hooks under the
 * fisher are the casts you have left, there from the start of the day, so that how many are to come is known before
 * the first cast is seen. At the day's end each lake's own average is told, the better one in black.
 */
import { sayIn } from '@/lib/say';
import { Figure, Fish, Hit, Stage, type ViewProps } from '../ink';
import { today, type Lake, type State } from '../rules/lakes';
import s from '../Games.module.css';

/** The lakes' middles, and where their columns of catches begin and may end. */
const LX = [112, 368] as const,
  LY = 62,
  ROW0 = 130,
  ROW_END = 284;
/** Where a cast lands in a lake, by its number of the day there: never twice in a row in one place. */
const SPOTS = [
  [34, -12],
  [-38, 12],
  [56, 14],
  [-8, -24],
  [14, 22],
  [-58, -6],
  [70, -8],
  [-30, -26],
  [36, 26],
  [-62, 18],
] as const;

/** A lake seen from above: an oval with a shore of its own, the left lake as drawn, the right one its mirror. */
function lakePath(l: Lake) {
  const f = l === 0 ? 1 : -1,
    cx = LX[l],
    p = (x: number, y: number) => `${cx + f * x} ${LY + y}`;
  return (
    `M${p(-92, 6)} C${p(-97, -22)} ${p(-70, -42)} ${p(-34, -41)} C${p(-10, -40)} ${p(2, -46)} ${p(28, -44)} ` +
    `C${p(62, -42)} ${p(94, -30)} ${p(91, -4)} C${p(89, 18)} ${p(72, 28)} ${p(50, 31)} ` +
    `C${p(30, 34)} ${p(22, 45)} ${p(-6, 44)} C${p(-42, 44)} ${p(-88, 36)} ${p(-92, 6)} Z`
  );
}
/** A few ripples on a lake, where no cast lands. */
const ripples = (l: Lake) => {
  const f = l === 0 ? 1 : -1,
    cx = LX[l];
  return [
    [-62, -22],
    [4, 6],
    [-28, 30],
  ]
    .map(([x, y]) => `M${cx + f * x! - 9} ${LY + y!} q4.5 -4 9 0 q4.5 4 9 0`)
    .join(' ');
};

/** A hook: its eye, the shank, the bend; `on` while it is still to be cast. */
const Hook = ({ x, y, on }: { x: number; y: number; on: boolean }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle cx={0} cy={-12} r={2.6} className={on ? s.thin : s.hair} />
    <path d="M0 -9.5 V5 Q0 11 -6 11 Q-11.5 11 -11.5 5 L-8.5 7.5" className={on ? s.line : s.hair} />
  </g>
);

export default function LakesView({ st, live, give, lang, thumb }: ViewProps<State>) {
  const t = sayIn(lang);
  const d = Math.min(st.d, st.days.length - 1),
    day = st.days[d]!,
    casts = today({ ...st, d }),
    last = casts[casts.length - 1],
    mine = casts.filter((c) => c.mine).length;
  const dusk = st.phase === 'dusk' || st.phase === 'over',
    yours = st.phase === 'free' || dusk;
  // the fisher faces the lake cast last, and the right one before any cast
  const face: Lake = last ? last.lake : 1,
    f = face === 0 ? -1 : 1;
  const FX = 240,
    FY = 110,
    K = 0.9,
    tip = [FX + f * 42, FY - 68] as const;
  // where the last cast landed: its lake, and which of that lake's casts of the day it was
  const spot = last
    ? (() => {
        const k = casts.filter((c) => c.lake === last.lake).length - 1,
          [x, y] = SPOTS[k % SPOTS.length]!;
        return [LX[last.lake] + (last.lake === 0 ? 1 : -1) * x, LY + y] as const;
      })()
    : null;
  const better: Lake = day.mean[0] > day.mean[1] ? 0 : 1;
  // the rows a column may need today (the lake cast three times, then all of yours there), and so their spacing
  const most = Math.max(...([0, 1] as const).map((l) => day.forced.filter((x) => x === l).length)) + day.free,
    row = Math.min(23, (ROW_END - ROW0) / Math.max(1, most - 1));
  const hooks =
    day.free === 1
      ? [[FX, 166]]
      : [0, 1, 2, 3, 4, 5].map((k) => [FX + ((k % 3) - 1) * 22, 154 + Math.floor(k / 3) * 30]);

  return (
    <Stage
      label={t(
        'Two lakes, a fisher between them, and under each lake the fish its casts caught today',
        'Arasında bir balıkçı duran iki göl ve her gölün altında bugün oradan tutulan balıklar',
      )}
    >
      {([0, 1] as const).map((l) => (
        <g key={l}>
          <path d={lakePath(l)} className={s.paper} />
          {dusk ? null : <path d={ripples(l)} className={s.hair} />}
        </g>
      ))}

      {/* the fisher, the rod, and the line to where the last cast landed */}
      <line x1={FX - 26} y1={FY} x2={FX + 26} y2={FY} className={s.thin} />
      <Figure x={FX} y={FY} k={K} flip={f < 0} mark="cap" hollow={!yours && !thumb} />
      <line x1={FX + f * 11} y1={FY - 30} x2={tip[0]} y2={tip[1]} className={s.thin} />
      {spot && !dusk ? (
        <g key={`${d}-${casts.length}`}>
          <path
            d={`M${tip[0]} ${tip[1]} Q${(tip[0] + spot[0]) / 2} ${Math.min(tip[1], spot[1]) - 22} ${spot[0]} ${spot[1]}`}
            className={s.thin}
            style={{ strokeWidth: 1.2 }}
          />
          <ellipse cx={spot[0]} cy={spot[1] + 1} rx={11} ry={4} className={s.hair} />
          <circle cx={spot[0]} cy={spot[1]} r={4.5} className={s.ink} />
        </g>
      ) : null}

      {/* at the day's end, each lake's own average: the better one in black */}
      {dusk
        ? ([0, 1] as const).map((l) => (
            <g key={l}>
              <text
                x={LX[l]}
                y={LY - 21}
                fontSize={15}
                textAnchor="middle"
                dominantBaseline="central"
                className={s.small}
              >
                {t('average', 'ortalama')}
              </text>
              <rect
                x={LX[l] - 30}
                y={LY - 7}
                width={60}
                height={30}
                rx={5}
                className={l === better ? s.ink : s.paper}
              />
              <text
                x={LX[l]}
                y={LY + 8}
                fontSize={21}
                textAnchor="middle"
                dominantBaseline="central"
                className={l === better ? s.white : s.num}
              >
                {day.mean[l]}
              </text>
            </g>
          ))
        : null}

      {/* under each lake, what it gave today, cast by cast; the newest cast of all stands out */}
      {([0, 1] as const).map((l) =>
        casts
          .filter((c) => c.lake === l)
          .map((c, k) => {
            const y = ROW0 + k * row,
              newest = c === last && !dusk;
            return newest ? (
              <g key={`${l}-${k}`}>
                <rect x={LX[l] - 26} y={y - 11.5} width={52} height={23} rx={4} className={s.ink} />
                <text
                  x={LX[l]}
                  y={y}
                  fontSize={20}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className={s.white}
                >
                  {c.fish}
                </text>
              </g>
            ) : (
              <text
                key={`${l}-${k}`}
                x={LX[l]}
                y={y}
                fontSize={19}
                textAnchor="middle"
                dominantBaseline="central"
                className={s.num}
              >
                {c.fish}
              </text>
            );
          }),
      )}

      {/* the casts of your own, there from the day's start; and the fish they caught in all */}
      {hooks.map(([x, y], k) => (
        <Hook key={k} x={x!} y={y!} on={k >= mine} />
      ))}
      <Fish x={FX} y={226} k={1.15} />
      <text x={FX} y={256} fontSize={28} textAnchor="middle" dominantBaseline="central" className={s.num}>
        {st.fish}
      </text>

      {thumb ? null : (
        <g>
          <Hit
            x={0}
            y={0}
            w={206}
            h={300}
            label={t('Cast into the left lake', 'Soldaki göle at')}
            on={live ? () => give(0) : undefined}
          />
          <Hit
            x={274}
            y={0}
            w={206}
            h={300}
            label={t('Cast into the right lake', 'Sağdaki göle at')}
            on={live ? () => give(1) : undefined}
          />
        </g>
      )}
    </Stage>
  );
}

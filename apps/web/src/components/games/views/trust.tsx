'use client';

/**
 * Trust, drawn (C138): the four neighbours along the top, told apart by what they wear, and the one whose turn it is in
 * ink, the others in outline; under each, what was sent them and what came back, a line a meeting. Your ten coins along
 * the bottom, your jar at the right. What is sent walks over and becomes three on arriving; what comes back walks into
 * the jar with what was kept. When it is their turn to trust, the coins come the other way.
 */
import { sayIn } from '@/lib/say';
import { Figure, Stage, type ViewProps } from '../ink';
import { MARKS, ROUNDS, TURNS, type State } from '../rules/trust';
import s from '../Games.module.css';

/** Where each neighbour stands, and where the coins that reach them lie. */
const COL = [72, 184, 296, 408] as const;
const FEET = 96;
const LINE = 118;
const LINE_H = 19;
const ZONE = 201;
/** Your coins: rows of ten along the bottom. */
const ROW_X = 196;
const ROW_Y = 272;
/** The jar. */
const JAR_X = 420;
const JAR_Y = 268;
/** A coin that has reached a neighbour is drawn smaller. */
const SMALL = 0.6;

type At = readonly [x: number, y: number, k: number];

/** Slot `i` of `n` coins in your rows: ten a row, the rows going up. */
function row(i: number, n: number): At {
  const r = Math.floor(i / 10),
    inRow = Math.min(10, n - r * 10);
  return [ROW_X + (i - r * 10 - (inRow - 1) / 2) * 22, ROW_Y - r * 22, 1];
}
/** Slot `i` of `n` coins before neighbour `c`: six a row. */
function zone(c: number, i: number, n: number): At {
  const r = Math.floor(i / 6),
    inRow = Math.min(6, n - r * 6),
    rows = Math.ceil(n / 6);
  return [COL[c]! + (i - r * 6 - (inRow - 1) / 2) * 13, ZONE - ((rows - 1) * 13) / 2 + r * 13, SMALL];
}
const JAR: At = [JAR_X, JAR_Y, SMALL];

/** One coin, where it is now: it walks there from where it was (the `fly` transition). */
const CoinAt = ({ at }: { at: At }) => (
  <g className={s.fly} transform={`translate(${at[0]} ${at[1]}) scale(${at[2]})`}>
    <circle r={9} className={s.ink} />
  </g>
);

export default function TrustView({ st, lang }: ViewProps<State>) {
  const t = sayIn(lang);
  const sending = st.r < ROUNDS,
    over = st.r >= ROUNDS + TURNS,
    gift = sending ? null : st.gifts[st.r - ROUNDS],
    who = over ? -1 : sending ? st.rounds[st.r]!.who : gift!.who;
  const coins: { key: string; at: At }[] = [];
  let label: { x: number; y: number; n: number; end: boolean } | null = null;

  if (!over && sending) {
    // your ten: the first `sent` walk over and become three; of the three times as many, the last `back` come home
    const m = st.phase === 'send' ? null : st.met[st.r],
      sent = m?.sent ?? 0,
      back = m?.back ?? 0,
      n = 3 * sent,
      home = (slot: number) => st.phase === 'back' && slot >= n - back;
    for (let i = 0; i < 10; i++) {
      const at: At =
        i >= sent
          ? st.phase === 'back'
            ? JAR
            : row(i, 10)
          : home(3 * i)
            ? JAR
            : st.phase === 'send'
              ? row(i, 10)
              : zone(who, 3 * i, n);
      coins.push({ key: `o${st.r}-${i}`, at });
    }
    if (st.phase === 'grew' || st.phase === 'back')
      for (let k = 0; k < 2 * sent; k++) {
        const slot = 3 * Math.floor(k / 2) + 1 + (k % 2);
        coins.push({ key: `n${st.r}-${k}`, at: home(slot) ? JAR : zone(who, slot, n) });
      }
    // how many arrived, beside them: to the left, but for the leftmost, whose left is the picture's edge
    if (st.phase === 'grew') label = { x: COL[who]! + (who ? -50 : 50), y: ZONE, n, end: who > 0 };
  } else if (!over && gift) {
    // their coins: they walk down and become three; what you send back walks up, the rest into the jar
    const x = gift.x,
      n = 3 * x,
      back = st.phase === 'gave' ? (st.held[st.r - ROUNDS]?.back ?? 0) : 0;
    const where = (slot: number): At =>
      st.phase === 'gave' ? (slot < back ? zone(who, slot, back) : JAR) : row(slot, n);
    for (let j = 0; j < x; j++)
      coins.push({ key: `g${st.r}-${j}`, at: st.phase === 'offer' ? zone(who, j, x) : where(3 * j) });
    if (st.phase === 'keep' || st.phase === 'gave')
      for (let k = 0; k < 2 * x; k++)
        coins.push({ key: `h${st.r}-${k}`, at: where(3 * Math.floor(k / 2) + 1 + (k % 2)) });
    if (st.phase === 'keep')
      label = { x: ROW_X - 126, y: ROW_Y - Math.floor((n - 1) / 10) * 11, n, end: true };
  }

  // what was sent each, and what came back: a line a meeting, the one now as soon as it has come back
  const lines = MARKS.map((_, c) =>
    st.met.filter((m, k) => m.who === c && (k < st.r || (k === st.r && st.phase === 'back'))),
  );

  return (
    <Stage label={t('Four neighbours, your coins and your jar', 'Dört komşu, paraların ve kavanozun')}>
      {MARKS.map((mark, c) => (
        <g key={mark}>
          <Figure x={COL[c]!} y={FEET} mark={mark} hollow={!over && c !== who} />
          {/* nothing sent is written in grey: nothing was learned of them that time */}
          {lines[c]!.map((m, k) => (
            <text
              key={k}
              x={COL[c]}
              y={LINE + k * LINE_H}
              fontSize={17}
              textAnchor="middle"
              dominantBaseline="central"
              className={m.sent ? s.small : s.gray}
            >
              {m.sent ? `${m.sent} → ${m.back}` : '0'}
            </text>
          ))}
        </g>
      ))}
      {coins.map((c) => (
        <CoinAt key={c.key} at={c.at} />
      ))}
      {label ? (
        <text
          x={label.x}
          y={label.y}
          fontSize={20}
          textAnchor={label.end ? 'end' : 'start'}
          dominantBaseline="central"
          className={s.num}
        >
          {label.n}
        </text>
      ) : null}
      {/* the jar, over the coins that go into it */}
      <path
        d={`M${JAR_X - 36} 244 V284 Q${JAR_X - 36} 294 ${JAR_X - 26} 294 H${JAR_X + 26} Q${JAR_X + 36} 294 ${JAR_X + 36} 284 V244 Z`}
        className={s.paper}
      />
      <line x1={JAR_X - 44} y1={244} x2={JAR_X + 44} y2={244} className={s.line} />
      <text
        x={JAR_X}
        y={JAR_Y}
        fontSize={26}
        textAnchor="middle"
        dominantBaseline="central"
        className={s.num}
      >
        {st.purse}
      </text>
    </Stage>
  );
}

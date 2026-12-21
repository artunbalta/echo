'use client';

/**
 * The boats, drawn (C138): the boat to match alone on top, the three below on one stretch of water, and the five of
 * you on the shore: the four neighbours, each with a mark, and you at the end. As each of the four answers, a small
 * one of them, mark and all, stands over the boat they chose, and the ones there make room. Then yours. Then, for a
 * moment, the right boat is framed.
 */
import { sayIn } from '@/lib/say';
import { Figure, Hit, Num, Stage, type Mark, type ViewProps } from '../ink';
import type { State } from '../rules/boats';
import s from '../Games.module.css';

/** The four, always the same four, in the order they answer. */
const MARKS: readonly Mark[] = ['hat', 'cap', 'bun', 'scarf'];
/** The decks of the boat on top and of the three. */
const STD_Y = 50;
const ROW_Y = 160;
const XS = [88, 240, 392] as const;
const HULL = 15;
const SHORE = 292;
const SEATS = [58, 134, 210, 286] as const;
const ME = 404;
/** Between two of the small ones over a boat. */
const TOKEN = 22;
const LETTERS = ['A', 'B', 'C'] as const;

function Boat({ x, y, len }: { x: number; y: number; len: number }) {
  const h = len / 2;
  return (
    <path d={`M${x - h} ${y} H${x + h} L${x + h - 10} ${y + HULL} H${x - h + 10} Z`} className={s.ink} />
  );
}

export default function BoatsView({ st, ask, live, give, lang, thumb }: ViewProps<State>) {
  const t = sayIn(lang);
  // once it is over, the last turn stays as it ended
  const ended = st.t >= st.turns.length,
    t0 = Math.min(st.t, st.turns.length - 1),
    turn = st.turns[t0]!,
    phase = ended ? 'shown' : st.phase;
  const x = (i: number) => XS[i]! + turn.shift[i]!;
  const said = phase === 'look' ? 0 : ended ? 4 : st.k;
  const mine = phase === 'shown' ? st.mine[t0] : undefined;
  const choosing = live && st.phase === 'you' && !!ask?.board;

  // who stands over which boat: the four in the order they answered, then you
  const crowd = said + (mine === turn.crowd ? 1 : 0);
  const over: { key: string; mark: Mark; boat: number; slot: number; of: number }[] = MARKS.slice(
    0,
    said,
  ).map((mark, j) => ({ key: mark, mark, boat: turn.crowd, slot: j, of: crowd }));
  if (mine !== undefined)
    over.push(
      mine === turn.crowd
        ? { key: 'you', mark: 'none', boat: mine, slot: said, of: crowd }
        : { key: 'you', mark: 'none', boat: mine, slot: 0, of: 1 },
    );

  const std = 240 + turn.shift[3]!;
  return (
    <Stage
      label={t(
        'A boat on top, three boats below, and five people on the shore',
        'Üstte bir tekne, altta üç tekne ve kıyıda beş kişi',
      )}
    >
      {/* the one to match, on its own water */}
      <line
        x1={std - turn.std / 2 - 30}
        y1={STD_Y + HULL - 5}
        x2={std + turn.std / 2 + 30}
        y2={STD_Y + HULL - 5}
        className={s.hair}
      />
      <Boat x={std} y={STD_Y} len={turn.std} />
      <line x1={24} y1={100} x2={456} y2={100} className={s.hair} />

      {/* the three, A, B and C; the right one framed once you have answered */}
      <line x1={0} y1={ROW_Y + HULL - 5} x2={480} y2={ROW_Y + HULL - 5} className={s.hair} />
      {turn.boats.map((len, i) => (
        <g key={i}>
          {phase === 'shown' && i === turn.right ? (
            <rect
              x={x(i) - len / 2 - 12}
              y={ROW_Y - 44}
              width={len + 24}
              height={HULL + 54}
              rx={6}
              className={s.dash}
            />
          ) : null}
          <Boat x={x(i)} y={ROW_Y} len={len} />
          {/* the letters are framed while they can be pressed: your turn */}
          {choosing ? (
            <rect x={x(i) - 17} y={ROW_Y + HULL + 8} width={34} height={32} rx={4} className={s.thin} />
          ) : null}
          <Num x={x(i)} y={ROW_Y + HULL + 24} size={20}>
            {LETTERS[i]}
          </Num>
        </g>
      ))}

      {/* over each boat, who chose it */}
      {over.map((o) => (
        <g
          key={`${t0}-${o.key}`}
          className={s.fly}
          style={{
            transform: `translate(${x(o.boat) + (o.slot - (o.of - 1) / 2) * TOKEN}px, ${ROW_Y - 6}px)`,
          }}
        >
          <Figure x={0} y={0} k={0.46} mark={o.mark} />
        </g>
      ))}

      {/* the shore: the four, and you */}
      <line x1={20} y1={SHORE} x2={460} y2={SHORE} className={s.thin} />
      {SEATS.map((sx, j) => (
        <Figure key={j} x={sx} y={SHORE} k={0.78} mark={MARKS[j]} />
      ))}
      <Figure x={ME} y={SHORE} k={0.78} />

      {thumb
        ? null
        : turn.boats.map((_, i) => (
            <Hit
              key={i}
              x={i * 160}
              y={104}
              w={160}
              h={124}
              label={`${t('Boat', 'Tekne')} ${LETTERS[i]}`}
              on={choosing ? () => give(i) : undefined}
            />
          ))}
    </Stage>
  );
}

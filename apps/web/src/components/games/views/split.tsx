'use client';

/**
 * Split, drawn (C138): a jetty over the water, you at its left end and a neighbour at its right, ten fish in a row
 * between you. The one who splits opens a gap in the row, and the numbers over its two parts are the split. Taken: each
 * part goes to its own. Refused: all ten fall back into the water, and nobody has them. A new neighbour walks onto the
 * jetty each round; while one weighs an offer, or is making one, three dots stand over their head.
 */
import { useEffect, useState } from 'react';
import { sayIn } from '@/lib/say';
import { Figure, Fish, Num, Stage, type ViewProps } from '../ink';
import { FISH, shares, type State } from '../rules/split';
import s from '../Games.module.css';

/** The jetty's deck, where the two stand and the fish lie. */
const DECK = 200;
const YOU = 48;
const THEM = 432;
/** The size of the two who stand there, and of a fish. */
const K = 1.35;
const FK = 1.05;
/** Between two fish in the row, and how far the row opens when it is split. */
const GAP = 28;
const OPEN = 12;
/** How far each part moves to its own when a split is taken. */
const HOME = 6;

/** Where fish `k` lies: in the row, split, taken home, or back in the water. */
function place(k: number, mine: number, at: 'row' | 'split' | 'home' | 'water'): { x: number; y: number } {
  const x = 240 + (k - (FISH - 1) / 2) * GAP;
  if (at === 'row') return { x, y: DECK - 9 };
  // two loose rows under the surface, every other fish turned the other way
  if (at === 'water') return { x: x + (k % 2 ? 7 : -7), y: 250 + (k % 2) * 27 };
  const side = k < mine ? -1 : 1;
  return { x: x + side * (OPEN + (at === 'home' ? HOME : 0)), y: DECK - 9 };
}

export default function SplitView({ st, lang, thumb }: ViewProps<State>) {
  const t = sayIn(lang);
  // once it is over, the last round stays as it ended
  const over = st.r >= st.rounds.length,
    r = Math.min(st.r, st.rounds.length - 1),
    round = st.rounds[r]!;
  // a new neighbour walks on: drawn off the jetty first, then where they stand
  const [here, setHere] = useState(-1);
  useEffect(() => {
    if (thumb) return;
    let b = 0;
    const a = requestAnimationFrame(() => (b = requestAnimationFrame(() => setHere(st.r))));
    return () => (cancelAnimationFrame(a), cancelAnimationFrame(b));
  }, [st.r, thumb]);
  const arrived = thumb || over || here === st.r;

  const last = st.done[st.done.length - 1];
  const shown = (st.phase === 'shown' || over) && last;
  const give = shown ? last.give : st.give;
  const [mine, theirs] = give === null ? [FISH, 0] : shares(round.you, give);
  const at: 'row' | 'split' | 'home' | 'water' =
    give === null ? 'row' : !shown ? 'split' : last.taken ? 'home' : 'water';
  const head = DECK - 66 * K * round.tall;
  const thinking = !over && (st.phase === 'weigh' || st.phase === 'split');
  // the neighbour's answer to your offer, said plainly; yours is the button you pressed
  const verdict = shown && last.you ? (last.taken ? t('Taken', 'Aldı') : t('Refused', 'Reddetti')) : null;

  return (
    <Stage
      label={t(
        'A jetty: you, a neighbour, and ten fish between you',
        'Bir iskele: sen, bir komşu ve aranızda on balık',
      )}
    >
      {/* the water, and the jetty over it */}
      <line x1={0} y1={230} x2={480} y2={230} className={s.hair} />
      {[96, 240, 384].map((x) => (
        <line key={x} x1={x} y1={DECK} x2={x} y2={240} className={s.thin} />
      ))}
      <line x1={0} y1={DECK} x2={480} y2={DECK} className={s.line} />

      <Figure x={YOU} y={DECK} k={K} />
      {/* the neighbour, and what they are doing or have said, walking on together */}
      <g key={`n${r}`} className={s.fly} style={{ transform: `translate(${arrived ? 0 : 110}px, 0px)` }}>
        <Figure x={THEM} y={DECK} k={K * round.tall} mark={round.mark} flip />
        {thinking
          ? [-11, 0, 11].map((d) => <circle key={d} cx={THEM + d} cy={head - 18} r={3.2} className={s.ink} />)
          : null}
        {verdict ? (
          <Num x={THEM - 22} y={head - 24} size={26}>
            {verdict}
          </Num>
        ) : null}
      </g>

      {/* the ten fish: a fresh row each round, so nothing slides back from the water */}
      {Array.from({ length: FISH }, (_, k) => {
        const p = place(k, mine, at),
          wet = at === 'water';
        return (
          <g key={`${r}-${k}`} className={s.fly} style={{ transform: `translate(${p.x}px, ${p.y}px)` }}>
            <g transform={wet && k % 2 ? 'scale(-1 1)' : undefined}>
              <Fish x={0} y={0} k={FK} on={!wet} />
            </g>
          </g>
        );
      })}

      {/* the split, in numbers over its two parts; what each takes home once it is taken */}
      {give !== null && at !== 'water' ? (
        <g>
          <Num x={240 - OPEN - (at === 'home' ? HOME : 0) - (theirs * GAP) / 2} y={DECK - 82} size={46}>
            {at === 'home' ? `+${mine}` : mine}
          </Num>
          <Num x={240 + OPEN + (at === 'home' ? HOME : 0) + (mine * GAP) / 2} y={DECK - 82} size={46}>
            {at === 'home' ? `+${theirs}` : theirs}
          </Num>
        </g>
      ) : null}
    </Stage>
  );
}

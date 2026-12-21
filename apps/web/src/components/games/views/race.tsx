'use client';

/**
 * The race, drawn (C138): the sum in a column as it is done on paper, the round's clock in the corner, you at the left
 * and, in a race, the three at the right. Under it all, a line a round: a coin for each right sum, a dash for each
 * wrong one. A coin is black once it is paid, hollow while a race has yet to say whether it will be, and grey if the
 * race was lost: the work stays written down either way. Where everyone finished is shown as they stand: blocks under
 * the four, the tallest the first, the sums right written on them.
 */
import { useId, type ReactNode } from 'react';
import { sayIn } from '@/lib/say';
import { Figure, Num, Ring, Small, Stage, type Mark, type ViewProps } from '../ink';
import { PRIZE, ROUND_MS, placeOf, placesOf, rightIn, sumNow, type State } from '../rules/race';
import s from '../Games.module.css';

const MARKS: readonly Mark[] = ['cap', 'bun', 'hat'];
/** You, and the three, while the work is done. */
const YOU = 70;
const FEET = 208;
const THREE = [362, 404, 446] as const;
/** The four where everyone finished, the ground they stand on, and how high each place stands. */
const FOUR = [120, 200, 280, 360] as const;
const GROUND = 208;
const LIFT = [60, 45, 31, 19] as const;
/** The lines of what was done, a round each. */
const ROWS = [236, 258, 280] as const;
const FIRST = 44;

const ORD: readonly (readonly [string, string])[] = [
  ['first', 'birinci'],
  ['second', 'ikinci'],
  ['third', 'üçüncü'],
  ['fourth', 'dördüncü'],
];
const upper = (w: string) => w.charAt(0).toLocaleUpperCase('tr') + w.slice(1);

export default function RaceView({ st, lang, thumb }: ViewProps<State>) {
  const t = sayIn(lang),
    tr = lang === 'tr' ? 1 : 0,
    id = useId().replace(/:/g, '');
  const round = Math.min(st.round, 2);
  // how many sums of this round were wrong: each takes three seconds off its clock
  const wrong = (st.tally[round] ?? []).filter((x) => !x).length;
  const n = [0, 1, 2].map((r) => rightIn(st, r));
  const best = Math.max(...st.others);
  // what each race came to, once it is known
  const place2 = placeOf(n[1]!, st.others, st.lots[0]),
    place3 = placeOf(n[2]!, st.others, st.lots[1]);
  const raced2 = st.round > 1 || st.phase === 'standing',
    raced3 = st.race === true && st.phase === 'result';

  // ── a line a round: coins and dashes, and what it paid ──
  const row = (r: number) => {
    const marks = st.tally[r] ?? [];
    if (r > round || (r === round && st.phase === 'ready')) return null;
    const race = r === 1 || (r === 2 && st.race === true);
    const known = r === 1 ? raced2 : r === 2 ? raced3 : true;
    const won = r === 1 ? place2 === 1 : place3 === 1;
    const coin = !race ? s.ink : !known ? s.paper : won ? s.ink : s.hair;
    const gap = Math.min(17, 380 / Math.max(1, marks.length - 1));
    const coins = !race ? n[r]! : !known ? null : won ? PRIZE * n[r]! : 0;
    const paid = coins === null ? '?' : coins ? `+${coins}` : '0';
    return (
      <g key={r}>
        <Small x={20} y={ROWS[r]!}>
          {r + 1}
        </Small>
        {marks.map((right, k) =>
          right ? (
            <circle key={k} cx={FIRST + k * gap} cy={ROWS[r]!} r={6} className={coin} />
          ) : (
            <line
              key={k}
              x1={FIRST + k * gap - 4}
              y1={ROWS[r]!}
              x2={FIRST + k * gap + 4}
              y2={ROWS[r]!}
              className={s.thin}
            />
          ),
        )}
        <Num x={466} y={ROWS[r]!} size={18} anchor="end">
          {paid}
        </Num>
      </g>
    );
  };

  // ── the four where everyone finished: blocks under them by place, the sums right on the blocks ──
  const standing = (mine: number, lot: readonly number[], up: boolean, guessing: boolean, away = false) => {
    const counts = [mine, ...st.others],
      places = placesOf(counts, lot);
    return (
      <g>
        <defs>
          <clipPath id={`g${id}`}>
            <rect x={0} y={0} width={480} height={GROUND} />
          </clipPath>
        </defs>
        <g clipPath={`url(#g${id})`}>
          {FOUR.map((x, j) => {
            const lift = up ? LIFT[places[j]! - 1]! : 0;
            return (
              <g key={j} className={s.fly} style={{ transform: `translate(0px, ${-lift}px)` }}>
                <rect x={x - 28} y={GROUND} width={56} height={90} className={s.ink} />
                <Num x={x} y={GROUND + 10} size={16} white>
                  {counts[j]}
                </Num>
                <Figure x={x} y={GROUND} k={0.84} mark={j ? MARKS[j - 1] : 'none'} hollow={away && j > 0} />
              </g>
            );
          })}
        </g>
        <line x1={64} y1={GROUND} x2={416} y2={GROUND} className={s.line} />
        {guessing
          ? FOUR.map((x, j) => (
              <Num key={j} x={x} y={GROUND - 74} size={22}>
                {j ? '?' : mine}
              </Num>
            ))
          : null}
      </g>
    );
  };
  const top = (big: string, small?: string) => (
    <g>
      <Num x={240} y={34} size={22}>
        {big}
      </Num>
      {small ? (
        <Num x={240} y={64} size={17}>
          {small}
        </Num>
      ) : null}
    </g>
  );

  const ord = (p: number) => ORD[p - 1]![tr]!;
  let scene: ReactNode = null;
  if (st.phase === 'ready' || st.phase === 'work') {
    const racing = round === 1 || (round === 2 && st.race === true);
    const sum = sumNow(st);
    scene = (
      <g>
        {st.phase === 'work' ? (
          <g>
            {/* the round and its pay, beside its clock; too small to read on the sheet, so not drawn there */}
            {thumb ? null : (
              <Small x={54} y={30} anchor="start">
                {round === 0
                  ? t('Round 1 · 1 coin a sum', '1. tur · toplam başına 1 para')
                  : round === 1
                    ? t(
                        'Round 2 · race · the most right gets 4 a sum',
                        '2. tur · yarış · en çok yapana toplam başına 4',
                      )
                    : st.race
                      ? t(`Round 3 · race · their best was ${best}`, `3. tur · yarış · en iyileri ${best}`)
                      : t('Round 3 · 1 coin a sum', '3. tur · toplam başına 1 para')}
              </Small>
            )}
            {/* the sum, as it is done on paper */}
            {sum.n.map((v, k) => (
              <Num key={k} x={274} y={66 + k * 38} size={36} anchor="end">
                {v}
              </Num>
            ))}
            <Num x={214} y={142} size={36}>
              +
            </Num>
            <line x1={198} y1={164} x2={282} y2={164} className={s.line} />
          </g>
        ) : round === 0 ? (
          <g>
            <Num x={240} y={70} size={26}>
              {t('1 coin for each right sum', 'Her doğru toplama 1 para')}
            </Num>
            <Num x={240} y={112} size={18}>
              {t('Round 1 of 3 · 25 seconds', 'Tur 1 / 3 · 25 saniye')}
            </Num>
          </g>
        ) : (
          <g>
            <Num x={240} y={52} size={26}>
              {t('A race against three', 'Üç kişiye karşı yarış')}
            </Num>
            <Num x={240} y={90} size={18}>
              {t('The most right: 4 coins a sum', 'En çok doğru yapana: toplam başına 4 para')}
            </Num>
            <Num x={240} y={116} size={18}>
              {t('The others: nothing', 'Diğerlerine: hiçbir şey')}
            </Num>
            <Num x={240} y={152} size={16}>
              {t('Round 2 of 3 · 25 seconds', 'Tur 2 / 3 · 25 saniye')}
            </Num>
          </g>
        )}
        <line x1={24} y1={FEET} x2={456} y2={FEET} className={s.thin} />
        <Figure x={YOU} y={FEET} k={0.8} />
        {racing
          ? THREE.map((x, j) => (
              <g key={j}>
                <Figure x={x} y={FEET} k={0.72} mark={MARKS[j]} hollow={round === 2} flip />
                {round === 2 ? (
                  <Num x={x} y={FEET - 64} size={18}>
                    {st.others[j]}
                  </Num>
                ) : null}
              </g>
            ))
          : null}
      </g>
    );
  } else if (st.phase === 'guess') {
    scene = (
      <g>
        {top(
          t('Where did you finish?', 'Kaçıncı oldun?'),
          t('A right guess pays 2 coins.', 'Doğru tahmin 2 para.'),
        )}
        {standing(n[1]!, st.lots[0], false, true)}
      </g>
    );
  } else if (st.phase === 'standing' || st.phase === 'choose') {
    const g = st.guess ?? 1;
    scene = (
      <g>
        {st.phase === 'standing'
          ? top(
              place2 === 1
                ? t('You won the race', 'Yarışı kazandın')
                : t(`You finished ${ord(place2)}`, `${upper(ord(place2))} oldun`),
              g === place2
                ? t(`You guessed ${ord(g)}: +2`, `Tahminin ${ord(g)}: +2`)
                : t(`You guessed ${ord(g)}`, `Tahminin: ${ord(g)}`),
            )
          : top(
              t('Round 3: by the sum, or a race?', '3. tur: toplamla mı, yarışla mı?'),
              t(
                `The race: beat their best, ${best}, for 4 a sum.`,
                `Yarış: en iyileri ${best}; geçersen toplam başına 4.`,
              ),
            )}
        {standing(n[1]!, st.lots[0], true, false)}
      </g>
    );
  } else if (st.phase === 'result') {
    const tie = n[2] === best;
    scene = st.race ? (
      <g>
        {top(
          place3 === 1
            ? t('You beat their best', 'En iyilerini geçtin')
            : t('You did not beat their best', 'En iyilerini geçemedin'),
          tie
            ? place3 === 1
              ? t('A tie: the lot went your way', 'Berabere: kura senden yana')
              : t('A tie: the lot went their way', 'Berabere: kura onlardan yana')
            : undefined,
        )}
        {standing(n[2]!, st.lots[1], true, false, true)}
      </g>
    ) : (
      <g>
        <Num x={240} y={84} size={44}>
          {n[2] ? `+${n[2]}` : '0'}
        </Num>
        <Num x={240} y={128} size={18}>
          {t('Round 3, by the sum', '3. tur, toplamla')}
        </Num>
        <line x1={24} y1={FEET} x2={456} y2={FEET} className={s.thin} />
        <Figure x={YOU} y={FEET} k={0.8} />
      </g>
    );
  }

  return (
    <Stage label={t('Sums to add, and three to race', 'Toplanacak sayılar ve yarışılacak üç kişi')}>
      {/* the round's clock: one for the whole round, so it runs on across the sums */}
      {st.phase === 'work' ? (
        thumb ? (
          <circle cx={30} cy={30} r={14} className={s.hair} />
        ) : (
          // drawn anew after each wrong sum, as far gone as the round's clock is
          <Ring
            key={`r${round}-${wrong}`}
            x={30}
            y={30}
            r={14}
            ms={ROUND_MS}
            from={ROUND_MS - st.left}
            k={`r${round}-${wrong}`}
          />
        )
      ) : null}
      {scene}
      {[0, 1, 2].map(row)}
    </Stage>
  );
}

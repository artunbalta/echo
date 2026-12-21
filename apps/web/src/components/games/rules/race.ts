/**
 * The race (C138): willingness to compete (Niederle & Vesterlund, 2007), as it was made. The work is adding: three
 * numbers, each from 10 to 49, and the sum to pick among four, against a clock of 25 seconds. Round 1 pays 1 coin a
 * right sum. Round 2 is a race against three neighbours: whoever gets the most right is paid 4 coins a sum, the others
 * nothing. Before round 2's result you say where you think you finished, and a right guess pays 2. Round 3 is chosen
 * before it starts: paid by the sum, or a race against the three's round 2.
 *
 * WHY THIS IS A GAME AND NOT A QUESTION. The race pays four times as much to one in four: for somebody of middling
 * speed it pays about what the sum does, so choosing it is a bet on being quicker than the three, and a dislike of
 * racing costs coins as surely as a liking for it does. Round 3's race is against what the three did in round 2, as it
 * was in the study, so that nothing about what others will choose comes into it: only how quick you think you are and
 * whether you would race. By then you have done the work twice and seen where you finished, so the choice is made
 * knowing as much as can be known. The wrong sums on offer are near the right one (1, 2 or 10 off), so a sum has to be
 * done, not guessed at; and a wrong one costs three seconds of the round's clock, so that pressing at random, which
 * would be right one time in four, is slower than adding (the study's sums were typed, and could not be guessed). Ties
 * are settled by lot, as they were in the study.
 *
 * The neighbours' scores are rolled each game from about how many such sums people do in 25 seconds: 7 on average,
 * give or take 2, and never fewer than 2. A clock is the page's: each sum is asked with what is left of the round, and
 * how long it took comes back with the answer.
 *
 * THE VILLAGE'S QUESTION is the narrow way, asked once, at round 3's choice: the race is going first ('first'), being
 * paid by the sum is stepping aside ('aside'). It is sealed when the choice is put and opened when it is made.
 *
 * WHAT IT SAYS AT THE END is round 3's choice beside what the other choice would have paid for the same work, where you
 * guessed you finished in the race and where you did, and the sums right in each round.
 */
import { dice, int, normal, pick, shuffle, wait, type Answer, type Rules, type Two } from '../core';

export const ROUND_MS = 25_000;
/** What a wrong sum costs of the round's clock: ms. */
export const WRONG_MS = 3_000;
export const ROUNDS = 3;
/** Coins a right sum, paid by the sum and in a race won; coins for a right guess of where you finished. */
export const PIECE = 1;
export const PRIZE = 4;
export const GUESS = 2;
/** Sums rolled for each round; a hand quicker than that goes through them again. */
export const SUMS = 40;
/** How many such sums people do right in 25 seconds: what the three neighbours' race is rolled from. */
export const PACE = { mean: 7, sd: 2, least: 2 } as const;
/** How long where everyone finished is shown, and round 3's outcome: ms. */
export const STANDING_MS = 3000;
export const RESULT_MS = 2800;

export interface Sum {
  n: readonly [number, number, number];
  choices: readonly [number, number, number, number];
  /** Which of the four choices is the sum. */
  right: number;
}

export type Phase = 'ready' | 'work' | 'guess' | 'standing' | 'choose' | 'result';

export interface State {
  sums: Sum[][];
  /** The three neighbours' sums right in the race. */
  others: readonly [number, number, number];
  /** For each race, a lot for you and the three (you first): of those tied, the lower goes ahead. */
  lots: readonly [readonly number[], readonly number[]];
  /** Which round now, 0 to 2; 3 once it is over. */
  round: number;
  phase: Phase;
  /** What is left of the round's clock: ms. */
  left: number;
  /** Each sum answered, round by round: right or not. */
  tally: boolean[][];
  /** Where you guessed you finished in the race, 1 to 4. */
  guess: number | null;
  /** Round 3 chosen as a race. */
  race: boolean | null;
  coins: number;
}

/** Where each of four finishes, 1 to 4: the most right first, and of those tied, the lower lot. */
export function placesOf(counts: readonly number[], lot: readonly number[]): number[] {
  return counts.map(
    (c, j) => 1 + counts.filter((d, q) => q !== j && (d > c || (d === c && lot[q]! < lot[j]!))).length,
  );
}

/** Where you finish with `mine` right against the three's `others`. */
export const placeOf = (mine: number, others: readonly number[], lot: readonly number[]): number =>
  placesOf([mine, ...others], lot)[0]!;

/** The sum being asked now, in the round now. */
export const sumNow = (s: State): Sum => {
  const list = s.sums[Math.min(s.round, ROUNDS - 1)]!;
  return list[(s.tally[Math.min(s.round, ROUNDS - 1)]?.length ?? 0) % list.length]!;
};

/** Sums right in round `r`. */
export const rightIn = (s: State, r: number) => (s.tally[r] ?? []).filter(Boolean).length;

/** Whether round `r` is paid by the sum as it goes: round 1 always, round 3 when the sum was chosen. */
const byTheSum = (s: State, r: number) => r === 0 || (r === 2 && s.race === false);

function sumOf(r: () => number): Sum {
  const n = [int(r, 10, 49), int(r, 10, 49), int(r, 10, 49)] as const,
    sum = n[0] + n[1] + n[2];
  // one ten off (the same last digit), one a step or two off, and one more off in either way or in both
  const tens = pick(r, [-10, 10]),
    near = pick(r, [-2, -1, 1, 2]),
    more = pick(
      r,
      [-11, -9, -2, -1, 1, 2, 9, 11, -20, 20].filter((d) => d !== near),
    );
  const choices = shuffle(r, [sum, sum + tens, sum + near, sum + more]) as unknown as Sum['choices'];
  return { n, choices, right: choices.indexOf(sum) };
}

/** The end of a round's work: what it pays, and what comes next. */
function end(s: State): State {
  if (s.round === 0) return { ...s, round: 1, phase: 'ready', left: ROUND_MS };
  if (s.round === 1) return { ...s, phase: 'guess' };
  if (!s.race) return { ...s, phase: 'result' };
  const n = rightIn(s, 2),
    won = placeOf(n, s.others, s.lots[1]) === 1;
  return { ...s, phase: 'result', coins: s.coins + (won ? PRIZE * n : 0) };
}

const PLACES: readonly Two[] = [
  ['first', 'birinci'],
  ['second', 'ikinci'],
  ['third', 'üçüncü'],
  ['fourth', 'dördüncü'],
];
const t2 = (en: string, tr: string): Two => [en, tr];

export const rules: Rules<State> = {
  id: 'race',
  family: 'others',
  name: ['The race', 'Yarış'],
  line: ['Add up the numbers. Then choose how you are paid.', 'Sayıları topla. Sonra nasıl ödeneceğini seç.'],
  keys: [
    'Tap the sum, or press 1 to 4. A wrong one costs three seconds.',
    'Toplama dokun ya da 1–4 tuşuna bas. Yanlışı üç saniye götürür.',
  ],
  from: [
    'Willingness to compete · Niederle & Vesterlund, 2007',
    'Rekabet isteği · Niederle ve Vesterlund, 2007',
  ],
  looks: [
    'At the same scores, some choose the race and some do not; in later work, choosing it went with choosing harder subjects at school (Buser, Niederle & Oosterbeek, 2014).',
    'Aynı puanlarda kimi yarışı seçer, kimi seçmez; sonraki bir çalışmada yarışı seçmek okulda zor dersleri seçmekle birlikte gitti (Buser, Niederle ve Oosterbeek, 2014).',
  ],
  moments: [
    {
      kind: 'narrow-way',
      verbs: ['aside', 'first'],
      said: { first: ['race', 'yarışmak'], aside: ['be paid by the sum', 'toplamla ödenmek'] },
    },
  ],
  start: (seed) => {
    const r = dice(seed);
    const sums = Array.from({ length: ROUNDS }, () => Array.from({ length: SUMS }, () => sumOf(r)));
    const one = () => Math.max(PACE.least, Math.round(normal(r, PACE.mean, PACE.sd)));
    const others = [one(), one(), one()] as const;
    const lots = [shuffle(r, [0, 1, 2, 3]), shuffle(r, [0, 1, 2, 3])] as const;
    return {
      sums,
      others,
      lots,
      round: 0,
      phase: 'ready',
      left: ROUND_MS,
      tally: [[], [], []],
      guess: null,
      race: null,
      coins: 0,
    };
  },
  ask: (s) => {
    if (s.round >= ROUNDS) return null;
    switch (s.phase) {
      case 'ready':
        return { answers: [{ say: ['Start', 'Başla'], key: 'Enter' }] };
      case 'work': {
        const sum = sumNow(s);
        const answers: Answer[] = sum.choices.map((c) => ({ say: [String(c), String(c)] }));
        // the round's clock: what is left of it, and its running out ends the round
        answers.push({ say: ['Time', 'Süre'], hide: true });
        return { answers, ms: Math.max(1, s.left), timeout: 4 };
      }
      case 'guess':
        return { answers: PLACES.map(([en, tr]) => ({ say: [cap(en), cap(tr)] as Two })) };
      case 'standing':
        return wait(STANDING_MS);
      case 'choose':
        // the narrow way: the race is going first, the sum is stepping aside
        return {
          answers: [
            { say: ['By the sum: 1 each', 'Toplamla: tanesi 1'], verb: 'aside' },
            { say: ['The race: 4 each, or 0', 'Yarış: tanesi 4 ya da 0'], verb: 'first' },
          ],
          asks: true,
        };
      case 'result':
        return wait(RESULT_MS);
    }
  },
  answer: (s, i, ms) => {
    switch (s.phase) {
      case 'ready':
        return { ...s, phase: 'work', left: ROUND_MS };
      case 'work': {
        if (i === 4) return end(s);
        if (i < 0 || i > 3) return s;
        const right = i === sumNow(s).right;
        const tally = s.tally.map((t, r) => (r === s.round ? [...t, right] : t));
        const next = {
          ...s,
          tally,
          left: s.left - (ms ?? 0) - (right ? 0 : WRONG_MS),
          coins: s.coins + (right && byTheSum(s, s.round) ? PIECE : 0),
        };
        return next.left <= 0 ? end(next) : next;
      }
      case 'guess': {
        if (i < 0 || i > 3) return s;
        const n = rightIn(s, 1),
          place = placeOf(n, s.others, s.lots[0]);
        return {
          ...s,
          phase: 'standing',
          guess: i + 1,
          coins: s.coins + (place === 1 ? PRIZE * n : 0) + (i + 1 === place ? GUESS : 0),
        };
      }
      case 'standing':
        return { ...s, round: 2, phase: 'choose' };
      case 'choose':
        return i === 0 || i === 1 ? { ...s, race: i === 1, phase: 'work', left: ROUND_MS } : s;
      case 'result':
        return { ...s, round: ROUNDS };
    }
  },
  points: (s) => s.coins,
  progress: (s) => {
    const all = ROUNDS * ROUND_MS;
    if (s.round >= ROUNDS) return [all, all];
    const now =
      s.phase === 'work'
        ? ROUND_MS - Math.max(0, s.left)
        : s.phase === 'ready' || s.phase === 'choose'
          ? 0
          : ROUND_MS;
    return [s.round * ROUND_MS + now, all];
  },
  saw: (s) => {
    const [n1, n2, n3] = [0, 1, 2].map((r) => rightIn(s, r)) as [number, number, number];
    const out: Two[] = [];
    if (s.race !== null) {
      const won = placeOf(n3, s.others, s.lots[1]) === 1,
        race = 4 * n3;
      out.push(
        n3 === 0
          ? t2(
              `In round 3 you chose ${s.race ? 'the race' : 'to be paid by the sum'} and got none right, so neither would have paid.`,
              `3. turda ${s.race ? 'yarışı' : 'toplamla ödenmeyi'} seçtin ama hiç doğru yapmadın; ikisi de bir şey getirmezdi.`,
            )
          : s.race
            ? won
              ? t2(
                  `In round 3 you chose the race and got ${n3} right: it paid ${race}, where the sum would have paid ${n3}.`,
                  `3. turda yarışı seçtin ve ${n3} doğru yaptın: yarış ${race} para getirdi, toplamla ${n3} alırdın.`,
                )
              : t2(
                  `In round 3 you chose the race and got ${n3} right: it paid nothing, where the sum would have paid ${n3}.`,
                  `3. turda yarışı seçtin ve ${n3} doğru yaptın: yarış bir şey getirmedi, toplamla ${n3} alırdın.`,
                )
            : won
              ? t2(
                  `In round 3 you chose to be paid by the sum and got ${n3} right: the race would have paid ${race}.`,
                  `3. turda toplamla ödenmeyi seçtin ve ${n3} doğru yaptın: yarış ${race} para getirirdi.`,
                )
              : t2(
                  `In round 3 you chose to be paid by the sum and got ${n3} right: the race would have paid nothing.`,
                  `3. turda toplamla ödenmeyi seçtin ve ${n3} doğru yaptın: yarış bir şey getirmezdi.`,
                ),
      );
    }
    if (s.guess !== null) {
      const place = placeOf(n2, s.others, s.lots[0]),
        [ge, gt] = PLACES[s.guess - 1]!,
        [pe, pt] = PLACES[place - 1]!;
      out.push(
        s.guess === place
          ? t2(
              `You guessed you finished ${ge} in the race, and you did.`,
              `Yarışta ${gt} olduğunu tahmin ettin ve öyle oldu.`,
            )
          : t2(
              `You guessed you finished ${ge} in the race; you finished ${pe}.`,
              `Yarışta ${gt} olduğunu tahmin ettin; ${pt} oldun.`,
            ),
      );
    }
    out.push(
      t2(
        `Sums right: ${n1} in round 1, ${n2} in the race, ${n3} in round 3.`,
        `Doğru toplamlar: 1. turda ${n1}, yarışta ${n2}, 3. turda ${n3}.`,
      ),
    );
    return out;
  },
  poster: () => {
    const sum: Sum = { n: [23, 41, 17], choices: [81, 71, 82, 80], right: 0 };
    return {
      sums: [[sum], [sum], [sum]],
      others: [7, 8, 6],
      lots: [
        [0, 1, 2, 3],
        [0, 1, 2, 3],
      ],
      round: 1,
      phase: 'work',
      left: 12_000,
      tally: [[true, true, false, true, true, true, true], [true, true, true, false, true], []],
      guess: null,
      race: null,
      coins: 6,
    };
  },
};

function cap(w: string) {
  return w.charAt(0).toLocaleUpperCase('tr') + w.slice(1);
}

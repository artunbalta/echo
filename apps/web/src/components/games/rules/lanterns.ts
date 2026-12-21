/**
 * Lanterns (C138): Corsi's block-tapping task (Corsi, 1972), with the board's own layout: nine lanterns where Corsi's
 * nine blocks stand (the positions Kessels et al., 2000, measured, scaled into the picture). A row of them lights up,
 * one at a time, 600 ms lit and 250 ms dark; then the same row is tapped, in the same order.
 *
 * WHY THIS IS A GAME AND NOT A QUESTION. It is the oldest kind of game there is: the row grows by one each time it is
 * held, until it is not. Two rows at each length, from two lanterns up; one of the two right is enough to go on, both
 * wrong ends it, nine is the most. A wrong tap ends its row at once, and the picture shows where. Nothing is said in
 * words: the lanterns, and a line of dots for the row's length, are the whole game. The lanterns are not numbered, and
 * the keys 1 to 9 (in reading order) are not told: a number is a word, and a row of words is another task.
 *
 * THE VILLAGE'S QUESTION: none. Holding a path in mind is not one of the village's moments; the game is still played,
 * and still says what was done.
 *
 * WHAT IT SAYS AT THE END is the task's own measure, the longest row held (the span), how many rows were right of all
 * shown, and where the last rows broke.
 */
import { dice, shuffle, wait, type Answer, type Rules, type Two } from '../core';

/**
 * Where the nine stand, in the picture, in reading order (top to bottom): Corsi's board as Kessels et al. (2000) give
 * it in millimetres (x 15–195, y 20–155), times 1.55, centred. No two closer than 77.
 */
export const AT: readonly (readonly [number, number])[] = [
  [194, 37],
  [287, 53],
  [65, 84],
  [380, 99],
  [294, 146],
  [186, 177],
  [357, 192],
  [89, 231],
  [279, 247],
];
/** The shortest row and the longest. */
export const FIRST = 2;
export const LAST = 9;
/** How long a lantern is lit, and dark before the next. */
export const LIT_MS = 600;
export const DARK_MS = 250;

export interface Row {
  seq: readonly number[];
  /** The lanterns tapped, up to the first wrong one. */
  taps: readonly number[];
  right: boolean;
}

export interface State {
  /** Two rows of each length, rolled at the start: row `(length - 2) * 2 + trial`. */
  rolls: readonly (readonly number[])[];
  /** The length now, and which of its two rows. */
  len: number;
  trial: number;
  /** Before a row, showing it (lantern `j`, lit or the dark after it), tapping it, and a moment on how it went. */
  phase: 'ready' | 'show' | 'tap' | 'right' | 'wrong' | 'over';
  j: number;
  on: boolean;
  taps: readonly number[];
  done: Row[];
}

/** The row now. */
export const rowOf = (s: State) => s.rolls[(s.len - FIRST) * 2 + s.trial]!;

const LANTERNS: readonly Answer[] = AT.map((_, k) => ({
  say: [`Lantern ${k + 1}`, `${k + 1}. fener`],
  key: String(k + 1),
}));

const t2 = (en: string, tr: string): Two => [en, tr];
const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];

export const rules: Rules<State> = {
  id: 'lanterns',
  family: 'mind',
  name: ['Lanterns', 'Fenerler'],
  line: [
    'Watch the lanterns light up, then light them in the same order.',
    'Fenerlerin yanışını izle, sonra aynı sırayla yak.',
  ],
  from: ['Corsi block-tapping · Corsi, 1972', 'Corsi blok dokunma · Corsi, 1972'],
  looks: [
    'Most adults hold five or six in a row (Kessels et al., 2000).',
    'Çoğu yetişkin arka arkaya beş ya da altı tanesini aklında tutar (Kessels ve ark., 2000).',
  ],
  keys: ['When the last one goes out, tap or click them.', 'Sonuncusu sönünce onlara dokun ya da tıkla.'],
  moments: [],
  start: (seed) => {
    const r = dice(seed),
      all = AT.map((_, k) => k),
      rolls: number[][] = [];
    for (let len = FIRST; len <= LAST; len++)
      for (let trial = 0; trial < 2; trial++) {
        let row = shuffle(r, all).slice(0, len);
        // the second row of a length is never the first again
        while (trial && row.join() === rolls[rolls.length - 1]!.join()) row = shuffle(r, all).slice(0, len);
        rolls.push(row);
      }
    return { rolls, len: FIRST, trial: 0, phase: 'ready', j: 0, on: false, taps: [], done: [] };
  },
  ask: (s) => {
    switch (s.phase) {
      case 'over':
        return null;
      // the first row waits a little longer: the game is new
      case 'ready':
        return wait(s.done.length ? 900 : 1500);
      case 'show':
        return wait(s.on ? LIT_MS : DARK_MS);
      case 'tap':
        return { answers: LANTERNS, board: true };
      case 'right':
        return wait(800);
      case 'wrong':
        return wait(1300);
    }
  },
  answer: (s, i) => {
    const row = rowOf(s);
    switch (s.phase) {
      case 'over':
        return s;
      case 'ready':
        return { ...s, phase: 'show', j: 0, on: true };
      case 'show':
        if (s.on) return { ...s, on: false };
        return s.j + 1 < row.length ? { ...s, j: s.j + 1, on: true } : { ...s, phase: 'tap', taps: [] };
      case 'tap': {
        if (i < 0 || i >= AT.length) return s;
        const taps = [...s.taps, i],
          wrong = row[taps.length - 1] !== i;
        if (!wrong && taps.length < row.length) return { ...s, taps };
        return {
          ...s,
          taps,
          phase: wrong ? 'wrong' : 'right',
          done: [...s.done, { seq: row, taps, right: !wrong }],
        };
      }
      default: {
        const next = { ...s, phase: 'ready' as const, j: 0, on: false, taps: [] };
        if (s.trial === 0) return { ...next, trial: 1 };
        // on to the next length if one of the two was right; both wrong, or the longest done, is the end
        const pair = s.done.slice(-2);
        return pair.some((x) => x.right) && s.len < LAST
          ? { ...next, len: s.len + 1, trial: 0 }
          : { ...s, phase: 'over' };
      }
    }
  },
  points: (s) => s.done.reduce((n, x) => n + (x.right ? x.seq.length : 0), 0),
  progress: (s) => {
    const of = LAST - FIRST + 1;
    return s.phase === 'over' ? [of, of] : [s.len - FIRST + s.trial / 2, of];
  },
  saw: (s) => {
    const right = s.done.filter((x) => x.right),
      n = s.done.length,
      span = Math.max(0, ...right.map((x) => x.seq.length));
    const out: Two[] = [];
    if (span)
      out.push(
        t2(
          `The longest row you held was ${span} lanterns.`,
          `Aklında tuttuğun en uzun sıra ${span} fenerdi.`,
        ),
        right.length === n
          ? t2(`You lit all ${n} rows in the right order.`, `${n} sıranın hepsini doğru sırayla yaktın.`)
          : t2(
              `You lit ${right.length} of the ${n} rows in the right order.`,
              `${n} sıranın ${right.length} tanesini doğru sırayla yaktın.`,
            ),
      );
    // where it ended: the two rows that broke, or the longest row there is. With nothing held, one sentence says so
    // and where the two rows of two broke.
    const last = s.done.slice(-2);
    if (last.length === 2 && last.every((x) => !x.right) && last[0]!.seq.length === last[1]!.seq.length) {
      const len = last[0]!.seq.length,
        [a, b] = last.map((x) => x.taps.length);
      out.push(
        !span
          ? a === b
            ? t2(
                `Neither row of two came back in the right order: both broke at the ${ORD[a! - 1]} lantern.`,
                `İki fenerlik iki sıranın ikisi de doğru sırayla yanmadı: ikisi de ${a}. fenerde bozuldu.`,
              )
            : t2(
                `Neither row of two came back in the right order: one broke at the ${ORD[a! - 1]} lantern, the other at the ${ORD[b! - 1]}.`,
                `İki fenerlik iki sıranın ikisi de doğru sırayla yanmadı: biri ${a}. fenerde, öbürü ${b}. fenerde bozuldu.`,
              )
          : a === b
            ? t2(
                `Both rows of ${len} broke at the ${ORD[a! - 1]} lantern.`,
                `${len} fenerlik iki sıranın ikisi de ${a}. fenerde bozuldu.`,
              )
            : t2(
                `Both rows of ${len} broke: one at the ${ORD[a! - 1]} lantern, the other at the ${ORD[b! - 1]}.`,
                `${len} fenerlik iki sıranın ikisi de bozuldu: biri ${a}. fenerde, öbürü ${b}. fenerde.`,
              ),
      );
    } else if (span === LAST)
      out.push(
        t2('You went all the way to nine, the longest row there is.', 'En uzun sıraya, dokuza kadar çıktın.'),
      );
    if (!out.length)
      out.push(
        t2(
          'Neither row of two came back in the right order.',
          'İki fenerlik iki sıranın ikisi de doğru sırayla yanmadı.',
        ),
      );
    return out;
  },
  poster: () => ({
    rolls: [[2, 5, 1, 7]],
    len: FIRST,
    trial: 0,
    phase: 'show',
    j: 2,
    on: true,
    taps: [],
    done: [],
  }),
};

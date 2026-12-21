/**
 * The orchard (C138): the Experiential Discounting Task (Reynolds & Schiffbauer, 2004), in which a wait is really
 * waited. Each choice is some apples now, or ten from the tree after a few seconds: 3, 7 or 14. Choose the tree and the
 * seconds pass, there and then, with nothing to do but watch it ripen, before the next choice comes. The amount on offer
 * now starts at five for each wait and moves after every choice, as the study's adjusting amount did: up after
 * waiting, down after taking, here by two and a half and then by one and a quarter, so that by its third choice each
 * wait has found what ten apples after it are worth now.
 *
 * WHY THIS IS A GAME AND NOT A QUESTION. Both sides cost something that is real here: apples taken now are fewer, and
 * apples from the tree are paid for in seconds of one's own life, spent at once, which a question about money next
 * month never asks. The three waits come mixed, each once in every three choices, so that no wait is met twice in a
 * row and none is learned and then left. The amounts are honest to the quarter: what is shown is what goes into the
 * basket, a cut apple when the amount is not whole.
 *
 * THE VILLAGE'S QUESTION is the seed offered: taking it now, or planting it for more later. It is asked at every
 * choice, taking the apples now being "now" and waiting for the tree "plant".
 *
 * WHAT IT SAYS AT THE END is what ten apples after the longest wait and after the shortest were worth now, by where the
 * amounts settled (the last amount offered, a half-step up after waiting and down after taking), and how often and how
 * long one waited. The area under the curve of those worths (Myerson, Green & Warusawitharana, 2001), the one number
 * the studies compare, is worked out too (`area`), but not said: it would be a score of somebody.
 */
import { a, dice, say1, shuffle, tr1, wait, type Rules, type Two } from '../core';

/** The waits, seconds, and the apples the tree gives after any of them. */
export const DELAYS = [3, 7, 14] as const;
export const LATER = 10;
/** Amounts are kept in quarters of an apple: five at first, then steps of two and a half and of one and a quarter. */
export const Q = 4;
export const FIRST = 20;
export const STEPS = [10, 5] as const;
/** How long the apples taken take to reach the basket, and those picked from the tree, ms. */
export const TOOK_MS = 700;
export const PICKED_MS = 900;

export interface Choice {
  delay: number;
  /** The amount offered now, in quarters. */
  offer: number;
  waited: boolean;
}

export interface State {
  /** The nine waits, in the order they come: three rounds of the three, in an order rolled for each. */
  delays: number[];
  /** Which choice now. */
  k: number;
  /** Choosing; the apples taken going to the basket; the tree ripening; its apples going to the basket. */
  phase: 'choose' | 'took' | 'wait' | 'picked';
  choices: Choice[];
  /** Apples in the basket, in quarters. */
  basket: number;
}

/** The amount on offer now for the choice now, in quarters: five, moved by each earlier choice at the same wait. */
export function offerOf(s: State): number {
  const delay = s.delays[s.k]!;
  return s.choices
    .filter((c) => c.delay === delay)
    .reduce((q, c, j) => q + (c.waited ? 1 : -1) * (STEPS[j] ?? 0), FIRST);
}

/** What ten apples after `delay` were worth now, in apples: the last amount offered, and half the step that led to it,
 * up after a wait and down after taking. Null until the wait has been asked three times. */
export function worth(s: State, delay: number): number | null {
  const cs = s.choices.filter((c) => c.delay === delay);
  if (cs.length <= STEPS.length) return null;
  const last = cs[STEPS.length]!,
    half = STEPS[STEPS.length - 1]! / 2;
  return (last.offer + (last.waited ? half : -half)) / Q;
}

/** The area under the curve of worths, the waits as parts of the longest and the worths as parts of ten, from (0, 1). */
export function area(s: State): number | null {
  const ys = DELAYS.map((d) => worth(s, d));
  if (ys.some((y) => y === null)) return null;
  const pts = [[0, 1], ...DELAYS.map((d, k) => [d / DELAYS[DELAYS.length - 1]!, ys[k]! / LATER])];
  let sum = 0;
  for (let k = 1; k < pts.length; k++)
    sum += ((pts[k]![0]! - pts[k - 1]![0]!) * (pts[k]![1]! + pts[k - 1]![1]!)) / 2;
  return sum;
}

/** An amount of apples as it is written: whole apples, and a quarter, a half or three quarters of one. */
export function apples(q: number): string {
  const whole = Math.floor(q / Q),
    part = ['', '¼', '½', '¾'][q % Q]!;
  return whole || !part ? `${whole}${part}` : part;
}

const t2 = (en: string, tr: string): Two => [en, tr];

export const rules: Rules<State> = {
  id: 'orchard',
  family: 'chance',
  name: ['The orchard', 'Bahçe'],
  line: [
    'Pick apples now, or wait for the tree to give more.',
    'Elmayı şimdi topla, ya da ağaç daha çok versin diye bekle.',
  ],
  from: [
    'Experiential Discounting Task · Reynolds & Schiffbauer, 2004',
    'Deneyimsel İndirim Görevi · Reynolds ve Schiffbauer, 2004',
  ],
  looks: [
    'How fast a reward loses its worth with waiting is one of the most studied differences between people, and goes with habits such as smoking.',
    'Bir ödülün beklendikçe ne kadar hızlı değer kaybettiği, insanlar arasında en çok çalışılmış farklardan biridir; sigara gibi alışkanlıklarla birlikte gider.',
  ],
  scoreDrawn: true,
  moments: [
    {
      kind: 'seed-offer',
      verbs: ['now', 'plant'],
      said: {
        now: ['now', 'şimdi'],
        plant: ['wait', 'bekle'],
      },
    },
  ],
  start: (seed) => {
    const r = dice(seed),
      delays: number[] = [];
    // three rounds of the three waits, never the same wait twice in a row
    for (let round = 0; round < DELAYS.length; round++) {
      let next = shuffle(r, DELAYS);
      while (next[0] === delays[delays.length - 1]) next = shuffle(r, DELAYS);
      delays.push(...next);
    }
    return { delays, k: 0, phase: 'choose', choices: [], basket: 0 };
  },
  ask: (s) => {
    if (s.k >= s.delays.length) return null;
    const delay = s.delays[s.k]!;
    if (s.phase === 'took') return wait(TOOK_MS);
    if (s.phase === 'wait') return wait(delay * 1000);
    if (s.phase === 'picked') return wait(PICKED_MS);
    const now = apples(offerOf(s));
    return {
      answers: [
        a(`${now} now`, `${now} şimdi`, 'now', 'ArrowLeft'),
        a(`${LATER} in ${delay} s`, `${delay} sn sonra ${LATER}`, 'plant', 'ArrowRight'),
      ],
      asks: true,
    };
  },
  answer: (s, i) => {
    switch (s.phase) {
      case 'choose': {
        if (i !== 0 && i !== 1) return s;
        const offer = offerOf(s),
          choice = { delay: s.delays[s.k]!, offer, waited: i === 1 };
        return i === 0
          ? { ...s, phase: 'took', choices: [...s.choices, choice], basket: s.basket + offer }
          : { ...s, phase: 'wait', choices: [...s.choices, choice] };
      }
      case 'wait':
        return { ...s, phase: 'picked', basket: s.basket + LATER * Q };
      default:
        return { ...s, k: s.k + 1, phase: 'choose' };
    }
  },
  points: (s) => s.basket / Q,
  progress: (s) => [s.k, s.delays.length],
  saw: (s) => {
    const out: Two[] = [];
    const long = worth(s, 14),
      short = worth(s, 3);
    if (long !== null)
      out.push(
        t2(
          `Ten apples in 14 seconds were worth about ${say1(long)} apples now to you.`,
          `14 saniye sonra gelecek on elma, senin için şimdi alınacak yaklaşık ${tr1(long)} elma değerindeydi.`,
        ),
      );
    if (short !== null)
      out.push(
        t2(
          `Ten apples in 3 seconds were worth about ${say1(short)} now.`,
          `3 saniye sonra gelecek on elma ise yaklaşık ${tr1(short)} elma değerindeydi.`,
        ),
      );
    const waits = s.choices.filter((c) => c.waited),
      n = s.choices.length,
      secs = waits.reduce((t, c) => t + c.delay, 0);
    if (n)
      out.push(
        !waits.length
          ? t2(
              `You never waited: all ${n} times you took the apples now.`,
              `Hiç beklemedin: ${n} seçimin hepsinde elmaları hemen aldın.`,
            )
          : t2(
              `You waited ${waits.length} of ${n} times, ${secs} seconds in all.`,
              waits.length === n
                ? `${n} seçimin hepsinde bekledin, toplam ${secs} saniye.`
                : `${n} seçimin ${waits.length} tanesinde bekledin, toplam ${secs} saniye.`,
            ),
      );
    return out;
  },
  poster: () => ({
    delays: [3, 14, 7, 14, 7, 3, 7, 3, 14],
    k: 2,
    phase: 'choose',
    choices: [
      { delay: 3, offer: 20, waited: true },
      { delay: 14, offer: 20, waited: false },
    ],
    basket: 60,
  }),
};

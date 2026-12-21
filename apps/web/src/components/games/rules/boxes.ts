/**
 * Black or white (C138): the Information Sampling Task (Clark, Robbins, Ersche & Sahakian, 2006), as it was made: a
 * five by five grid of covered boxes, each black or white underneath, and one colour in the majority. Open as many as
 * you like, one at a time, and say which colour there is more of whenever you are ready. Here the majority is 13 to 17
 * of the 25, each as likely, and which colour it is is a coin's toss.
 *
 * WHY THIS IS A GAME AND NOT A QUESTION. Every box opened is a real trade, as in the study's two kinds of round: in a
 * free round opening costs nothing and only time stands between you and being sure (right +100, wrong −100); in a
 * costly round the prize starts at 250 and every box opened takes 10 from it (wrong is −100 still), so being surer is
 * bought with what being right would pay. The kinds come two at a time, free first, so that each is played twice
 * before it changes. Nobody is told how sure the boxes make them; after each round every box is shown, so that what
 * was hidden can be seen beside what was opened.
 *
 * HOW SURE THE BOXES MADE YOU is worked out at each saying, from the boxes opened: the chance that the colour said is
 * the majority, given the game's own rule (each majority from 13 to 17 as likely, the boxes in any order). The study's
 * own formula (`clark`) took every unopened box to be a coin's toss whatever had been seen, which Bennett and others
 * (2017) showed gives too little: the colours already seen say something of those not yet seen. Both are kept.
 *
 * THE VILLAGE'S QUESTION is the lookout rock: climbing up to look further, or sitting down with what is known. It is
 * asked at every step where both are open, opening a box being the look and saying a colour the sitting down; once
 * every box is open there is nothing left to look at, and it is not asked.
 *
 * WHAT IT SAYS AT THE END is the study's own measures: how many boxes were opened before saying, in the free rounds and
 * the costly ones; how sure the boxes opened made the colour said, on average; and how many were right.
 */
import { a, dice, int, mean, say1, shuffle, tr1, wait, type Rules, type Two } from '../core';

/** Boxes, and how many of the majority colour there may be: 13 to 17, each as likely. */
export const N = 25;
export const FEWEST = 13;
export const MOST = 17;
/** What a round pays: right in a free round, wrong in any, a costly round's prize at first and what a box takes. */
export const WIN = 100;
export const LOSS = 100;
export const START = 250;
export const COST = 10;
/** The rounds, two of a kind at a time, free first. */
export type Kind = 'free' | 'costly';
export const KINDS: readonly Kind[] = [
  'free',
  'free',
  'costly',
  'costly',
  'free',
  'free',
  'costly',
  'costly',
];
/** How long a round's kind is shown before it starts, and every box after it is said, ms. */
export const INTRO_MS = 1000;
export const SHOWN_MS = 1500;

export interface Round {
  kind: Kind;
  /** Each box, in reading order: black underneath, or white. */
  black: readonly boolean[];
}

export interface Said {
  kind: Kind;
  /** Boxes opened before saying. */
  opened: number;
  /** The colour said. */
  black: boolean;
  right: boolean;
  /** The chance that the colour said was the majority, from the boxes opened: by the game's own rule (`sure`), and by
   * the study's formula (`clark`). */
  p: number;
  clark: number;
  /** What the round paid. */
  won: number;
}

export interface State {
  rounds: Round[];
  /** Which round now. */
  r: number;
  /** The round's kind, shown; boxes being opened; every box shown after saying. */
  phase: 'intro' | 'open' | 'shown' | 'over';
  /** The boxes opened this round, in the order they were opened. */
  open: number[];
  points: number;
  said: Said[];
}

/** n choose k, as a number: exact enough for a grid of 25. */
export function choose(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let x = 1;
  for (let i = 1; i <= k; i++) x = (x * (n - k + i)) / i;
  return x;
}

/**
 * The chance that a colour is the majority, when `mine` boxes of it and `other` of the other colour have been opened:
 * over the ten counts the colour can have (8 to 17), each as likely before anything is seen, each weighed by how likely
 * it makes what was seen.
 */
export function sure(mine: number, other: number): number {
  const n = N - mine - other;
  let yes = 0,
    all = 0;
  for (let c = N - MOST; c <= MOST; c++) {
    const w = choose(n, c - mine) / choose(N, c);
    all += w;
    if (2 * c > N) yes += w;
  }
  return all ? yes / all : 0.5;
}

/** The study's formula: each unopened box a coin's toss, whatever has been seen. */
export function clark(mine: number, other: number): number {
  const n = N - mine - other;
  let p = 0;
  for (let x = Math.max(0, Math.ceil(N / 2) - mine); x <= n; x++) p += choose(n, x);
  return p / 2 ** n;
}

/** The boxes still covered, in reading order. */
export const closed = (s: State) => Array.from({ length: N }, (_, j) => j).filter((j) => !s.open.includes(j));
/** What being right pays now. */
export const prize = (s: State) =>
  s.rounds[s.r]!.kind === 'free' ? WIN : Math.max(0, START - COST * s.open.length);
/** The boxes opened this round, by colour. */
export const seen = (s: State) => {
  const black = s.open.filter((j) => s.rounds[s.r]!.black[j]).length;
  return { black, white: s.open.length - black };
};

const t2 = (en: string, tr: string): Two => [en, tr];

export const rules: Rules<State> = {
  id: 'boxes',
  family: 'chance',
  name: ['Black or white', 'Siyah mı beyaz mı'],
  line: [
    'Open boxes until you can say which colour there is more of.',
    'Hangi renkten daha çok olduğunu söyleyebilene kadar kutu aç.',
  ],
  from: ['Information Sampling Task · Clark et al., 2006', 'Bilgi Toplama Görevi · Clark ve ark., 2006'],
  looks: [
    'Saying before the evidence is in is what the task was made to see; the study called it reflection impulsivity.',
    'Kanıt toplanmadan karar vermek, görevin görmek için yapıldığı şeydir; çalışma buna düşünme dürtüselliği dedi.',
  ],
  keys: [
    'Tap a box, or press space, to open one. Tap a colour, or press ← or →, to say.',
    'Kutu açmak için bir kutuya dokun ya da boşluk tuşuna bas. Söylemek için bir renge dokun ya da ← veya → tuşuna bas.',
  ],
  scoreDrawn: true,
  moments: [
    {
      kind: 'lookout-rock',
      verbs: ['look-out', 'sit'],
      said: {
        'look-out': ['open another', 'bir tane daha aç'],
        sit: ['say', 'söyle'],
      },
    },
  ],
  start: (seed) => {
    const r = dice(seed);
    return {
      rounds: KINDS.map((kind) => {
        const most = int(r, FEWEST, MOST),
          black = r() < 0.5;
        const boxes = Array.from({ length: N }, (_, j) => (j < most ? black : !black));
        return { kind, black: shuffle(r, boxes) };
      }),
      r: 0,
      phase: 'intro',
      open: [],
      points: 0,
      said: [],
    };
  },
  ask: (s) => {
    if (s.phase === 'over') return null;
    if (s.phase === 'intro') return wait(INTRO_MS);
    if (s.phase === 'shown') return wait(SHOWN_MS);
    const shut = closed(s);
    return {
      answers: [
        a('Black', 'Siyah', 'sit', 'ArrowLeft'),
        a('White', 'Beyaz', 'sit', 'ArrowRight'),
        // any box tells as much as any other: the space bar opens the first still covered
        ...shut.map((j, k) =>
          a(`Open box ${j + 1}`, `${j + 1}. kutuyu aç`, 'look-out', k === 0 ? ' ' : undefined),
        ),
      ],
      // with every box open there is nothing to look at, and saying is no choice
      asks: shut.length > 0,
      board: true,
    };
  },
  answer: (s, i) => {
    switch (s.phase) {
      case 'intro':
        return { ...s, phase: 'open', open: [] };
      case 'open': {
        if (i === 0 || i === 1) {
          const round = s.rounds[s.r]!,
            black = i === 0,
            more = round.black.filter(Boolean).length * 2 > N;
          const { black: b, white: w } = seen(s),
            [mine, other] = black ? [b, w] : [w, b];
          const right = black === more,
            won = right ? prize(s) : -LOSS;
          return {
            ...s,
            phase: 'shown',
            points: s.points + won,
            said: [
              ...s.said,
              {
                kind: round.kind,
                opened: s.open.length,
                black,
                right,
                p: sure(mine, other),
                clark: clark(mine, other),
                won,
              },
            ],
          };
        }
        const j = closed(s)[i - 2];
        return j === undefined ? s : { ...s, open: [...s.open, j] };
      }
      case 'shown':
        return s.r + 1 >= s.rounds.length
          ? { ...s, phase: 'over' }
          : { ...s, r: s.r + 1, phase: 'intro', open: [] };
      default:
        return s;
    }
  },
  points: (s) => s.points,
  progress: (s) => [s.said.length, KINDS.length],
  saw: (s) => {
    const out: Two[] = [];
    const opened = (k: Kind) => s.said.filter((x) => x.kind === k).map((x) => x.opened);
    const free = opened('free'),
      costly = opened('costly');
    if (free.length && costly.length)
      out.push(
        t2(
          `Before saying you opened ${say1(mean(free))} boxes on average in the free rounds, and ${say1(mean(costly))} in the costly ones.`,
          `Söylemeden önce ücretsiz turlarda ortalama ${tr1(mean(free))} kutu açtın, ücretli turlarda ${tr1(mean(costly))}.`,
        ),
      );
    if (s.said.length) {
      const p = Math.round(100 * mean(s.said.map((x) => x.p)));
      out.push(
        t2(
          `On average, when you said, the boxes you had opened gave you a ${p} in 100 chance of being right.`,
          `Söylediğin anlarda, açtığın kutulara göre ortalama 100’de ${p} ihtimalle haklıydın.`,
        ),
      );
      const right = s.said.filter((x) => x.right).length,
        of = s.said.length;
      out.push(
        t2(
          `You were right in ${right} of ${of} rounds.`,
          right === 0
            ? `${of} turun hiçbirinde haklı çıkmadın.`
            : right === of
              ? `${of} turun hepsinde haklı çıktın.`
              : `${of} turun ${right} tanesinde haklı çıktın.`,
        ),
      );
    }
    return out;
  },
  poster: () => ({
    // a free round some way in: seven black and two white opened, sixteen black underneath
    rounds: [{ kind: 'free', black: [...'B.BB.BB.BB.BB.BB.BB.BB.B.'].map((c) => c === 'B') }],
    r: 0,
    phase: 'open',
    open: [0, 2, 6, 8, 11, 13, 17, 21, 24],
    points: 200,
    said: [],
  }),
};

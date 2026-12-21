/**
 * Towers (C138): the Tower of London (Shallice, 1982). Three pegs that hold three, two and one ball, three balls told
 * apart by their look (solid, ringed, striped), and a small picture of how they should stand. A ball is lifted from the
 * top of a peg and put on a peg with room; that is a move.
 *
 * WHY THIS IS A GAME AND NOT A QUESTION. Every problem has a least number of moves, counted exactly (breadth first over
 * the 36 ways the balls can stand), and the picture says it beside the moves made. So each move is a real choice: the
 * obvious one, a ball straight to where it goes, is often the one that costs two more later, because another ball has
 * to be got out of the way first. That is the task's whole point, as Shallice made it: the hard problems are the ones
 * where the plan has to be made before the hand moves. Twelve problems, from two moves to six. Each begins where the
 * last one ended, so the balls never jump; a problem that runs to twice its least and four more is given up, without
 * showing the way, and the next one begins.
 *
 * THE VILLAGE'S QUESTION: none. Planning is not one of the village's moments; the game is still played, and still says
 * what was done.
 *
 * WHAT IT SAYS AT THE END is the task's own two measures: problems solved in the fewest moves there are, and how long
 * somebody looked before the first move on the long problems against the short ones (the "initial thinking time" of
 * Owen et al., 1990). The first problem is left out of the times: it is when the game itself is being learned. And
 * the moves made in all, against the fewest that would have done.
 */
import { dice, mean, say1, tr1, wait, type Answer, type Rules, type Two } from '../core';

/** A ball: solid black, white with a ring, striped. */
export type Ball = 0 | 1 | 2;
/** The three pegs, each from the bottom up. */
export type Pegs = readonly (readonly Ball[])[];

/** How many balls each peg holds, left to right. */
export const ROOM = [3, 2, 1] as const;
/** The least number of moves of each problem, in the order they come. */
export const LEAST = [2, 2, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6] as const;
/** The moves a problem allows before it is given up: twice its least, and four more. */
export const most = (least: number) => 2 * least + 4;
/** Points for a problem solved in the fewest moves, and in more. */
export const BEST = 10;
export const SOLVED = 5;

export const key = (p: Pegs) => p.map((x) => x.join('')).join('|');

/** The 36 ways three balls can stand on pegs of three, two and one. */
export const ALL: readonly Pegs[] = (() => {
  const out: Ball[][][] = [];
  const go = (p: Ball[][], left: Ball[]) => {
    if (!left.length) return void out.push(p.map((x) => [...x]));
    for (let j = 0; j < 3; j++) {
      if (p[j]!.length >= ROOM[j]!) continue;
      p[j]!.push(left[0]!);
      go(p, left.slice(1));
      p[j]!.pop();
    }
  };
  const orders: Ball[][] = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];
  for (const o of orders) go([[], [], []], o);
  const seen = new Set<string>();
  return out.filter((p) => !seen.has(key(p)) && !!seen.add(key(p)));
})();

/** The pegs after the top ball of `from` is put on `to`; null where there is no ball or no room. */
export function moved(p: Pegs, from: number, to: number): Pegs | null {
  const a = p[from],
    b = p[to];
  if (from === to || !a?.length || !b || b.length >= ROOM[to]!) return null;
  return p.map((x, j) => (j === from ? x.slice(0, -1) : j === to ? [...x, a[a.length - 1]!] : x));
}

/** How many moves each arrangement is from `p`: breadth first, so each count is the least there is. */
export function far(p: Pegs): Map<string, number> {
  const d = new Map([[key(p), 0]]),
    queue = [p];
  for (let q = 0; q < queue.length; q++) {
    const at = queue[q]!,
      n = d.get(key(at))!;
    for (let from = 0; from < 3; from++)
      for (let to = 0; to < 3; to++) {
        const next = moved(at, from, to);
        if (!next || d.has(key(next))) continue;
        d.set(key(next), n + 1);
        queue.push(next);
      }
  }
  return d;
}

/** A problem, as it went. */
export interface Problem {
  goal: Pegs;
  least: number;
  moves: number;
  solved: boolean;
  /** Milliseconds from the picture shown to the first ball lifted. */
  think: number;
}

export interface State {
  /** One roll a problem: which of the arrangements its least number of moves away is the one to make. */
  rolls: readonly number[];
  /** The balls as they stand, without the one in the hand. */
  pegs: Pegs;
  /** The ball in the hand, and the peg it was lifted from. */
  held: { peg: number; ball: Ball } | null;
  /** The problem now: which, the arrangement to make, its least moves, and the moves made. */
  k: number;
  goal: Pegs;
  least: number;
  moves: number;
  /** Milliseconds so far before the first ball was lifted, and whether it has been. */
  think: number;
  lifted: boolean;
  /** Playing, or a moment on what the problem came to. */
  phase: 'play' | 'solved' | 'out';
  done: Problem[];
}

/** Problem `k`, from the balls as they stand: the goal is one of the arrangements exactly its least moves away. */
function begin(s: State, k: number): State {
  const least = LEAST[k]!,
    d = far(s.pegs),
    at = ALL.filter((p) => d.get(key(p)) === least);
  return {
    ...s,
    k,
    goal: at[Math.floor(s.rolls[k]! * at.length)]!,
    least,
    moves: 0,
    think: 0,
    lifted: false,
    phase: 'play',
  };
}

/**
 * A peg the hand can take now: one with a ball to lift, or, with a ball in the hand, another peg with room. Putting a
 * ball back where it came from is no move, so it is not among the answers on offer (the picture takes it, and its
 * key): a hand that only ever took the first answer would otherwise lift and put back for ever.
 */
export const open = (s: Pick<State, 'pegs' | 'held'>, j: number) =>
  s.held ? j !== s.held.peg && s.pegs[j]!.length < ROOM[j]! : s.pegs[j]!.length > 0;

const peg = (j: number, hide: boolean): Answer => ({
  say: [`Peg ${j + 1}`, `${j + 1}. çubuk`],
  key: String(j + 1),
  hide,
});

const t2 = (en: string, tr: string): Two => [en, tr];

export const rules: Rules<State> = {
  id: 'towers',
  family: 'mind',
  name: ['Towers', 'Kuleler'],
  line: [
    'Make yours look like the small picture, in as few moves as you can.',
    'Seninkini küçük resimdeki gibi yap, olabildiğince az hamlede.',
  ],
  from: ['Tower of London · Shallice, 1982', 'Londra Kulesi · Shallice, 1982'],
  looks: [
    'It was made to show what planning loses when the front of the brain is hurt (Shallice, 1982).',
    'Beynin ön kısmı zarar gördüğünde planlamanın neyini kaybettiğini göstermek için yapıldı (Shallice, 1982).',
  ],
  keys: [
    'Tap a peg to lift its top ball, then the peg to put it on. Keys 1, 2 and 3 are the pegs.',
    'Bir çubuğa dokun, en üstteki top kalksın; sonra koyacağın çubuğa dokun. 1, 2 ve 3 tuşları çubuklardır.',
  ],
  moments: [],
  start: (seed) => {
    const r = dice(seed);
    const pegs = ALL[Math.floor(r() * ALL.length)]!;
    return begin(
      {
        rolls: LEAST.map(() => r()),
        pegs,
        held: null,
        k: 0,
        goal: pegs,
        least: 0,
        moves: 0,
        think: 0,
        lifted: false,
        phase: 'play',
        done: [],
      },
      0,
    );
  },
  ask: (s) => {
    if (s.k >= LEAST.length) return null;
    // a moment on what the problem came to, and the next picture
    if (s.phase !== 'play') return wait(s.phase === 'solved' ? 900 : 1300);
    return { answers: [0, 1, 2].map((j) => peg(j, !open(s, j))), board: true };
  },
  answer: (s, i, ms = 0) => {
    if (s.phase !== 'play') return s.k + 1 >= LEAST.length ? { ...s, k: s.k + 1 } : begin(s, s.k + 1);
    // the time before the first ball is lifted is the plan's
    const think = s.lifted ? s.think : s.think + ms;
    if (!s.held) {
      const from = s.pegs[i];
      if (!from?.length) return { ...s, think };
      return {
        ...s,
        think,
        lifted: true,
        held: { peg: i, ball: from[from.length - 1]! },
        pegs: s.pegs.map((x, j) => (j === i ? x.slice(0, -1) : x)),
      };
    }
    const put = (j: number) => s.pegs.map((x, k) => (k === j ? [...x, s.held!.ball] : x));
    // put back where it was lifted from: no move
    if (i === s.held.peg) return { ...s, held: null, pegs: put(i) };
    if (!s.pegs[i] || s.pegs[i]!.length >= ROOM[i]!) return s;
    const pegs = put(i),
      moves = s.moves + 1,
      solved = key(pegs) === key(s.goal),
      next: State = { ...s, pegs, held: null, moves };
    if (!solved && moves < most(s.least)) return next;
    return {
      ...next,
      phase: solved ? 'solved' : 'out',
      done: [...s.done, { goal: s.goal, least: s.least, moves, solved, think: s.think }],
    };
  },
  points: (s) => s.done.reduce((n, p) => n + (!p.solved ? 0 : p.moves === p.least ? BEST : SOLVED), 0),
  progress: (s) => [s.done.length, LEAST.length],
  saw: (s) => {
    const n = s.done.length,
      best = s.done.filter((p) => p.solved && p.moves === p.least).length,
      more = s.done.filter((p) => p.solved && p.moves > p.least).length;
    const out: Two[] = [];
    out.push(
      n && best === n
        ? t2(
            `You solved all ${n} in the fewest moves there are.`,
            `${n} problemin hepsini olabilecek en az hamleyle çözdün.`,
          )
        : best
          ? t2(
              `You solved ${best} of the ${n} in the fewest moves there are${more ? `, and ${more === 1 ? 'one other' : `${more} others`} in more moves` : ''}.`,
              `${n} problemin ${best} tanesini olabilecek en az hamleyle çözdün${more ? `; ${more} tanesini de daha çok hamleyle` : ''}.`,
            )
          : t2(
              `You solved none of the ${n} in the fewest moves there are${more ? `, and ${more} in more moves` : ''}.`,
              `${n} problemin hiçbirini olabilecek en az hamleyle çözemedin${more ? `; ${more} tanesini daha çok hamleyle çözdün` : ''}.`,
            ),
    );
    // the plan's time: before the first ball, on the long problems and on the short ones (the first is the learning)
    const long = s.done.filter((p) => p.least >= 5),
      short = s.done.filter((p, k) => k > 0 && p.least <= 3);
    if (long.length && short.length) {
      const a = mean(long.map((p) => p.think)) / 1000,
        b = mean(short.map((p) => p.think)) / 1000;
      out.push(
        t2(
          `Before the first move you thought for ${say1(a)} seconds on the five- and six-move problems, and ${say1(b)} on the two- and three-move ones.`,
          `İlk hamleden önce beş ve altı hamlelik problemlerde ${tr1(a)} saniye, iki ve üç hamlelik olanlarda ${tr1(b)} saniye düşündün.`,
        ),
      );
    }
    const made = s.done.reduce((x, p) => x + p.moves, 0),
      least = s.done.reduce((x, p) => x + p.least, 0);
    // all in the fewest moves is said already; otherwise how many moves went where fewer would have done
    if (made > least)
      out.push(
        t2(
          `You made ${made} moves in all, where ${least} would have done.`,
          `Toplam ${made} hamle yaptın; ${least} hamle yeterdi.`,
        ),
      );
    return out;
  },
  poster: () => ({
    rolls: [],
    pegs: [[1], [2], []],
    held: { peg: 0, ball: 0 },
    k: 0,
    goal: [[2, 0], [1], []],
    least: 3,
    moves: 1,
    think: 0,
    lifted: true,
    phase: 'play',
    done: [],
  }),
};

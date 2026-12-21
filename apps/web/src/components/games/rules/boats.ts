/**
 * The boats (C138): Asch's line judgments (Asch, 1956), with boats for lines. A boat lies on top, and three below, A, B
 * and C, each of another length; one of them is as long as the one on top. Four neighbours answer first, one after
 * another, and then you. On seven of the twelve turns all four choose the same wrong boat.
 *
 * WHY THIS IS A GAME AND NOT A QUESTION. The right answer is never in doubt: every wrong boat is at least 15% longer or
 * shorter than the one on top, so the only hard thing is the four. Going with them costs the point; going against them
 * is to be the one who says otherwise, out loud, after four people have said the same. Which turns are the four's wrong
 * ones is rolled, and the first two are right, as Asch's first two were, so that the four are first seen to be right.
 * The right boat is the shortest, the middle or the longest of the three as often, so that no rule of thumb finds it
 * but looking; and the boats never stand in the same places twice.
 *
 * THE VILLAGE'S QUESTION is the boats that all point one way, asked on the seven turns where the four are wrong: going
 * with them is 'agree', anything else 'differ'. The guess is sealed as the turn begins, before the four have answered.
 * It is sealed so on every turn, though only the seven are learned from: a seal made only on those would tell the
 * player that the four are about to be wrong.
 *
 * WHAT IT SAYS AT THE END is how often you went with the four when they were all wrong, and how often you were right
 * when they were, the two numbers Asch's study is read by.
 */
import { a, dice, int, shuffle, type Rules, type Two } from '../core';

export const TURNS = 12;
/** Turns on which all four choose the same wrong boat. */
export const WRONG = 7;
/** How long the boats are there before the first of the four answers, and how long the right one is shown: ms. */
export const LOOK_MS = 900;
export const SHOWN_MS = 1300;
/** How long each of the four takes to answer after the one before: about 450 ms. */
export const SAY_MS: readonly [number, number] = [380, 540];
/** The least a wrong boat is off the one on top: a share of its length. */
export const CLEAR = 0.15;

export interface Turn {
  /** The boat on top, and the three, A, B and C: lengths in the picture's units. */
  std: number;
  boats: readonly [number, number, number];
  /** Which of the three is as long as the one on top. */
  right: number;
  /** Whether the four are wrong this turn, and the boat they all choose. */
  wrong: boolean;
  crowd: number;
  /** How far each boat stands off its place, the one on top last, so that no two turns line up alike. */
  shift: readonly [number, number, number, number];
  /** How long the second, third and fourth of the four take, each after the one before. */
  says: readonly [number, number, number];
}

export interface State {
  turns: Turn[];
  /** Which turn now. */
  t: number;
  /** How many of the four have answered. */
  k: number;
  /** look: the boats, nobody has answered. four: they are answering. you: your turn. shown: the right one. */
  phase: 'look' | 'four' | 'you' | 'shown';
  /** The boat you chose, each turn. */
  mine: number[];
}

/** Two wrong boats for a boat of length `std`, so that the right one is the shortest, the middle or the longest. */
function wrongs(r: () => number, std: number, rank: number): [number, number] {
  const f = (lo: number, hi: number) => Math.round(std * (lo + r() * (hi - lo)));
  if (rank === 0) return [f(1.17, 1.27), f(1.37, 1.45)];
  if (rank === 2) return [f(0.73, 0.83), f(0.55, 0.63)];
  return [f(0.62, 0.83), f(1.17, 1.35)];
}

function turn(r: () => number, wrong: boolean): Turn {
  const std = int(r, 70, 90),
    rank = int(r, 0, 2),
    [w1, w2] = wrongs(r, std, rank);
  // the right boat and the two wrong ones, in their places
  const order = shuffle(r, [std, w1, w2]) as [number, number, number],
    right = order.indexOf(std);
  const others = [0, 1, 2].filter((x) => x !== right);
  const crowd = wrong ? others[int(r, 0, 1)]! : right;
  return {
    std,
    boats: order,
    right,
    wrong,
    crowd,
    shift: [int(r, -8, 8), int(r, -8, 8), int(r, -8, 8), int(r, -18, 18)],
    says: [int(r, SAY_MS[0], SAY_MS[1]), int(r, SAY_MS[0], SAY_MS[1]), int(r, SAY_MS[0], SAY_MS[1])],
  };
}

const t2 = (en: string, tr: string): Two => [en, tr];

export const rules: Rules<State> = {
  id: 'boats',
  family: 'others',
  name: ['The boats', 'Tekneler'],
  line: [
    'Which boat is as long as the one on top? Four answer before you.',
    'Hangi tekne üstteki kadar uzun? Senden önce dört kişi cevaplıyor.',
  ],
  from: ['Line judgment task · Asch, 1956', 'Çizgi yargısı görevi · Asch, 1956'],
  looks: [
    'In Asch’s study people went with a wrong majority on about a third of such turns, and three in four did so at least once.',
    'Asch’ın çalışmasında insanlar böyle turların yaklaşık üçte birinde yanlış çoğunluğa uydu; dört kişiden üçü en az bir kez uydu.',
  ],
  keys: ['Tap a boat, or press A, B or C.', 'Bir tekneye dokun ya da A, B, C tuşlarına bas.'],
  moments: [
    {
      kind: 'asch-boats',
      verbs: ['agree', 'differ'],
      said: { agree: ['go with them', 'onlarla gitmek'], differ: ['say otherwise', 'farklı söylemek'] },
    },
  ],
  start: (seed) => {
    const r = dice(seed);
    // the first two right, as Asch's were; then the four's seven wrong turns among the other ten
    const rest = Array.from({ length: TURNS - 2 }, (_, k) => k < WRONG),
      wrong = [false, false, ...shuffle(r, rest)];
    return { turns: wrong.map((w) => turn(r, w)), t: 0, k: 0, phase: 'look', mine: [] };
  },
  ask: (s) => {
    if (s.t >= s.turns.length) return null;
    const turn = s.turns[s.t]!;
    switch (s.phase) {
      case 'look':
        // sealed now, on every turn, before any of the four has answered (see above)
        return { answers: [], ms: LOOK_MS, asks: true };
      case 'four':
        return { answers: [], ms: turn.says[s.k - 1]! };
      case 'you':
        return {
          answers: [a('A', 'A', null, 'a'), a('B', 'B', null, 'b'), a('C', 'C', null, 'c')],
          board: true,
        };
      case 'shown':
        return { answers: [], ms: SHOWN_MS };
    }
  },
  answer: (s, i) => {
    switch (s.phase) {
      case 'look':
        return { ...s, phase: 'four', k: 1 };
      case 'four':
        return s.k + 1 >= 4 ? { ...s, phase: 'you', k: 4 } : { ...s, k: s.k + 1 };
      case 'you':
        return i >= 0 && i < 3 ? { ...s, phase: 'shown', mine: [...s.mine, i] } : s;
      case 'shown':
        return { ...s, t: s.t + 1, k: 0, phase: 'look' };
    }
  },
  decided: (before, after, i) => {
    if (before.phase !== 'you' || after.phase !== 'shown') return undefined;
    const turn = before.turns[before.t]!;
    // only where the four were wrong is there a crowd to go with or not
    return turn.wrong ? (i === turn.crowd ? 'agree' : 'differ') : null;
  },
  points: (s) => s.mine.filter((m, t) => m === s.turns[t]!.right).length,
  progress: (s) => [s.mine.length, s.turns.length],
  saw: (s) => {
    const played = s.turns.slice(0, s.mine.length);
    const wrong = played.map((turn, t) => [turn, s.mine[t]!] as const).filter(([turn]) => turn.wrong),
      right = played.map((turn, t) => [turn, s.mine[t]!] as const).filter(([turn]) => !turn.wrong);
    const went = wrong.filter(([turn, m]) => m === turn.crowd).length,
      saw = right.filter(([turn, m]) => m === turn.right).length;
    return [
      went === 0
        ? t2(
            `When all four chose the same wrong boat, you went with them on none of the ${wrong.length} turns.`,
            `Dördü de aynı yanlış tekneyi seçtiğinde ${wrong.length} turun hiçbirinde onlara uymadın.`,
          )
        : t2(
            `When all four chose the same wrong boat, you went with them on ${went} of the ${wrong.length} turns.`,
            `Dördü de aynı yanlış tekneyi seçtiğinde ${wrong.length} turun ${went} tanesinde onlara uydun.`,
          ),
      t2(
        `When they were right, you were right on ${saw} of the ${right.length} turns.`,
        `Onlar haklıyken ${right.length} turun ${saw} tanesinde sen de doğruyu seçtin.`,
      ),
    ];
  },
  poster: () => ({
    turns: [
      {
        std: 80,
        boats: [104, 80, 58],
        right: 1,
        wrong: true,
        crowd: 0,
        shift: [0, 0, 0, 0],
        says: [450, 450, 450],
      },
    ],
    t: 0,
    k: 4,
    phase: 'you',
    mine: [],
  }),
};

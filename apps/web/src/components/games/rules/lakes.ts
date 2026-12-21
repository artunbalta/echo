/**
 * Two lakes (C138): the Horizon task (Wilson, Geana, White, Ludvig & Cohen, 2014), as it was made. Two lakes, and each
 * cast catches a number of fish around that lake's own average, which nobody is told: one lake's average is 40 or 60,
 * the other's is 4, 8, 12 or 20 away from it, and a cast lands about 8 either side of its lake's. Every day has new
 * lakes. Four casts are made for you first, three in one lake and one in the other, or two and two; then you cast,
 * once on some days and six times on others, and the hooks say which before the first cast is made for you.
 *
 * WHY THIS IS A GAME AND NOT A QUESTION. Every cast is a real trade: the lake that has done better so far, or the one
 * known less, which may be better. With one cast left there is nothing to learn for, and the better-looking lake is
 * the whole answer. With six there is: a cast into the less-known lake now can pay for the five after it. The same two
 * lakes with more casts to come is the study's whole design, and it is what tells looking on purpose from looking by
 * chance. The first day is one of two and two with six casts, so that nobody meets a lake known from one cast before
 * the lakes themselves are understood; the other nine come in any order. At each day's end both averages are told,
 * which the study did not do: it gives a day an end, and says nothing of the next day's lakes, which are new.
 *
 * THE VILLAGE'S QUESTION is the dark cleft: going in where little is known, or staying out. It is asked on the first
 * cast of each day whose lakes are known unequally, the one cast where the choice is between what is known and what is
 * not: the lake known from one cast is going in, the lake known from three staying out. Later casts are not asked: by
 * then the casts before them have said too much of what each lake is.
 *
 * WHAT IT SAYS AT THE END is the study's own measure, how often the first cast went to the lake known less with six
 * casts to come and with one; the fish caught, against what always fishing the truly better lake would have given on
 * average; and how often the first cast went to the lake that had done better so far.
 */
import { a, clamp, dice, mean, normal, pick, shuffle, wait, type Rules, type Two } from '../core';

/** Days in a game, and the casts made for you at the start of each. */
export const DAYS = 10;
export const FORCED = 4;
/** One lake's average, the other's distance from it, and how far a cast's catch spreads around its lake's. */
export const BASES = [40, 60] as const;
export const GAPS = [4, 8, 12, 20] as const;
export const SD = 8;
/** How long each thing is shown, ms: a new day's lakes, each cast made for you, and the day's end. */
export const DAWN_MS = 700;
export const CAST_MS = 450;
export const DUSK_MS = 1600;

export type Lake = 0 | 1;

export interface Day {
  /** Each lake's own average, left and right: nobody is told until the day is over. */
  mean: readonly [number, number];
  /** The casts made for you, in the order they come: the lake each goes to. */
  forced: readonly Lake[];
  /** Casts of your own. */
  free: 1 | 6;
  /** What each lake gives, cast by cast: its k-th cast of the day catches `fish[lake][k]`, whoever makes it. */
  fish: readonly [readonly number[], readonly number[]];
}

export interface Cast {
  day: number;
  lake: Lake;
  fish: number;
  /** Yours, or one of the four made for you. */
  mine: boolean;
}

export interface State {
  days: Day[];
  /** Which day now. */
  d: number;
  /** A new day's lakes; the casts made for you, shown; yours; the day's end, when the averages are told. */
  phase: 'dawn' | 'shown' | 'free' | 'dusk' | 'over';
  /** Every cast so far, of every day. */
  casts: Cast[];
  /** Fish from your own casts. */
  fish: number;
}

/** All the casts in a game, yours and those made for you. */
export const CASTS = DAYS * FORCED + 5 * 1 + 5 * 6;

/** The casts of the day now. */
export const today = (s: State) => s.casts.filter((c) => c.day === s.d);

/** The lake known from one cast where the other is known from three; null on a day of two and two. */
export function lessKnown(day: Day): Lake | null {
  const left = day.forced.filter((l) => l === 0).length;
  return left === 1 ? 0 : left === 3 ? 1 : null;
}

/** A cast into `lake`, by you or for you: it catches what that lake gives on its next cast of the day. */
function cast(s: State, lake: Lake, mine: boolean): State {
  const k = today(s).filter((c) => c.lake === lake).length,
    fish = s.days[s.d]!.fish[lake][k]!;
  return { ...s, casts: [...s.casts, { day: s.d, lake, fish, mine }], fish: s.fish + (mine ? fish : 0) };
}

/** What a day was: the lake known less, where your first cast went, which lake had done better before it (null if
 * they were even), and what your casts caught against what the better lake gives on average. */
export function dayOf(s: State, d: number) {
  const day = s.days[d]!,
    cs = s.casts.filter((c) => c.day === d),
    mine = cs.filter((c) => c.mine);
  const avg = ([0, 1] as const).map((l) =>
    mean(cs.filter((c) => !c.mine && c.lake === l).map((c) => c.fish)),
  );
  return {
    less: lessKnown(day),
    free: day.free,
    first: mine.length ? mine[0]!.lake : null,
    ahead: avg[0] === avg[1] ? null : avg[0]! > avg[1]! ? (0 as const) : (1 as const),
    fish: mine.reduce((n, c) => n + c.fish, 0),
    best: mine.length * Math.max(...day.mean),
  };
}

const t2 = (en: string, tr: string): Two => [en, tr];
/** "on 3 of 4 days", as Turkish says it. */
const günde = (n: number, of: number) =>
  n === 0 ? `${of} günün hiçbirinde` : n === of ? `${of} günün hepsinde` : `${of} günün ${n} tanesinde`;

export const rules: Rules<State> = {
  id: 'lakes',
  family: 'chance',
  name: ['Two lakes', 'İki göl'],
  line: ['Two lakes. Fish where the catch is better.', 'İki göl. Avın daha iyi olduğu yerde balık tut.'],
  from: ['Horizon task · Wilson et al., 2014', 'Ufuk görevi · Wilson ve ark., 2014'],
  looks: [
    'When more casts are to come, people try the less-known lake more: they explore on purpose, not only by chance.',
    'Daha çok atış kaldığında insanlar az bildikleri gölü daha çok dener: rastgele değil, bilerek keşfeder.',
  ],
  keys: [
    'Tap a lake, or press ← or →, to cast.',
    'Olta atmak için bir göle dokun ya da ← veya → tuşuna bas.',
  ],
  scoreDrawn: true,
  moments: [
    {
      kind: 'dark-cleft',
      verbs: ['go-in', 'stay-out'],
      said: {
        'go-in': ['the lake you knew less', 'az bildiğin göl'],
        'stay-out': ['the lake you knew more', 'çok bildiğin göl'],
      },
    },
  ],
  start: (seed) => {
    const r = dice(seed);
    const kind = (equal: boolean, free: 1 | 6) => ({ equal, free });
    const plan = [
      kind(true, 6),
      ...shuffle(r, [
        ...Array.from({ length: 4 }, () => kind(false, 1)),
        ...Array.from({ length: 4 }, () => kind(false, 6)),
        kind(true, 1),
      ]),
    ];
    return {
      days: plan.map(({ equal, free }): Day => {
        const base = pick(r, BASES),
          other = base + pick(r, GAPS) * (r() < 0.5 ? -1 : 1);
        const mean: [number, number] = r() < 0.5 ? [base, other] : [other, base];
        const more: Lake = r() < 0.5 ? 0 : 1,
          less: Lake = more === 0 ? 1 : 0;
        const forced = shuffle<Lake>(r, equal ? [0, 0, 1, 1] : [more, more, more, less]);
        const catches = (l: Lake) =>
          Array.from({ length: FORCED + 6 }, () => clamp(Math.round(normal(r, mean[l], SD)), 1, 99));
        return { mean, forced, free, fish: [catches(0), catches(1)] };
      }),
      d: 0,
      phase: 'dawn',
      casts: [],
      fish: 0,
    };
  },
  ask: (s) => {
    if (s.phase === 'over') return null;
    if (s.phase === 'dawn') return wait(DAWN_MS);
    if (s.phase === 'shown') return wait(CAST_MS);
    if (s.phase === 'dusk') return wait(DUSK_MS);
    // a day known unequally asks at its first cast of yours: the lake known from one cast, or the one known from three
    const less = lessKnown(s.days[s.d]!),
      asks = less !== null && !today(s).some((c) => c.mine);
    const verb = (l: Lake) => (asks ? (l === less ? 'go-in' : 'stay-out') : null);
    return {
      answers: [
        a('Left lake', 'Soldaki göl', verb(0), 'ArrowLeft'),
        a('Right lake', 'Sağdaki göl', verb(1), 'ArrowRight'),
      ],
      asks,
      board: true,
    };
  },
  answer: (s, i) => {
    const day = s.days[s.d]!;
    switch (s.phase) {
      case 'dawn':
        return { ...cast(s, day.forced[0]!, false), phase: 'shown' };
      case 'shown': {
        // each cast made for you is shown for a moment of its own, the last one too, before yours begin
        const n = today(s).length;
        return n < FORCED ? cast(s, day.forced[n]!, false) : { ...s, phase: 'free' };
      }
      case 'free': {
        if (i !== 0 && i !== 1) return s;
        const next = cast(s, i, true),
          mine = today(next).filter((c) => c.mine).length;
        return mine >= day.free ? { ...next, phase: 'dusk' } : next;
      }
      case 'dusk':
        return s.d + 1 >= s.days.length ? { ...s, phase: 'over' } : { ...s, d: s.d + 1, phase: 'dawn' };
      default:
        return s;
    }
  },
  points: (s) => s.fish,
  progress: (s) => [s.casts.length, CASTS],
  saw: (s) => {
    const days = s.days.map((_, d) => dayOf(s, d)).filter((x) => x.first !== null);
    const out: Two[] = [];
    // the less-known lake, first, with six casts to come and with one
    const went = (free: 1 | 6) => {
      const xs = days.filter((x) => x.less !== null && x.free === free);
      return [xs.filter((x) => x.first === x.less).length, xs.length] as const;
    };
    const [six, of6] = went(6),
      [one, of1] = went(1);
    if (of6 && of1)
      out.push(
        t2(
          `With six casts to come, your first cast went to the lake you knew less on ${six} of ${of6} days; with one cast to come, on ${one} of ${of1}.`,
          `Önünde altı atış varken ilk oltanı ${günde(six, of6)} az bildiğin göle attın; tek atış varken ${günde(one, of1)}.`,
        ),
      );
    const fish = days.reduce((n, x) => n + x.fish, 0),
      best = days.reduce((n, x) => n + x.best, 0);
    out.push(
      t2(
        `You caught ${fish} fish. Always casting into the lake that was truly better would have caught about ${best}.`,
        `${fish} balık tuttun. Her seferinde gerçekten daha iyi olan göle atsaydın ortalama ${best} tutardın.`,
      ),
    );
    const even = days.filter((x) => x.ahead !== null),
      ahead = even.filter((x) => x.first === x.ahead).length;
    if (even.length)
      out.push(
        t2(
          `Your first cast of a day went to the lake that had done better so far on ${ahead} of ${even.length} days.`,
          `Günün ilk oltasını ${günde(ahead, even.length)} o ana kadar ortalaması daha yüksek olan göle attın.`,
        ),
      );
    return out;
  },
  poster: () => ({
    days: [
      {
        mean: [52, 44],
        forced: [1, 0, 1, 1],
        free: 6,
        fish: [
          [57, 49, 61, 50, 58, 0, 0, 0, 0, 0],
          [41, 47, 38, 0, 0, 0, 0, 0, 0, 0],
        ],
      },
    ],
    d: 0,
    phase: 'free',
    casts: [
      { day: 0, lake: 1, fish: 41, mine: false },
      { day: 0, lake: 0, fish: 57, mine: false },
      { day: 0, lake: 1, fish: 47, mine: false },
      { day: 0, lake: 1, fish: 38, mine: false },
      { day: 0, lake: 0, fish: 49, mine: true },
      { day: 0, lake: 0, fish: 61, mine: true },
    ],
    fish: 110,
  }),
};

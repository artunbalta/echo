/**
 * The common field (C138): the public goods game as Fehr and Gächter played it (2000), four to a group, ten seasons,
 * fines in the later ones; with the neighbours made of the kinds of people Fischbacher, Gächter and Fehr found (2001).
 *
 * WHY THIS IS A GAME AND NOT A QUESTION. Each season everyone has ten seeds and puts what they like in the common field;
 * the field gives back 1.6 for each seed, shared by the four. A seed put in brings its giver 0.4 and the other three 1.2:
 * the most for all is everybody putting in everything, the most for one is putting in nothing while the others do. The
 * neighbours answer to that as people did. Each is rolled as one of the kinds the study found: about half put in about
 * what the others had put in, a little less (a follower); about a third put in nothing whatever the others did (a free
 * rider); about one in seven put in more as the others did, up to the half, and less beyond it. Nobody sees what the
 * others put in this season until it is in. So what you put in this season is what the followers put in the next, and
 * a field where some keep back runs dry, as it did in the study.
 *
 * From the sixth season a neighbour can be fined, as in the study's second part: a seed of yours takes three of theirs
 * (the price Fehr and Gächter put on it in 2002). A fined neighbour puts in three more the season after, as fined people
 * did; and a follower, one season in three, fines whoever put in least, if it was clearly less than they did. So you
 * can be fined too.
 *
 * THE VILLAGE'S QUESTION is the wall built together, the imece: each season's seeds, half or more of them put in, is
 * lending a hand; less is keeping back. It is sealed as the choice is put, every season. Fines are not asked: the
 * village has no moment for them.
 *
 * WHAT IT SAYS AT THE END: what went in the first season, before anybody was known; how what you put in followed what
 * the others had put in the season before (a follower's slope is near one, a free rider's near nothing); and how many
 * times you fined, and whether it was the one who had put in least.
 */
import {
  a,
  clamp,
  dice,
  int,
  mean,
  normal,
  say1,
  shuffle,
  tr1,
  type Ask,
  type Rules,
  type Two,
} from '../core';

/** The three neighbours, told apart by what they wear, from the left. */
export const MARKS = ['hat', 'cap', 'bun'] as const;
export type Kind = 'follower' | 'rider' | 'hump';
/** How often each kind is rolled, as the study found people to be (50%, 30% and 14%, the rest not to be told). */
export const ODDS: readonly (readonly [Kind, number])[] = [
  ['follower', 0.55],
  ['rider', 0.3],
  ['hump', 0.15],
];
export const SEEDS = 10;
export const SEASONS = 10;
/** The first season, counted from 0, in which a neighbour can be fined. */
export const FINES_FROM = 5;
/** What the field gives back for each seed put in, shared by the four. */
export const GROWS = 1.6;
export const PUTS = [0, 2, 4, 6, 8, 10] as const;
/** A follower puts in this much of what the others put in last season. */
export const FOLLOWS = 0.85;
/** A fine costs its giver one seed and takes three of whoever gets it. */
export const COST = 1;
export const TAKES = 3;
/** What a fined neighbour puts in more, the season after. */
export const MENDS = 3;
/** A follower fines whoever put in least one season in three, if they put in at least two less than the follower. */
export const FINE_ODDS = 1 / 3;
export const FINE_GAP = 2;

export interface Season {
  /** What each put in: you, then the hat, the cap, the bun. */
  put: number[];
  /** Who fined whom: 0 you, 1 to 3 the neighbours. */
  fines: { by: number; to: number }[];
}

export interface State {
  kinds: Kind[];
  /** Rolled at the start, a row a neighbour and a column a season: the first season's seeds (above the least for the
   * kind), the noise on them, a free rider's one or none, and whether it is a follower's season to fine. */
  first: number[];
  luck: number[][];
  one: boolean[][];
  turn: boolean[][];
  /** The order a tie for least is settled in, each season. */
  ties: number[][];
  /** The season now, from 0, and where in it. */
  t: number;
  phase: 'put' | 'sown' | 'shared' | 'fine' | 'fined';
  /** The seasons so far, this one too once its seeds are in. */
  seasons: Season[];
  /** Seeds each has, in tenths (a seed put in comes back as 0.4 to each): you, the hat, the cap, the bun. */
  have: number[];
}

/** What neighbour `j` (0 the hat) puts in this season: from what the others put in the last, never from yours now. */
export function putOf(s: State, j: number): number {
  const t = s.t,
    kind = s.kinds[j]!,
    last = s.seasons[t - 1];
  // a free rider nothing or one; in the first season, before anything is known, a follower four to six and the
  // hump-shaped three to five
  let n: number;
  if (kind === 'rider') n = s.one[j]![t] ? 1 : 0;
  else if (!last) n = (kind === 'follower' ? 4 : 3) + s.first[j]!;
  else {
    const others = mean(last.put.filter((_, k) => k !== j + 1));
    // a follower a little under the others; the hump-shaped up to the half and down beyond it
    const want = kind === 'follower' ? FOLLOWS * others : others <= SEEDS / 2 ? others : SEEDS - others;
    n = Math.round(want + s.luck[j]![t]!);
  }
  const fined = !!last?.fines.some((f) => f.to === j + 1);
  return clamp(n + (fined ? MENDS : 0), 0, SEEDS);
}

/** The followers' fines this season: each, on its turn, fines whoever put in clearly less than it did and least. */
export function finesOf(s: State, put: readonly number[]): Season['fines'] {
  const out: Season['fines'] = [];
  for (let j = 0; j < MARKS.length; j++) {
    if (s.kinds[j] !== 'follower' || !s.turn[j]![s.t]) continue;
    const me = j + 1,
      least = s.ties[s.t]!.filter((k) => k !== me).reduce((b, k) => (put[k]! < put[b]! ? k : b));
    if (put[least]! <= put[me]! - FINE_GAP) out.push({ by: me, to: least });
  }
  return out;
}

/** Seeds in tenths, as a number to show: one decimal where there is one. */
export const seeds = (tenths: number) => Math.round(tenths) / 10;
/** A number of seeds as a language writes it: Turkish with a comma. */
export const said = (x: number, tr: boolean) => {
  const v = String(Math.round(x * 10) / 10);
  return tr ? v.replace('.', ',') : v;
};
const t2 = (en: string, tr: string): Two => [en, tr];

const PAUSE = { sown: 1150, shared: 1600, fined: 1500 };

export const rules: Rules<State> = {
  id: 'field',
  family: 'others',
  name: ['The common field', 'Ortak tarla'],
  // 1.6 for a seed, as the study's 0.4 to each of four: "half as much again" would be 1.5
  line: [
    'Each seed put in the common field comes back as 1.6, shared by all four.',
    'Ortak tarlaya konan her tohum 1,6 olarak döner, dördüne bölünür.',
  ],
  from: ['Public goods game · Fehr & Gächter, 2000', 'Kamu malı oyunu · Fehr ve Gächter, 2000'],
  looks: [
    'In the study about half the people put in more when others did, and about a third put in nothing whatever others did (Fischbacher, Gächter & Fehr, 2001).',
    'Çalışmada insanların yaklaşık yarısı başkaları kattıkça daha çok kattı, yaklaşık üçte biri başkaları ne yaparsa yapsın hiç katmadı (Fischbacher, Gächter ve Fehr, 2001).',
  ],
  keys: [
    'From the sixth season you may also fine a neighbour: a seed of yours takes three of theirs.',
    'Altıncı mevsimden itibaren bir komşuya ceza da kesebilirsin: senin bir tohumun onun üç tohumunu götürür.',
  ],
  // everybody's seeds so far are drawn beside them, yours too
  scoreDrawn: true,
  moments: [
    {
      kind: 'imece-wall',
      verbs: ['lend-hand'],
      within: 3,
      said: { 'lend-hand': ['put in', 'katmak'], '': ['keep back', 'tutmak'] },
    },
  ],
  start: (seed) => {
    const r = dice(seed);
    const kinds = MARKS.map(() => {
      let x = r();
      for (const [kind, p] of ODDS) if ((x -= p) < 0) return kind;
      return 'follower' as Kind;
    });
    const first = MARKS.map(() => int(r, 0, 2));
    const luck = MARKS.map(() => Array.from({ length: SEASONS }, () => clamp(normal(r), -2.5, 2.5)));
    const one = MARKS.map(() => Array.from({ length: SEASONS }, () => r() < 0.5));
    const turn = MARKS.map(() => Array.from({ length: SEASONS }, () => r() < FINE_ODDS));
    const ties = Array.from({ length: SEASONS }, () => shuffle(r, [0, 1, 2, 3]));
    return { kinds, first, luck, one, turn, ties, t: 0, phase: 'put', seasons: [], have: [0, 0, 0, 0] };
  },
  ask: (s): Ask | null => {
    if (s.t >= SEASONS) return null;
    if (s.phase === 'put')
      return {
        // half the seeds or more is lending a hand to the wall; less is keeping back
        // a digit key puts in what it says (ten only by its button)
        answers: PUTS.map((n) =>
          a(String(n), String(n), n >= SEEDS / 2 ? 'lend-hand' : '', n < 10 ? String(n) : undefined),
        ),
        asks: true,
      };
    if (s.phase === 'fine')
      return {
        answers: [
          a('Fine Hat', 'Şapkalıya ceza'),
          a('Fine Cap', 'Kasketliye ceza'),
          a('Fine Bun', 'Topuzluya ceza'),
          a('No fine', 'Ceza yok'),
        ],
      };
    return { answers: [], ms: PAUSE[s.phase] };
  },
  answer: (s, i) => {
    if (s.phase === 'put') {
      const mine = PUTS[i] ?? 0,
        put = [mine, ...MARKS.map((_, j) => putOf(s, j))];
      return { ...s, phase: 'sown', seasons: [...s.seasons, { put, fines: [] }] };
    }
    if (s.phase === 'sown') {
      // the field gives back 1.6 a seed, a quarter each: 0.4 a seed to everyone, in tenths 4
      const put = s.seasons[s.t]!.put,
        all = put.reduce((x, y) => x + y, 0);
      const have = s.have.map((h, k) => h + 10 * (SEEDS - put[k]!) + 4 * all);
      return { ...s, have, phase: s.t >= FINES_FROM ? 'fine' : 'shared' };
    }
    if (s.phase === 'fine') {
      const season = s.seasons[s.t]!,
        fines = [...(i < MARKS.length ? [{ by: 0, to: i + 1 }] : []), ...finesOf(s, season.put)];
      const have = [...s.have];
      for (const f of fines) {
        have[f.by]! -= 10 * COST;
        have[f.to]! -= 10 * TAKES;
      }
      return {
        ...s,
        have,
        phase: 'fined',
        seasons: s.seasons.map((x, k) => (k === s.t ? { ...x, fines } : x)),
      };
    }
    return { ...s, t: s.t + 1, phase: 'put' };
  },
  points: (s) => seeds(s.have[0]!),
  progress: (s) => [s.t, SEASONS],
  saw: (s) => {
    const out: Two[] = [];
    const mine = s.seasons.map((x) => x.put[0]!);
    // 1. before anybody was known
    if (mine.length)
      out.push(
        mine[0]
          ? t2(
              `In the first season, before you knew anyone, you put in ${mine[0]} of your 10 seeds.`,
              `İlk mevsim, daha kimseyi tanımadan, 10 tohumunun ${mine[0]} tanesini kattın.`,
            )
          : t2(
              'In the first season, before you knew anyone, you put in nothing.',
              'İlk mevsim, daha kimseyi tanımadan, hiç tohum katmadın.',
            ),
      );
    // 2. what you put in against what the three had put in the season before
    const xs: number[] = [],
      ys: number[] = [];
    for (let t = 1; t < s.seasons.length; t++) {
      xs.push(mean(s.seasons[t - 1]!.put.slice(1)));
      ys.push(s.seasons[t]!.put[0]!);
    }
    if (ys.length >= 2) {
      const mx = mean(xs),
        my = mean(ys),
        vx = xs.reduce((v, x) => v + (x - mx) ** 2, 0),
        slope = vx ? xs.reduce((v, x, k) => v + (x - mx) * (ys[k]! - my), 0) / vx : 0;
      const steady = ys.every((y) => y === ys[0]);
      out.push(
        steady
          ? ys[0]
            ? t2(
                `After the first season you put in ${ys[0]} every season, whatever the others had put in.`,
                `İlk mevsimden sonra, ötekiler ne katmış olursa olsun, her mevsim ${ys[0]} tohum kattın.`,
              )
            : t2(
                'After the first season you put in nothing, whatever the others had put in.',
                'İlk mevsimden sonra, ötekiler ne katmış olursa olsun, hiç tohum katmadın.',
              )
          : vx < 0.5
            ? t2(
                `The others put in about ${say1(mx)} each season, and you ${say1(my)} on average.`,
                `Ötekiler her mevsim yaklaşık ${tr1(mx)} tohum kattı, sen ortalama ${tr1(my)}.`,
              )
            : Math.abs(slope) < 0.2
              ? Math.round(my) === 0
                ? t2(
                    'You put in next to nothing every season, whatever the others had put in.',
                    'Ötekiler ne katmış olursa olsun, her mevsim neredeyse hiç tohum katmadın.',
                  )
                : t2(
                    `You kept to about ${Math.round(my)} ${Math.round(my) === 1 ? 'seed' : 'seeds'} a season, whatever the others had put in.`,
                    `Ötekiler ne katmış olursa olsun, sen mevsimde yaklaşık ${Math.round(my)} tohumda kaldın.`,
                  )
              : slope > 0
                ? t2(
                    `When the others put in a seed more each, you put in about ${say1(slope)} more the season after.`,
                    `Ötekiler kişi başı bir tohum fazla kattığında, sen bir sonraki mevsim yaklaşık ${tr1(slope)} tohum fazla kattın.`,
                  )
                : t2(
                    `When the others put in a seed more each, you put in about ${say1(-slope)} less the season after.`,
                    `Ötekiler kişi başı bir tohum fazla kattığında, sen bir sonraki mevsim yaklaşık ${tr1(-slope)} tohum az kattın.`,
                  ),
      );
    }
    // 3. fines: how many, and on whom
    const finable = s.seasons.slice(FINES_FROM);
    if (finable.length) {
      let gave = 0,
        least = 0,
        got = 0;
      for (const x of finable) {
        const low = Math.min(...x.put.slice(1));
        for (const f of x.fines) {
          if (f.by === 0) {
            gave++;
            if (x.put[f.to] === low) least++;
          }
          if (f.to === 0) got++;
        }
      }
      const [en, tr] =
        gave === 0
          ? [
              'You fined nobody in the five seasons you could.',
              'Ceza kesebildiğin beş mevsimde kimseye ceza kesmedin.',
            ]
          : gave === 1
            ? least
              ? [
                  'You fined once, the neighbour who had put in least.',
                  'Bir kez ceza kestin, en az katan komşuya.',
                ]
              : [
                  'You fined once, and not the neighbour who had put in least.',
                  'Bir kez ceza kestin, ama en az katan komşuya değil.',
                ]
            : least === gave
              ? [
                  `You fined ${times(gave)}, ${gave === 2 ? 'both times' : 'each time'} the neighbour who had put in least.`,
                  gave === 2
                    ? '2 kez ceza kestin, ikisinde de en az katan komşuya.'
                    : `${gave} kez ceza kestin, her seferinde en az katan komşuya.`,
                ]
              : least === 0
                ? [
                    `You fined ${times(gave)}, never the neighbour who had put in least.`,
                    `${gave} kez ceza kestin, hiçbiri en az katan komşuya değildi.`,
                  ]
                : [
                    `You fined ${times(gave)}, ${times(least)} the neighbour who had put in least.`,
                    `${gave} kez ceza kestin; ${least === 1 ? 'biri' : `${least} tanesi`} en az katan komşuyaydı.`,
                  ];
      // and what came the other way: "yourself" and "da" only beside fines of your own
      const too = gave ? [' yourself', ' da'] : ['', ''],
        back =
          got === 0
            ? ['', '']
            : [
                ` You were fined ${times(got)}${too[0]}.`,
                ` Sana${too[1]} ${got === 1 ? 'bir' : got} kez ceza kesildi.`,
              ];
      out.push(t2(en + back[0], tr + back[1]));
    }
    return out;
  },
  poster: () => {
    // the fourth season's seeds just in: the field half full, one neighbour keeping back
    let s = rules.start(5);
    s = { ...s, kinds: ['follower', 'rider', 'follower'], first: [1, 0, 2] };
    for (const i of [3, 4, 4]) {
      s = rules.answer(s, i);
      s = rules.answer(s, -1);
      s = rules.answer(s, -1);
    }
    return rules.answer(s, 3);
  },
};

/** How many times, as it is said: once, twice, 3 times. */
function times(n: number): string {
  return n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;
}

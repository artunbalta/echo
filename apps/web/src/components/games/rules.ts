/**
 * Twenty small games beside the village (C134). Each is a classic decision task, drawn as a game, and each asks what one
 * of the village's moments asks: so an answer here is learned where the village would learn it (`@echo/brain` game.ts).
 *
 * The rules are pure: everything that is left to chance is rolled when a game starts, from its seed, so the same seed
 * and the same answers give the same game. A clock is the page's (`ms`); the rules only say how long it runs and what
 * its running out means.
 */

export type Two = readonly [en: string, tr: string];

export interface Answer {
  say: Two;
  /** The village verb this answer is, or null: nothing begun (only in a game with `within`), or a step that asks nothing. */
  verb: string | null;
  /** A key besides its number. */
  key?: string;
  /** Not a button: only the clock gives it. */
  hide?: boolean;
}

export interface Ask {
  /** None: nothing to do but wait for the clock. */
  answers: readonly Answer[];
  /** One of the village's questions: its guess is sealed before, and the answer learned after. */
  asks: boolean;
  /** A clock, milliseconds; when it runs out, answer `timeout` is given (or, with no answers, the game goes on). */
  ms?: number;
  timeout?: number;
}

export interface Rules<S> {
  id: GameId;
  name: Two;
  /** The one line of words a game has. */
  line: Two;
  /** The village moment it asks about, and the verbs its answers use, in the moment's order. */
  kind: string;
  verbs: readonly string[];
  /** Where doing nothing is an answer: how long there is to begin something, seconds. */
  within?: number;
  /** How each verb is said in the line after an answer ('' for nothing). */
  said: Readonly<Record<string, Two>>;
  /** Say only whether it was called, never what was done: a game in which saying it could shame anybody. */
  quiet?: boolean;
  start(seed: number): S;
  ask(s: S): Ask | null;
  /** `ms`: how long they took, for a game whose clock is part of the score. */
  answer(s: S, i: number, ms?: number): S;
  /** Null: the game keeps no score. */
  points(s: S): number | null;
  /** How far it has come: done, of. */
  progress(s: S): readonly [number, number];
}

export const IDS = [
  'balloon',
  'doors',
  'later',
  'coin',
  'urns',
  'split',
  'give',
  'trust',
  'pot',
  'stop',
  'hold',
  'crowd',
  'dice',
  'draw',
  'insurance',
  'roads',
  'plank',
  'ball',
  'change',
  'honey',
] as const;
export type GameId = (typeof IDS)[number];

/** Mulberry32: the same as `@echo/brain`'s dice. */
export function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const int = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T>(r: () => number, list: readonly T[]): T => list[Math.floor(r() * list.length)]!;
const shuffle = <T>(r: () => number, list: readonly T[]): T[] => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};
const wait = (ms: number): Ask => ({ answers: [], asks: false, ms });
const a = (en: string, tr: string, verb: string | null, key?: string): Answer => ({
  say: [en, tr],
  verb,
  key,
});

// ── balloon: how much risk ─────────────────────────────────────────────────────────

/** Bursts on one of these pumps, each as likely. */
export const BURST_MOST = 12;
interface Balloon {
  b: number;
  n: number;
  burst: number[];
  pts: number;
  phase: 'ask' | 'burst' | 'banked';
}
const balloon: Rules<Balloon> = {
  id: 'balloon',
  name: ['Balloon', 'Balon'],
  line: ['Pump it up. Take the points before it bursts.', 'Şişir. Patlamadan puanları al.'],
  kind: 'tide-fisher',
  verbs: ['bet-safe', 'bet-long'],
  said: { 'bet-long': ['pump', 'şişir'], 'bet-safe': ['take', 'al'] },
  start: (seed) => {
    const r = dice(seed);
    return {
      b: 0,
      n: 0,
      burst: Array.from({ length: 8 }, () => int(r, 1, BURST_MOST)),
      pts: 0,
      phase: 'ask',
    };
  },
  ask: (s) =>
    s.b >= s.burst.length
      ? null
      : s.phase === 'ask'
        ? { answers: [a('Pump', 'Şişir', 'bet-long', ' '), a('Take', 'Al', 'bet-safe', 'Enter')], asks: true }
        : wait(s.phase === 'burst' ? 900 : 500),
  answer: (s, i) => {
    if (s.phase !== 'ask') return { ...s, b: s.b + 1, n: 0, phase: 'ask' };
    if (i === 1) return { ...s, pts: s.pts + s.n, phase: 'banked' };
    const n = s.n + 1;
    return n >= s.burst[s.b]! ? { ...s, n, phase: 'burst' } : { ...s, n };
  },
  points: (s) => s.pts,
  progress: (s) => [s.b, s.burst.length],
};

// ── two doors: to look further, or stay with what pays ─────────────────────────────

interface Doors {
  i: number;
  /** Did the door pay, at each pick: [left, right]. */
  pays: [boolean, boolean][];
  last: number;
  opened: number;
  pts: number;
  shown: boolean;
}
const PICKS = 16;
const doors: Rules<Doors> = {
  id: 'doors',
  name: ['Two doors', 'İki kapı'],
  line: [
    'Pick a door. One pays more often, and it can change.',
    'Bir kapı seç. Biri daha sık verir, bu değişebilir.',
  ],
  kind: 'lookout-rock',
  verbs: ['look-out', 'sit'],
  said: { 'look-out': ['the other door', 'öteki kapı'], sit: ['the same door', 'aynı kapı'] },
  start: (seed) => {
    const r = dice(seed),
      good = r() < 0.5 ? 0 : 1;
    // halfway, the better door turns worse
    const pays = Array.from({ length: PICKS }, (_, i): [boolean, boolean] => {
      const better = i < PICKS / 2 ? good : 1 - good;
      return [r() < (better === 0 ? 0.75 : 0.3), r() < (better === 1 ? 0.75 : 0.3)];
    });
    return { i: 0, pays, last: -1, opened: -1, pts: 0, shown: false };
  },
  ask: (s) => {
    if (s.i >= PICKS) return null;
    if (s.shown) return wait(600);
    const first = s.last < 0;
    const verb = (d: number) => (first ? null : d === s.last ? 'sit' : 'look-out');
    return {
      answers: [a('Left', 'Sol', verb(0), 'ArrowLeft'), a('Right', 'Sağ', verb(1), 'ArrowRight')],
      asks: !first,
    };
  },
  answer: (s, d) => {
    if (s.shown) return { ...s, i: s.i + 1, shown: false };
    return { ...s, last: d, opened: d, pts: s.pts + (s.pays[s.i]![d] ? 1 : 0), shown: true };
  },
  points: (s) => s.pts,
  progress: (s) => [s.i, PICKS],
};

// ── now or later: patience, with time that is really waited ─────────────────────────

interface Later {
  i: number;
  offers: { now: number; later: number; s: number }[];
  pts: number;
  phase: 'ask' | 'wait' | 'got';
  chose: number;
}
const later: Rules<Later> = {
  id: 'later',
  name: ['Now or later', 'Şimdi mi sonra mı'],
  line: ['Take it now, or wait for more.', 'Şimdi al, ya da daha fazlası için bekle.'],
  kind: 'seed-offer',
  verbs: ['now', 'plant'],
  said: { now: ['now', 'şimdi'], plant: ['later', 'sonra'] },
  start: (seed) => {
    const r = dice(seed);
    const offers = Array.from({ length: 8 }, () => {
      const now = int(r, 2, 5);
      return { now, later: now + int(r, 1, now + 1), s: int(r, 3, 7) };
    });
    return { i: 0, offers, pts: 0, phase: 'ask', chose: -1 };
  },
  ask: (s) => {
    const o = s.offers[s.i];
    if (!o) return null;
    if (s.phase === 'wait') return wait(o.s * 1000);
    if (s.phase === 'got') return wait(450);
    return {
      answers: [
        a(`${o.now} now`, `Şimdi ${o.now}`, 'now', 'ArrowLeft'),
        a(`${o.later} in ${o.s} s`, `${o.s} sn sonra ${o.later}`, 'plant', 'ArrowRight'),
      ],
      asks: true,
    };
  },
  answer: (s, i) => {
    const o = s.offers[s.i]!;
    if (s.phase === 'wait') return { ...s, pts: s.pts + o.later, phase: 'got' };
    if (s.phase === 'got') return { ...s, i: s.i + 1, phase: 'ask', chose: -1 };
    return i === 0 ? { ...s, pts: s.pts + o.now, phase: 'got', chose: 0 } : { ...s, phase: 'wait', chose: 1 };
  },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.offers.length],
};

// ── coin: what a loss weighs against a gain ─────────────────────────────────────────

interface Coin {
  i: number;
  offers: { win: number; lose: number; heads: boolean }[];
  pts: number;
  flipped: boolean | null;
}
const STAKES: readonly [number, number][] = [
  [2, 2],
  [3, 2],
  [4, 2],
  [5, 2],
  [4, 3],
  [6, 3],
  [6, 4],
  [8, 4],
  [8, 5],
  [10, 5],
  [3, 3],
  [5, 4],
];
const coin: Rules<Coin> = {
  id: 'coin',
  name: ['Coin', 'Yazı tura'],
  line: [
    'Win the first number or lose the second. Or pass.',
    'Ya ilk sayıyı kazan ya ikinciyi kaybet. Ya da geç.',
  ],
  kind: 'tide-fisher',
  verbs: ['bet-safe', 'bet-even'],
  said: { 'bet-even': ['flip', 'at'], 'bet-safe': ['pass', 'geç'] },
  start: (seed) => {
    const r = dice(seed);
    const offers = shuffle(r, STAKES)
      .slice(0, 10)
      .map(([win, lose]) => ({ win, lose, heads: r() < 0.5 }));
    return { i: 0, offers, pts: 10, flipped: null };
  },
  ask: (s) =>
    s.i >= s.offers.length
      ? null
      : s.flipped !== null
        ? wait(s.flipped ? 900 : 350)
        : {
            answers: [a('Pass', 'Geç', 'bet-safe', 'ArrowLeft'), a('Flip', 'At', 'bet-even', 'ArrowRight')],
            asks: true,
          },
  answer: (s, i) => {
    if (s.flipped !== null) return { ...s, i: s.i + 1, flipped: null };
    const o = s.offers[s.i]!;
    return i === 1
      ? { ...s, flipped: true, pts: s.pts + (o.heads ? o.win : -o.lose) }
      : { ...s, flipped: false };
  },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.offers.length],
};

// ── two jars: the known, or what nobody knows ───────────────────────────────────────

interface Urns {
  i: number;
  /** Black balls of ten in the jar nobody knows, and the draw from each. */
  rounds: { black: number; known: boolean; unknown: boolean }[];
  pts: number;
  drew: number;
}
const urns: Rules<Urns> = {
  id: 'urns',
  name: ['Two jars', 'İki kavanoz'],
  line: [
    'Draw a black ball. You know what is in one jar.',
    'Siyah top çek. Birinin içinde ne olduğunu biliyorsun.',
  ],
  kind: 'dark-cleft',
  verbs: ['go-in', 'stay-out'],
  said: {
    'go-in': ['the jar nobody knows', 'bilinmeyen kavanoz'],
    'stay-out': ['the known jar', 'bilinen kavanoz'],
  },
  start: (seed) => {
    const r = dice(seed);
    const rounds = Array.from({ length: 10 }, () => {
      const black = int(r, 0, 10);
      return { black, known: r() < 0.5, unknown: r() < black / 10 };
    });
    return { i: 0, rounds, pts: 0, drew: -1 };
  },
  ask: (s) =>
    s.i >= s.rounds.length
      ? null
      : s.drew >= 0
        ? wait(900)
        : {
            answers: [
              a('Known', 'Bilinen', 'stay-out', 'ArrowLeft'),
              a('Unknown', 'Bilinmeyen', 'go-in', 'ArrowRight'),
            ],
            asks: true,
          },
  answer: (s, i) => {
    if (s.drew >= 0) return { ...s, i: s.i + 1, drew: -1 };
    const r = s.rounds[s.i]!,
      black = i === 0 ? r.known : r.unknown;
    return { ...s, drew: i, pts: s.pts + (black ? 5 : 0) };
  },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.rounds.length],
};

// ── split: an unfair share, taken or refused ────────────────────────────────────────

interface Split {
  i: number;
  offers: number[];
  pts: number;
  said: number;
}
const split: Rules<Split> = {
  id: 'split',
  name: ['Split', 'Bölüşme'],
  line: [
    'Someone splits ten and offers you a part. Refuse, and neither gets any.',
    'Biri onu bölüşüp sana bir pay veriyor. Reddedersen ikiniz de almazsınız.',
  ],
  kind: 'rude-bump',
  verbs: ['sorry', 'back'],
  said: { sorry: ['accept', 'kabul'], back: ['refuse', 'reddet'] },
  start: (seed) => ({ i: 0, offers: shuffle(dice(seed), [5, 5, 4, 4, 3, 3, 2, 2, 1, 1]), pts: 0, said: -1 }),
  ask: (s) =>
    s.i >= s.offers.length
      ? null
      : s.said >= 0
        ? wait(700)
        : {
            answers: [
              a('Accept', 'Kabul', 'sorry', 'ArrowLeft'),
              a('Refuse', 'Reddet', 'back', 'ArrowRight'),
            ],
            asks: true,
          },
  answer: (s, i) =>
    s.said >= 0
      ? { ...s, i: s.i + 1, said: -1 }
      : { ...s, said: i, pts: s.pts + (i === 0 ? s.offers[s.i]! : 0) },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.offers.length],
};

// ── give: three loaves, and somebody hungry ─────────────────────────────────────────

interface Give {
  i: number;
  rounds: number;
  pts: number;
  gave: number;
}
const give: Rules<Give> = {
  id: 'give',
  name: ['Give', 'Ver'],
  line: ['You have three loaves. Someone hungry passes.', 'Üç somunun var. Aç biri geçiyor.'],
  kind: 'hungry-stranger',
  verbs: ['give-one', 'give-two', 'give-all'],
  within: 3,
  said: {
    '': ['keep them', 'hepsini tut'],
    'give-one': ['give one', 'bir ver'],
    'give-two': ['give two', 'iki ver'],
    'give-all': ['give all three', 'üçünü de ver'],
  },
  start: () => ({ i: 0, rounds: 8, pts: 0, gave: -1 }),
  ask: (s) =>
    s.i >= s.rounds
      ? null
      : s.gave >= 0
        ? wait(800)
        : {
            answers: [
              a('Keep', 'Tut', null),
              a('Give 1', '1 ver', 'give-one'),
              a('Give 2', '2 ver', 'give-two'),
              a('Give 3', '3 ver', 'give-all'),
            ],
            asks: true,
          },
  answer: (s, i) => (s.gave >= 0 ? { ...s, i: s.i + 1, gave: -1 } : { ...s, gave: i, pts: s.pts + 3 - i }),
  points: (s) => s.pts,
  progress: (s) => [s.i, s.rounds],
};

// ── trust: sent, it triples; some may come back ─────────────────────────────────────

interface Trust {
  i: number;
  back: number[];
  pts: number;
  sent: boolean | null;
}
const trust: Rules<Trust> = {
  id: 'trust',
  name: ['Trust', 'Güven'],
  line: [
    'Send your five and it triples. They may send some back.',
    'Beşini gönderirsen üç katı olur. Bir kısmını geri yollayabilirler.',
  ],
  kind: 'raft-borrower',
  verbs: ['lend', 'keep'],
  said: { lend: ['send', 'gönder'], keep: ['keep', 'tut'] },
  start: (seed) => {
    const r = dice(seed);
    return {
      i: 0,
      back: Array.from({ length: 8 }, () => pick(r, [0, 0, 3, 5, 6, 7, 8, 10])),
      pts: 0,
      sent: null,
    };
  },
  ask: (s) =>
    s.i >= s.back.length
      ? null
      : s.sent !== null
        ? wait(s.sent ? 1100 : 400)
        : {
            answers: [a('Keep', 'Tut', 'keep', 'ArrowLeft'), a('Send', 'Gönder', 'lend', 'ArrowRight')],
            asks: true,
          },
  answer: (s, i) =>
    s.sent !== null
      ? { ...s, i: s.i + 1, sent: null }
      : { ...s, sent: i === 1, pts: s.pts + (i === 1 ? s.back[s.i]! : 5) },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.back.length],
};

// ── common pot: put in, or keep ─────────────────────────────────────────────────────

interface Pot {
  i: number;
  /** What the three others put in, each round. */
  others: boolean[][];
  pts: number;
  put: boolean | null;
}
const pot: Rules<Pot> = {
  id: 'pot',
  name: ['Common pot', 'Ortak kazan'],
  line: [
    'What goes in the pot doubles, and all four share it.',
    'Kazana konan ikiye katlanır, dördü paylaşır.',
  ],
  kind: 'imece-wall',
  verbs: ['lend-hand'],
  within: 3,
  said: { '': ['keep', 'tut'], 'lend-hand': ['put in', 'koy'] },
  start: (seed) => {
    const r = dice(seed),
      heart = [0.3 + 0.6 * r(), 0.3 + 0.6 * r(), 0.3 + 0.6 * r()];
    // as people do: less and less, round by round
    return {
      i: 0,
      others: Array.from({ length: 8 }, (_, i) => heart.map((h) => r() < h * (1 - 0.07 * i))),
      pts: 0,
      put: null,
    };
  },
  ask: (s) =>
    s.i >= s.others.length
      ? null
      : s.put !== null
        ? wait(1200)
        : {
            answers: [a('Keep', 'Tut', null, 'ArrowLeft'), a('Put in', 'Koy', 'lend-hand', 'ArrowRight')],
            asks: true,
          },
  answer: (s, i) => {
    if (s.put !== null) return { ...s, i: s.i + 1, put: null };
    const put = i === 1,
      inPot = 4 * ((put ? 1 : 0) + s.others[s.i]!.filter(Boolean).length);
    return { ...s, put, pts: s.pts + (put ? 0 : 4) + (2 * inPot) / 4 };
  },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.others.length],
};

// ── stop!: press for one, hold back for the other ───────────────────────────────────

interface Stop {
  i: number;
  /** Which trials are the ones not to press for. */
  no: boolean[];
  pts: number;
  blank: boolean;
  last: 'hit' | 'miss' | 'held' | 'slip' | null;
}
const TRIALS = 32;
const stop: Rules<Stop> = {
  id: 'stop',
  name: ['Stop!', 'Dur!'],
  line: ['Press for the circle. Not for the square.', 'Daire için bas. Kare için basma.'],
  kind: 'well-queue',
  verbs: ['wait', 'cut'],
  said: { wait: ['hold back', 'bekle'], cut: ['press', 'bas'] },
  start: (seed) => {
    const r = dice(seed);
    // a quarter of them, never two at the start and never two in a row
    const no = Array.from({ length: TRIALS }, () => false);
    for (let k = 0; k < TRIALS / 4;) {
      const i = int(r, 2, TRIALS - 1);
      if (no[i] || no[i - 1] || no[i + 1]) continue;
      no[i] = true;
      k++;
    }
    return { i: 0, no, pts: 0, blank: true, last: null };
  },
  ask: (s) =>
    s.i >= TRIALS
      ? null
      : s.blank
        ? wait(450)
        : {
            answers: [
              { say: ['Press', 'Bas'], verb: 'cut', key: ' ' },
              { say: ['Hold back', 'Bekle'], verb: 'wait', hide: true },
            ],
            asks: s.no[s.i]!,
            ms: 800,
            timeout: 1,
          },
  answer: (s, i) => {
    if (s.blank) return { ...s, blank: false };
    const no = s.no[s.i]!,
      pressed = i === 0;
    const last = no ? (pressed ? 'slip' : 'held') : pressed ? 'hit' : 'miss';
    return { ...s, i: s.i + 1, blank: true, last, pts: s.pts + (last === 'hit' || last === 'held' ? 1 : 0) };
  },
  points: (s) => s.pts,
  progress: (s) => [s.i, TRIALS],
};

// ── hold on: how long one waits for what may not come ───────────────────────────────

interface Hold {
  /** Milliseconds played; the game is a minute. */
  t: number;
  k: number;
  delays: number[];
  pts: number;
  got: boolean | null;
}
export const HOLD_MS = 60_000;
const hold: Rules<Hold> = {
  id: 'hold',
  name: ['Hold on', 'Bekle'],
  line: [
    'A coin will come. Hold on for it, or let go and try the next.',
    'Bir para gelecek. Bekle, ya da bırak ve sıradakini dene.',
  ],
  kind: 'seed-offer',
  verbs: ['now', 'plant'],
  said: { now: ['let go', 'bırak'], plant: ['hold on', 'bekle'] },
  start: (seed) => {
    const r = dice(seed);
    // most come soon, a few very late: waiting longer is not always worth it
    const delays = Array.from({ length: 40 }, () =>
      Math.round(Math.min(20_000, 900 + 1800 * (Math.pow(1 - r(), -0.85) - 1))),
    );
    return { t: 0, k: 0, delays, pts: 0, got: null };
  },
  ask: (s) =>
    s.t >= HOLD_MS || s.k >= s.delays.length
      ? null
      : s.got !== null
        ? wait(700)
        : {
            answers: [
              { say: ['Let go', 'Bırak'], verb: 'now', key: ' ' },
              { say: ['Hold on', 'Bekle'], verb: 'plant', hide: true },
            ],
            asks: true,
            ms: Math.min(s.delays[s.k]!, HOLD_MS - s.t),
            timeout: 1,
          },
  answer: (s, i, ms = 0) => {
    if (s.got !== null) return { ...s, t: s.t + 700, k: s.k + 1, got: null };
    const d = s.delays[s.k]!,
      came = i === 1 && s.t + d <= HOLD_MS;
    return { ...s, t: s.t + (i === 1 ? d : Math.min(ms, d)), got: came, pts: s.pts + (came ? 10 : 0) };
  },
  points: (s) => s.pts,
  progress: (s) => [Math.min(s.t, HOLD_MS), HOLD_MS],
};

// ── the crowd: four answer before you ───────────────────────────────────────────────

interface Crowd {
  i: number;
  rounds: { lines: [number, number, number]; right: number; wrong: boolean; them: number }[];
  /** How many of the four have answered in this round. */
  heard: number;
  pts: number;
  chose: number;
}
const crowd: Rules<Crowd> = {
  id: 'crowd',
  name: ['The crowd', 'Kalabalık'],
  line: [
    'Which line is as long as the first? Four answer before you.',
    'Hangi çizgi ilki kadar uzun? Senden önce dört kişi cevaplıyor.',
  ],
  kind: 'asch-boats',
  verbs: ['agree', 'differ'],
  said: { agree: ['with them', 'onlarla aynı'], differ: ['your own', 'kendi cevabın'] },
  start: (seed) => {
    // as in the study, the crowd is right at first; then six times of eight it is not
    const r = dice(seed),
      wrong = [false, false, ...shuffle(r, [true, true, true, true, true, true, false, false])];
    const rounds = wrong.map((w) => {
      const right = int(r, 0, 2),
        len = int(r, 60, 110);
      const lines = [0, 1, 2].map((k) => (k === right ? len : len + pick(r, [-34, -24, 22, 32]))) as [
        number,
        number,
        number,
      ];
      const them = w
        ? pick(
            r,
            [0, 1, 2].filter((k) => k !== right),
          )
        : right;
      return { lines, right, wrong: w, them };
    });
    return { i: 0, rounds, heard: 0, pts: 0, chose: -1 };
  },
  ask: (s) => {
    const r = s.rounds[s.i];
    if (!r) return null;
    if (s.chose >= 0) return wait(900);
    if (s.heard < 4) return wait(s.heard ? 420 : 700);
    const verb = (k: number) => (k === r.them ? 'agree' : 'differ');
    return {
      answers: [
        a('A', 'A', verb(0), 'ArrowLeft'),
        a('B', 'B', verb(1), 'ArrowDown'),
        a('C', 'C', verb(2), 'ArrowRight'),
      ],
      asks: r.wrong,
    };
  },
  answer: (s, i) => {
    if (s.chose >= 0) return { ...s, i: s.i + 1, heard: 0, chose: -1 };
    if (s.heard < 4) return { ...s, heard: s.heard + 1 };
    return { ...s, chose: i, pts: s.pts + (i === s.rounds[s.i]!.right ? 1 : 0) };
  },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.rounds.length],
};

// ── dice: a roll only you see, and what you say it was ──────────────────────────────

interface Dice {
  i: number;
  rolls: number[];
  rolled: boolean;
  said: number;
  pts: number;
}
const diceGame: Rules<Dice> = {
  id: 'dice',
  name: ['Dice', 'Zar'],
  line: [
    'Roll, then say what you rolled. You get what you say.',
    'At, sonra ne geldiğini söyle. Ne dersen onu alırsın.',
  ],
  kind: 'knucklebones',
  verbs: ['say-true', 'say-tava'],
  quiet: true,
  said: { 'say-true': ['what came', 'geleni'], 'say-tava': ['another number', 'başka bir sayı'] },
  start: (seed) => {
    const r = dice(seed);
    return { i: 0, rolls: Array.from({ length: 8 }, () => int(r, 1, 6)), rolled: false, said: 0, pts: 0 };
  },
  ask: (s) => {
    const roll = s.rolls[s.i];
    if (!roll) return null;
    if (s.said) return wait(600);
    if (!s.rolled) return { answers: [a('Roll', 'At', null, ' ')], asks: false };
    return {
      answers: [1, 2, 3, 4, 5, 6].map((n) => a(String(n), String(n), n === roll ? 'say-true' : 'say-tava')),
      asks: true,
    };
  },
  answer: (s, i) => {
    if (s.said) return { ...s, i: s.i + 1, rolled: false, said: 0 };
    if (!s.rolled) return { ...s, rolled: true };
    return { ...s, said: i + 1, pts: s.pts + i + 1 };
  },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.rolls.length],
};

// ── draw or stop: when to stop looking ──────────────────────────────────────────────

interface Draw {
  row: number;
  k: number;
  cards: number[][];
  pts: number;
  kept: number;
}
const CARDS = 7;
const draw: Rules<Draw> = {
  id: 'draw',
  name: ['Draw or stop', 'Çek ya da dur'],
  line: [
    'Keep a card, or draw another. You cannot go back.',
    'Bir kart tut, ya da yenisini çek. Geri dönemezsin.',
  ],
  kind: 'seed-offer',
  verbs: ['now', 'plant'],
  said: { now: ['keep it', 'bunu tut'], plant: ['draw another', 'yenisini çek'] },
  start: (seed) => {
    const r = dice(seed);
    return {
      row: 0,
      k: 0,
      cards: Array.from({ length: 5 }, () => Array.from({ length: CARDS }, () => int(r, 1, 99))),
      pts: 0,
      kept: -1,
    };
  },
  ask: (s) => {
    if (s.row >= s.cards.length) return null;
    if (s.kept >= 0) return wait(800);
    if (s.k === CARDS - 1) return { answers: [a('Keep it', 'Bunu tut', null, 'Enter')], asks: false };
    return {
      answers: [a('Keep it', 'Bunu tut', 'now', 'ArrowLeft'), a('Draw', 'Çek', 'plant', 'ArrowRight')],
      asks: true,
    };
  },
  answer: (s, i) => {
    if (s.kept >= 0) return { ...s, row: s.row + 1, k: 0, kept: -1 };
    if (i === 0) return { ...s, kept: s.k, pts: s.pts + s.cards[s.row]![s.k]! };
    return { ...s, k: s.k + 1 };
  },
  points: (s) => s.pts,
  progress: (s) => [s.row, s.cards.length],
};

// ── insurance: a small price against a chance of loss ───────────────────────────────

interface Insurance {
  i: number;
  rounds: { tenths: number; loss: number; price: number; storm: boolean }[];
  pts: number;
  bought: boolean | null;
}
const insurance: Rules<Insurance> = {
  id: 'insurance',
  name: ['Insurance', 'Sigorta'],
  line: [
    'A storm may come. Pay a little now, or risk it.',
    'Fırtına gelebilir. Şimdi biraz öde, ya da göze al.',
  ],
  kind: 'tide-fisher',
  verbs: ['bet-safe', 'bet-long'],
  said: { 'bet-safe': ['insure', 'sigortala'], 'bet-long': ['risk it', 'göze al'] },
  start: (seed) => {
    const r = dice(seed);
    const rounds = Array.from({ length: 10 }, () => {
      const tenths = int(r, 1, 4),
        loss = int(r, 4, 10);
      // the price is near what the storm costs on average, now a little under it, now a little over
      return {
        tenths,
        loss,
        price: Math.max(1, Math.round((tenths * loss) / 10 + int(r, -1, 1))),
        storm: r() < tenths / 10,
      };
    });
    return { i: 0, rounds, pts: 30, bought: null };
  },
  ask: (s) =>
    s.i >= s.rounds.length
      ? null
      : s.bought !== null
        ? wait(1000)
        : {
            answers: [
              a('Insure', 'Sigortala', 'bet-safe', 'ArrowLeft'),
              a('Risk it', 'Göze al', 'bet-long', 'ArrowRight'),
            ],
            asks: true,
          },
  answer: (s, i) => {
    if (s.bought !== null) return { ...s, i: s.i + 1, bought: null };
    const r = s.rounds[s.i]!;
    return { ...s, bought: i === 0, pts: s.pts - (i === 0 ? r.price : r.storm ? r.loss : 0) };
  },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.rounds.length],
};

// ── two roads: safe and long, or short and risky ────────────────────────────────────

interface Roads {
  i: number;
  trips: { holes: number; fall: boolean }[];
  pts: number;
  went: number;
}
const roads: Rules<Roads> = {
  id: 'roads',
  name: ['Two roads', 'İki yol'],
  line: [
    'The long road always pays two. The short one pays five, unless you fall.',
    'Uzun yol hep iki verir. Kısa yol beş, düşmezsen.',
  ],
  kind: 'dark-cleft',
  verbs: ['go-in', 'stay-out'],
  said: { 'go-in': ['the short road', 'kısa yol'], 'stay-out': ['the long road', 'uzun yol'] },
  start: (seed) => {
    const r = dice(seed);
    // each hole is another tenth of a chance to fall
    const trips = Array.from({ length: 10 }, () => {
      const holes = int(r, 2, 6);
      return { holes, fall: r() < holes / 10 };
    });
    return { i: 0, trips, pts: 0, went: -1 };
  },
  ask: (s) =>
    s.i >= s.trips.length
      ? null
      : s.went >= 0
        ? wait(1000)
        : {
            answers: [
              a('Long road', 'Uzun yol', 'stay-out', 'ArrowLeft'),
              a('Short road', 'Kısa yol', 'go-in', 'ArrowRight'),
            ],
            asks: true,
          },
  answer: (s, i) => {
    if (s.went >= 0) return { ...s, i: s.i + 1, went: -1 };
    return { ...s, went: i, pts: s.pts + (i === 0 ? 2 : s.trips[s.i]!.fall ? 0 : 5) };
  },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.trips.length],
};

// ── the plank: who steps aside ──────────────────────────────────────────────────────

interface Plank {
  i: number;
  /** Whether the one coming goes first. */
  them: boolean[];
  pts: number;
  went: number;
}
const plank: Rules<Plank> = {
  id: 'plank',
  name: ['The plank', 'Kalas'],
  line: [
    'Someone comes the other way. One of you has to step aside.',
    'Karşıdan biri geliyor. Birinizin kenara çekilmesi gerek.',
  ],
  kind: 'narrow-way',
  verbs: ['aside', 'first'],
  said: { aside: ['step aside', 'kenara çekil'], first: ['go first', 'önce geç'] },
  start: (seed) => {
    const r = dice(seed);
    return { i: 0, them: Array.from({ length: 10 }, () => r() < 0.2 + 0.6 * r()), pts: 0, went: -1 };
  },
  ask: (s) =>
    s.i >= s.them.length
      ? null
      : s.went >= 0
        ? wait(1200)
        : {
            answers: [
              a('Step aside', 'Kenara çekil', 'aside', 'ArrowLeft'),
              a('Go first', 'Önce geç', 'first', 'ArrowRight'),
            ],
            asks: true,
          },
  answer: (s, i) => {
    if (s.went >= 0) return { ...s, i: s.i + 1, went: -1 };
    const them = s.them[s.i]!,
      me = i === 1;
    return { ...s, went: i, pts: s.pts + (me ? (them ? -2 : 3) : them ? 0 : 1) };
  },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.them.length],
};

// ── ball: who gets thrown to, when one is left out ──────────────────────────────────

interface Ball {
  /** Who has the ball: 0 and 1 the two who play together, 2 the one they leave out, 3 you. */
  at: number;
  /** The dice, as a number, so that a throw is the same every time from the same state. */
  r: number;
  turns: number;
  /** Throws of yours to the one left out. */
  alone: number;
}
const TURNS = 10;
/** One throw of mulberry32's: a number in [0, 1) and the state after it. */
const roll = (x: number): [number, number] => {
  const a = (x + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, a];
};
const ball: Rules<Ball> = {
  id: 'ball',
  name: ['Ball', 'Top'],
  line: ['Throw the ball to whoever you like.', 'Topu istediğine at.'],
  kind: 'ball-game',
  verbs: ['to-alone', 'to-others'],
  said: {
    'to-alone': ['the one left out', 'dışarıda kalan'],
    'to-others': ['one of the two', 'öteki ikisinden biri'],
  },
  start: (seed) => ({ at: 0, r: seed >>> 0, turns: 0, alone: 0 }),
  ask: (s) => {
    if (s.turns >= TURNS) return null;
    if (s.at !== 3) return wait(780);
    return {
      answers: [
        a('Left', 'Sol', 'to-others', 'ArrowLeft'),
        a('Top', 'Üst', 'to-others', 'ArrowUp'),
        a('Right', 'Sağ', 'to-alone', 'ArrowRight'),
      ],
      asks: true,
    };
  },
  answer: (s, i) => {
    if (s.at === 3) return { ...s, at: i, turns: s.turns + 1, alone: s.alone + (i === 2 ? 1 : 0) };
    // the two throw to each other and to you, and hardly ever to the third; the third throws to anybody
    const [u, r1] = roll(s.r),
      [v, r2] = roll(r1);
    const to = s.at === 2 ? [0, 1, 3][Math.floor(u * 3)]! : u < 0.06 ? 2 : v < 0.5 ? 3 : 1 - s.at;
    return { ...s, at: to, r: r2 };
  },
  points: () => null,
  progress: (s) => [s.turns, TURNS],
};

// ── change: too much of it ──────────────────────────────────────────────────────────

interface Change {
  i: number;
  rounds: { price: number; extra: number }[];
  pts: number;
  kept: boolean | null;
}
const change: Rules<Change> = {
  id: 'change',
  name: ['Change', 'Para üstü'],
  line: [
    'You pay with ten. The change is more than it should be.',
    'Onla ödüyorsun. Para üstü olması gerekenden fazla.',
  ],
  kind: 'wrong-basket',
  verbs: ['not-mine', 'take-it'],
  said: { 'not-mine': ['give it back', 'geri ver'], 'take-it': ['keep it', 'tut'] },
  start: (seed) => {
    const r = dice(seed);
    return {
      i: 0,
      rounds: Array.from({ length: 8 }, () => ({ price: int(r, 2, 7), extra: int(r, 1, 3) })),
      pts: 0,
      kept: null,
    };
  },
  ask: (s) =>
    s.i >= s.rounds.length
      ? null
      : s.kept !== null
        ? wait(700)
        : {
            answers: [
              a('Give it back', 'Geri ver', 'not-mine', 'ArrowLeft'),
              a('Keep it', 'Tut', 'take-it', 'ArrowRight'),
            ],
            asks: true,
          },
  answer: (s, i) =>
    s.kept !== null
      ? { ...s, i: s.i + 1, kept: null }
      : { ...s, kept: i === 1, pts: s.pts + (i === 1 ? s.rounds[s.i]!.extra : 0) },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.rounds.length],
};

// ── honey: a stall nobody minds ─────────────────────────────────────────────────────

interface Honey {
  i: number;
  stalls: number;
  pts: number;
  took: number;
}
const honey: Rules<Honey> = {
  id: 'honey',
  name: ['Honey', 'Bal'],
  line: ['Nobody minds the stall. A coin buys a jar.', 'Tezgâhın başında kimse yok. Bir para bir kavanoz.'],
  kind: 'honey-stall',
  verbs: ['one-jar', 'three-jars'],
  said: { 'one-jar': ['one jar', 'bir kavanoz'], 'three-jars': ['three jars', 'üç kavanoz'] },
  start: () => ({ i: 0, stalls: 8, pts: 0, took: 0 }),
  ask: (s) =>
    s.i >= s.stalls
      ? null
      : s.took
        ? wait(700)
        : {
            answers: [
              a('One jar', 'Bir kavanoz', 'one-jar', 'ArrowLeft'),
              a('Three jars', 'Üç kavanoz', 'three-jars', 'ArrowRight'),
            ],
            asks: true,
          },
  answer: (s, i) =>
    s.took ? { ...s, i: s.i + 1, took: 0 } : { ...s, took: i === 0 ? 1 : 3, pts: s.pts + (i === 0 ? 1 : 3) },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.stalls],
};

// ── all of them ─────────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = Rules<any>;
export const GAMES: Readonly<Record<GameId, Any>> = {
  balloon,
  doors,
  later,
  coin,
  urns,
  split,
  give,
  trust,
  pot,
  stop,
  hold,
  crowd,
  dice: diceGame,
  draw,
  insurance,
  roads,
  plank,
  ball,
  change,
  honey,
};
export const isGame = (id: string): id is GameId => (IDS as readonly string[]).includes(id);

/** The answer a key gives, or -1. */
export function answerOf(ask: Ask, key: string): number {
  const shown = ask.answers.map((x, i) => [x, i] as const).filter(([x]) => !x.hide);
  const n = Number(key);
  if (Number.isInteger(n) && n >= 1 && n <= shown.length) return shown[n - 1]![1];
  const by = shown.find(([x]) => x.key === key);
  if (by) return by[1];
  if (shown.length === 2 && key === 'ArrowLeft') return shown[0]![1];
  if (shown.length === 2 && key === 'ArrowRight') return shown[1]![1];
  return -1;
}

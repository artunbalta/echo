/**
 * Twenty small games beside the village (C134). Each is a task from a published study, named in its `from` (C135), drawn
 * as a game, and each asks what one of the village's moments asks: so an answer here is learned where the village would
 * learn it (`@echo/brain` game.ts).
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
  /** The study it is taken from, in one short line: the task's name and who made it. */
  from: Two;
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
  'beads',
  'later',
  'coin',
  'urns',
  'split',
  'give',
  'trust',
  'pot',
  'stop',
  'effort',
  'crowd',
  'dice',
  'dilemma',
  'favour',
  'share',
  'unfair',
  'ball',
  'return',
  'payback',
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
  from: [
    'Balloon Analogue Risk Task · Lejuez et al., 2002',
    'Balon Analog Risk Görevi · Lejuez ve ark., 2002',
  ],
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

// ── which jar: how many beads before saying ────────────────────────────────────────

/** Beads that can be seen in a round; after that a jar has to be said. */
export const BEADS_MOST = 10;
interface Beads {
  i: number;
  /** Of each jar's twenty beads, how many in a hundred are its own colour; whether the beads come from the black one; the beads, in order. */
  rounds: { p: number; black: boolean; seq: boolean[] }[];
  /** Beads seen in this round: the first is free. */
  n: number;
  pts: number;
  /** The jar said: 0 the black one, 1 the white one. */
  said: number;
}
const beads: Rules<Beads> = {
  id: 'beads',
  name: ['Which jar?', 'Hangi kavanoz?'],
  line: [
    'The beads come from one of the jars. Another look costs a point. Which jar?',
    'Boncuklar kavanozlardan birinden geliyor. Bir daha bakmak bir puan. Hangisi?',
  ],
  from: ['The beads task · Huq, Garety & Hemsley, 1988', 'Boncuk görevi · Huq, Garety ve Hemsley, 1988'],
  kind: 'lookout-rock',
  verbs: ['look-out', 'sit'],
  said: { 'look-out': ['look again', 'bir daha bak'], sit: ['say', 'söyle'] },
  start: (seed) => {
    const r = dice(seed);
    // as in the study, jars of 85 to 15 and, harder, of 60 to 40
    const rounds = shuffle(r, [0.85, 0.85, 0.85, 0.6, 0.6, 0.6]).map((p) => {
      const black = r() < 0.5;
      return { p, black, seq: Array.from({ length: BEADS_MOST }, () => r() < p === black) };
    });
    return { i: 0, rounds, n: 1, pts: 0, said: -1 };
  },
  ask: (s) => {
    if (s.i >= s.rounds.length) return null;
    if (s.said >= 0) return wait(1300);
    const jars = [a('Black', 'Siyah', 'sit', 'ArrowLeft'), a('White', 'Beyaz', 'sit', 'ArrowRight')];
    if (s.n >= BEADS_MOST) return { answers: jars, asks: false };
    return { answers: [a('Look', 'Bak', 'look-out', ' '), ...jars], asks: true };
  },
  answer: (s, i) => {
    if (s.said >= 0) return { ...s, i: s.i + 1, n: 1, said: -1 };
    if (s.n < BEADS_MOST && i === 0) return { ...s, n: s.n + 1, pts: s.pts - 1 };
    const said = s.n < BEADS_MOST ? i - 1 : i;
    return { ...s, said, pts: s.pts + ((said === 0) === s.rounds[s.i]!.black ? 10 : -10) };
  },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.rounds.length],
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
  from: [
    'Delay discounting, waited for real · Reynolds & Schiffbauer, 2004',
    'Gecikme indirimi, gerçekten beklenerek · Reynolds ve Schiffbauer, 2004',
  ],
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
  from: [
    'Mixed gambles, loss aversion · Tom et al., 2007',
    'Karma kumar, kayıptan kaçınma · Tom ve ark., 2007',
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
  from: ['The Ellsberg urns · Ellsberg, 1961', 'Ellsberg kavanozları · Ellsberg, 1961'],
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
  from: [
    'Ultimatum game · Güth, Schmittberger & Schwarze, 1982',
    'Ültimatom oyunu · Güth, Schmittberger ve Schwarze, 1982',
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
  from: ['Dictator game · Forsythe et al., 1994', 'Diktatör oyunu · Forsythe ve ark., 1994'],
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
  from: ['Trust game · Berg, Dickhaut & McCabe, 1995', 'Güven oyunu · Berg, Dickhaut ve McCabe, 1995'],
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
  from: [
    'Public goods game · Fischbacher, Gächter & Fehr, 2001',
    'Kamu malı oyunu · Fischbacher, Gächter ve Fehr, 2001',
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
  from: ['Go/no-go task · Donders, 1868', 'Git/gitme görevi · Donders, 1868'],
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

// ── hard or easy: how much work for how much, and how likely ───────────────────────

/** Presses, and the milliseconds to make them in. */
export const EFFORT = { easy: [12, 5_000], hard: [40, 10_000] } as const;
interface Effort {
  i: number;
  /** The chance a trial pays, what its hard task pays (the easy one pays one), and whether it pays. */
  trials: { p: number; pay: number; paid: boolean }[];
  phase: 'choose' | 'work' | 'done';
  hard: boolean;
  presses: number;
  /** Milliseconds left to press in. */
  left: number;
  /** All the presses made in time. */
  ok: boolean;
  pts: number;
}
/** Pressing: one button, and the clock's own answer when the time is up. */
const pressing = (left: number): Ask => ({
  answers: [
    { say: ['Press', 'Bas'], verb: null, key: ' ' },
    { say: ['Time', 'Süre'], verb: null, hide: true },
  ],
  asks: false,
  ms: left,
  timeout: 1,
});
const effort: Rules<Effort> = {
  id: 'effort',
  name: ['Hard or easy', 'Zor mu kolay mı'],
  line: [
    'Easy pays one, hard pays more. Either pays only by the chance shown.',
    'Kolay bir verir, zor daha fazla. İkisi de ancak yazan şansla verir.',
  ],
  from: [
    'Effort-Expenditure for Rewards Task · Treadway et al., 2009',
    'Ödül için Çaba Harcama Görevi · Treadway ve ark., 2009',
  ],
  kind: 'net-haul',
  verbs: ['haul'],
  within: 3,
  said: { '': ['easy', 'kolay'], haul: ['hard', 'zor'] },
  start: (seed) => {
    const r = dice(seed);
    // the study's three chances: 88, 50 and 12 in a hundred
    const trials = shuffle(r, [0.88, 0.88, 0.5, 0.5, 0.5, 0.12, 0.12]).map((p) => ({
      p,
      pay: int(r, 2, 5),
      paid: r() < p,
    }));
    return { i: 0, trials, phase: 'choose', hard: false, presses: 0, left: 0, ok: false, pts: 0 };
  },
  ask: (s) => {
    const t = s.trials[s.i];
    if (!t) return null;
    if (s.phase === 'done') return wait(1100);
    if (s.phase === 'work') return pressing(s.left);
    return {
      answers: [
        a('Easy · 1', 'Kolay · 1', null, 'ArrowLeft'),
        a(`Hard · ${t.pay}`, `Zor · ${t.pay}`, 'haul', 'ArrowRight'),
      ],
      asks: true,
    };
  },
  answer: (s, i, ms = 0) => {
    const t = s.trials[s.i]!;
    if (s.phase === 'done') return { ...s, i: s.i + 1, phase: 'choose', presses: 0, ok: false };
    if (s.phase === 'choose')
      return {
        ...s,
        phase: 'work',
        hard: i === 1,
        presses: 0,
        left: (i === 1 ? EFFORT.hard : EFFORT.easy)[1],
      };
    // the time was up, or the press came after it would have been
    if (i !== 0 || ms >= s.left) return { ...s, phase: 'done', ok: false };
    const presses = s.presses + 1;
    if (presses < (s.hard ? EFFORT.hard : EFFORT.easy)[0]) return { ...s, presses, left: s.left - ms };
    return { ...s, presses, phase: 'done', ok: true, pts: s.pts + (t.paid ? (s.hard ? t.pay : 1) : 0) };
  },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.trials.length],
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
  from: ['Line judgement under group pressure · Asch, 1956', 'Grup baskısında çizgi yargısı · Asch, 1956'],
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
  from: [
    'Die rolled in private · Fischbacher & Föllmi-Heusi, 2013',
    'Gizlice atılan zar · Fischbacher ve Föllmi-Heusi, 2013',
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

// ── one for three: together, or for oneself ────────────────────────────────────────

interface Dilemma {
  i: number;
  /** Whether each new stranger pays. */
  them: boolean[];
  pts: number;
  paid: boolean | null;
}
const dilemma: Rules<Dilemma> = {
  id: 'dilemma',
  name: ['One for three', 'Bire üç'],
  line: [
    'Pay one and a stranger gets three. They can do so for you, at the same time.',
    'Bir öde, bir yabancı üç alsın. O da aynı anda senin için öyle yapabilir.',
  ],
  from: ["Prisoner's dilemma · Rapoport & Chammah, 1965", 'Mahkûm ikilemi · Rapoport ve Chammah, 1965'],
  kind: 'imece-wall',
  verbs: ['lend-hand'],
  within: 3,
  said: { '': ['keep it', 'tut'], 'lend-hand': ['pay', 'öde'] },
  start: (seed) => {
    const r = dice(seed);
    // a new stranger each time, some readier to pay than others
    return { i: 0, them: Array.from({ length: 8 }, () => r() < 0.25 + 0.5 * r()), pts: 0, paid: null };
  },
  ask: (s) =>
    s.i >= s.them.length
      ? null
      : s.paid !== null
        ? wait(1300)
        : {
            answers: [
              a('Keep it', 'Tut', null, 'ArrowLeft'),
              a('Pay one', 'Bir öde', 'lend-hand', 'ArrowRight'),
            ],
            asks: true,
          },
  // each has one: what is kept stays, what is paid reaches the other three times over
  answer: (s, i) =>
    s.paid !== null
      ? { ...s, i: s.i + 1, paid: null }
      : { ...s, paid: i === 1, pts: s.pts + (i === 1 ? 0 : 1) + (s.them[s.i] ? 3 : 0) },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.them.length],
};

// ── a favour: work for somebody else, or rest ──────────────────────────────────────

/** Presses wanted, and what the other gets for them; resting gives them one. */
const FAVOURS: readonly [number, number][] = [
  [10, 2],
  [20, 4],
  [30, 6],
  [40, 8],
  [20, 8],
  [40, 4],
  [30, 2],
];
export const FAVOUR_MS = 9_000;
interface Favour {
  i: number;
  trials: { presses: number; pay: number }[];
  phase: 'choose' | 'work' | 'done';
  work: boolean;
  presses: number;
  left: number;
  ok: boolean;
  /** All the other has been given. */
  theirs: number;
}
const favour: Rules<Favour> = {
  id: 'favour',
  name: ['A favour', 'İyilik'],
  line: [
    'Work for a stranger, or rest and they get one. Whatever you earn is theirs.',
    'Bir yabancı için çalış, ya da dinlen, o bir alsın. Ne kazanırsan onun.',
  ],
  from: ['Prosocial effort · Lockwood et al., 2017', 'Başkası için çaba · Lockwood ve ark., 2017'],
  kind: 'stuck-cart',
  verbs: ['push'],
  within: 3,
  said: { '': ['rest', 'dinlen'], push: ['work for them', 'onun için çalış'] },
  start: (seed) => ({
    i: 0,
    trials: shuffle(dice(seed), FAVOURS).map(([presses, pay]) => ({ presses, pay })),
    phase: 'choose',
    work: false,
    presses: 0,
    left: 0,
    ok: false,
    theirs: 0,
  }),
  ask: (s) => {
    const t = s.trials[s.i];
    if (!t) return null;
    if (s.phase === 'done') return wait(1000);
    if (s.phase === 'work') return pressing(s.left);
    return {
      answers: [
        a('Rest · 1', 'Dinlen · 1', null, 'ArrowLeft'),
        a(`Work · ${t.pay}`, `Çalış · ${t.pay}`, 'push', 'ArrowRight'),
      ],
      asks: true,
    };
  },
  answer: (s, i, ms = 0) => {
    const t = s.trials[s.i]!;
    if (s.phase === 'done') return { ...s, i: s.i + 1, phase: 'choose', presses: 0, ok: false };
    if (s.phase === 'choose')
      return i === 1
        ? { ...s, phase: 'work', work: true, presses: 0, left: FAVOUR_MS }
        : { ...s, phase: 'done', work: false, ok: true, theirs: s.theirs + 1 };
    if (i !== 0 || ms >= s.left) return { ...s, phase: 'done', ok: false };
    const presses = s.presses + 1;
    if (presses < t.presses) return { ...s, presses, left: s.left - ms };
    return { ...s, presses, phase: 'done', ok: true, theirs: s.theirs + t.pay };
  },
  // what it earns is somebody else's
  points: () => null,
  progress: (s) => [s.i, s.trials.length],
};

// ── share: what is yours, and what goes to somebody else ───────────────────────────

/** The six items of the slider measure as published: what you get and what the other gets at each of its nine stops. */
export const SVO_ITEMS: readonly (readonly [readonly number[], readonly number[]])[] = [
  [
    [85, 85, 85, 85, 85, 85, 85, 85, 85],
    [85, 76, 68, 59, 50, 41, 33, 24, 15],
  ],
  [
    [85, 87, 89, 91, 93, 94, 96, 98, 100],
    [15, 19, 24, 28, 33, 37, 41, 46, 50],
  ],
  [
    [50, 54, 59, 63, 68, 72, 76, 81, 85],
    [100, 98, 96, 94, 93, 91, 89, 87, 85],
  ],
  [
    [50, 54, 59, 63, 68, 72, 76, 81, 85],
    [100, 89, 79, 68, 58, 47, 36, 26, 15],
  ],
  [
    [100, 94, 88, 81, 75, 69, 63, 56, 50],
    [50, 56, 63, 69, 75, 81, 88, 94, 100],
  ],
  [
    [100, 98, 96, 94, 93, 91, 89, 87, 85],
    [50, 54, 59, 63, 68, 72, 76, 81, 85],
  ],
];
/** The angle of what was chosen, degrees: of the other's mean less 50 against one's own mean less 50. */
export function svoAngle(chose: readonly (readonly [number, number])[]): number {
  const mean = (k: 0 | 1) => chose.reduce((t, c) => t + c[k], 0) / chose.length;
  return (Math.atan2(mean(1) - 50, mean(0) - 50) * 180) / Math.PI;
}
/**
 * One stop as the hungry stranger's question, by the measure's own lines: past 57.15° altruistic, all three loaves;
 * prosocial in its upper half, two, in its lower half (from 22.45°), one; below, nothing given.
 */
export function shareVerb(you: number, them: number): string | null {
  const deg = svoAngle([[you, them]]);
  return deg > 57.15 ? 'give-all' : deg > 39.8 ? 'give-two' : deg > 22.45 ? 'give-one' : null;
}
interface Share {
  i: number;
  /** The items, in the order they come. */
  order: number[];
  /** What was chosen at each: yours, theirs. */
  chose: [number, number][];
  pts: number;
  /** The stop just chosen, or -1. */
  at: number;
}
const share: Rules<Share> = {
  id: 'share',
  name: ['Share', 'Paylaş'],
  line: [
    'Pick one. The first number is yours, the second goes to a stranger.',
    'Birini seç. İlk sayı senin, ikincisi bir yabancıya gider.',
  ],
  from: [
    'Social Value Orientation slider · Murphy, Ackermann & Handgraaf, 2011',
    'Sosyal Değer Yönelimi ölçeği · Murphy, Ackermann ve Handgraaf, 2011',
  ],
  kind: 'hungry-stranger',
  verbs: ['give-one', 'give-two', 'give-all'],
  within: 3,
  said: {
    '': ['yourself first', 'önce kendin'],
    'give-one': ['some their way', 'biraz ona'],
    'give-two': ['about even', 'aşağı yukarı eşit'],
    'give-all': ['them first', 'önce o'],
  },
  start: (seed) => ({ i: 0, order: shuffle(dice(seed), [0, 1, 2, 3, 4, 5]), chose: [], pts: 0, at: -1 }),
  ask: (s) => {
    const k = s.order[s.i];
    if (k === undefined) return null;
    if (s.at >= 0) return wait(1400);
    const [you, them] = SVO_ITEMS[k]!;
    const answers = you.map((y, j) => a(`${y} · ${them[j]}`, `${y} · ${them[j]}`, shareVerb(y, them[j]!)));
    // where every stop gives the same answer, there is nothing to guess
    return { answers, asks: new Set(answers.map((x) => x.verb)).size > 1 };
  },
  answer: (s, j) => {
    if (s.at >= 0) return { ...s, i: s.i + 1, at: -1 };
    const [you, them] = SVO_ITEMS[s.order[s.i]!]!;
    return { ...s, at: j, chose: [...s.chose, [you[j]!, them[j]!]], pts: s.pts + you[j]! };
  },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.order.length],
};

// ── onlooker: somebody else's share, and your coin ─────────────────────────────────

interface Unfair {
  i: number;
  /** What A keeps of ten, each round; B has the rest. */
  keeps: number[];
  pts: number;
  /** 0 the coin kept, 1 A fined, 2 B helped; -1 not yet. */
  did: number;
}
const unfair: Rules<Unfair> = {
  id: 'unfair',
  name: ['Onlooker', 'Seyirci'],
  line: [
    'A splits ten with B as A likes. Your coin can fine A three, or give B three.',
    "A onu B ile dilediği gibi bölüşür. Paranla A'ya üç ceza kesebilir ya da B'ye üç verebilirsin.",
  ],
  from: [
    'Third-party punishment and help · Fehr & Fischbacher, 2004; Zhao et al., 2017',
    'Üçüncü tarafın cezası ve yardımı · Fehr ve Fischbacher, 2004; Zhao ve ark., 2017',
  ],
  kind: 'teasing',
  verbs: ['stop', 'stand-by'],
  within: 3,
  said: { '': ['keep it', 'tut'], stop: ['fine A', "A'ya ceza"], 'stand-by': ['help B', "B'ye yardım"] },
  // fair splits too: a fine for one of them is a fine for nothing
  start: (seed) => ({ i: 0, keeps: shuffle(dice(seed), [5, 6, 7, 8, 8, 9, 10, 10]), pts: 0, did: -1 }),
  ask: (s) =>
    s.i >= s.keeps.length
      ? null
      : s.did >= 0
        ? wait(1300)
        : {
            answers: [
              a('Keep it', 'Tut', null),
              a('Fine A', "A'ya ceza", 'stop'),
              a('Help B', "B'ye yardım", 'stand-by'),
            ],
            asks: true,
          },
  answer: (s, i) =>
    s.did >= 0 ? { ...s, i: s.i + 1, did: -1 } : { ...s, did: i, pts: s.pts + (i === 0 ? 1 : 0) },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.keeps.length],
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
  line: [
    'Two play together and leave one out. Throw the ball to whoever you like.',
    'İkisi birlikte oynuyor, birini dışarıda bırakıyor. Topu istediğine at.',
  ],
  from: ['Prosocial Cyberball · Riem et al., 2013', 'Cyberball, dışarıda kalana atış · Riem ve ark., 2013'],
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

// ── sent back: the one who is trusted ──────────────────────────────────────────────

interface SentBack {
  i: number;
  /** What each stranger sends; it is tripled on the way. */
  sent: number[];
  pts: number;
  /** What went back, or -1. */
  back: number;
}
/** What can go back: nothing, as much as they sent, or half of what came. */
export const backs = (x: number): readonly [number, number, number] => [0, x, Math.round((3 * x) / 2)];
const sentBack: Rules<SentBack> = {
  id: 'return',
  name: ['Sent back', 'Geri gönder'],
  line: [
    'A stranger sent you some; it tripled on the way. Send some back, or keep it.',
    'Bir yabancı sana bir miktar yolladı; yolda üç katı oldu. Bir kısmını geri gönder ya da tut.',
  ],
  from: [
    'Trust game, the one trusted · Berg, Dickhaut & McCabe, 1995',
    'Güven oyunu, güvenilen taraf · Berg, Dickhaut ve McCabe, 1995',
  ],
  kind: 'lost-purse',
  verbs: ['leave', 'take-one', 'take-all'],
  said: {
    leave: ['half back', 'yarısını geri'],
    'take-one': ['theirs back', 'onunkini geri'],
    'take-all': ['keep it all', 'hepsini tut'],
  },
  start: (seed) => {
    const r = dice(seed);
    return { i: 0, sent: Array.from({ length: 8 }, () => int(r, 1, 5)), pts: 0, back: -1 };
  },
  ask: (s) => {
    const x = s.sent[s.i];
    if (x === undefined) return null;
    if (s.back >= 0) return wait(1100);
    const [, theirs, half] = backs(x);
    return {
      answers: [
        a('Keep all', 'Hepsini tut', 'take-all'),
        a(`Return ${theirs}`, `${theirs} geri ver`, 'take-one'),
        a(`Return ${half}`, `${half} geri ver`, 'leave'),
      ],
      asks: true,
    };
  },
  answer: (s, i) => {
    if (s.back >= 0) return { ...s, i: s.i + 1, back: -1 };
    const x = s.sent[s.i]!,
      back = backs(x)[i]!;
    return { ...s, back, pts: s.pts + 3 * x - back };
  },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.sent.length],
};

// ── two scores: when somebody takes from you ───────────────────────────────────────

interface Payback {
  i: number;
  /** Whether the other takes one of yours before each round. */
  hit: boolean[];
  phase: 'hit' | 'ask' | 'done';
  pts: number;
  theirs: number;
  /** 0 earned, 1 took one of theirs; -1 not yet. */
  did: number;
}
const ROUNDS = 16;
const payback: Rules<Payback> = {
  id: 'payback',
  name: ['Two scores', 'İki skor'],
  line: [
    'Earn a point, or take one from them: it gains you nothing. They may take yours.',
    'Bir puan kazan, ya da onlardan bir puan sil: sana bir şey kazandırmaz. Onlar da seninkini silebilir.',
  ],
  from: [
    'Point Subtraction Aggression Paradigm · Cherek, 1981',
    'Puan Eksiltme Saldırganlık Paradigması · Cherek, 1981',
  ],
  kind: 'stray-ball',
  verbs: ['laugh', 'scold'],
  said: { laugh: ['earn', 'kazan'], scold: ['take one of theirs', 'onlarınkini sil'] },
  start: (seed) => {
    // six times they take one of yours, never before the first round
    const at = shuffle(
      dice(seed),
      Array.from({ length: ROUNDS - 1 }, (_, k) => k + 1),
    ).slice(0, 6);
    return {
      i: 0,
      hit: Array.from({ length: ROUNDS }, (_, k) => at.includes(k)),
      phase: 'ask',
      pts: 10,
      theirs: 10,
      did: -1,
    };
  },
  ask: (s) => {
    if (s.i >= s.hit.length) return null;
    if (s.phase === 'hit') return wait(1100);
    if (s.phase === 'done') return wait(600);
    return {
      answers: [
        a('Earn 1', '1 kazan', 'laugh', 'ArrowLeft'),
        a('Take 1 from them', 'Onlardan 1 sil', 'scold', 'ArrowRight'),
      ],
      // the village's question is the one right after they took
      asks: s.hit[s.i]!,
    };
  },
  answer: (s, i) => {
    if (s.phase === 'hit') return { ...s, phase: 'ask' };
    if (s.phase === 'done') {
      const next = s.i + 1,
        hit = !!s.hit[next];
      return { ...s, i: next, phase: hit ? 'hit' : 'ask', pts: s.pts - (hit ? 1 : 0), did: -1 };
    }
    return {
      ...s,
      phase: 'done',
      did: i,
      pts: s.pts + (i === 0 ? 1 : 0),
      theirs: s.theirs - (i === 1 ? 1 : 0),
    };
  },
  points: (s) => s.pts,
  progress: (s) => [s.i, s.hit.length],
};

// ── all of them ─────────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = Rules<any>;
export const GAMES: Readonly<Record<GameId, Any>> = {
  balloon,
  beads,
  later,
  coin,
  urns,
  split,
  give,
  trust,
  pot,
  stop,
  effort,
  crowd,
  dice: diceGame,
  dilemma,
  favour,
  share,
  unfair,
  ball,
  return: sentBack,
  payback,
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

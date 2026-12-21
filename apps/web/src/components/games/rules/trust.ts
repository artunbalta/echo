/**
 * Trust (C138): the trust game of Berg, Dickhaut and McCabe (1995), played over and over with four neighbours, and then
 * the other way round. Ten coins a round; what is sent is tripled on the way, and whoever it reaches sends back what
 * they like.
 *
 * WHY THIS IS A GAME AND NOT A QUESTION. The neighbours are not alike, as people were not in the studies. Across 162 of
 * them (Johnson and Mislin, 2011) people sent back on average a bit more than a third of what reached them, and around
 * that some sent back half and some next to nothing. So each game rolls who is who among four ways of sending back:
 * about half of what arrives (a coin sent comes back as about 1.5), about a third (as about 1), little (as about 0.4),
 * and one who cannot be counted on (nothing one time, more than half the next). Each comes three times, in rolled
 * order, with a coin of noise here and there: the first meeting is with a stranger, the third with somebody known.
 * Sending is a bet on a person, and what it pays is learned only by sending.
 *
 * Then four rounds the other way: each neighbour sends some coins, tripled on the way, and what goes back is yours to
 * say. Nothing comes after, so keeping it all is the most coins; the choice is between the coins and the one who sent
 * them, whom by now you know.
 *
 * THE VILLAGE'S QUESTIONS are the raft lent or kept, each time something can be sent (six or more of the ten is
 * lending), and the purse found, each time something has come: sending back at least what was sent leaves it to its
 * owner, half of that keeps some, nothing keeps it all. Each is sealed as the choice is put.
 *
 * WHAT IT SAYS AT THE END: what went to each neighbour the first time, before anything was known of them (the study's
 * measure of trust); what came back of a coin from the one who sent back most and the one who sent back least, and what
 * they were sent the last time (whether trust followed what came back); and of what came when they trusted you, how
 * much went back (the study's measure of being trustworthy), beside what people did in the studies.
 */
import { a, clamp, dice, mean, normal, say1, shuffle, tr1, type Ask, type Rules, type Two } from '../core';

/** The four neighbours, told apart by what they wear, always in this order from the left. */
export const MARKS = ['hat', 'cap', 'bun', 'scarf'] as const;
export type Way = 'half' | 'third' | 'little' | 'fickle';
export const WAYS: readonly Way[] = ['half', 'third', 'little', 'fickle'];
/** The share of what arrives each steady way sends back: a game rolls where in its range a neighbour is. */
export const SHARE = { half: [0.45, 0.55], third: [0.3, 0.36], little: [0.1, 0.18] } as const;
/** The one who cannot be counted on sends back nothing, or this much. */
export const FICKLE = 0.6;
/** The noise on a share, each time. */
export const NOISE = 0.02;
/** Coins a round, and what can be sent of them. */
export const COINS = 10;
export const SENDS = [0, 2, 4, 6, 8, 10] as const;
/** Sending rounds (each neighbour three times), then rounds of being trusted (each once). */
export const ROUNDS = 12;
export const TURNS = 4;
/** What the neighbours send you when it is your turn to be trusted, one each. */
export const GIFTS = [2, 4, 6, 10] as const;
/** What can go back of a gift of x, as parts of x: nothing, half of it, all of it, half again (half of what came). */
export const BACKS = [0, 0.5, 1, 1.5] as const;

export interface Met {
  /** Which neighbour (in MARKS). */
  who: number;
  /** Coins sent, and coins sent back of the three times as many that arrived. */
  sent: number;
  back: number;
}
export interface Held {
  who: number;
  /** Coins they sent (three times as many came), and what went back. */
  got: number;
  back: number;
}

export interface State {
  /** Each neighbour's way of sending back, and where in its way's range they are. */
  ways: Way[];
  shares: number[];
  /** The sending rounds: who comes, the noise on their share, and (the one who cannot be counted on) a nothing time. */
  rounds: { who: number; luck: number; none: boolean }[];
  /** The rounds of being trusted: who sends, and how much. */
  gifts: { who: number; x: number }[];
  /** The round now: sending below ROUNDS, trusted after; ROUNDS + TURNS is the end. */
  r: number;
  phase: 'send' | 'went' | 'grew' | 'back' | 'offer' | 'came' | 'keep' | 'gave';
  /** Coins kept so far. */
  purse: number;
  met: Met[];
  held: Held[];
}

/** What the neighbour of round `r` sends back of `sent` coins (three times as many arrive), whole coins. */
export function backOf(s: State, r: number, sent: number): number {
  const round = s.rounds[r];
  if (!round || sent <= 0) return 0;
  const way = s.ways[round.who]!;
  if (way === 'fickle' && round.none) return 0;
  const share = (way === 'fickle' ? FICKLE : s.shares[round.who]!) + round.luck * NOISE;
  return clamp(Math.round(share * 3 * sent), 0, 3 * sent);
}

/** What goes back of a gift of `x` by answer `i`. */
export const backFor = (x: number, i: number) => x * (BACKS[i] ?? 0);

/** How a neighbour is named in a sentence: in English, and in Turkish as the one something is sent to. */
export const NAMES: Readonly<Record<(typeof MARKS)[number], { en: string; to: string }>> = {
  hat: { en: 'the one in the hat', to: 'şapkalıya' },
  cap: { en: 'the one in the cap', to: 'kasketliye' },
  bun: { en: 'the one with the bun', to: 'topuzluya' },
  scarf: { en: 'the one in the scarf', to: 'atkılıya' },
};
const nameOf = (who: number) => NAMES[MARKS[who]!];

const t2 = (en: string, tr: string): Two => [en, tr];

/** How long each thing is watched, milliseconds: the coins going, tripled, coming back; and the other way round. */
const PAUSE: Readonly<Record<string, number>> = {
  went: 450,
  grew: 650,
  back: 1050,
  nothing: 650,
  offer: 650,
  first: 1100,
  came: 550,
  gave: 1100,
};

export const rules: Rules<State> = {
  id: 'trust',
  family: 'others',
  name: ['Trust', 'Güven'],
  line: [
    'Send coins: they triple on the way. Some send back.',
    'Para gönder: yolda üç katına çıkar. Kimi geri yollar.',
  ],
  from: ['Trust game · Berg, Dickhaut & McCabe, 1995', 'Güven oyunu · Berg, Dickhaut ve McCabe, 1995'],
  looks: [
    'People who trust strangers more also tend to keep trust and to cooperate in other games, and it holds over months (Peysakhovich, Nowak & Rand, 2014).',
    'Yabancılara daha çok güvenenler güvene de daha çok sadık kalır, başka oyunlarda da daha çok işbirliği yapar; bu aylarca sürer (Peysakhovich, Nowak ve Rand, 2014).',
  ],
  // the jar is the score
  scoreDrawn: true,
  moments: [
    {
      kind: 'raft-borrower',
      verbs: ['lend', 'keep'],
      said: { lend: ['trust', 'güvenmek'], keep: ['hold back', 'tutmak'] },
    },
    {
      kind: 'lost-purse',
      verbs: ['leave', 'take-one', 'take-all'],
      said: {
        leave: ['return it', 'geri vermek'],
        'take-one': ['keep some', 'bir kısmını tutmak'],
        'take-all': ['keep it all', 'hepsini tutmak'],
      },
    },
  ],
  start: (seed) => {
    const r = dice(seed);
    const ways = shuffle(r, WAYS);
    const shares = ways.map((w) =>
      w === 'fickle' ? FICKLE : SHARE[w][0] + r() * (SHARE[w][1] - SHARE[w][0]),
    );
    // each comes once in the first four rounds, once in the next four, once in the last four; never twice running
    const order: number[] = [];
    for (let b = 0; b < ROUNDS / 4; b++) {
      const four = shuffle(r, [0, 1, 2, 3]);
      if (order.length && four[0] === order[order.length - 1]) [four[0], four[1]] = [four[1]!, four[0]!];
      order.push(...four);
    }
    // the one who cannot be counted on sends back nothing one of its three times and more than half another: the
    // third is a toss, so that it is half and half over the games and never steady within one
    const fickle = ways.indexOf('fickle'),
      nones = shuffle(r, [true, false, r() < 0.5]);
    let k = 0;
    const rounds = order.map((who) => ({
      who,
      luck: clamp(normal(r), -2, 2),
      none: who === fickle ? nones[k++]! : false,
    }));
    const xs = shuffle(r, GIFTS);
    const gifts = shuffle(r, [0, 1, 2, 3]).map((who, i) => ({ who, x: xs[i]! }));
    return { ways, shares, rounds, gifts, r: 0, phase: 'send', purse: 0, met: [], held: [] };
  },
  ask: (s): Ask | null => {
    if (s.r >= ROUNDS + TURNS) return null;
    if (s.r < ROUNDS) {
      if (s.phase === 'send')
        return {
          // six or more of the ten is lending the raft; less is keeping it home
          // a digit key sends what it says (ten only by its button)
          answers: SENDS.map((n) =>
            a(String(n), String(n), n >= 6 ? 'lend' : 'keep', n < 10 ? String(n) : undefined),
          ),
          asks: true,
          moment: 0,
        };
      const sent = s.met[s.r]?.sent ?? 0;
      return { answers: [], ms: s.phase === 'back' ? (sent ? PAUSE.back : PAUSE.nothing) : PAUSE[s.phase] };
    }
    const x = s.gifts[s.r - ROUNDS]!.x;
    if (s.phase === 'keep')
      return {
        answers: [
          // the number stays with its words when a button is narrow
          a('Keep it all', 'Hepsini tut', 'take-all'),
          a(`Some back\u00a0·\u00a0${backFor(x, 1)}`, `Biraz geri\u00a0·\u00a0${backFor(x, 1)}`, 'take-one'),
          a(
            `What they sent\u00a0·\u00a0${backFor(x, 2)}`,
            `Gönderdiği kadar\u00a0·\u00a0${backFor(x, 2)}`,
            'leave',
          ),
          a(`Half each\u00a0·\u00a0${backFor(x, 3)}`, `Yarı yarıya\u00a0·\u00a0${backFor(x, 3)}`, 'leave'),
        ],
        asks: true,
        moment: 1,
      };
    // the first time they send, a moment longer: the coins now come the other way
    return { answers: [], ms: s.phase === 'offer' && s.r === ROUNDS ? PAUSE.first : PAUSE[s.phase] };
  },
  answer: (s, i) => {
    if (s.r < ROUNDS) {
      const met = s.met[s.r];
      if (s.phase === 'send') {
        const sent = SENDS[i] ?? 0,
          back = backOf(s, s.r, sent),
          now = { who: s.rounds[s.r]!.who, sent, back };
        // nothing sent, nothing to watch: what was kept goes straight to the purse
        return sent
          ? { ...s, phase: 'went', met: [...s.met, now] }
          : { ...s, phase: 'back', purse: s.purse + COINS, met: [...s.met, now] };
      }
      if (s.phase === 'went') return { ...s, phase: 'grew' };
      if (s.phase === 'grew') return { ...s, phase: 'back', purse: s.purse + COINS - met!.sent + met!.back };
      return { ...s, r: s.r + 1, phase: s.r + 1 < ROUNDS ? 'send' : 'offer' };
    }
    const gift = s.gifts[s.r - ROUNDS]!;
    if (s.phase === 'offer') return { ...s, phase: 'came' };
    if (s.phase === 'came') return { ...s, phase: 'keep' };
    if (s.phase === 'keep') {
      const back = backFor(gift.x, i);
      return {
        ...s,
        phase: 'gave',
        purse: s.purse + 3 * gift.x - back,
        held: [...s.held, { who: gift.who, got: gift.x, back }],
      };
    }
    return { ...s, r: s.r + 1, phase: 'offer' };
  },
  points: (s) => s.purse,
  progress: (s) => [s.r, ROUNDS + TURNS],
  saw: (s) => {
    const out: Two[] = [];
    // 1. strangers: the first round with each of the four
    const firsts = s.met.slice(0, 4).map((m) => m.sent);
    if (firsts.length) {
      const m = mean(firsts),
        same = firsts.every((x) => x === firsts[0]);
      out.push(
        m === 0
          ? t2(
              'The first time you met each neighbour, before you knew them, you sent nothing.',
              'Her komşuyla ilk karşılaştığında, onları daha tanımadan, hiç para göndermedin.',
            )
          : same
            ? t2(
                `The first time you met each neighbour, before you knew them, you sent ${m} of your 10 coins.`,
                `Her komşuyla ilk karşılaştığında, onları daha tanımadan, 10 paranın ${m} tanesini gönderdin.`,
              )
            : t2(
                `The first time you met each neighbour, before you knew them, you sent ${say1(m)} of your 10 coins on average.`,
                `Her komşuyla ilk karşılaştığında, onları daha tanımadan, 10 paranın ortalama ${tr1(m)} tanesini gönderdin.`,
              ),
      );
    }
    // 2. what came back of a coin from each, as it happened, and what the best and the worst of them got at the end
    const known = MARKS.map((_, who) => {
      const sentThem = s.met.filter((m) => m.who === who && m.sent > 0);
      const sent = sentThem.reduce((t, m) => t + m.sent, 0),
        back = sentThem.reduce((t, m) => t + m.back, 0);
      return { who, per: sent ? back / sent : NaN };
    }).filter((k) => Number.isFinite(k.per));
    if (known.length >= 2) {
      const best = known.reduce((b, k) => (k.per > b.per ? k : b)),
        worst = known.filter((k) => k !== best).reduce((w, k) => (k.per < w.per ? k : w));
      const last = (who: number) => [...s.met].reverse().find((m) => m.who === who)?.sent ?? 0;
      const B = nameOf(best.who),
        W = nameOf(worst.who),
        b = last(best.who),
        w = last(worst.who);
      const [then, sonra] =
        b === w
          ? b === 0
            ? ['you sent neither of them anything', 'ikisine de hiç para göndermedin']
            : [`you sent each of them ${b}`, `ikisine de ${b} para gönderdin`]
          : [`you sent them ${b} and ${w}`, `${B.to} ${b}, ${W.to} ${w} para gönderdin`];
      out.push(
        t2(
          `Each coin you sent ${B.en} came back as ${say1(best.per)}, each you sent ${W.en} as ${say1(worst.per)}. The last time, ${then}.`,
          `${cap(B.to)} gönderdiğin her para ${tr1(best.per)} olarak geri döndü, ${W.to} gönderdiğin her para ise ${tr1(worst.per)} olarak. Son karşılaşmada ${sonra}.`,
        ),
      );
    } else if (s.met.length) {
      const none = MARKS.length - known.length;
      out.push(
        none === MARKS.length
          ? t2(
              'You never sent anything, so you never found out what any of them would send back.',
              'Hiç para göndermedin; hiçbirinin ne geri yollayacağını öğrenmedin.',
            )
          : t2(
              `You sent nothing to ${none} of the four, so you never found out what they would send back.`,
              `Dört komşunun ${none} tanesine hiç para göndermedin; ne geri yollayacaklarını hiç öğrenmedin.`,
            ),
      );
    }
    // 3. trusted: of what came, how much went back
    const came = s.held.reduce((t, h) => t + 3 * h.got, 0),
      went = s.held.reduce((t, h) => t + h.back, 0);
    if (came) {
      const p = Math.round((100 * went) / came);
      out.push(
        p === 0
          ? t2(
              'When they trusted you, you kept all that came. Across the studies people sent back a bit more than a third (Johnson & Mislin, 2011).',
              'Sana güvendiklerinde gelenin hepsini tuttun. Çalışmalarda insanlar ortalama üçte birden biraz fazlasını geri yolladı (Johnson ve Mislin, 2011).',
            )
          : t2(
              `When they trusted you, you sent back ${p} of every 100 coins that came. Across the studies people sent back a bit more than a third (Johnson & Mislin, 2011).`,
              `Sana güvendiklerinde gelen her 100 paranın ${p} tanesini geri yolladın. Çalışmalarda insanlar ortalama üçte birden biraz fazlasını geri yolladı (Johnson ve Mislin, 2011).`,
            ),
      );
    }
    return out;
  },
  poster: () => {
    // the sixth round: each met once and the cap twice; what was sent to the bun has just arrived, tripled
    const s = rules.start(1);
    return {
      ...s,
      rounds: [0, 1, 2, 3, 1, 2].map((who) => ({ who, luck: 0, none: false })),
      r: 5,
      phase: 'grew',
      purse: 46,
      met: [
        { who: 0, sent: 6, back: 9 },
        { who: 1, sent: 4, back: 4 },
        { who: 2, sent: 6, back: 3 },
        { who: 3, sent: 4, back: 0 },
        { who: 1, sent: 8, back: 8 },
        { who: 2, sent: 6, back: 3 },
      ],
    };
  },
};

/** A Turkish sentence opens with a capital. */
function cap(x: string): string {
  return x.charAt(0).toLocaleUpperCase('tr') + x.slice(1);
}

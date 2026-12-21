/**
 * The balloon (C138): the Balloon Analogue Risk Task (Lejuez et al., 2002), as it was made: each pump puts a coin in the
 * balloon, banking moves them to the jar, and a burst loses what was in it. Nobody is told where a balloon bursts.
 *
 * WHY THIS IS A GAME AND NOT A QUESTION. Every pump is a real trade: one more coin against everything in the balloon. The
 * balloons are of two kinds, as the study's were of three colours: the plain ones burst somewhere between the 1st and the
 * 32nd pump, the striped ones between the 1st and the 12th, and which is which is learned only by bursting them. So the
 * game also asks what somebody does after a burst, and whether they find the fragile kind.
 *
 * THE VILLAGE'S QUESTION is the fisher's bet, once a balloon: when its first pump is given the guess is sealed, and when
 * it is banked it is opened. Banked in the first quarter of how far it can go is the safe catch, by the half the even
 * one, beyond it the long one: the half is where the coins are most, on average. A balloon that bursts before the half
 * said only that they were going on, so nothing is learned from it; one that bursts beyond it was a long bet.
 *
 * WHAT IT SAYS AT THE END is the study's own measure, the average number of pumps on the balloons that were banked (the
 * "adjusted" average: a burst one hides how far they would have gone), how many burst, and what a burst did to the next.
 */
import { a, dice, int, mean, say1, shuffle, tr1, type Rules, type Two } from '../core';

/** How far each kind can go: it bursts on one of these pumps, each as likely. */
export const MOST = { plain: 32, striped: 12 } as const;
export type Kind = keyof typeof MOST;
/** Balloons in a game, of each kind. */
export const PLAIN = 12;
export const STRIPED = 6;

export interface Balloon {
  /** The balloons, in the order they come: their kind and the pump they burst on. */
  balloons: { kind: Kind; burst: number }[];
  /** Which balloon now, and its pumps so far. */
  b: number;
  n: number;
  /** Coins in the jar. */
  jar: number;
  phase: 'pump' | 'burst' | 'banked';
  /** Each balloon done: how many pumps, and whether it burst. */
  done: { kind: Kind; n: number; burst: boolean }[];
}

/** The fisher's bet a balloon was, from how far it went of how far it can go; null where a burst hid it. */
export function betOf(kind: Kind, n: number, burst: boolean): string | null {
  const most = MOST[kind];
  if (burst) return n > most / 2 ? 'bet-long' : null;
  return n <= most / 4 ? 'bet-safe' : n <= most / 2 ? 'bet-even' : 'bet-long';
}

const t2 = (en: string, tr: string): Two => [en, tr];

export const rules: Rules<Balloon> = {
  id: 'balloon',
  family: 'chance',
  name: ['Balloon', 'Balon'],
  line: ['Pump it up. Bank the coins before it bursts.', 'Şişir. Patlamadan paraları kumbaraya at.'],
  from: [
    'Balloon Analogue Risk Task · Lejuez et al., 2002',
    'Balon Analog Risk Görevi · Lejuez ve ark., 2002',
  ],
  looks: [
    'In the first study, those who pumped more also told of more risk in their lives: to habit, health and safety. The link is real, and small.',
    'İlk çalışmada daha çok şişirenler, hayatlarında da daha çok risk aldıklarını anlattı: alışkanlıkta, sağlıkta, güvenlikte. Bağ gerçek ama küçük.',
  ],
  keys: [
    'Hold the balloon, or the space bar, to pump. Tap the jar, or press Enter, to bank.',
    'Şişirmek için balona ya da boşluk tuşuna basılı tut. Kumbaraya atmak için kavanoza dokun ya da Enter’a bas.',
  ],
  scoreDrawn: true,
  moments: [
    {
      kind: 'tide-fisher',
      verbs: ['bet-safe', 'bet-even', 'bet-long'],
      said: {
        'bet-safe': ['bank early', 'erken'],
        'bet-even': ['bank halfway', 'yarıda'],
        'bet-long': ['go far', 'sonuna doğru'],
      },
    },
  ],
  start: (seed) => {
    const r = dice(seed);
    const kinds = shuffle(r, [
      ...Array.from({ length: PLAIN }, () => 'plain' as const),
      ...Array.from({ length: STRIPED }, () => 'striped' as const),
    ]);
    // the first two are plain, so that nobody meets the fragile kind before the game has been understood
    const first = kinds.findIndex((k) => k === 'plain'),
      order = [kinds[first]!, ...kinds.slice(0, first), ...kinds.slice(first + 1)];
    const second = order.findIndex((k, i) => i > 0 && k === 'plain');
    if (second > 1) [order[1], order[second]] = [order[second]!, order[1]!];
    return {
      balloons: order.map((kind) => ({ kind, burst: int(r, 1, MOST[kind]) })),
      b: 0,
      n: 0,
      jar: 0,
      phase: 'pump',
      done: [],
    };
  },
  ask: (s) => {
    if (s.b >= s.balloons.length) return null;
    if (s.phase !== 'pump') return { answers: [], ms: s.phase === 'burst' ? 1000 : 650 };
    return {
      // the space bar is the pump's handle, held as the pointer is (the picture's)
      // nothing to bank before the first pump
      answers: s.n
        ? [a('Pump', 'Şişir', null), a('Bank', 'Kumbaraya', null, 'Enter')]
        : [a('Pump', 'Şişir', null)],
      // a balloon's bet begins with its first pump
      asks: s.n === 0,
      board: true,
    };
  },
  answer: (s, i) => {
    if (s.phase !== 'pump') return { ...s, b: s.b + 1, n: 0, phase: 'pump' };
    const kind = s.balloons[s.b]!.kind;
    if (i === 1) {
      // nothing to bank before the first pump
      if (s.n === 0) return s;
      return { ...s, jar: s.jar + s.n, phase: 'banked', done: [...s.done, { kind, n: s.n, burst: false }] };
    }
    const n = s.n + 1;
    return n >= s.balloons[s.b]!.burst
      ? { ...s, n, phase: 'burst', done: [...s.done, { kind, n, burst: true }] }
      : { ...s, n };
  },
  decided: (before, after) => {
    if (before.phase !== 'pump' || after.phase === 'pump') return undefined;
    const last = after.done[after.done.length - 1]!;
    return betOf(last.kind, last.n, last.burst);
  },
  points: (s) => s.jar,
  progress: (s) => [s.b, s.balloons.length],
  saw: (s) => {
    const banked = (k: Kind) => s.done.filter((d) => d.kind === k && !d.burst).map((d) => d.n);
    const plain = banked('plain'),
      striped = banked('striped'),
      bursts = s.done.filter((d) => d.burst).length;
    const out: Two[] = [];
    if (plain.length)
      out.push(
        t2(
          `On the plain balloons you banked at ${say1(mean(plain))} pumps on average. The most coins come from about ${MOST.plain / 2}.`,
          `Düz balonlarda ortalama ${tr1(mean(plain))} pompada kumbaraya attın. En çok para yaklaşık ${MOST.plain / 2} pompada.`,
        ),
      );
    else
      out.push(
        t2(
          'You banked none of the plain balloons: each burst first.',
          'Düz balonların hiçbirini kumbaraya atmadın: hepsi önce patladı.',
        ),
      );
    out.push(
      t2(
        `${bursts} of ${s.done.length} burst.` +
          (striped.length
            ? ` On the striped ones you stopped at ${say1(mean(striped))}: they burst by the ${MOST.striped}th at the latest.`
            : ''),
        `${s.done.length} balonun ${bursts} tanesi patladı.` +
          (striped.length
            ? ` Çizgililerde ${tr1(mean(striped))} pompada durdun: en geç ${MOST.striped}. pompada patlıyorlar.`
            : ''),
      ),
    );
    // what a burst did to the next balloon of the same kind, against what a banked one did
    const after = (burst: boolean) => {
      const xs: number[] = [];
      s.done.forEach((d, k) => {
        if (d.burst !== burst) return;
        const next = s.done.slice(k + 1).find((e) => e.kind === d.kind);
        if (next) xs.push(next.n);
      });
      return xs;
    };
    const afterBurst = after(true),
      afterBank = after(false);
    if (afterBurst.length >= 2 && afterBank.length >= 2) {
      const d = mean(afterBurst) - mean(afterBank);
      out.push(
        Math.abs(d) < 1
          ? t2(
              'A burst did not change how far you went next.',
              'Bir patlama, sonrakinde ne kadar gittiğini değiştirmedi.',
            )
          : d < 0
            ? t2(
                `After a burst you went ${say1(-d)} pumps less far on the next one.`,
                `Bir patlamadan sonra bir sonrakinde ${tr1(-d)} pompa daha az gittin.`,
              )
            : t2(
                `After a burst you went ${say1(d)} pumps further on the next one.`,
                `Bir patlamadan sonra bir sonrakinde ${tr1(d)} pompa daha ileri gittin.`,
              ),
      );
    }
    return out;
  },
  poster: () => ({
    balloons: [{ kind: 'plain', burst: 32 }],
    b: 0,
    n: 14,
    jar: 37,
    phase: 'pump',
    done: [],
  }),
};

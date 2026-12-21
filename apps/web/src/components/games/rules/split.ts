/**
 * Split (C138): the ultimatum game (Güth, Schmittberger & Schwarze, 1982), played in both of its roles. Ten fish lie on
 * the jetty between you and a neighbour. One of you splits them; the other takes the split or refuses it, and a refusal
 * means neither gets any: the fish go back into the water.
 *
 * WHY THIS IS A GAME AND NOT A QUESTION. Each side of it costs something either way. Offering little keeps more if it
 * is taken, but every neighbour has a least they will take, and nobody says what it is. Refusing a small share costs
 * you the share, and costs the one who offered it more. The neighbours are as people were in the studies (Oosterbeek,
 * Sloof & van de Kuilen, 2004): offers of a fifth or less are refused about half the time, and most offers are near
 * half. With them an offer of 4 brings the most on average (6 kept, taken nine times in ten), a little more than 5.
 * Each neighbour is somebody new, so nothing is paid back or learned about one person: only about people.
 *
 * Six of each are drawn one from each sixth of the published spread, then shuffled. Each draw is still as likely as the
 * spread says, but a game is never all fair offers, nor all hard neighbours: every game holds a low offer to weigh.
 *
 * THE VILLAGE'S QUESTION is the rude bump, on each round where you are offered: taking a small share is letting it go
 * ('sorry'), refusing is answering back ('back'). It is sealed when the split is put to you and opened when you answer.
 * The rounds where you offer are not asked: they are a guess about others, not an answer to one.
 *
 * WHAT IT SAYS AT THE END is what you offered and how often it was taken, the lowest offer you took and the highest
 * you refused, and, where you refused, what the refusals cost each side.
 */
import { a, dice, mean, say1, shuffle, tr1, wait, type Rules, type Two } from '../core';

export const FISH = 10;
/** Who splits, round by round: you three times, then they three times, and again. */
export const YOU_SPLIT: readonly boolean[] = Array.from({ length: 12 }, (_, k) => k % 6 < 3);
/** The least a neighbour will take, 1 to 5 of ten: how many are so (Oosterbeek et al., 2004). */
export const LEAST: readonly number[] = [0.15, 0.25, 0.3, 0.2, 0.1];
/** What a neighbour gives you, 1 to 5 of ten: how many give so. Most give near half. */
export const GIVES: readonly number[] = [0.08, 0.12, 0.2, 0.25, 0.35];
/** How long a neighbour weighs your offer, how long they take to split, how long the outcome is shown: ms. */
export const WEIGH_MS = 1100;
export const SPLIT_MS = 900;
export const SHOWN_MS = 1500;

export type Mark = 'hat' | 'cap' | 'bun' | 'scarf';
const MARKS: readonly Mark[] = ['hat', 'cap', 'bun', 'scarf'];
const TALL: readonly number[] = [0.92, 1, 1.08];

export interface Round {
  /** You split this round, and they take or refuse; or they split, and you do. */
  you: boolean;
  /** The neighbour: a mark and a height, never the same two in a game. */
  mark: Mark;
  tall: number;
  /** You split: the least this neighbour will take. They split: what they give you. */
  n: number;
}

export interface Done {
  you: boolean;
  /** The fish that went to the one who did not split. */
  give: number;
  taken: boolean;
}

export interface State {
  rounds: Round[];
  /** Which round now. */
  r: number;
  /** offer: you choose. weigh: they consider it. split: they are splitting. take: you take or refuse. shown: the outcome. */
  phase: 'offer' | 'weigh' | 'split' | 'take' | 'shown';
  /** What is on the table this round: fish to the one who does not split. Null until the split is made. */
  give: number | null;
  /** Fish you have. */
  fish: number;
  done: Done[];
}

/** Six draws over 1..5 from `p`, one from each sixth of it, in a shuffled order. */
export function six(r: () => number, p: readonly number[]): number[] {
  const out = Array.from({ length: 6 }, (_, k) => {
    const u = (k + r()) / 6;
    let c = 0;
    for (let v = 0; v < p.length; v++) {
      c += p[v]!;
      if (u < c) return v + 1;
    }
    return p.length;
  });
  return shuffle(r, out);
}

/** Twelve neighbours: each mark three times, each time of another height, and never the same mark twice running. */
function neighbours(r: () => number): { mark: Mark; tall: number }[] {
  const order: Mark[] = [];
  for (let b = 0; b < 3; b++) {
    let block = shuffle(r, MARKS);
    if (block[0] === order[order.length - 1]) block = [...block.slice(1), block[0]!];
    order.push(...block);
  }
  const heights = new Map(MARKS.map((m) => [m, shuffle(r, TALL)] as const)),
    seen = new Map<Mark, number>();
  return order.map((mark) => {
    const k = seen.get(mark) ?? 0;
    seen.set(mark, k + 1);
    return { mark, tall: heights.get(mark)![k]! };
  });
}

/** The fish each side has of a split: yours and theirs. */
export const shares = (you: boolean, give: number): readonly [number, number] =>
  you ? [FISH - give, give] : [give, FISH - give];

const t2 = (en: string, tr: string): Two => [en, tr];

export const rules: Rules<State> = {
  id: 'split',
  family: 'others',
  name: ['Split', 'Bölüşme'],
  line: [
    'Split ten fish. If one of you refuses, neither gets any.',
    'On balığı bölüş. Biriniz reddederse kimse alamaz.',
  ],
  from: [
    'Ultimatum game · Güth, Schmittberger & Schwarze, 1982',
    'Ültimatom oyunu · Güth, Schmittberger ve Schwarze, 1982',
  ],
  looks: [
    'Across 75 studies people offered 40 in 100 on average, and one offer in six was refused, though refusing costs the one who refuses too (Oosterbeek et al., 2004).',
    '75 çalışmada insanlar ortalama 100’de 40 teklif etti; altı tekliften biri reddedildi, oysa reddetmek reddedene de kaybettirir (Oosterbeek ve ark., 2004).',
  ],
  moments: [
    {
      kind: 'rude-bump',
      verbs: ['sorry', 'back'],
      said: { sorry: ['take it', 'almak'], back: ['refuse', 'reddetmek'] },
    },
  ],
  start: (seed) => {
    const r = dice(seed);
    const who = neighbours(r),
      least = six(r, LEAST),
      gives = six(r, GIVES);
    let mine = 0,
      theirs = 0;
    const rounds = YOU_SPLIT.map((you, k) => ({
      you,
      ...who[k]!,
      n: you ? least[mine++]! : gives[theirs++]!,
    }));
    return { rounds, r: 0, phase: rounds[0]!.you ? 'offer' : 'split', give: null, fish: 0, done: [] };
  },
  ask: (s) => {
    if (s.r >= s.rounds.length) return null;
    switch (s.phase) {
      case 'offer':
        return { answers: [1, 2, 3, 4, 5].map((n) => a(`Give ${n}`, `${n} ver`)) };
      case 'weigh':
        return wait(WEIGH_MS);
      case 'split':
        return wait(SPLIT_MS);
      case 'take':
        // the bump: taking it is letting it go, refusing is answering back
        return {
          answers: [a('Take', 'Al', 'sorry', 'ArrowLeft'), a('Refuse', 'Reddet', 'back', 'ArrowRight')],
          asks: true,
        };
      case 'shown':
        return wait(SHOWN_MS);
    }
  },
  answer: (s, i) => {
    const round = s.rounds[s.r]!;
    switch (s.phase) {
      case 'offer':
        return i >= 0 && i < 5 ? { ...s, phase: 'weigh', give: i + 1 } : s;
      case 'weigh': {
        const give = s.give!,
          taken = give >= round.n;
        return {
          ...s,
          phase: 'shown',
          fish: s.fish + (taken ? FISH - give : 0),
          done: [...s.done, { you: true, give, taken }],
        };
      }
      case 'split':
        return { ...s, phase: 'take', give: round.n };
      case 'take': {
        if (i !== 0 && i !== 1) return s;
        const taken = i === 0;
        return {
          ...s,
          phase: 'shown',
          fish: s.fish + (taken ? round.n : 0),
          done: [...s.done, { you: false, give: round.n, taken }],
        };
      }
      case 'shown': {
        const r = s.r + 1,
          next = s.rounds[r];
        return { ...s, r, phase: next && !next.you ? 'split' : 'offer', give: null };
      }
    }
  },
  points: (s) => s.fish,
  progress: (s) => [s.done.length, s.rounds.length],
  saw: (s) => {
    const mine = s.done.filter((d) => d.you),
      put = s.done.filter((d) => !d.you);
    const out: Two[] = [];
    if (mine.length) {
      const avg = mean(mine.map((d) => d.give)),
        took = mine.filter((d) => d.taken).length;
      out.push(
        t2(
          `You offered ${say1(avg)} fish on average, and ${took} of your ${mine.length} offers ${took === 1 ? 'was' : 'were'} taken. On average, giving 4 brings the most.`,
          `Ortalama ${tr1(avg)} balık verdin; ${mine.length} teklifinden ${took} tanesi kabul edildi. Ortalamada en çok balığı 4 vermek getiriyor.`,
        ),
      );
    }
    const took = put.filter((d) => d.taken).map((d) => d.give),
      refused = put.filter((d) => !d.taken).map((d) => d.give);
    if (put.length)
      out.push(
        !refused.length
          ? t2(
              `You took every offer; the lowest was ${Math.min(...took)}.`,
              `Her teklifi aldın; en düşüğü ${Math.min(...took)} balıktı.`,
            )
          : !took.length
            ? t2(
                `You refused every offer; the highest was ${Math.max(...refused)}.`,
                `Her teklifi reddettin; en yükseği ${Math.max(...refused)} balıktı.`,
              )
            : t2(
                `The lowest offer you took was ${Math.min(...took)}, and the highest you refused was ${Math.max(...refused)}.`,
                `Aldığın en düşük teklif ${Math.min(...took)}, reddettiğin en yüksek teklif ${Math.max(...refused)} balıktı.`,
              ),
      );
    // what a refusal costs: the share refused, and the rest that the one who offered it would have kept
    if (refused.length) {
      const lost = refused.reduce((x, y) => x + y, 0),
        theirs = refused.length * FISH - lost;
      out.push(
        t2(
          `Your refusals cost you ${lost} fish, and the neighbours who offered them ${theirs}.`,
          `Reddettiklerin sana ${lost}, teklif eden komşulara ${theirs} balığa mal oldu.`,
        ),
      );
    }
    return out;
  },
  poster: () => ({
    rounds: [{ you: true, mark: 'hat', tall: 1, n: 3 }],
    r: 0,
    phase: 'weigh',
    give: 3,
    fish: 0,
    done: [],
  }),
};

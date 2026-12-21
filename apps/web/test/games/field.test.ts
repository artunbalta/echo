/**
 * The common field (C138): the public goods game's arithmetic, the kinds of neighbours and how each answers to what the
 * others did, fines (yours, theirs, and what a fine does next season), the village's question with its own verbs, what
 * the end says, and that it is a game of about a minute and a half.
 */
import { describe, expect, it } from 'vitest';
import {
  COST,
  FINES_FROM,
  FOLLOWS,
  MENDS,
  ODDS,
  PUTS,
  SEASONS,
  SEEDS,
  TAKES,
  putOf,
  rules,
  type Kind,
  type State,
} from '../../src/components/games/rules/field';
import { play } from './harness';

/** Put in PUTS[`put(season)`]; fine by answer `fine(season)` (3: nobody). */
const by =
  (put: (t: number, s: State) => number, fine: (t: number, s: State) => number = () => 3) =>
  (_ask: unknown, s: State) =>
    s.phase === 'fine' ? fine(s.t, s) : put(s.t, s);

/** The same neighbours for a test: the roll's noise and turns kept, the kinds set. */
const withKinds = (seed: number, kinds: Kind[]): State => ({ ...rules.start(seed), kinds });

describe('the common field', () => {
  it('rolls each neighbour as one of the kinds the study found, about as often', () => {
    const n: Record<Kind, number> = { follower: 0, rider: 0, hump: 0 };
    for (let seed = 1; seed <= 3000; seed++) for (const k of rules.start(seed).kinds) n[k]++;
    for (const [kind, p] of ODDS) expect(n[kind] / 9000).toBeCloseTo(p, 1);
  });

  it('gives back 1.6 a seed, a quarter to each, and keeps the rest', () => {
    for (const seed of [1, 2, 3, 77, 4096]) {
      const p = play(
        rules,
        seed,
        by((t) => t % PUTS.length),
      );
      expect(p.over).toBe(true);
      const s = p.s as State,
        have = [0, 0, 0, 0];
      expect(s.seasons).toHaveLength(SEASONS);
      for (const season of s.seasons) {
        const all = season.put.reduce((a, b) => a + b, 0);
        season.put.forEach((x, k) => (have[k] += SEEDS - x + 0.4 * all));
        for (const f of season.fines) {
          have[f.by] -= COST;
          have[f.to] -= TAKES;
        }
      }
      s.have.forEach((h, k) => expect(h / 10).toBeCloseTo(have[k]!, 6));
      expect(rules.points(s)).toBeCloseTo(have[0]!, 6);
      expect(s.seasons.map((x) => x.put[0])).toEqual(s.seasons.map((_, t) => PUTS[t % PUTS.length]));
    }
  });

  it('has the neighbours put in at the same time: what you put in now changes nothing of theirs until the next season', () => {
    for (const seed of [4, 5, 6]) {
      const a = play(
        rules,
        seed,
        by((t) => (t === 3 ? 0 : 3)),
      ).s as State;
      const b = play(
        rules,
        seed,
        by((t) => (t === 3 ? 5 : 3)),
      ).s as State;
      for (let t = 0; t <= 3; t++) expect(b.seasons[t]!.put.slice(1)).toEqual(a.seasons[t]!.put.slice(1));
    }
  });

  it('has a follower put in a little under what the others put in last season, a free rider nothing or one', () => {
    let s = withKinds(21, ['follower', 'rider', 'hump']);
    const seen: number[][] = [];
    for (let t = 0; t < FINES_FROM; t++) {
      expect(s.phase).toBe('put');
      s = rules.answer(s, t % 2 ? 5 : 1);
      seen.push(s.seasons[t]!.put);
      s = rules.answer(rules.answer(s, -1), -1);
    }
    expect([4, 5, 6]).toContain(seen[0]![1]);
    expect([3, 4, 5]).toContain(seen[0]![3]);
    for (let t = 0; t < seen.length; t++) {
      expect([0, 1]).toContain(seen[t]![2]);
      if (!t) continue;
      const others = (k: number) => (seen[t - 1]!.reduce((a, b) => a + b, 0) - seen[t - 1]![k]!) / 3;
      const luck = (j: number) => withKinds(21, ['follower', 'rider', 'hump']).luck[j]![t]!;
      expect(seen[t]![1]).toBe(Math.min(10, Math.max(0, Math.round(FOLLOWS * others(1) + luck(0)))));
      const o = others(3);
      expect(seen[t]![3]).toBe(Math.min(10, Math.max(0, Math.round((o <= 5 ? o : 10 - o) + luck(2)))));
    }
  });

  it('fines only from the sixth season: a seed of yours takes three, and the one fined puts in three more next', () => {
    for (const seed of [7, 8, 9, 10]) {
      // never fined by a follower: nobody's turn
      const base = { ...withKinds(seed, ['rider', 'rider', 'rider']) };
      let s = base;
      const asked: number[] = [];
      for (let k = 0; k < 200 && rules.ask(s); k++) {
        const ask = rules.ask(s)!;
        if (ask.answers.length === 4) asked.push(s.t);
        // fine the hat in the sixth season
        s = rules.answer(s, s.phase === 'fine' ? (s.t === FINES_FROM ? 0 : 3) : 2);
      }
      expect(asked).toEqual(Array.from({ length: SEASONS - FINES_FROM }, (_, k) => FINES_FROM + k));
      expect(s.seasons[FINES_FROM]!.fines).toEqual([{ by: 0, to: 1 }]);
      // the hat, a free rider, puts in its nothing or one and three more
      const next = s.seasons[FINES_FROM + 1]!.put[1]!;
      expect([MENDS, MENDS + 1]).toContain(next);
      expect(s.seasons.slice(0, FINES_FROM).every((x) => !x.fines.length)).toBe(true);
    }
  });

  it('has a follower, on its turn, fine whoever put in clearly least: you too', () => {
    let fined = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s0 = withKinds(seed, ['follower', 'follower', 'follower']);
      // ten while they are learning, nothing once fines come: the least, and clearly
      const p = play(
        { ...rules, start: () => s0 },
        seed,
        by((t) => (t < FINES_FROM ? 5 : 0)),
      );
      const s = p.s as State;
      for (const [t, x] of s.seasons.entries()) {
        for (const f of x.fines) {
          if (f.by === 0) continue;
          expect(t).toBeGreaterThanOrEqual(FINES_FROM);
          expect(s0.turn[f.by - 1]![t]).toBe(true);
          expect(x.put[f.to]).toBe(Math.min(...x.put.filter((_, k) => k !== f.by)));
          expect(x.put[f.to]!).toBeLessThanOrEqual(x.put[f.by]! - 2);
          if (f.to === 0) fined++;
        }
      }
    }
    expect(fined).toBeGreaterThan(50);
  });

  it('asks the wall every season, as it is chosen: half or more is lending a hand, less is keeping back', () => {
    const p = play(
      rules,
      13,
      by((t) => t % PUTS.length),
    );
    const asked = p.steps.filter((x) => x.ask.asks);
    expect(asked).toHaveLength(SEASONS);
    expect(p.decisions.map((d) => d.verb)).toEqual(
      Array.from({ length: SEASONS }, (_, t) => (PUTS[t % PUTS.length]! >= 5 ? 'lend-hand' : '')),
    );
    // fines are not the village's: never asked
    expect(p.steps.filter((x) => x.ask.answers.length === 4).every((x) => !x.ask.asks)).toBe(true);
  });

  it('says what went in first, how yours followed theirs, and whom you fined', () => {
    // put in what the others put in last season, to the nearest even number
    const follow = (t: number, s: State) => {
      if (!t) return 3;
      const last = s.seasons[t - 1]!.put.slice(1),
        avg = last.reduce((a, b) => a + b, 0) / 3;
      return Math.max(0, Math.min(5, Math.round(avg / 2)));
    };
    const p = play(
      rules,
      17,
      by(follow, (t, s) => {
        // fine whoever of the three put in least, the first two times
        if (t > FINES_FROM + 1) return 3;
        const put = s.seasons[t]!.put.slice(1);
        return put.indexOf(Math.min(...put));
      }),
    );
    const s = p.s as State,
      [first, second, third] = rules.saw(s);
    expect(first![0]).toBe('In the first season, before you knew anyone, you put in 6 of your 10 seeds.');
    expect(first![1]).toBe('İlk mevsim, daha kimseyi tanımadan, 10 tohumunun 6 tanesini kattın.');
    expect(second![0]).toMatch(
      /^(When the others put in a seed more each, you put in about [\d.]+ more the season after\.|The others put in about [\d.]+ each season, and you [\d.]+ on average\.)$/,
    );
    expect(third![0]).toMatch(/^You fined twice, both times the neighbour who had put in least\./);
    expect(third![1]).toMatch(/^2 kez ceza kestin, ikisinde de en az katan komşuya\./);
  });

  it('counts in plain words: about how many you kept to, and fines once, twice, three times', () => {
    const s0 = rules.start(1);
    // the three alternate between 8 and 2 a season; yours keeps to 4 or 5 whatever they did
    const flat: State = {
      ...s0,
      t: SEASONS,
      seasons: Array.from({ length: SEASONS }, (_, t) => {
        const them = t % 2 ? 2 : 8;
        return { put: [t ? [4, 4, 5, 5][(t - 1) % 4]! : 5, them, them, them], fines: [] };
      }),
    };
    const [, kept, none] = rules.saw(flat);
    expect(kept![0]).toBe('You kept to about 4 seeds a season, whatever the others had put in.');
    expect(kept![1]).toBe('Ötekiler ne katmış olursa olsun, sen mevsimde yaklaşık 4 tohumda kaldın.');
    expect(none![0]).toBe('You fined nobody in the five seasons you could.');
    // three fines of yours, one on the least, and one on you
    const fines = [
      [{ by: 0, to: 1 }],
      [
        { by: 0, to: 3 },
        { by: 2, to: 0 },
      ],
      [],
      [{ by: 0, to: 2 }],
      [],
    ];
    const fined: State = {
      ...s0,
      t: SEASONS,
      seasons: Array.from({ length: SEASONS }, (_, t) => ({
        put: t < FINES_FROM ? [5, 5, 5, 5] : [5, 2, 6, 7],
        fines: t < FINES_FROM ? [] : fines[t - FINES_FROM]!,
      })),
    };
    const third = rules.saw(fined)[2]!;
    expect(third[0]).toBe(
      'You fined 3 times, once the neighbour who had put in least. You were fined once yourself.',
    );
    expect(third[1]).toBe('3 kez ceza kestin; biri en az katan komşuyaydı. Sana da bir kez ceza kesildi.');
  });

  it('says when you kept to the same whatever they did, and when you fined nobody', () => {
    const p = play(
      rules,
      19,
      by(() => 2),
    );
    const [first, second, third] = rules.saw(p.s);
    expect(first![0]).toContain('you put in 4 of your 10 seeds');
    expect(second![0]).toBe(
      'After the first season you put in 4 every season, whatever the others had put in.',
    );
    expect(third![0]).toMatch(/^You fined nobody in the five seasons you could\./);
    for (const [en, tr] of rules.saw(p.s)) {
      expect(tr).not.toBe(en);
      expect(tr).not.toMatch(/\d\.\d/);
      expect(`${en} ${tr}`).not.toMatch(/free rider|cooperator|selfish|bencil|cömert/i);
    }
  });

  it('says how much less you put in when they put in more, if you did', () => {
    // the more they put in, the less you do
    const p = play(
      rules,
      23,
      by((t, s) => {
        if (!t) return 5;
        const last = s.seasons[t - 1]!.put.slice(1),
          avg = last.reduce((a, b) => a + b, 0) / 3;
        return Math.max(0, Math.min(5, Math.round((10 - avg) / 2)));
      }),
    );
    const [, second] = rules.saw(p.s);
    expect(second![0]).toMatch(
      /^(When the others put in a seed more each, you put in about [\d.]+ less the season after\.|The others put in about [\d.]+ each season, and you [\d.]+ on average\.)$/,
    );
  });

  it('takes about a minute and a half to two minutes, at a few seconds a choice', () => {
    const p = play(
      rules,
      3,
      by(() => 3),
    );
    const watched = p.steps.reduce((t, x) => t + (x.ask.answers.length ? 0 : (x.ask.ms ?? 0)), 0),
      chosen = p.steps.filter((x) => x.ask.answers.length).length;
    const seconds = (watched + 4000 * chosen) / 1000;
    expect(seconds).toBeGreaterThan(80);
    expect(seconds).toBeLessThan(180);
  });

  it('puts the same in for a neighbour from the same last season, whoever asks', () => {
    const s = rules.start(31);
    expect(putOf(s, 0)).toBe(putOf(s, 0));
    expect(rules.poster!().phase).toBe('sown');
  });
});

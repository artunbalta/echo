/**
 * Trust (C138): the trust game's arithmetic (sent, tripled, sent back), the four ways of sending back and who comes
 * when, the village's two questions with their own verbs, what the end says, and that it is a game of about two
 * minutes.
 */
import { describe, expect, it } from 'vitest';
import {
  BACKS,
  COINS,
  GIFTS,
  ROUNDS,
  SENDS,
  TURNS,
  WAYS,
  backOf,
  rules,
  type State,
  type Way,
} from '../../src/components/games/rules/trust';
import { play } from './harness';

const SEEDS = Array.from({ length: 60 }, (_, k) => k * 7919 + 3);
/** Send `send(round)` coins (an index of SENDS) and give back by answer `keep(round)`. */
const by =
  (send: (r: number, s: State) => number, keep: (r: number, s: State) => number) =>
  (_ask: unknown, s: State) => (s.r < ROUNDS ? send(s.r, s) : keep(s.r - ROUNDS, s));

describe('trust', () => {
  it('rolls who is who, and brings each neighbour three times, never twice running, then has each trust you once', () => {
    for (const seed of SEEDS) {
      const s = rules.start(seed);
      expect([...s.ways].sort()).toEqual([...WAYS].sort());
      expect(s.rounds).toHaveLength(ROUNDS);
      for (let b = 0; b < ROUNDS; b += 4)
        expect(
          s.rounds
            .slice(b, b + 4)
            .map((x) => x.who)
            .sort(),
        ).toEqual([0, 1, 2, 3]);
      for (let r = 1; r < ROUNDS; r++) expect(s.rounds[r]!.who).not.toBe(s.rounds[r - 1]!.who);
      expect(s.gifts.map((g) => g.who).sort()).toEqual([0, 1, 2, 3]);
      expect(s.gifts.map((g) => g.x).sort((x, y) => x - y)).toEqual([...GIFTS]);
      // the one who cannot be counted on: nothing at least once, and more than half at least once
      const fickle = s.ways.indexOf('fickle'),
        nones = s.rounds.filter((x) => x.who === fickle).map((x) => x.none);
      expect(nones).toContain(true);
      expect(nones).toContain(false);
      expect(s.rounds.filter((x) => x.who !== fickle).every((x) => !x.none)).toBe(true);
    }
  });

  it('sends back as people did in the studies: about half, about a third, little, or nothing and then more than half', () => {
    const got: Record<Way, number[]> = { half: [], third: [], little: [], fickle: [] };
    for (const seed of SEEDS) {
      const s = rules.start(seed);
      for (let r = 0; r < ROUNDS; r++) {
        const way = s.ways[s.rounds[r]!.who]!,
          back = backOf(s, r, 10);
        expect(Number.isInteger(back)).toBe(true);
        expect(backOf(s, r, 0)).toBe(0);
        got[way].push(back / 30);
      }
    }
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    // a share of the thirty that arrive, with a coin of noise
    for (const x of got.half) expect(x).toBeGreaterThanOrEqual(0.4);
    for (const x of got.half) expect(x).toBeLessThanOrEqual(0.6);
    for (const x of got.third) expect(x).toBeGreaterThanOrEqual(0.26);
    for (const x of got.third) expect(x).toBeLessThanOrEqual(0.4);
    for (const x of got.little) expect(x).toBeGreaterThanOrEqual(0.06);
    for (const x of got.little) expect(x).toBeLessThanOrEqual(0.23);
    for (const x of got.fickle) expect(x === 0 || (x >= 0.55 && x <= 0.65)).toBe(true);
    expect(avg(got.half)).toBeCloseTo(0.5, 1);
    expect(avg(got.third)).toBeCloseTo(0.33, 1);
    expect(avg(got.little)).toBeCloseTo(0.14, 1);
    // half the time nothing over the games
    const zero = got.fickle.filter((x) => x === 0).length / got.fickle.length;
    expect(zero).toBeGreaterThan(0.4);
    expect(zero).toBeLessThan(0.6);
  });

  it('triples what is sent, and the jar has what was kept, what came back, and what was kept of what they sent', () => {
    for (const seed of [1, 2, 3, 77, 4096]) {
      const p = play(
        rules,
        seed,
        by(
          (r) => r % SENDS.length,
          (k) => k % BACKS.length,
        ),
      );
      expect(p.over).toBe(true);
      const s0 = rules.start(seed),
        s = p.s as State;
      expect(s.met).toHaveLength(ROUNDS);
      expect(s.held).toHaveLength(TURNS);
      let jar = 0;
      s.met.forEach((m, r) => {
        expect(m.who).toBe(s0.rounds[r]!.who);
        expect(m.sent).toBe(SENDS[r % SENDS.length]);
        expect(m.back).toBe(backOf(s0, r, m.sent));
        expect(m.back).toBeLessThanOrEqual(3 * m.sent);
        jar += COINS - m.sent + m.back;
      });
      s.held.forEach((h, k) => {
        expect(h.got).toBe(s0.gifts[k]!.x);
        expect(h.back).toBe(h.got * BACKS[k % BACKS.length]!);
        jar += 3 * h.got - h.back;
      });
      expect(s.purse).toBe(jar);
      expect(rules.points(s)).toBe(jar);
    }
  });

  it('asks the raft every time something can be sent, and the purse every time something has come', () => {
    const p = play(
      rules,
      11,
      by(
        (r) => r % SENDS.length,
        (k) => k,
      ),
    );
    const asked = p.steps.filter((x) => x.ask.asks);
    expect(asked).toHaveLength(ROUNDS + TURNS);
    expect(asked.slice(0, ROUNDS).every((x) => (x.ask.moment ?? 0) === 0)).toBe(true);
    expect(asked.slice(ROUNDS).every((x) => x.ask.moment === 1)).toBe(true);
    // six or more of the ten is lending; at least what they sent is leaving it to its owner
    expect(p.decisions.map((d) => d.verb)).toEqual([
      ...Array.from({ length: ROUNDS }, (_, r) => (SENDS[r % SENDS.length]! >= 6 ? 'lend' : 'keep')),
      'take-all',
      'take-one',
      'leave',
      'leave',
    ]);
    expect(p.decisions.map((d) => d.moment)).toEqual([...Array(ROUNDS).fill(0), ...Array(TURNS).fill(1)]);
    // nothing else is ever asked, and nothing is sealed on a step that only shows
    expect(p.steps.filter((x) => !x.ask.answers.length).every((x) => !x.ask.asks && x.ask.ms)).toBe(true);
  });

  it('says what went to strangers, what a coin brought back from the best and the worst, and what went back', () => {
    const p = play(
      rules,
      5,
      by(
        () => 5,
        () => 2,
      ),
    );
    const s = p.s as State,
      [first, second, third] = rules.saw(s);
    expect(first![0]).toBe(
      'The first time you met each neighbour, before you knew them, you sent 10 of your 10 coins.',
    );
    // the one who sent back most and least, as it happened in this game
    const per = [0, 1, 2, 3].map((who) => {
      const m = s.met.filter((x) => x.who === who);
      return m.reduce((t, x) => t + x.back, 0) / m.reduce((t, x) => t + x.sent, 0);
    });
    const best = per.indexOf(Math.max(...per));
    const names = [
      'the one in the hat',
      'the one in the cap',
      'the one with the bun',
      'the one in the scarf',
    ];
    expect(second![0]).toContain(`Each coin you sent ${names[best]} came back as`);
    expect(second![0]).toContain('The last time, you sent each of them 10.');
    expect(second![1]).toContain('Son karşılaşmada ikisine de 10 para gönderdin.');
    // what they sent, sent back: a third of what came
    expect(third![0]).toContain('you sent back 33 of every 100 coins that came');
    expect(third![0]).toContain('a bit more than a third');
    for (const [en, tr] of rules.saw(s)) {
      expect(tr).not.toBe(en);
      expect(`${en} ${tr}`).not.toMatch(/generous|selfish|trusting person|cömert|bencil/i);
    }
  });

  it('says what the best and the worst got the last time, in plain words when it was the same', () => {
    const none = play(
      rules,
      6,
      by(
        (r) => (r < 8 ? 5 : 0),
        () => 2,
      ),
    );
    const [, nothing] = rules.saw(none.s);
    expect(nothing![0]).toContain('The last time, you sent neither of them anything.');
    expect(nothing![1]).toContain('Son karşılaşmada ikisine de hiç para göndermedin.');
    // the last four rounds: 2, 4, 6 or 8 coins, by who comes
    const apart = play(
      rules,
      6,
      by(
        (r, s) => (r < 8 ? 5 : s.rounds[r]!.who + 1),
        () => 2,
      ),
    );
    const [, two] = rules.saw(apart.s);
    const m = two![0].match(/The last time, you sent them (\d+) and (\d+)\.$/);
    expect(m).not.toBeNull();
    expect(m![1]).not.toBe(m![2]);
    expect(two![1]).toMatch(/Son karşılaşmada \S+ \d+, \S+ \d+ para gönderdin\.$/);
  });

  it('says plainly when nothing was sent, and when all that came was kept', () => {
    const p = play(
      rules,
      8,
      by(
        () => 0,
        () => 0,
      ),
    );
    const [first, second, third] = rules.saw(p.s);
    expect(first![0]).toBe('The first time you met each neighbour, before you knew them, you sent nothing.');
    expect(second![0]).toBe(
      'You never sent anything, so you never found out what any of them would send back.',
    );
    expect(third![0]).toContain('you kept all that came');
    expect(rules.points(p.s)).toBe(ROUNDS * COINS + 3 * GIFTS.reduce((a, b) => a + b, 0));
  });

  it('turns to Turkish with a comma for a decimal', () => {
    const p = play(
      rules,
      12,
      by(
        (r) => (r < 4 ? [1, 2, 3, 4][r]! : 3),
        () => 1,
      ),
    );
    const [first] = rules.saw(p.s);
    expect(first![0]).toContain('you sent 5 of your 10 coins on average');
    expect(first![1]).toContain('10 paranın ortalama 5 tanesini gönderdin');
    for (const [, tr] of rules.saw(p.s)) expect(tr).not.toMatch(/\d\.\d/);
  });

  it('takes between a minute and a half and three minutes, at a few seconds a choice', () => {
    const p = play(
      rules,
      3,
      by(
        () => 3,
        () => 1,
      ),
    );
    const watched = p.steps.reduce((t, x) => t + (x.ask.answers.length ? 0 : (x.ask.ms ?? 0)), 0),
      chosen = p.steps.filter((x) => x.ask.answers.length).length;
    const seconds = (watched + 4000 * chosen) / 1000;
    expect(seconds).toBeGreaterThan(90);
    expect(seconds).toBeLessThan(180);
  });

  it('shows a round as it is played on the sheet of all games', () => {
    const s = rules.poster!();
    expect(s.phase).toBe('grew');
    expect(s.met[s.r]!.sent).toBeGreaterThan(0);
  });
});

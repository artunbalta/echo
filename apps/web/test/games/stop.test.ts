/**
 * Stop! (C138): the turns rolled as the guide says, a bell that follows the hand, the well's queue asked only when the
 * bell is drawn, and the stop-signal reaction time by the integration method.
 */
import { describe, expect, it } from 'vitest';
import {
  BELLS,
  CALM,
  DELAY,
  TURNS,
  WINDOW,
  outcome,
  rules,
  ssrt,
  type Done,
  type State,
} from '../../src/components/games/rules/stop';
import { play } from './harness';

/**
 * Somebody who taps the fish's side `go` ms after it; at the k-th bell holds back where `hold(k)`, or taps `after` ms
 * past it. A bell whose time comes before the tap rings first.
 */
const player =
  (go: number, hold: (k: number) => boolean, after = 150) =>
  (_ask: unknown, s: State): readonly [number, number] => {
    const turn = s.turns[s.t]!;
    if (s.phase === 'fish') return turn.bell && go >= s.delay ? [2, s.delay] : [turn.side, go];
    const k = s.done.filter((d) => d.bell).length;
    return hold(k) ? [2, WINDOW - s.delay] : [turn.side, after];
  };

describe('stop', () => {
  it('rolls 48 turns: 12 bells, none in the first three, never two running, each side as often', () => {
    for (const seed of [1, 2, 3, 99, 4096]) {
      const { turns } = rules.start(seed);
      expect(turns).toHaveLength(TURNS);
      const bells = turns.map((x, t) => (x.bell ? t : -1)).filter((t) => t >= 0);
      expect(bells).toHaveLength(BELLS);
      expect(bells[0]).toBeGreaterThanOrEqual(CALM);
      for (let k = 1; k < bells.length; k++) expect(bells[k]! - bells[k - 1]!).toBeGreaterThan(1);
      expect(turns.filter((x) => x.bell && x.side === 0)).toHaveLength(BELLS / 2);
      expect(turns.filter((x) => !x.bell && x.side === 0)).toHaveLength((TURNS - BELLS) / 2);
      for (const x of turns) {
        expect(x.fix).toBeGreaterThanOrEqual(500);
        expect(x.fix).toBeLessThanOrEqual(900);
      }
    }
    expect(JSON.stringify(rules.start(5).turns)).not.toBe(JSON.stringify(rules.start(6).turns));
  });

  it('asks the same on every turn until the bell, and the well’s queue only when the bell is drawn', () => {
    const p = play(
      rules,
      4,
      player(420, (k) => k % 2 === 0),
    );
    const fish = p.steps.filter((x) => x.ask.answers.length && !x.ask.asks);
    for (const x of fish) {
      expect(x.ask.board).toBe(true);
      expect(x.ask.answers.map((a) => [a.key, !!a.hide])).toEqual([
        ['ArrowLeft', false],
        ['ArrowRight', false],
        [undefined, true],
      ]);
      expect(x.ask.ms).toBeLessThanOrEqual(WINDOW);
    }
    const asked = p.steps.filter((x) => x.ask.asks);
    expect(asked.length).toBe(BELLS);
    expect(p.decisions).toHaveLength(BELLS);
    for (const d of p.decisions) expect(['wait', 'cut']).toContain(d.verb);
    // held back is waiting, a tap is cutting in
    const bells = p.s.done.filter((d: Done) => d.bell);
    expect(p.decisions.map((d) => d.verb)).toEqual(bells.map((d: Done) => (d.tap === null ? 'wait' : 'cut')));
    expect(rules.quiet).toBe(true);
  });

  it('moves the bell 50 ms later after a stop held and 50 ms sooner after one missed, within 50 and 900', () => {
    const held = play(
      rules,
      5,
      player(2000, () => true),
    );
    const delays = held.s.done.filter((d: Done) => d.bell).map((d: Done) => d.delay);
    expect(delays).toEqual(
      Array.from({ length: BELLS }, (_, k) => Math.min(DELAY.max, DELAY.start + k * DELAY.step)),
    );
    const missed = play(
      rules,
      5,
      player(2000, () => false),
    );
    expect(missed.s.done.filter((d: Done) => d.bell).map((d: Done) => d.delay)).toEqual(
      Array.from({ length: BELLS }, (_, k) => Math.max(DELAY.min, DELAY.start - k * DELAY.step)),
    );
    expect(missed.s.delay).toBe(DELAY.min);
  });

  it('says each turn as it went, and pays right taps in time and bells held', () => {
    const p = play(rules, 6, (_ask, s: State) => {
      const turn = s.turns[s.t]!;
      // the wrong side on every fourth go turn, too slow on every fifth, the bell always tapped
      if (turn.bell) return s.phase === 'fish' ? [2, s.delay] : [turn.side, 100];
      return s.t % 4 === 0 ? [1 - turn.side, 400] : s.t % 5 === 0 ? [2, WINDOW] : [turn.side, 400];
    });
    const said = p.s.done.map(outcome);
    expect(said.filter((x: string) => x === 'rang')).toHaveLength(BELLS);
    expect(said).toContain('side');
    expect(said).toContain('slow');
    expect(rules.points(p.s)).toBe(said.filter((x: string) => x === 'right').length);
    // and a go turn too slow has no time, a bell tapped has the delay and the time past it
    for (const d of p.s.done as Done[]) {
      if (outcome(d) === 'slow') expect(d.rt).toBeNull();
      if (d.bell) expect(d.rt).toBe(d.delay! + 100);
    }
  });

  it('counts a tap that comes after the bell’s time as a tap after the bell, and asks the village then', () => {
    let s = rules.start(7);
    while (!(s.phase === 'fish' && s.turns[s.t]!.bell))
      s = rules.answer(s, s.phase === 'fish' ? s.turns[s.t]!.side : -1, 400);
    const late = rules.answer(s, 0, s.delay + 20);
    expect(late.phase).toBe('bell');
    expect(rules.ask(late)).toMatchObject({ asks: true, ms: 0 });
    const done = rules.answer(late, 2);
    expect(done.done.at(-1)).toMatchObject({ bell: true, tap: 0, rt: s.delay + 20 });
    expect(rules.decided!(late, done, 2)).toBe('cut');
  });

  it('works out the stop-signal reaction time by the integration method, a go miss as the slowest', () => {
    const go = (rt: number | null, side: 0 | 1 = 0): Done => ({
      side,
      bell: false,
      delay: null,
      tap: rt === null ? null : side,
      rt,
    });
    const bell = (delay: number, tapped: boolean): Done => ({
      side: 0,
      bell: true,
      delay,
      tap: tapped ? 0 : null,
      rt: tapped ? delay + 100 : null,
    });
    // go times 300, 310, … 650; half the bells tapped, every delay 200: the 18th fastest, 470, less 200
    const goes = Array.from({ length: 36 }, (_, k) => go(300 + 10 * k));
    const bells = Array.from({ length: 12 }, (_, k) => bell(200, k % 2 === 0));
    expect(ssrt([...goes, ...bells])).toEqual({ p: 0.5, ms: 270 });
    // a quarter tapped: the 9th, 380; delays 150 and 250 make 200 on average
    const quarter = Array.from({ length: 12 }, (_, k) => bell(k % 2 ? 150 : 250, k < 3));
    expect(ssrt([...goes, ...quarter])).toEqual({ p: 0.25, ms: 180 });
    // misses are the slowest: three-quarters tapped, the 27th of the go times with the twelve fastest missed
    const missed = goes.map((d, k) => (k < 12 ? go(null) : d));
    const most = Array.from({ length: 12 }, (_, k) => bell(200, k < 9));
    expect(ssrt([...missed, ...most]).ms).toBe(650 - 200);
  });

  it('says the bells held, the usual time to tap, and the time to stop where it can be worked out', () => {
    const p = play(
      rules,
      8,
      player(420, (k) => k % 2 === 1),
    );
    const facts = rules.saw(p.s).map((f) => f[0]);
    expect(facts[0]).toBe('You held back at 6 of the 12 bells.');
    expect(facts[1]).toBe('Your usual time to tap the right side was 420 ms.');
    const { ms } = ssrt(p.s.done);
    expect(facts[2]).toBe(`Once the bell rang, you took about ${Math.round(ms!)} ms to stop.`);
    expect(rules.saw(p.s)[2]![1]).toContain('Zil çaldıktan sonra durman yaklaşık');
    // and why not, where it cannot be
    // a hand that always waits for the bell: every bell held, every fish too late
    const all = play(
      rules,
      8,
      player(2000, () => true),
    );
    expect(rules.saw(all.s).map((f) => f[0])).toEqual([
      'You held back at 12 of the 12 bells.',
      'You never tapped the right side in time.',
      'You held back at almost every bell, so how long you take to stop cannot be worked out: it needs some bells missed.',
    ]);
    // and one that taps sooner than the bell can come is held back by nothing: the bell follows it down
    const quick = play(
      rules,
      8,
      player(420, () => true),
    );
    expect(ssrt(quick.s.done).p).toBeGreaterThan(0.15);
    const none = play(
      rules,
      8,
      player(420, () => false),
    );
    expect(rules.saw(none.s)[0]![0]).toBe('You held back at none of the 12 bells.');
    expect(rules.saw(none.s)[2]![0]).toMatch(/^You tapped at almost every bell/);
  });
});

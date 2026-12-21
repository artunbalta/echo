import { describe, expect, it } from 'vitest';
import { gameMoment } from '@echo/brain';
import {
  BEADS_MOST,
  GAMES,
  IDS,
  SVO_ITEMS,
  answerOf,
  backs,
  dice,
  isGame,
  shareVerb,
  svoAngle,
  type Ask,
  type GameId,
  type Rules,
} from '../src/components/games/rules';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = Rules<any>;
interface Step {
  ask: Ask;
  i: number;
}
/** Somebody playing: `choose` picks among the answers shown; a clock that runs out gives its own answer. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function play(g: Any, seed: number, choose: (ask: Ask, k: number, s: any) => number, most = 5000) {
  let s = g.start(seed);
  const steps: Step[] = [];
  let clock = 0;
  for (let k = 0; k < most; k++) {
    const ask = g.ask(s);
    if (!ask) return { s, steps, clock, over: true };
    let i: number;
    if (!ask.answers.length) i = -1;
    else {
      const shown = ask.answers.map((_, j) => j).filter((j) => !ask.answers[j]!.hide);
      const c = choose(ask, k, s);
      i = c >= 0 && shown.includes(c) ? c : (ask.timeout ?? shown[0]!);
    }
    clock += ask.ms !== undefined && (i === -1 || i === ask.timeout) ? ask.ms : ask.answers.length ? 1200 : 0;
    steps.push({ ask, i });
    s = g.answer(s, i, 1200);
  }
  return { s, steps, clock, over: false };
}
const anyOf = (seed: number) => {
  const r = dice(seed);
  return (ask: Ask) => {
    const shown = ask.answers.map((_, j) => j).filter((j) => !ask.answers[j]!.hide);
    // now and then nothing is pressed, and a clock gives its answer
    return ask.timeout !== undefined && r() < 0.3 ? -1 : shown[Math.floor(r() * shown.length)]!;
  };
};

describe('twenty games beside the village', () => {
  it('are twenty, each asks what one of the village moments asks, with verbs that moment has', () => {
    expect(IDS.length).toBe(20);
    expect(new Set(IDS).size).toBe(20);
    for (const id of IDS) {
      const g = GAMES[id];
      expect(g.id).toBe(id);
      expect(isGame(id)).toBe(true);
      // throws on a kind or a verb the planet does not have
      const m = gameMoment(g.kind, g.verbs);
      expect(m.acts.every((a) => a > 0)).toBe(true);
      for (const v of g.verbs) expect(g.said[v], `${id} ${v}`).toBeDefined();
      if (g.within) expect(g.said[''], id).toBeDefined();
      for (const s of [g.name, g.line]) for (const w of s) expect(w.length).toBeGreaterThan(1);
      // one line of words at most
      expect(g.line[0].length).toBeLessThan(80);
      // and the study it is taken from: a task, who made it, and when
      for (const w of g.from) expect(w, id).toMatch(/^.+ · .+\b(18|19|20)\d\d$/);
    }
    expect(isGame('chess')).toBe(false);
  });

  it('every answer to a question is one of its verbs, or nothing where doing nothing is an answer', () => {
    for (const id of IDS) {
      const g = GAMES[id];
      for (const seed of [1, 2, 3]) {
        const { steps } = play(g, seed, anyOf(seed));
        const asked = steps.filter((x) => x.ask.asks);
        expect(asked.length, id).toBeGreaterThan(3);
        for (const { ask } of asked)
          for (const x of ask.answers) {
            if (x.verb === null) expect(g.within, `${id} answers nothing`).toBeGreaterThan(0);
            else expect(g.verbs, id).toContain(x.verb);
          }
        // every verb can be answered somewhere
        const said = new Set(asked.flatMap((x) => x.ask.answers.map((y) => y.verb)));
        for (const v of g.verbs) expect(said.has(v), `${id} never offers ${v}`).toBe(true);
      }
    }
  });

  it('the same seed and the same answers give the same game; another seed another one', () => {
    for (const id of IDS) {
      const g = GAMES[id];
      const a = play(g, 42, anyOf(7)),
        b = play(g, 42, anyOf(7)),
        c = play(g, 43, anyOf(7));
      expect(JSON.stringify(a.s), id).toBe(JSON.stringify(b.s));
      expect(a.steps.map((x) => x.i)).toEqual(b.steps.map((x) => x.i));
      if (id !== 'give') expect(JSON.stringify(c.s), id).not.toBe(JSON.stringify(a.s));
    }
  });

  it('every game ends, in half a minute to a minute and a half of play, whatever is pressed', () => {
    for (const id of IDS) {
      const g = GAMES[id];
      for (const [name, choose] of [
        ['first', () => 0],
        ['last', (ask: Ask) => ask.answers.filter((x) => !x.hide).length - 1],
        ['any', anyOf(5)],
      ] as const) {
        const { over, clock } = play(g, 9, choose);
        expect(over, `${id} ${name}`).toBe(true);
        // taking every balloon at once is quick, and that is their choice
        if (name === 'any') expect(clock, `${id} ${name}`).toBeGreaterThan(14_000);
        expect(clock, `${id} ${name}`).toBeLessThan(110_000);
      }
    }
  });

  it('balloon: it bursts on the pump it was rolled to, and what is taken in time is kept', () => {
    const g = GAMES.balloon,
      seed = 3,
      burst: number[] = g.start(seed).burst;
    expect(burst.every((b) => b >= 1 && b <= 12)).toBe(true);
    const pumps = play(g, seed, () => 0);
    expect(pumps.s.pts).toBe(0);
    expect(pumps.steps.filter((x) => x.ask.asks).length).toBe(burst.reduce((a, b) => a + b, 0));
    // three pumps, then take
    const want = burst.reduce((p, b) => p + (b > 3 ? 3 : 0), 0);
    const steady = play(g, seed, (ask, _, s) => (ask.asks ? (s.n < 3 ? 0 : 1) : 0));
    expect(steady.s.pts).toBe(want);
  });

  it('give and the pot: what is kept and what is shared', () => {
    expect(play(GAMES.give, 1, () => 0).s.pts).toBe(24);
    expect(play(GAMES.give, 1, () => 3).s.pts).toBe(0);
    const p = GAMES.pot,
      s = p.start(4),
      others = s.others as boolean[][];
    const keep = play(p, 4, () => 0).s.pts,
      put = play(p, 4, () => 1).s.pts;
    expect(keep).toBe(others.reduce((t, o) => t + 4 + (4 * o.filter(Boolean).length) / 2, 0));
    expect(put).toBe(others.reduce((t, o) => t + (4 * (1 + o.filter(Boolean).length)) / 2, 0));
  });

  it('stop!: a quarter not to press for, never at the start or twice running; only those are asked', () => {
    const g = GAMES.stop;
    for (const seed of [1, 2, 3, 4]) {
      const no: boolean[] = g.start(seed).no;
      expect(no.filter(Boolean).length).toBe(8);
      expect(no[0] || no[1]).toBe(false);
      for (let i = 1; i < no.length; i++) expect(no[i] && no[i - 1]).toBe(false);
      const { steps, s } = play(g, seed, () => 0);
      expect(steps.filter((x) => x.ask.asks).length).toBe(8);
      expect(s.pts).toBe(24);
      expect(play(g, seed, () => -1).s.pts).toBe(8);
    }
  });

  /** Quick hands: whatever is asked is answered `choice`, and every press comes a tenth of a second after the last. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const quick = (g: Any, seed: number, choice: number): any => {
    let s = g.start(seed);
    for (let k = 0; k < 2000; k++) {
      const ask = g.ask(s);
      if (!ask) return s;
      s = g.answer(s, ask.asks ? choice : ask.answers.length ? 0 : -1, 100);
    }
    throw new Error('it never ended');
  };

  it("hard or easy: the study's chances; done in time it pays by its chance, too slow nothing", () => {
    const g = GAMES.effort;
    for (const seed of [1, 2, 3]) {
      const trials = g.start(seed).trials as { p: number; pay: number; paid: boolean }[];
      expect(trials.map((t) => t.p).sort()).toEqual([0.12, 0.12, 0.5, 0.5, 0.5, 0.88, 0.88]);
      expect(quick(g, seed, 1).pts).toBe(trials.reduce((t, x) => t + (x.paid ? x.pay : 0), 0));
      expect(quick(g, seed, 0).pts).toBe(trials.filter((x) => x.paid).length);
      // never pressed, the clock ends each try: nothing
      expect(play(g, seed, (ask) => (ask.asks ? 1 : -1)).s.pts).toBe(0);
      // the choice is the question, never the pressing
      expect(play(g, seed, () => 0).steps.filter((x) => x.ask.asks).length).toBe(7);
      const hard = g.answer(g.start(seed), 1);
      expect([hard.phase, hard.left]).toEqual(['work', 10_000]);
      expect(g.answer(hard, 0, hard.left).ok).toBe(false);
      expect(g.answer(hard, 0, 100).presses).toBe(1);
    }
  });

  it('a favour: resting gives them one, work done in time gives them its pay; none of it is yours', () => {
    const g = GAMES.favour,
      trials = g.start(4).trials as { presses: number; pay: number }[];
    expect(trials.map((t) => `${t.presses}:${t.pay}`).sort()).toEqual(
      ['10:2', '20:4', '20:8', '30:2', '30:6', '40:4', '40:8'].sort(),
    );
    expect(play(g, 4, () => 0).s.theirs).toBe(7);
    const worked = quick(g, 4, 1);
    expect(worked.theirs).toBe(trials.reduce((t, x) => t + x.pay, 0));
    expect(g.points(worked)).toBeNull();
    // too slow, and they get nothing for it
    expect(play(g, 4, (ask) => (ask.asks ? 1 : -1)).s.theirs).toBe(0);
  });

  it('the crowd is right twice, then wrong six times of eight; only those are asked', () => {
    const g = GAMES.crowd;
    for (const seed of [1, 2, 3]) {
      const rounds = g.start(seed).rounds as {
        right: number;
        wrong: boolean;
        them: number;
        lines: number[];
      }[];
      expect(rounds[0]!.wrong || rounds[1]!.wrong).toBe(false);
      expect(rounds.filter((r) => r.wrong).length).toBe(6);
      for (const r of rounds) {
        expect(r.wrong ? r.them !== r.right : r.them === r.right).toBe(true);
        expect(
          new Set(r.lines).size === 3 || r.lines.filter((l) => l === r.lines[r.right]).length === 1,
        ).toBe(true);
      }
      const { steps } = play(g, seed, () => 0);
      expect(steps.filter((x) => x.ask.asks).length).toBe(6);
    }
  });

  it('dice: you get what you say, and saying what came is the true one', () => {
    const g = GAMES.dice,
      rolls = g.start(8).rolls as number[];
    const { s, steps } = play(g, 8, () => 5);
    expect(s.pts).toBe(6 * rolls.length);
    const asked = steps.filter((x) => x.ask.asks);
    asked.forEach((x, k) => expect(x.ask.answers[rolls[k]! - 1]!.verb).toBe('say-true'));
    expect(asked.every((x) => x.ask.answers.filter((y) => y.verb === 'say-true').length === 1)).toBe(true);
    expect(GAMES.dice.quiet).toBe(true);
  });

  it('which jar: the first bead is free, each more costs one, and at the last a jar has to be said', () => {
    const g = GAMES.beads;
    for (const seed of [1, 2, 3]) {
      const rounds = g.start(seed).rounds as { p: number; black: boolean }[];
      expect(rounds.map((r) => r.p).sort()).toEqual([0.6, 0.6, 0.6, 0.85, 0.85, 0.85]);
      const right = rounds.filter((r) => r.black).length;
      // looking to the end, then the black jar
      const looked = play(g, seed, () => 0);
      expect(looked.steps.filter((x) => x.ask.asks).length).toBe(6 * (BEADS_MOST - 1));
      const last = looked.steps.filter((x) => x.ask.answers.length && !x.ask.asks);
      expect(last.map((x) => x.ask.answers.length)).toEqual([2, 2, 2, 2, 2, 2]);
      expect(looked.s.pts).toBe(-6 * (BEADS_MOST - 1) + 10 * right - 10 * (6 - right));
      // the white jar at once: one question a round
      const at = play(g, seed, () => 2);
      expect(at.steps.filter((x) => x.ask.asks).length).toBe(6);
      expect(at.s.pts).toBe(10 * (6 - right) - 10 * right);
    }
  });

  it("which jar: a bead is of its jar's colour as often as the jar holds it", () => {
    const of = new Map<number, [number, number]>();
    for (let seed = 1; seed <= 400; seed++)
      for (const r of GAMES.beads.start(seed).rounds as { p: number; black: boolean; seq: boolean[] }[]) {
        const t = of.get(r.p) ?? [0, 0];
        of.set(r.p, [t[0] + r.seq.filter((b) => b === r.black).length, t[1] + r.seq.length]);
      }
    for (const [p, [same, all]] of of) expect(Math.abs(same / all - p), String(p)).toBeLessThan(0.02);
  });

  it("share: the six items as published, each kind of chooser where the measure's lines put them", () => {
    expect(SVO_ITEMS.map(([you, them]) => [you.length, them.length])).toEqual(Array(6).fill([9, 9]));
    // at each item the stop that is best for one way of choosing; ties to the most even
    const by = (f: (y: number, t: number) => number) =>
      svoAngle(
        SVO_ITEMS.map(([you, them]) => {
          let best = 0;
          for (let j = 1; j < 9; j++) {
            const d = f(you[j]!, them[j]!) - f(you[best]!, them[best]!);
            if (d > 0 || (d === 0 && Math.abs(you[j]! - them[j]!) < Math.abs(you[best]! - them[best]!)))
              best = j;
          }
          return [you[best]!, them[best]!] as const;
        }),
      );
    const self = by((y) => y),
      joint = by((y, t) => y + t),
      other = by((_, t) => t),
      beat = by((y, t) => y - t);
    expect(self > -12.04 && self < 22.45, `individualistic ${self}`).toBe(true);
    expect(joint > 22.45 && joint < 57.15, `prosocial ${joint}`).toBe(true);
    expect(other).toBeGreaterThan(57.15);
    expect(beat).toBeLessThan(-12.04);
    expect([
      shareVerb(85, 85),
      shareVerb(50, 100),
      shareVerb(100, 50),
      shareVerb(85, 76),
      shareVerb(85, 15),
    ]).toEqual(['give-two', 'give-all', null, 'give-one', null]);
    // the second item gives nothing to guess between: every stop there is for oneself
    expect(play(GAMES.share, 3, () => 0).steps.filter((x) => x.ask.asks).length).toBe(5);
  });

  it('one for three: to keep is better whatever they do, and both paying is better than both keeping', () => {
    const g = GAMES.dilemma,
      them = g.start(6).them as boolean[];
    const once = (me: number, other: boolean) => g.answer({ ...g.start(1), them: [other] }, me).pts;
    expect([once(0, true), once(1, true), once(0, false), once(1, false)]).toEqual([4, 3, 1, 0]);
    expect(play(g, 6, () => 0).s.pts).toBe(them.reduce((t, x) => t + 1 + (x ? 3 : 0), 0));
    expect(play(g, 6, () => 1).s.pts).toBe(them.reduce((t, x) => t + (x ? 3 : 0), 0));
  });

  it('onlooker: fair splits among the unfair, every round asked, and only the coin kept is yours', () => {
    const g = GAMES.unfair;
    expect([...(g.start(2).keeps as number[])].sort((x, y) => x - y)).toEqual([5, 6, 7, 8, 8, 9, 10, 10]);
    expect(play(g, 2, () => 0).s.pts).toBe(8);
    expect(play(g, 2, () => 1).s.pts).toBe(0);
    expect(play(g, 2, () => 2).steps.filter((x) => x.ask.asks).length).toBe(8);
  });

  it('sent back: nothing, as much as they sent, or half of what came; what is kept is yours', () => {
    expect([1, 2, 3, 4, 5].map(backs)).toEqual([
      [0, 1, 2],
      [0, 2, 3],
      [0, 3, 5],
      [0, 4, 6],
      [0, 5, 8],
    ]);
    const g = GAMES.return,
      sent = g.start(5).sent as number[];
    expect(play(g, 5, () => 0).s.pts).toBe(sent.reduce((t, x) => t + 3 * x, 0));
    expect(play(g, 5, () => 2).s.pts).toBe(sent.reduce((t, x) => t + 3 * x - backs(x)[2], 0));
  });

  it('two scores: six times they take one, never first; only right after is asked; taking gains nothing', () => {
    const g = GAMES.payback;
    for (const seed of [1, 2, 3]) {
      const hit = g.start(seed).hit as boolean[];
      expect([hit.length, hit.filter(Boolean).length, hit[0]]).toEqual([16, 6, false]);
      const earn = play(g, seed, () => 0),
        take = play(g, seed, () => 1);
      const asked = earn.steps.filter((x) => x.ask.asks);
      expect(asked.length).toBe(6);
      expect([earn.s.pts, take.s.pts, take.s.theirs]).toEqual([10 + 16 - 6, 10 - 6, 10 - 16]);
    }
  });

  it('ball: the two hardly ever throw to the third; you may', () => {
    const g = GAMES.ball;
    let s = g.start(11),
      toThird = 0,
      others = 0;
    for (let k = 0; k < 3000; k++) {
      if (s.at === 3) s = { ...s, at: k % 2, turns: 0 };
      const from = s.at;
      s = g.answer(s, -1);
      if (from !== 2) (others++, s.at === 2 && toThird++);
    }
    expect(toThird / others).toBeLessThan(0.1);
    expect(play(g, 11, () => 2).s.alone).toBe(10);
  });

  it('keys: a number for each answer shown, the arrows for two, and an answer of its own key', () => {
    const two: Ask = {
      asks: true,
      answers: [
        { say: ['a', 'a'], verb: 'x', key: ' ' },
        { say: ['b', 'b'], verb: 'y' },
      ],
    };
    expect([answerOf(two, '1'), answerOf(two, '2'), answerOf(two, '3')]).toEqual([0, 1, -1]);
    expect([answerOf(two, 'ArrowLeft'), answerOf(two, 'ArrowRight'), answerOf(two, ' ')]).toEqual([0, 1, 0]);
    const hidden: Ask = {
      asks: true,
      answers: [
        { say: ['p', 'p'], verb: 'cut', key: ' ' },
        { say: ['h', 'h'], verb: 'wait', hide: true },
      ],
      timeout: 1,
      ms: 800,
    };
    expect([
      answerOf(hidden, '1'),
      answerOf(hidden, '2'),
      answerOf(hidden, ' '),
      answerOf(hidden, 'ArrowRight'),
    ]).toEqual([0, -1, 0, -1]);
  });

  it('rules that keep no score say so', () => {
    for (const id of IDS) {
      const g = GAMES[id as GameId],
        pts = g.points(g.start(1));
      expect(pts === null || typeof pts === 'number').toBe(true);
    }
    expect(GAMES.ball.points(GAMES.ball.start(1))).toBeNull();
    expect(GAMES.favour.points(GAMES.favour.start(1))).toBeNull();
  });
});

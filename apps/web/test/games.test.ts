import { describe, expect, it } from 'vitest';
import { gameMoment } from '@echo/brain';
import {
  GAMES,
  HOLD_MS,
  IDS,
  answerOf,
  dice,
  isGame,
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
      if (!['give', 'honey'].includes(id)) expect(JSON.stringify(c.s), id).not.toBe(JSON.stringify(a.s));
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

  it('hold on: a minute, whatever is done; a coin that comes is ten', () => {
    const g = GAMES.hold;
    const held = play(g, 5, () => -1),
      quick = play(g, 5, () => 0);
    for (const r of [held, quick]) expect(r.s.t).toBeGreaterThanOrEqual(HOLD_MS);
    expect(held.s.pts % 10).toBe(0);
    expect(held.s.pts).toBeGreaterThan(0);
    expect(quick.s.pts).toBe(0);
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

  it('two doors: the first pick asks nothing; after it, the same door is staying and the other is looking further', () => {
    const { steps } = play(GAMES.doors, 2, (_, k) => (k % 3 === 0 ? 1 : 0));
    const picks = steps.filter((x) => x.ask.answers.length);
    expect(picks[0]!.ask.asks).toBe(false);
    expect(picks.slice(1).every((x) => x.ask.asks)).toBe(true);
    for (let k = 1; k < picks.length; k++) {
      const last = picks[k - 1]!.i;
      expect(picks[k]!.ask.answers[last]!.verb).toBe('sit');
      expect(picks[k]!.ask.answers[1 - last]!.verb).toBe('look-out');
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
  });
});

/**
 * Every game (C138), by the same hand: it ends, it says what was done in both languages, the same seed and the same
 * answers give the same game, and what it asks of the village is one of the village's moments with that moment's verbs.
 * Each game's own rules are tested beside this, in its own file.
 */
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { gameMoment } from '@echo/brain';
import { answerOf, type Ask } from '../../src/components/games/core';
import { FAMILIES, GAMES, IDS, MOVED, OLD, isGame } from '../../src/components/games/list';
import { VIEWS } from '../../src/components/games/views';
import { hand, play, shown } from './harness';

const HANDS: Record<string, (seed: number) => (ask: Ask) => number> = {
  first: () => (ask) => shown(ask)[0]!,
  last: () => (ask) => shown(ask).at(-1)!,
  random: (seed) => {
    const r = hand(seed);
    return (ask) => {
      const can = shown(ask);
      return can[Math.floor(r() * can.length)]!;
    };
  },
};

describe('the games, all of them', () => {
  it('are thirteen, in three families, each named, said, sourced and placed in both languages', () => {
    expect(IDS).toHaveLength(13);
    expect(new Set(IDS).size).toBe(13);
    for (const id of IDS) {
      const g = GAMES[id];
      expect(g.id).toBe(id);
      expect(FAMILIES.map((f) => f.id)).toContain(g.family);
      for (const two of [g.name, g.line, g.from, g.looks]) {
        expect(two[0].trim().length, `${id}: ${two[0]}`).toBeGreaterThan(1);
        expect(two[1].trim().length, `${id}: ${two[1]}`).toBeGreaterThan(1);
        expect(two[0], id).not.toBe(two[1]);
      }
      // the one line is one line
      expect(g.line[0].length, id).toBeLessThan(110);
      expect(g.from[0], id).toMatch(/·.*\b(19|20)\d\d\b/);
    }
    for (const f of FAMILIES)
      expect(
        IDS.some((id) => GAMES[id].family === f.id),
        f.id,
      ).toBe(true);
  });

  it('teach the echo as /games says: ten of the thirteen, and of the mind at work only Stop!', () => {
    const teach = IDS.filter((id) => GAMES[id].moments.length > 0);
    expect(teach).toHaveLength(10);
    expect(IDS.filter((id) => GAMES[id].family === 'mind' && GAMES[id].moments.length)).toEqual(['stop']);
    const mind = FAMILIES.find((f) => f.id === 'mind')!;
    expect(mind.line[0]).toContain(`only ${GAMES.stop.name[0]} teaches`);
    expect(mind.line[1]).toContain(`yalnızca ${GAMES.stop.name[1]} yankına`);
  });

  it('ask only the village moments there are, with their own verbs', () => {
    for (const id of IDS)
      for (const m of GAMES[id].moments) {
        expect(() => gameMoment(m.kind, m.verbs), `${id} ${m.kind}`).not.toThrow();
        for (const v of m.verbs) expect(m.said[v]?.[0], `${id} ${v}`).toBeTruthy();
        if (m.within) expect(m.said['']?.[0], `${id} nothing`).toBeTruthy();
      }
  });

  for (const id of IDS)
    describe(id, () => {
      const g = GAMES[id];
      for (const [name, make] of Object.entries(HANDS))
        it(`ends, and says what was done, when played ${name}`, () => {
          for (const seed of [1, 2, 77, 4096]) {
            const p = play(g, seed, make(seed));
            expect(p.over, `${id} seed ${seed} did not end`).toBe(true);
            const [done, of] = g.progress(p.s);
            expect(done).toBe(of);
            const pts = g.points(p.s);
            if (pts !== null) expect(Number.isFinite(pts)).toBe(true);
            const facts = g.saw(p.s);
            expect(facts.length, `${id}: no facts`).toBeGreaterThanOrEqual(1);
            expect(facts.length).toBeLessThanOrEqual(4);
            for (const [en, tr] of facts) {
              expect(en.trim().length).toBeGreaterThan(8);
              expect(tr.trim().length).toBeGreaterThan(8);
              expect(`${en} ${tr}`).not.toMatch(/NaN|undefined|Infinity|null/);
              // Turkish writes a decimal with a comma: 3,5 pompa, never 3.5
              expect(tr, `${id}: ${tr}`).not.toMatch(/\d\.\d/);
            }
            // every choice of the village's that ended is one of its moment's verbs, or nothing where nothing is a choice
            for (const d of p.decisions) {
              const m = g.moments[d.moment]!;
              expect(m, `${id} asked a moment it does not have`).toBeTruthy();
              if (d.verb === null) continue;
              if (d.verb === '') expect(m.within, `${id}: nothing, where nothing is no choice`).toBeTruthy();
              else expect(m.verbs).toContain(d.verb);
            }
          }
        });
      it('is the same game for the same seed and the same answers', () => {
        const a = play(g, 31337, HANDS.random!(5)),
          b = play(g, 31337, HANDS.random!(5));
        expect(JSON.stringify(b.s)).toBe(JSON.stringify(a.s));
        expect(b.steps.map((x) => x.i)).toEqual(a.steps.map((x) => x.i));
      });
      it('asks the village something, where it has a moment to ask', () => {
        if (!g.moments.length) return;
        const p = play(g, 9, HANDS.random!(9));
        expect(p.decisions.filter((d) => d.verb !== null).length, `${id} never asked`).toBeGreaterThan(0);
      });
      it('is drawn: small on the sheet, and as it starts', () => {
        const View = VIEWS[id];
        const small = renderToStaticMarkup(
          createElement(View, {
            st: g.poster ? g.poster() : g.start(1),
            ask: null,
            live: false,
            give: () => {},
            lang: 'en',
            thumb: true,
          }),
        );
        expect(small).toMatch(/^<svg/);
        const s = g.start(1),
          ask = g.ask(s);
        for (const lang of ['en', 'tr'] as const) {
          const big = renderToStaticMarkup(
            createElement(View, { st: s, ask, live: !!ask?.answers.length, give: () => {}, lang }),
          );
          expect(big).toMatch(/^<svg/);
          expect(big).not.toMatch(/NaN|undefined/);
        }
      });
    });

  it('keeps the old links: a game that lives on in another goes there, and every old id is known', () => {
    for (const [old, now] of Object.entries(MOVED)) {
      expect(OLD).toContain(old);
      expect(isGame(now)).toBe(true);
    }
    expect(OLD).toHaveLength(20);
  });

  it('takes a key: numbers and arrows for buttons, only named keys on a board', () => {
    const buttons: Ask = {
      answers: [{ say: ['A', 'A'], key: 'a' }, { say: ['B', 'B'] }],
    };
    expect(answerOf(buttons, '1')).toBe(0);
    expect(answerOf(buttons, 'ArrowRight')).toBe(1);
    expect(answerOf(buttons, 'a')).toBe(0);
    const board: Ask = { ...buttons, board: true };
    expect(answerOf(board, '1')).toBe(-1);
    expect(answerOf(board, 'ArrowRight')).toBe(-1);
    expect(answerOf(board, 'a')).toBe(0);
    const clock: Ask = { answers: [{ say: ['', ''], hide: true, key: 'x' }] };
    expect(answerOf(clock, 'x')).toBe(-1);
  });

  it('sends what a digit says where the buttons are amounts: "4" is the button that says 4, never the fourth', () => {
    for (const id of ['trust', 'field'] as const) {
      const g = GAMES[id];
      const ask = g.ask(g.start(3))!;
      const said = (i: number) => ask.answers[i]?.say[0];
      expect(said(answerOf(ask, '4')), id).toBe('4');
      expect(said(answerOf(ask, '0')), id).toBe('0');
      expect(said(answerOf(ask, '8')), id).toBe('8');
      // a digit no button says gives nothing, rather than the button in its place
      expect(answerOf(ask, '1'), id).toBe(-1);
      expect(answerOf(ask, '3'), id).toBe(-1);
    }
    // where the buttons are not amounts, the digits are still their places
    const race = GAMES.race;
    let s = race.start(5);
    for (let k = 0; k < 50 && !(race.ask(s)?.answers.length ?? 0); k++)
      s = race.answer(s, race.ask(s)?.timeout ?? -1);
    const sums = race.ask(s);
    if (sums && sums.answers.length === 4 && !sums.board) expect(answerOf(sums, '2')).toBe(1);
  });
});

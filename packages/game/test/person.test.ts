import { PARAMS } from '@forenod/model';
import { describe, expect, it } from 'vitest';
import {
  FIRST,
  REASONS,
  SCENES,
  act,
  becauseText,
  brief,
  byId,
  cleared,
  directionOf,
  estimate,
  heard,
  itemFor,
  itemOf,
  keyOf,
  known,
  nameOf,
  openBecause,
  packBecause,
  portrait,
  rules,
  samples,
  voice,
  type Choice,
  type Item,
  type Said,
} from '../src/index.ts';

const pull = (p: string, up: boolean): Choice[] =>
  SCENES.filter((s) => !s.deck && s.parameter === p).map((s, i) => ({
    scene: s.id,
    option: [...s.options].sort(
      (a, b) => (up ? -1 : 1) * ((a.evidence[s.parameter] ?? 0) - (b.evidence[s.parameter] ?? 0)),
    )[0]!.id,
    ts: 1 + i,
  }));
const someone = (o: Partial<Record<string, boolean>>): Choice[] =>
  Object.entries(o)
    .flatMap(([p, up]) => pull(p, up!))
    .map((c, i) => ({ ...c, ts: i + 1 }));

describe('reasons', () => {
  it('a scale is its own direction, a word of the book leans on some, a new word stands by itself', () => {
    expect(directionOf('P3')).toEqual([['P3', 1]]);
    const len = (k: string) => Math.sqrt(directionOf(k).reduce((a, [, v]) => a + v * v, 0));
    for (const k of ['stranger', 'food', 'lighthouse hum', 'özgün bir şey']) expect(len(k)).toBeCloseTo(1, 9);
    expect(directionOf('stranger').map(([k]) => k)).toContain('P13');
    expect(directionOf('lighthouse hum').every(([k]) => k.startsWith('~'))).toBe(true);
    expect(directionOf('a faster test').map(([k]) => k)).toEqual(expect.arrayContaining(['P4', 'P8']));
  });
  it('words are recognised the way an agent may write them', () => {
    expect(keyOf('keeps_a_way_back')).toBe('P2');
    expect(keyOf('Keeps a way back')).toBe('P2');
    expect(keyOf('on time')).toBe('on_time');
    expect(keyOf('  Nordic blue ')).toBe('Nordic blue');
  });
  it('everything has a name in both languages', () => {
    for (const k of [...PARAMS, ...Object.keys(REASONS)])
      for (const l of ['en', 'tr'] as const)
        for (const theirs of [false, true]) expect(nameOf(k, true, l, theirs).length, k).toBeGreaterThan(1);
    for (const p of PARAMS) expect(FIRST[p].hi[0]).not.toBe(FIRST[p].lo[0]);
    // said about somebody to their agent, nothing may still say “your”
    for (const k of [...PARAMS, ...Object.keys(REASONS)])
      for (const up of [true, false])
        expect(nameOf(k, up, 'en', true).replace('thank you', ''), k).not.toMatch(/\byou/);
  });
});
describe('why a guess is what it is', () => {
  const fork = itemOf('qst_1', {
    title: 'A colleague is stuck',
    text: 'They have not moved for an hour.',
    options: [
      { label: 'Sit down with them', for: ['helps'] },
      { label: 'Finish mine first', against: ['helps'] },
    ],
  });
  it('names the reason and the choice it rests on, and can be sealed and read again', () => {
    const e = estimate(pull('P13', true));
    const a = act(fork, e);
    expect(a.option).toBe('a');
    expect(a.because).toMatchObject({ key: 'P13', up: true });
    const s = byId.get(a.because!.from!)!;
    expect(s.parameter).toBe('P13');
    expect(openBecause(packBecause(a.because))).toEqual(a.because);
    const t = becauseText(a.because, 'en')!;
    expect(t.line).toBe('You help.');
    expect(t.title).toBe(s.title.en);
    expect(s.options.map((o) => o.label.en)).toContain(t.chose);
    expect(becauseText(a.because, 'tr')!.line).toBe('Yardım edersin.');
  });
  it('a reason an agent made up survives the envelope too', () => {
    const b = { key: 'gül & “diken”: 50%', up: false, from: 'qst_ab', option: 'c' };
    expect(openBecause(packBecause(b))).toEqual(b);
    expect(openBecause('own 3/4; people 0.93')).toBeNull();
    expect(openBecause(undefined)).toBeNull();
    const t = becauseText(b, 'en', (id, o) => ({ title: `${id}!`, chose: o }))!;
    expect(t).toEqual({ line: 'What you put last: gül & “diken”: 50%.', title: 'qst_ab!', chose: 'c' });
  });
  it('says nothing when there is nothing to go by', () => {
    expect(act(fork, estimate([])).because).toBeNull();
    expect(packBecause(null)).toBeUndefined();
  });
});
describe('the portrait', () => {
  const e = estimate(someone({ P13: true, P11: false, P15: true, P2: true }));
  it('opens with people, then says what comes first in which situation', () => {
    const p = portrait(e, 'en');
    expect(p.lines.length).toBe(3);
    expect(p.lines.join(' ')).toMatch(/You help|You say it straight|You tread carefully|You keep a way back/);
    expect(p.rules[0]!.when).toBe('Mostly');
    expect(p.rules.length).toBeLessThanOrEqual(3);
    for (const r of p.rules) {
      expect(r.first.length).toBeGreaterThan(0);
      expect(new Set(r.first).size).toBe(r.first.length);
    }
    // every row after the first says that something else goes first there
    expect(new Set(p.rules.map((r) => r.first[0])).size).toBe(p.rules.length);
    expect(p.ways).toBeGreaterThan(5);
  });
  it('lists every direction there is something to say about, the surest first, with the choices behind it', () => {
    const k = known(e, 'en');
    expect(k.length).toBeGreaterThan(8);
    expect(new Set(k.map((x) => x.key.slice(0, -1))).size).toBe(k.length);
    for (const x of k) {
      expect(x.at).toBeGreaterThan(0);
      expect(x.at).toBeLessThan(1);
      expect(x.doubt).toBeGreaterThan(0);
      expect(x.from.length).toBeLessThanOrEqual(3);
    }
    expect(k.slice(0, 8).map((x) => x.key)).toEqual(expect.arrayContaining(['P13+', 'P2+']));
    // it grows with every answer
    expect(known(estimate(pull('P13', true)), 'en').length).toBeLessThan(k.length);
  });
  it('a reason an agent brought along joins the list under its own name', () => {
    const item = (id: string) =>
      itemOf(id, {
        title: 'Name',
        text: 'Which one.',
        options: [
          { label: 'Short', for: ['rhymes'] },
          { label: 'Long', against: ['rhymes'] },
        ],
      });
    const own = [1, 2, 3].map((i) => ({ scene: `q${i}`, item: item(`q${i}`), option: 'a', ts: i }));
    expect(known(estimate(own), 'en').map((x) => x.name)).toContain('rhymes');
  });
  it('tells an agent the same without “you”, each line by a key of its own', () => {
    const b = brief(e);
    expect(b.length).toBeGreaterThan(3);
    expect(b.length).toBeLessThanOrEqual(8);
    expect(new Set(b.map((x) => x.key)).size).toBe(b.length);
    for (const x of b) {
      expect(x.key).toMatch(/^g:(P\d+[+-]|when:\w+|turn:[\w.]+~\w+)$/);
      expect(x.en, x.en).not.toMatch(/\bYou\b|\byour\b/);
      expect(x.tr.length).toBeGreaterThan(5);
    }
    expect(rules(e, 'en', 3, true).length).toBeGreaterThan(0);
    expect(brief(estimate([]))).toEqual([]);
  });
  it('a situation that turns somebody around gets a row of its own', () => {
    // puts the other person first, except when time is short: then it is their own way
    const at = (id: string, when: Item['situation']): Item => ({
      id,
      situation: when,
      options: [
        { id: 'a', evidence: { P13: 0.9 } },
        { id: 'b', evidence: { P13: -0.9 } },
      ],
      expected: { a: 0.5, b: 0.5 },
    });
    const own = (n: number, rushed: (i: number) => boolean): Choice[] =>
      Array.from({ length: n }, (_, i) => {
        const rush = rushed(i);
        const item = at(`q${i}`, {
          time_pressure: rush ? 'high' : (['none', 'low', 'medium'] as const)[i % 3]!,
          observed: i % 2 === 0,
          stakes: i % 4 < 2 ? 'low' : 'medium',
        });
        return { scene: item.id, item, option: rush ? 'b' : 'a', ts: i + 1 };
      });
    const said = (cs: Choice[]) => rules(estimate(cs), 'en').map((x) => [x.when, x.first[0]]);
    expect(said(own(40, (i) => i % 5 < 2))).toEqual([
      ['Mostly', 'the other person'],
      ['When time is short', 'your own way'],
    ]);
    // half and half, and there is nothing to say in general, only here and there
    const half = said(own(40, (i) => i % 2 === 0));
    expect(half).not.toContainEqual(['Mostly', 'the other person']);
    expect(half).toContainEqual(['When time is short', 'your own way']);
    // and somebody who never turns gets the one row
    expect(said(own(40, () => false))).toEqual([['Mostly', 'the other person']]);
  });
  it('one changed thing that changed their mind is told with both answers', () => {
    const base = byId.get('games.saturday')!,
      twist = byId.get('games.saturday~boss')!;
    const [a, b] = base.options;
    const at = (o: string) =>
      estimate([
        { scene: base.id, option: a!.id, ts: 1 },
        { scene: twist.id, option: o, ts: 2 },
      ]);
    expect(portrait(at(b!.id), 'en').bends).toEqual([
      {
        id: twist.id,
        title: base.title.en,
        when: 'With the one who pays you',
        was: a!.label.en,
        now: b!.label.en,
      },
    ]);
    // the same answer again is no turn
    expect(portrait(at(a!.id), 'en').bends).toEqual([]);
    // and a twist without the question it belongs to says nothing
    expect(portrait(estimate([{ scene: twist.id, option: b!.id, ts: 2 }]), 'en').bends).toEqual([]);
    const told = brief(at(b!.id)).find((x) => x.key === `g:turn:${twist.id}`)!;
    expect(told.en).toContain('With the one who pays them');
    expect(told.en).not.toMatch(/\.[”"]?\./);
    expect(told.tr).toContain('patronu');
  });
  it('says what became clearer', () => {
    const c = cleared(estimate(pull('P2', true)), e, 'en');
    expect(c.length).toBe(3);
    expect(cleared(e, e, 'en')).toEqual([]);
  });
  it('says nothing about somebody who has not played', () => {
    expect(portrait(estimate([]), 'en')).toEqual({
      ways: 0,
      choices: 0,
      lines: [],
      rules: [],
      bends: [],
      known: [],
    });
  });
});
describe('their own words', () => {
  const say = (...t: string[]): Said[] => t.map((text, i) => ({ text, ts: i }));
  it('are heard as warm or short, and as nothing when they are neither', () => {
    expect(heard(say('Hello! Thank you so much for coming 🙂'))[0]!.option).toBe('a');
    expect(heard(say('No.'))[0]!.option).toBe('b');
    expect(heard(say('I would move the second part up and leave the rest the way it is now'))).toEqual([]);
    const warm = estimate(
      heard(say('Hi! Lovely to see you', 'Thanks, dear! See you soon', 'Merhaba! Eline sağlık')),
    );
    expect(warm.traits.P14.m).toBeGreaterThan(0.4);
  });
  it('are described in facts anybody could count, after three lines', () => {
    expect(voice(say('ok', 'sure'))).toEqual([]);
    expect(voice(say('ok', 'sure', 'on it')).map((x) => x.key)).toEqual(['v:short', 'v:lower', 'v:open']);
    expect(voice(say('Selam! Nasılsın?', 'Merhaba, geldim!', 'Selam herkese!')).map((x) => x.key)).toEqual(
      expect.arrayContaining(['v:hello', 'v:loud']),
    );
    expect(samples(say('one', 'two', 'two', 'three', 'four'))).toEqual(['four', 'three', 'two']);
  });
});
describe('the days at work', () => {
  it('lean the way the ferry does: who pushes back there is expected to push back here', () => {
    const at = SCENES.filter((s) => s.deck === 'work');
    expect(new Set(at.map((s) => s.parameter)).size).toBeGreaterThan(8);
    let right = 0,
      n = 0;
    for (const s of at) {
      const up = act(itemFor(s), estimate(pull(s.parameter, true))).probs;
      const down = act(itemFor(s), estimate(pull(s.parameter, false))).probs;
      for (const o of s.options) {
        const x = o.evidence[s.parameter] ?? 0;
        if (Math.abs(x) < 0.5) continue;
        n++;
        right += +(x > 0 ? up[o.id]! > down[o.id]! : up[o.id]! < down[o.id]!);
      }
    }
    expect(n).toBeGreaterThan(15);
    expect(right).toBe(n);
  });
});

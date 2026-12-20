import { AXES, PARAMS, rng } from '@forenod/model';
import { ruleTable } from '@forenod/taxonomy';
import { describe, expect, it } from 'vitest';
import {
  CORE,
  MORE,
  ONBOARDING,
  REASONS,
  SCENES,
  STOPS,
  TWISTS,
  byId,
  estimate,
  estimateFor,
  forecast,
  lines,
  mirror,
  nextScene,
  onboardingDone,
  sameSpot,
  steadiness,
  surprises,
  trust,
  weigh,
  words,
  type Choice,
  type Situation,
} from '../src/index.ts';
describe('the scenes', () => {
  it('there are families of four or more, one for each scale at least, the four stops of the crossing, and the days at work', () => {
    const f = new Map<string, number>();
    for (const s of SCENES) f.set(s.family, (f.get(s.family) ?? 0) + 1);
    for (const [k, n] of f) expect(n, k).toBeGreaterThanOrEqual(4);
    expect(STOPS.map((s) => `${s.time} ${s.title.en}, ${s.parameter}`)).toEqual([
      '17:20 Downhill, P13',
      '17:38 The last whistle, P13',
      '17:41 Cloudburst, P14',
      '18:16 Across the bay, P11',
    ]);
    const ferry = SCENES.filter((s) => !s.deck);
    expect(new Set(ferry.map((s) => s.parameter))).toEqual(new Set(PARAMS));
    // who somebody is with people has as many scenes as how they want work done
    for (const p of CORE) expect(ferry.filter((s) => s.parameter === p).length, p).toBeGreaterThanOrEqual(5);
    expect(SCENES.filter((s) => s.deck === 'work').length).toBeGreaterThanOrEqual(12);
    expect(byId.size).toBe(SCENES.length);
  });
  it('every reason a scene gives is a word of the book, and every word of the book is put to somebody or ready for an agent', () => {
    const used = new Set(SCENES.flatMap((s) => s.options.flatMap((o) => Object.keys(o.reasons ?? {}))));
    for (const k of used) expect(REASONS[k], k).toBeDefined();
    expect(used.size).toBeGreaterThan(40);
    for (const [k, r] of Object.entries(REASONS)) {
      expect(r.name.every(Boolean), k).toBe(true);
      expect(
        Object.values(AXES).some((a) => a.key === k),
        `${k} is also a scale`,
      ).toBe(false);
      const l = Object.values(r.near ?? {}).reduce((a, v) => a + v! * v!, 0);
      expect(l, `${k} has something of its own`).toBeLessThan(0.81);
    }
  });
  it('a turn changes one thing, keeps the answers and can be called by its own name', () => {
    let n = 0;
    for (const s of SCENES)
      for (const by of s.twists ?? []) {
        n++;
        const t = byId.get(`${s.id}~${by}`)!;
        expect(t, `${s.id}~${by}`).toBeDefined();
        expect(t.twist).toEqual({ of: s.id, by });
        expect(t.text).toEqual({ en: TWISTS[by]!.en, tr: TWISTS[by]!.tr });
        expect(t.options.map((o) => o.label)).toEqual(s.options.map((o) => o.label));
        const d = (Object.keys(TWISTS[by]!.at) as (keyof Situation)[]).filter(
          (k) => t.situation[k] !== s.situation[k],
        );
        expect(d.length, `${s.id}~${by} changes nothing`).toBeGreaterThan(0);
        expect(Object.values(t.expected).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 3);
      }
    expect(n).toBeGreaterThan(60);
    expect(byId.get('lemons~nothing')).toBeUndefined();
    expect(byId.has('lemons~rush')).toBe(true);
    expect([...byId.keys()].some((k) => k.includes('~'))).toBe(false);
  });
  it.each(SCENES.map((s) => [s.id, s] as const))('%s keeps the rules for writing', (_, s) => {
    for (const l of ['en', 'tr'] as const) {
      expect(words(s.text[l])).toBeLessThanOrEqual(90);
      expect(words(s.text[l])).toBeGreaterThan(s.time ? 13 : 15);
      expect(s.title[l].length).toBeLessThanOrEqual(34);
      for (const o of s.options) {
        expect(o.label[l]).toBeTruthy();
        expect(o.label[l].length).toBeLessThanOrEqual(48);
        expect(o.guess[l]).toBeTruthy();
        expect(o.result[l]).toBeTruthy();
      }
      expect(JSON.stringify([s.text[l], s.options.map((o) => o.label[l])])).not.toMatch(
        /—|ChatGPT|Claude|Google/,
      );
    }
    expect(s.options.length).toBeGreaterThanOrEqual(2);
    expect(s.options.length).toBeLessThanOrEqual(4);
    expect(new Set(s.options.map((o) => o.id)).size).toBe(s.options.length);
    expect(Object.values(s.expected).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    for (const o of s.options) {
      expect(s.expected[o.id]).toBeGreaterThanOrEqual(0.12);
      expect(s.expected[o.id]).toBeLessThanOrEqual(0.82);
      for (const [p, w] of Object.entries(o.evidence)) {
        expect(PARAMS).toContain(p);
        expect(Math.abs(w!)).toBeLessThanOrEqual(1.5);
      }
    }
    expect(s.options.some((o) => Math.abs(o.evidence[s.parameter] ?? 0) >= 0.3)).toBe(true);
    expect(s.calibration).toBeNull();
  });
  it('a pair tells one story and differs in one feature', () => {
    const pairs = SCENES.filter((s) => s.pair);
    expect(new Set(pairs.map((s) => s.family)).size).toBeGreaterThanOrEqual(17);
    for (const s of pairs) {
      const o = byId.get(s.pair!.with)!;
      expect(o.pair!.with).toBe(s.id);
      expect(o.story).toBe(s.story);
      const d = (Object.keys(s.situation) as (keyof Situation)[]).filter(
        (k) => s.situation[k] !== o.situation[k],
      );
      expect(d, s.id).toEqual([s.pair!.differs]);
    }
  });
});
const player = (th: Partial<Record<string, number>>, r: () => number) => (id: string) => {
  const s = byId.get(id)!;
  const u = s.options.map((o) =>
    Math.exp(
      Math.log(s.expected[o.id]!) +
        PARAMS.reduce((a, p) => a + 1.15 * (o.evidence[p] ?? 0) * (th[p] ?? 0), 0),
    ),
  );
  let x = r() * u.reduce((a, b) => a + b, 0);
  for (let i = 0; i < u.length; i++) {
    x -= u[i]!;
    if (x <= 0) return s.options[i]!.id;
  }
  return s.options.at(-1)!.id;
};
const play = (th: Partial<Record<string, number>>, seed: number, past: Choice[] = [], max = 99) => {
  const r = rng(seed);
  const ask = player(th, r);
  const cs: Choice[] = [];
  let hits = 0;
  let e = estimate(cs);
  while (cs.length < max && !onboardingDone({ est: e, session: cs, past, now: 1e12 })) {
    const s = nextScene({ kind: 'onboarding', est: e, session: cs, past, now: 1e12, pick: r })!;
    const g = forecast(s, e);
    const o = ask(s.id);
    hits += +(g.option === o);
    cs.push({ scene: s.id, option: o, ts: 1e12 + cs.length, rt_ms: 6000 });
    e = estimateFor(cs);
  }
  return { cs, e, hits };
};
describe('the crossing', () => {
  it('keeps the rules for choosing scenes', () => {
    for (let i = 1; i <= 40; i++) {
      const { cs } = play({ P1: 0.5, P2: -1 }, i);
      expect(cs.length).toBeGreaterThanOrEqual(ONBOARDING.min);
      expect(cs.length).toBeLessThanOrEqual(ONBOARDING.max);
      const ss = cs.map((c) => byId.get(c.scene)!);
      expect(new Set(ss.map((s) => s.id)).size).toBe(ss.length);
      ss.forEach((s, j) => {
        // a turn belongs to the question right before it, and the next one is about something else
        if (s.twist) return expect(ss[j - 1]!.id).toBe(s.twist.of);
        if (j) expect(s.family).not.toBe(ss[j - 1]!.family);
        for (let k = Math.max(0, j - 3); k < j; k++) expect(s.story).not.toBe(ss[k]!.story);
      });
      expect(ss.filter((s) => s.twist).length).toBeLessThanOrEqual(2);
      expect(ss.some((s) => s.deck)).toBe(false);
      // people first, then how they choose, then how they want work done
      expect(ss.filter((s) => CORE.includes(s.parameter)).length).toBeGreaterThanOrEqual(5);
      expect(new Set(ss.map((s) => s.parameter)).size).toBeGreaterThanOrEqual(7);
      expect(ss.filter((s) => s.moral && !s.twist).length).toBeLessThanOrEqual(1);
    }
  });
  it('opens with the lemons, stops twice on the way and ends on the far shore', () => {
    for (let i = 1; i <= 40; i++) {
      const ids = play({ P2: 1, P4: -1 }, i).cs.map((c) => c.scene);
      expect([ids[0], ids[4], ids[8], ids.at(-1)]).toEqual(['lemons', 'cart', 'rain', 'hat']);
      expect(ids.filter((x) => byId.get(x)!.time).length).toBe(4);
      expect(ids.some((x) => x.includes('~'))).toBe(true);
    }
  });
  it('somebody who crossed lately crosses again with other questions, and it still comes to an end', () => {
    for (let i = 1; i <= 20; i++) {
      const first = play({ P1: 1 }, i).cs.map((c) => ({ ...c, ts: 1e12 - 86_400_000 }));
      const again = play({ P1: 1 }, 100 + i, first).cs.map((c) => c.scene);
      expect(again.length).toBeGreaterThanOrEqual(ONBOARDING.min);
      expect(again.length).toBeLessThanOrEqual(ONBOARDING.max);
      expect(again.filter((x) => byId.get(x)!.time || first.some((c) => c.scene === x))).toEqual([]);
      // left on the pier after two, and back within the fortnight: the stops still to come are kept
      const left = play({}, i, [], 2).cs;
      const back = play({}, 200 + i, left).cs.map((c) => c.scene);
      expect([back[4], back[8], back.at(-1)]).toEqual(['cart', 'rain', 'hat']);
      expect(back).not.toContain('lemons');
      // and after it the whole crossing again
      const old = first.map((c) => ({ ...c, ts: 1e12 - 15 * 86_400_000 }));
      expect(play({}, 300 + i, old).cs.map((c) => c.scene)[0]).toBe('lemons');
    }
  });
  it('finds its way towards the person, and the more they play the better', () => {
    const r = rng(77);
    const n = 24;
    const gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
    const cor = (a: number[], b: number[]) => {
      const ma = a.reduce((x, y) => x + y) / a.length,
        mb = b.reduce((x, y) => x + y) / b.length;
      return (
        a.reduce((s, x, i) => s + (x - ma) * (b[i]! - mb), 0) /
        Math.sqrt(a.reduce((s, x) => s + (x - ma) ** 2, 0) * b.reduce((s, x) => s + (x - mb) ** 2, 0))
      );
    };
    const first: number[] = [],
      later: number[] = [],
      tru: number[] = [];
    let right = 0,
      all = 0,
      crowd = 0;
    for (let i = 0; i < n; i++) {
      const th = Object.fromEntries(PARAMS.map((p) => [p, gauss()]));
      const g = play(th, 1000 + i);
      const ask = player(th, rng(5000 + i));
      const cs = [...g.cs];
      let e = g.e;
      for (let d = 0; d < 8; d++) {
        const ses: Choice[] = [];
        for (let k = 0; k < MORE; k++) {
          const s = nextScene({
            kind: 'more',
            est: e,
            session: ses,
            past: cs,
            now: 1e12 + d * 1000,
            pick: r,
          });
          if (!s) break;
          ses.push({ scene: s.id, option: ask(s.id), ts: 1e12 + d * 1000 + k, rt_ms: 6000 });
        }
        cs.push(...ses);
        e = estimateFor(cs);
      }
      first.push(...PARAMS.map((p) => g.e.traits[p].m));
      later.push(...PARAMS.map((p) => e.traits[p].m));
      tru.push(...PARAMS.map((p) => th[p]!));
      right += g.hits;
      all += g.cs.length;
      crowd += g.cs.filter((c) => {
        const x = byId.get(c.scene)!.expected;
        return x[c.option] === Math.max(...Object.values(x));
      }).length;
      expect(e.point.ways).toBeGreaterThan(g.e.point.ways + 4);
    }
    const a = cor(first, tru),
      b = cor(later, tru);
    console.log(
      `how close to the truth: ${a.toFixed(2)} after ${(all / n).toFixed(1)} choices, ${b.toFixed(2)} after 40 more;`,
      `called ${(right / all).toFixed(3)}, the most common answer ${(crowd / all).toFixed(3)}`,
    );
    expect(a).toBeGreaterThan(0.35);
    expect(b).toBeGreaterThan(a + 0.12);
    expect(right / all).toBeGreaterThan(crowd / all - 0.02);
  }, 30_000);
  it('daily play goes on after the first evening and ends only when everything was seen lately', () => {
    const cs: Choice[] = [];
    let e = estimate([]);
    for (let d = 0; d < 15; d++) {
      const s: Choice[] = [];
      for (let i = 0; i < 3; i++) {
        const x = nextScene({
          kind: 'daily',
          est: e,
          session: s,
          past: cs,
          now: d * 86_400_000,
          near: ['gh.pr_create'],
          pick: () => 0,
        });
        expect(x, `day ${d}`).not.toBeNull();
        s.push({ scene: x!.id, option: 'a', ts: d * 86_400_000 });
      }
      cs.push(...s);
      e = estimate(cs);
    }
    expect(new Set(cs.map((c) => c.scene)).size).toBeGreaterThan(40);
  });
  it('somebody who plays five more and five more again does not run out for a long time, and is not asked the same thing twice', () => {
    const r = rng(9);
    const cs: Choice[] = [];
    let e = estimate([]);
    let turns = 0;
    for (let d = 0; d < 30; d++) {
      const s: Choice[] = [];
      for (let i = 0; i < MORE; i++) {
        const x = nextScene({ kind: 'more', est: e, session: s, past: cs, now: 1e12 + d * 60_000, pick: r });
        expect(x, `the ${cs.length + s.length}th`).not.toBeNull();
        expect(x!.deck).toBeUndefined();
        turns += +!!x!.twist;
        s.push({
          scene: x!.id,
          option: x!.options[Math.floor(r() * x!.options.length)]!.id,
          ts: 1e12 + d * 60_000 + i,
        });
      }
      cs.push(...s);
      e = estimate(cs);
    }
    expect(new Set(cs.map((c) => c.scene)).size).toBe(150);
    expect(turns).toBeGreaterThan(30);
  });
  it('the days at work are a deck of their own', () => {
    const s: Choice[] = [];
    for (let i = 0; i < MORE; i++) {
      const x = nextScene({
        kind: 'turn',
        est: estimate(s),
        session: s,
        past: [],
        now: 1e12,
        pick: () => 0,
      })!;
      expect(x.deck).toBe('work');
      s.push({ scene: x.id, option: 'a', ts: 1e12 + i });
    }
    expect(s.some((c) => c.scene.includes('~'))).toBe(true);
  });
  it('the same answers give the same estimate, and no answers give none', () => {
    const cs: Choice[] = [
      { scene: 'ticket.hard', option: 'b', ts: 1 },
      { scene: 'crates.time', option: 'a', ts: 2 },
    ];
    expect(estimate(cs)).toEqual(estimate(cs));
    expect(estimate([]).traits.P1).toEqual({ m: 0, v: 1 });
    expect(estimate(cs).traits.P2.m).toBeGreaterThan(0.15);
    expect(estimate(cs).traits.P4.m).toBeGreaterThan(0.15);
    expect(estimate([], { q1: 'ask', q3: 1 }).traits.P1.m).toBeGreaterThan(0.3);
    expect(estimate([{ scene: 'gone', option: 'a', ts: 1 }]).traits.P1.m).toBe(0);
  });
});
describe('reading the answers', () => {
  it('hurried answers and one place pressed over and over count for less', () => {
    const c = (o: Partial<Choice>): Choice => ({
      scene: 'ticket.hard',
      option: 'a',
      ts: 1,
      position: 0,
      rt_ms: 8000,
      ...o,
    });
    expect(weigh([c({ rt_ms: 300 })])[0]!.weight).toBe(0.25);
    expect(weigh([c({})])[0]!.weight).toBe(1);
    expect(sameSpot(Array(5).fill(c({})))).toBe(true);
    expect(sameSpot([...Array(4).fill(c({})), c({ position: 1 })])).toBe(false);
    expect(trust(null)).toBe(1);
    expect(trust(0.1)).toBe(0.35);
    expect(steadiness([])).toBeNull();
  });
  it('says a few plain things and owns up to its misses', () => {
    const e = estimate([
      { scene: 'sail.hard', option: 'b', ts: 1 },
      { scene: 'ticket.hard', option: 'b', ts: 2 },
      { scene: 'cabin.hard', option: 'b', ts: 3 },
      { scene: 'rope.neighbour', option: 'a', ts: 4 },
      { scene: 'knock.asleep', option: 'a', ts: 5 },
    ]);
    const m = lines(e, 'en');
    expect(m.length).toBeGreaterThan(0);
    expect(m.length).toBeLessThanOrEqual(3);
    expect(lines(estimate([]), 'en')).toEqual([]);
    const s = byId.get('sail.hard')!;
    expect(
      surprises([
        { scene: s, chose: 'a', guessed: 'b', p: 0.6, hit: false },
        { scene: s, chose: 'a', guessed: 'a', p: 0.9, hit: true },
        { scene: s, chose: 'a', guessed: 'b', p: 0.8, hit: false },
      ]).map((x) => x.p),
    ).toEqual([0.8, 0.6]);
  });
  it('a mirror scene is made of features and reads well for every type', () => {
    for (const t of Object.keys(ruleTable()))
      for (const asked of [true, false]) {
        const m = mirror({
          type: t,
          f: { novelty: 'first_in_repo', prompt_streak: 3, reversibility: 'hard' },
          asked,
          days: 1,
        });
        expect(m.text.en).toMatch(/^[A-Z].*\.$/);
        expect(m.text.tr.length).toBeGreaterThan(20);
        expect(m.text.en).not.toMatch(/undefined|  /);
        expect(words(m.text.en)).toBeLessThan(90);
      }
    expect(
      mirror({
        type: 'shell.install_deps',
        f: { novelty: 'first_in_repo', prompt_streak: 3 },
        asked: true,
        days: 1,
      }).text.en,
    ).toContain('three times'.replace('three', '3'));
  });
  it('looking back, it says that nobody was asked and leaves out what the question already says', () => {
    const s = {
      type: 'shell.delete',
      f: { novelty: 'first_in_repo' as const, reversibility: 'irreversible' as const, tod: 'night' as const },
      asked: false,
      days: 1,
    };
    expect(mirror(s).late).toEqual({
      en: 'It never asked you this. Yesterday it just went ahead. It is hard to undo. It was late at night.',
      tr: 'Bunu sana hiç sormadı. Dün kendiliğinden yaptı. Geri alması zor. Gece geç vakitti.',
    });
    for (const t of Object.keys(ruleTable())) {
      const m = mirror({ ...s, type: t });
      expect(m.late.en).not.toMatch(/undefined|  |first time/);
      expect(m.options.map((o) => o.id)).toEqual(['yes', 'no', 'ask']);
    }
  });
});

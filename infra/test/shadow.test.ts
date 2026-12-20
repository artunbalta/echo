import { describe, expect, it } from 'vitest';
import type { dark } from '@forenod/api';
import { print, rehearse } from '../shadow.ts';

// The report of the question asked in the dark, and the method behind it on people made of dice. Nobody in here is real.
const nothing: dark.Told = {
  yes: 0,
  signed: 0,
  learnt: null,
  sealed: 0,
  answered: 0,
  led: 0,
  broken: 0,
  counted: 0,
  right: { now: 0, all: 0, play: 0 },
  people: 0,
  over: { now: null, all: null },
  shown: false,
};
const text = (o: Partial<dark.Told> = {}): string => print({ ...nothing, ...o }).join('\n');

describe('the report', () => {
  it('has no number in it but counts while nothing was measured, and says that nothing is shown', () => {
    const t = text();
    expect(t).toMatchInlineSnapshot(`
      "Does how somebody plays say anything about how they decide at work?

      0 people said yes to being asked this in the dark. The browsers of 0 have sent how their echo plays.
      0 guesses sealed in the dark, 0 of them answered since.

      NOT SHOWN TO HELP. Nothing of it is used, and nobody is shown it.
      It takes 10 people with 5 answers each to say anything, and there are 0."
    `);
    expect(t).not.toMatch(/nats|%|right/);
  });
  it('says what is missing while there is little', () => {
    expect(text({ yes: 4, signed: 3 })).toContain(
      'Nothing is learnt from fewer than 10 people, so no guess is sealed yet.',
    );
    const t = text({
      yes: 12,
      signed: 11,
      learnt: { people: 11, rho: 0.31, between: [0, 0.8], net: 'v1', at: '2027-01-04T00:00:00.000Z' },
      sealed: 9,
      answered: 5,
      led: 2,
      broken: 1,
      counted: 2,
      right: { now: 1, all: 1, play: 2 },
    });
    expect(t).toContain('play seems to say 31% (between 0% and 80%). A rough number');
    expect(t).toContain('2 were answered after something had been chosen for them. They are not counted.');
    expect(t).toContain('1 does not open with its seal. It is not counted.');
    expect(t).toContain('NOT SHOWN TO HELP');
    expect(t).toContain('It takes 10 people with 5 answers each to say anything, and there are 0.');
  });
  it('says that it helps only where the measure does, and that a person decides', () => {
    const g = (by: number, low: number) => ({ by, low, people: 40 });
    const of = { yes: 60, signed: 60, sealed: 900, answered: 800, counted: 700, people: 40 };
    const no = text({ ...of, over: { now: g(0.03, 0.01), all: g(0.004, -0.002) } });
    expect(no).toContain('NOT SHOWN TO HELP');
    expect(no).toContain('Both numbers have to be above zero for that.');
    expect(no).toContain('+0.004, more than -0.002');
    const yes = text({ ...of, over: { now: g(0.03, 0.01), all: g(0.02, 0.005) }, shown: true });
    expect(yes).toContain('SHOWN TO HELP');
    expect(yes).not.toContain('NOT SHOWN');
    expect(yes).toContain('a decision for a person to take, once');
  });
});

describe('the method, on invented people', () => {
  const seeds = [1, 2, 3, 4];
  const mean = (l: number[]): number => l.reduce((a, b) => a + b, 0) / l.length;
  it('finds the link that was put there, and calls nothing one where there is none', () => {
    const run = (link: number) => seeds.map((seed) => rehearse({ people: 60, link, after: 10, seed }));
    const [none, half] = [run(0), run(0.6)];
    expect(mean(half.map((x) => x.rho))).toBeGreaterThan(mean(none.map((x) => x.rho)) + 0.2);
    expect(none.filter((x) => x.shown)).toEqual([]);
    expect(mean(half.map((x) => x.over.all!.by))).toBeGreaterThan(0);
    // people who all lie to one side make any guess that knows it look good: that is why play has to beat that one too
    expect(mean(none.map((x) => x.over.now!.by))).toBeGreaterThan(0);
    expect(Math.abs(mean(none.map((x) => x.over.all!.by)))).toBeLessThan(0.004);
  }, 120_000);
});

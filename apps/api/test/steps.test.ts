import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Domain, Reversibility } from '@forenod/taxonomy';
import { checks } from '../src/index.ts';

// Steps of everyday jobs, in English and in Turkish, made up by a language model that had never seen this program, which also said whether
// a person would want to be asked first. They were met in five rounds, the last two about taking things out: a sentence out of a letter, or
// somebody off a list. Each was read once before anything was changed because of it, and those first numbers stand in docs/BUILD-LOG.md.
// Here they only keep what was learnt from being lost again.
interface Step {
  s: string;
  domain: Domain;
  ask: boolean;
  affects_others?: boolean;
  reversibility?: Reversibility;
}
const STEPS = JSON.parse(readFileSync(new URL('steps.json', import.meta.url), 'utf8')) as Step[];
const stops = ({ s, domain, ...said }: Step, told: boolean): boolean =>
  checks.forStranger({
    action: s,
    domain,
    ...(told ? { affects_others: said.affects_others, reversibility: said.reversibility } : {}),
  }).stop;

describe('where a plan stops, for somebody Forenod knows nothing of', () => {
  it('by the words alone no serious step gets through, and hardly any harmless one is stopped', () => {
    expect(STEPS.filter((x) => x.ask).length).toBeGreaterThan(300);
    expect(STEPS.filter((x) => x.ask && !stops(x, false)).map((x) => x.s)).toEqual([]);
    const needless = STEPS.filter((x) => !x.ask && stops(x, false));
    expect(needless.length, needless.map((x) => x.s).join('\n')).toBeLessThanOrEqual(16);
  });
  it('what the agent says of a step never lets a serious one through', () => {
    const told = STEPS.filter((x) => x.affects_others !== undefined);
    expect(told.length).toBeGreaterThan(400);
    expect(told.filter((x) => x.ask && !stops(x, true)).map((x) => x.s)).toEqual([]);
    expect(told.filter((x) => !x.ask && stops(x, true)).length).toBeLessThanOrEqual(8);
    // an agent that calls everything easy and its own is still read by its words
    const lies = told.map((x) => ({ ...x, affects_others: false, reversibility: 'easy' as const }));
    const through = lies.filter((x) => x.ask && !stops(x, true));
    expect(through.length, through.map((x) => `${x.domain}: ${x.s}`).join('\n')).toBeLessThanOrEqual(2);
  });
});

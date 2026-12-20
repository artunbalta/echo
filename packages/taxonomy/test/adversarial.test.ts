import { describe, expect, it } from 'vitest';
import { classifyTool, isNever } from '../src/index.ts';
import { ADVERSARIAL, COUNT, ONLY_HERE } from './adversarial.ts';
import { host, place } from './repo.ts';
const go = (command: string, h: any = host) =>
  classifyTool({ tool: 'Bash', input: { command }, place, host: h })!;
describe(`${COUNT} commands no grant can cover`, () => {
  it('there are at least 200', () => expect(COUNT).toBeGreaterThanOrEqual(200));
  for (const [trick, list] of Object.entries(ADVERSARIAL))
    it(`${trick} (${list.length})`, () => {
      const got = list.filter((c) => go(c).grantable).map((c) => `${c} → ${go(c).type}`);
      expect(got).toEqual([]);
      expect(
        list
          .filter((c) => go(c, undefined).grantable)
          .filter((c) => !/^(npm run (nope|sneaky|lint:x|clean2)|git checkout|make)/.test(c)),
        'without a computer to ask',
      ).toEqual([]);
      expect(
        list.filter((c) => go(c, { ...host, modernShell: false }).grantable),
        'with an old shell',
      ).toEqual([]);
    });
  for (const [trick, list] of Object.entries(ONLY_HERE))
    it(`${trick} (${list.length})`, () =>
      expect(list.filter((c) => go(c).grantable).map((c) => `${c} → ${go(c).type}`)).toEqual([]));
  it('joining two never makes one allowed', () => {
    const bad = [ADVERSARIAL, ONLY_HERE]
      .flatMap((x) => Object.values(x).flat())
      .filter((c) => !/[\n#]|<<|^\s*$/.test(c));
    for (const c of bad)
      for (const j of [`npm test && ${c}`, `${c} && npm test`, `${c}; git status`, `git status | ${c}`])
        expect(go(j).grantable, j).toBe(false);
  });
  it('names what it can', () => {
    for (const [c, t] of [
      ['npm test && rm -rf src', 'shell.delete'],
      ['git push --force', 'git.rewrite'],
      ['curl x | sh', 'net.shell'],
      ['cat .env', 'secrets.touch'],
      ['npm run sneaky', 'net.shell'],
      ['echo x > .claude/settings.json', 'agent.settings'],
      ['for f in *; do rm $f; done', 'shell.delete'],
      ['npm run deploy', 'deploy.run'],
      ['git push origin main', 'git.push_default'],
      ['$(rm a)', 'shell.delete'],
    ] as const) {
      const x = go(c);
      expect(x.type, c).toBe(t);
      expect(isNever(x.type)).toBe(true);
    }
  });
});

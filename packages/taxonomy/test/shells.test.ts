import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { differs, makeScript, said } from './shells.ts';

/**
 * The parser follows `S=/some/folder; ls $S`. Here real shells say whether it follows it rightly: thousands of made-up commands are read,
 * the ones it claims to understand are run, and every program in them has to have been given exactly the words the parser said.
 * The commands only print what they are given.
 */
const SHELLS = [
  ['/bin/zsh', '-f', '-c'],
  ['/usr/bin/zsh', '-f', '-c'],
  ['/bin/bash', '-c'],
].filter(([p]) => existsSync(p!));
const dir = mkdtempSync(join(tmpdir(), 'forenod-shells-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const run = ([shell, ...how]: string[], src: string): Promise<string> =>
  new Promise((done) =>
    execFile(shell!, [...how, src], { cwd: dir, env: { HOME: dir, PATH: '/usr/bin:/bin' } }, (_, out) =>
      done(String(out)),
    ),
  );

describe('what it reads is what a shell runs', () => {
  const scripts = Array.from({ length: 6000 }, (_, i) => makeScript(i + 1)).filter((s) => said(s)?.size);
  it('there is enough to look at', () => {
    expect(scripts.length).toBeGreaterThan(300);
    expect(scripts.filter((s) => /\$[A-Za-z{]/.test(s)).length).toBeGreaterThan(250);
  });
  for (const sh of SHELLS)
    it(`${sh[0]}, ${scripts.length} commands`, { timeout: 60_000 }, async () => {
      const todo = [...scripts];
      const wrong: string[] = [];
      await Promise.all(
        Array.from({ length: 8 }, async () => {
          for (let s; (s = todo.pop()) !== undefined;)
            wrong.push(...differs(s, await run(sh, s), dir).map((w) => `${JSON.stringify(s)}: ${w}`));
        }),
      );
      expect(wrong).toEqual([]);
    });
  it('notices when it is wrong', () => {
    expect(differs("S=a; printf '%s\\001' '#1#' $S", '#1#\u0001b\u0001', dir)).toHaveLength(1);
    expect(differs("S=a; printf '%s\\001' '#1#' $S", '#1#\u0001a\u0001', dir)).toHaveLength(0);
  });
});

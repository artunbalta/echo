import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { classifyTool } from '@forenod/taxonomy';
import { realHost } from '../src/host.ts';

/** The questions the reader asks of a real computer, on real files: links, folders, and how git is set up. */
const top = realpathSync(mkdtempSync(join(tmpdir(), 'forenod-host-')));
const root = join(top, 'repo');
const host = realHost(['sam']);
const put = (f: string, text = 'x'): void => {
  mkdirSync(dirname(join(root, f)), { recursive: true });
  writeFileSync(join(root, f), text);
};
const git = (...a: string[]): void => void execFileSync('git', a, { cwd: root, stdio: 'ignore' });
const go = (command: string, cwd = root) =>
  classifyTool({
    tool: 'Bash',
    input: { command },
    place: { cwd, root, home: join(top, 'home'), git: true },
    host,
  })!;

beforeAll(() => {
  mkdirSync(root, { recursive: true });
  mkdirSync(join(top, 'home'));
  put('src/a.ts');
  put('config/prod/.env', 'KEY=1');
  put('packages/lib/index.ts');
  put('packages/sub/a.ts');
  put('package.json', '{"scripts":{"test":"vitest run"}}');
  mkdirSync(join(root, 'node_modules/@me'), { recursive: true });
  symlinkSync('../../packages/lib', join(root, 'node_modules/@me/lib'));
  symlinkSync('../not-there-yet.ts', join(root, 'dangle.ts'));
  symlinkSync('dangle.ts', join(root, 'dangle2.ts'));
  symlinkSync('loop.ts', join(root, 'loop.ts'));
  symlinkSync('src/new.ts', join(root, 'fine.ts'));
  git('init', '-q', '-b', 'feature/x');
  execFileSync('git', ['init', '-q'], { cwd: join(root, 'packages/sub'), stdio: 'ignore' });
  git('remote', 'add', 'origin', 'git@github.com:sam/repo.git');
});

describe('links', () => {
  it('one to a file that is not there yet is followed all the same', () => {
    expect(host.real(join(root, 'dangle.ts'))).toBe(join(top, 'not-there-yet.ts'));
    for (const f of ['dangle.ts', 'dangle2.ts'])
      for (const c of [`echo x > ${f}`, `echo x | tee ${f}`, `touch ${f}`])
        expect(go(c).grantable, c).toBe(false);
    expect(go('echo x > fine.ts').grantable).toBe(true);
    expect(go('echo x > src/other.ts').grantable).toBe(true);
  });
  it('one that points at itself leads nowhere', () => expect(() => go('cat loop.ts')).not.toThrow());
  it('".." is taken from where the link leads', () => {
    expect(go('echo x > node_modules/@me/lib/../../../sib.ts').grantable).toBe(false);
    expect(go('cat node_modules/@me/lib/index.ts').grantable).toBe(true);
  });
});

describe('folders', () => {
  it('secrets further down are found, and nothing is read to find them', () => {
    expect(host.hides!(join(root, 'config'), true)).toBe(true);
    expect(host.hides!(join(root, 'config'), false)).toBe(false);
    expect(host.hides!(join(root, 'src'), true)).toBe(false);
    expect(go('grep -rn KEY config').grantable).toBe(false);
    expect(go('grep -rn KEY src').grantable).toBe(true);
  });
  it('a very large one is not looked through to the end', () => {
    for (let i = 0; i < 21; i++) {
      mkdirSync(join(root, `many/${i}`), { recursive: true });
      for (let k = 0; k < 100; k++) writeFileSync(join(root, `many/${i}/${k}.txt`), '');
    }
    const t = performance.now();
    expect(host.hides!(join(root, 'many'), true)).toBeNull();
    expect(performance.now() - t).toBeLessThan(1500);
  });
});

describe('git', () => {
  it('a repo inside this one is another repo', () => {
    expect(go('git push origin HEAD').grantable).toBe(true);
    expect(go('cd packages/sub && git push origin HEAD').grantable).toBe(false);
    expect(go('git -C packages/sub commit -m x').grantable).toBe(false);
    expect(go('git commit -m x', join(root, 'src')).grantable).toBe(true);
  });
  it('knows when a push has been set up to go elsewhere', () => {
    expect(host.pushesPlainly!(root)).toBe(true);
    git('config', 'push.default', 'upstream');
    expect(host.pushesPlainly!(root)).toBe(false);
    expect(go('git push').grantable).toBe(false);
    git('config', 'push.default', 'simple');
    expect(host.pushesPlainly!(root)).toBe(true);
    git('config', 'remote.origin.push', 'HEAD:main');
    expect(host.pushesPlainly!(root)).toBe(false);
    git('config', '--unset', 'remote.origin.push');
  });
  it("in a copy of somebody else's repo, gh would write to theirs", () => {
    expect(host.remoteOwner!(root)).toBe('sam');
    git('remote', 'add', 'upstream', 'https://github.com/other/repo.git');
    expect(host.remoteOwner!(root)).toBeNull();
    git('remote', 'remove', 'upstream');
    expect(host.remoteOwner!(root)).toBe('sam');
  });
});

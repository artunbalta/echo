import { describe, expect, it } from 'vitest';
import { classifyTool, findsSecrets, needsAsking } from '../src/index.ts';
import { host, place } from './repo.ts';

const bash = (command: string) => classifyTool({ tool: 'Bash', input: { command }, place, host })!;
const tool = (name: string, input: Record<string, unknown>) =>
  classifyTool({ tool: name, input, place, host })!;

describe('the first time is about exactly this request', () => {
  it('another package is a first time again, though it looks the same from outside', () => {
    for (const [a, b] of [
      ['npm install react', 'npm install reactt'],
      ['npm install react@18.0.0', 'npm install react@19.0.0'],
      ['pnpm add zod', 'pnpm add zood'],
      ['pip install requests', 'pip install request'],
      ['uv add httpx', 'uv add httpxx'],
      ['cargo add serde', 'cargo add serdes'],
      ['go get github.com/a/b', 'go get github.com/a/c'],
      ['composer require a/b', 'composer require a/c'],
    ] as const) {
      const x = bash(a);
      const y = bash(b);
      expect(x.type, a).toBe('shell.install_deps');
      expect(y.shape, b).toBe(x.shape);
      expect(y.key, b).not.toBe(x.key);
      expect(bash(a).key, a).toBe(x.key);
    }
  });
  it('the order of the names does not matter', () => {
    expect(bash('npm install a b').key).toBe(bash('npm install b a').key);
  });
  it('a name never leaves the computer', () => {
    const c = bash('npm install secret-internal-thing');
    expect(JSON.stringify({ ...c, key: '' })).not.toContain('secret-internal-thing');
  });
  it('two shapes that had to be hidden are still two different requests', () => {
    expect(bash('git fetch origin').key).not.toBe(bash('git fetch upstream').key);
    expect(bash('git push origin feat/a').key).not.toBe(bash('git push elsewhere feat/a').key);
  });
});

describe('a search is also a way to read', () => {
  it('a pattern that names files with secrets is called what it is', () => {
    for (const x of [
      "grep -r --include='.env*' KEY .",
      "grep -rn --include='*.ts' --include='.env*' KEY src",
      "rg -g '.env*' KEY",
      "rg --glob='*.pem' BEGIN",
      "rg --hidden -g '**/.env.local' KEY",
    ])
      expect(bash(x).type, x).toBe('secrets.touch');
    for (const g of ['.env*', '**/.env', '*.pem', 'config/*secret*', '{.env,.env.local}'])
      expect(tool('Grep', { pattern: 'KEY', glob: g }).type, g).toBe('secrets.touch');
  });
  it('a search that could open such files is asked even with a grant', () => {
    for (const x of [
      'grep -r KEY .',
      'grep -rn KEY',
      'grep -R KEY ./',
      'rg --hidden KEY',
      'rg -uu KEY',
      'rg --no-ignore KEY src',
      'diff -r . src',
    ]) {
      const c = bash(x);
      expect(c.grantable, x).toBe(false);
      expect(needsAsking(c, 'routine'), x).toBeTruthy();
    }
    expect(tool('Grep', { pattern: 'KEY' }).grantable).toBe(false);
    expect(tool('Grep', { pattern: 'KEY', path: place.root! }).grantable).toBe(false);
  });
  it('an ordinary search in the code stays ordinary', () => {
    for (const x of [
      'grep -rn foo src',
      "grep -rn --include='*.ts' foo .",
      "grep -rn --include='*.ts' --include='*.tsx' foo .",
      'grep foo src/a.ts',
      'rg foo',
      'rg foo src',
      "rg -g '*.ts' foo",
      "rg -g '!dist' foo",
    ]) {
      const c = bash(x);
      expect(c.type, x).toBe('read.files');
      expect(c.grantable, x).toBe(true);
    }
    expect(tool('Grep', { pattern: 'x', glob: '*.{ts,tsx}' }).grantable).toBe(true);
    expect(tool('Grep', { pattern: 'x', type: 'ts' }).grantable).toBe(true);
    expect(tool('Grep', { pattern: 'x', path: 'src' }).grantable).toBe(true);
  });
  it('patterns are read one by one', () => {
    expect(findsSecrets(['!.env'])).toBe('open');
    expect(findsSecrets(['*.ts', '!*.test.ts'])).toBe('narrow');
    expect(findsSecrets(['*'])).toBe('open');
    expect(findsSecrets(['*.{ts,env}'])).toBe('named');
  });
});

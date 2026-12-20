import {
  appendFileSync,
  chmodSync,
  existsSync,
  mkdirSync,
  openSync,
  closeSync,
  readFileSync,
  readSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { bytesToHex, randomBytes, shaText } from '@forenod/record';
import type { Grant } from '@forenod/model';

export const VERSION = '0.1.0';
export type AgentId = 'claude_code' | 'codex' | 'cursor';
export const AGENT_NAMES: Record<AgentId, string> = {
  claude_code: 'Claude Code',
  codex: 'Codex',
  cursor: 'Cursor',
};

export const home = (): string => process.env.HOME || homedir();
/** Everything this program keeps is in one folder of its own, never inside a project. */
export const base = (): string => process.env.FORENOD_HOME || join(home(), '.config', 'forenod');
export const at = {
  config: () => join(base(), 'config.json'),
  grants: () => join(base(), 'grants.json'),
  session: () => join(base(), 'session.json'),
  credentials: () => join(base(), 'credentials.json'),
  queue: () => join(base(), 'queue'),
  seals: () => join(base(), 'seals'),
  state: () => join(base(), 'state'),
  seen: () => join(base(), 'seen'),
  day: () => join(base(), 'day'),
  backups: () => join(base(), 'backups'),
  feed: () => join(base(), 'feed.log'),
  errors: () => join(base(), 'errors.log'),
  down: () => join(base(), 'server-down'),
  rules: () => join(base(), 'revoked.json'),
  /** when they did what with their agent, and which files the agent wrote, as digests (rhythm.ts) */
  rhythm: () => join(base(), 'rhythm.jsonl'),
  hands: () => join(base(), 'hands'),
};

export interface Config {
  v: 1;
  server: string;
  app?: string;
  mcp?: string;
  email?: string;
  device?: string;
  salt: string;
  keys: string[];
  lang?: 'en' | 'tr';
  agents: Partial<
    Record<
      AgentId,
      {
        since: string;
        version?: string;
        mcp?: 'cli' | 'file';
        /** the hooks come with the Claude Code plugin and are not in the settings file */ via?: 'plugin';
      }
    >
  >;
  paused?: { until: string | null; record: boolean; /** the server has heard of it */ told?: boolean } | null;
  rehearsal?: { dir: string; until: string } | null;
  statusline?: boolean;
  lastMode?: Partial<Record<AgentId, { mode: string; at: string }>>;
  told?: Record<string, string>;
  /** their own yes to the times of their work with the agent being noted, on this computer only (rhythm.ts) */
  rhythm?: boolean;
}
export const DEFAULT_SERVER = 'https://api.forenod.com';
const fresh = (): Config => ({
  v: 1,
  server: process.env.FORENOD_API_URL || DEFAULT_SERVER,
  salt: bytesToHex(randomBytes(16)),
  keys: [],
  agents: {},
});

export function folder(p: string): string {
  mkdirSync(p, { recursive: true, mode: 0o700 });
  return p;
}
export function readText(p: string): string | null {
  try {
    return readFileSync(p, 'utf8');
  } catch {
    return null;
  }
}
export function readJson<T>(p: string): T | null {
  const t = readText(p);
  if (t === null) return null;
  try {
    return JSON.parse(t) as T;
  } catch {
    return null;
  }
}
/** Whole files are written beside the old one and then moved over it, so a crash never leaves half a file. */
export function writeText(p: string, text: string, mode = 0o600): void {
  folder(dirname(p));
  const tmp = `${p}.${process.pid}.${bytesToHex(randomBytes(3))}.tmp`;
  writeFileSync(tmp, text, { mode });
  try {
    renameSync(tmp, p);
  } catch (e) {
    rmSync(tmp, { force: true });
    throw e;
  }
}
export const writeJson = (p: string, v: unknown): void => writeText(p, JSON.stringify(v, null, 2) + '\n');
export function append(p: string, line: string): void {
  folder(dirname(p));
  appendFileSync(p, line.endsWith('\n') ? line : line + '\n', { mode: 0o600 });
}
/** The end of a file, from the first whole line on. */
export function tail(p: string, bytes: number): string {
  let fd: number;
  try {
    fd = openSync(p, 'r');
  } catch {
    return '';
  }
  try {
    const size = statSync(p).size;
    const from = Math.max(0, size - bytes);
    const b = Buffer.alloc(size - from);
    let n = 0;
    while (n < b.length) {
      const r = readSync(fd, b, n, b.length - n, from + n);
      if (!r) break;
      n += r;
    }
    const s = b.toString('utf8', 0, n);
    return from ? s.slice(s.indexOf('\n') + 1) : s;
  } finally {
    closeSync(fd);
  }
}
export const lines = <T>(text: string): T[] => {
  const out: T[] = [];
  for (const l of text.split('\n'))
    if (l)
      try {
        out.push(JSON.parse(l) as T);
      } catch {
        /* a line cut short by a crash */
      }
  return out;
};

export const config = (): Config | null => readJson<Config>(at.config());
export function setConfig(change: (c: Config) => void): Config {
  const c = config() ?? fresh();
  change(c);
  writeJson(at.config(), c);
  try {
    chmodSync(base(), 0o700);
  } catch {
    /* not ours to change */
  }
  return c;
}

/** Grants taken back on this computer count at once, before the server has heard of it. */
export const revokedHere = (): string[] => readJson<string[]>(at.rules()) ?? [];
export function revokeHere(ids: string[]): void {
  writeJson(at.rules(), [...new Set([...revokedHere(), ...ids])].slice(-200));
}
export const forgetRevoked = (live: Grant[]): void => {
  const keep = revokedHere().filter((id) => live.some((g) => g.id === id));
  if (existsSync(at.rules())) writeJson(at.rules(), keep);
};

export const today = (now = Date.now()): string => {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** One word per thing that happened today. Counting lines is all the status line needs. */
export const tally = (word: string, now = Date.now()): void =>
  append(join(at.day(), `${today(now)}.log`), word);
export function counts(now = Date.now()): Record<string, number> {
  const out: Record<string, number> = {};
  for (const w of (readText(join(at.day(), `${today(now)}.log`)) ?? '').split('\n'))
    if (w) out[w] = (out[w] ?? 0) + 1;
  return out;
}

export interface Feed {
  t: number;
  k: 'sealed' | 'opened' | 'auto' | 'ran' | 'guard' | 'plan';
  id?: string;
  agent: AgentId;
  type: string;
  short?: string;
  local?: boolean;
  p?: number;
  guess?: string;
  outcome?: string;
  shape?: string;
  why?: string;
  quiet?: boolean;
  grants?: string[];
  rehearsal?: boolean;
}
export const feed = (f: Feed): void => append(at.feed(), JSON.stringify(f));
export const recentFeed = (bytes = 200_000): Feed[] => lines<Feed>(tail(at.feed(), bytes));

/** How often a request with the same key has run in a repo. */
export function seenCount(repo: string, key: string): number {
  const whole = readJson<Record<string, number>>(join(at.seen(), `${repo}.json`)) ?? {};
  let n = whole[key] ?? 0;
  const log = readText(join(at.seen(), `${repo}.log`));
  if (log) for (let i = log.indexOf(key); i >= 0; i = log.indexOf(key, i + key.length)) n++;
  return n;
}
export const markSeen = (repo: string, key: string): void => append(join(at.seen(), `${repo}.log`), key);
/** Fold the log into the counts now and then. Only the background run does this. */
export function tidySeen(): void {
  const dir = at.seen();
  if (!existsSync(dir)) return;
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.log') || statSync(join(dir, f)).size < 60_000) continue;
    const work = join(dir, `${f}.work`);
    renameSync(join(dir, f), work);
    const j = join(dir, f.replace(/\.log$/, '.json'));
    const c = readJson<Record<string, number>>(j) ?? {};
    for (const k of (readText(work) ?? '').split('\n')) if (k) c[k] = (c[k] ?? 0) + 1;
    const top = Object.entries(c)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20_000);
    writeJson(j, Object.fromEntries(top));
    rmSync(work, { force: true });
  }
}

/** Only one background run at a time. A lock left behind by a crash counts for half a minute. */
export function lock(name: string, stale = 30_000): (() => void) | null {
  const p = join(folder(base()), `${name}.lock`);
  const take = () => {
    const fd = openSync(p, 'wx', 0o600);
    closeSync(fd);
    return () => rmSync(p, { force: true });
  };
  try {
    return take();
  } catch {
    try {
      if (Date.now() - statSync(p).mtimeMs > stale) {
        rmSync(p, { force: true });
        return take();
      }
    } catch {
      /* someone else was quicker */
    }
    return null;
  }
}
export const fileSha = (p: string): string | null => {
  const t = readText(p);
  return t === null ? null : shaText(t);
};
export function complain(where: string, e: unknown): void {
  try {
    const p = at.errors();
    if (existsSync(p) && statSync(p).size > 200_000) writeText(p, tail(p, 50_000));
    append(
      p,
      `${new Date().toISOString()} ${where}: ${e instanceof Error ? `${e.name} ${e.message}` : String(e)}`
        .replace(/\n/g, ' ')
        .slice(0, 400),
    );
  } catch {
    /* nothing left to do */
  }
  if (process.env.FORENOD_DEBUG) console.error(where, e);
}
export { existsSync, rmSync, readdirSync, statSync, join, dirname };
export function openAt(p: string, from: number, n: number): string {
  const fd = openSync(p, 'r');
  try {
    const b = Buffer.alloc(n);
    const r = readSync(fd, b, 0, n, from);
    return b.toString('utf8', 0, r);
  } finally {
    closeSync(fd);
  }
}

import { spawn, spawnSync } from 'node:child_process';
import { openBundle, type Bundle, type SignedBundle } from '@forenod/model';
import {
  VERSION,
  at,
  config,
  existsSync,
  lock,
  readJson,
  readText,
  rmSync,
  statSync,
  writeJson,
  writeText,
  type Config,
} from './store.ts';

/** Keys built into the released program. A local server's keys are learnt when signing in. */
declare const __FORENOD_KEYS__: string | undefined;
export const builtIn: string[] =
  typeof __FORENOD_KEYS__ === 'string' && __FORENOD_KEYS__ ? __FORENOD_KEYS__.split(',') : [];
export const trusted = (c: Config): string[] =>
  c.server.startsWith('https://api.forenod.com') && builtIn.length ? builtIn : c.keys;

/** No answer. `slow` means something was there but did not answer in time, which is not the same as having no network. */
export class Offline extends Error {
  slow = false;
}
export interface Answer {
  status: number;
  json: any;
  text: string;
  etag: string | null;
}
export async function call(
  path: string,
  o: {
    method?: string;
    body?: unknown;
    token?: string | null;
    timeout?: number;
    etag?: string | null;
    server?: string;
  } = {},
): Promise<Answer> {
  const server = o.server ?? config()?.server;
  if (!server) throw new Offline('not set up');
  let r: Response;
  try {
    r = await fetch(`${server}/v1${path}`, {
      method: o.method ?? (o.body === undefined ? 'GET' : 'POST'),
      headers: {
        'user-agent': `forenod/${VERSION}`,
        ...(o.body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(o.token ? { authorization: `Bearer ${o.token}` } : {}),
        ...(o.etag ? { 'if-none-match': o.etag } : {}),
      },
      ...(o.body === undefined ? {} : { body: JSON.stringify(o.body) }),
      signal: AbortSignal.timeout(o.timeout ?? 10_000),
    });
    const text = await r.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* an export, or a proxy's page */
    }
    return { status: r.status, json, text, etag: r.headers.get('etag') };
  } catch (e) {
    const x = new Offline(e instanceof Error ? e.message : 'no answer');
    x.slow = e instanceof Error && e.name === 'TimeoutError';
    throw x;
  }
}

// The long-lived key sits in the keychain where there is one; the short-lived one in a file only this user can read.
const inFile = (): boolean => !!process.env.FORENOD_HOME || !!process.env.FORENOD_NO_KEYCHAIN;
const account = (): string => config()?.server ?? 'forenod';
function keychain(act: 'get' | 'set' | 'delete', value = ''): string | null {
  const q = (s: string) => `"${s.replace(/(["\\])/g, '\\$1')}"`;
  if (process.platform === 'darwin') {
    if (act === 'get') {
      const r = spawnSync(
        '/usr/bin/security',
        ['find-generic-password', '-s', 'forenod', '-a', account(), '-w'],
        { encoding: 'utf8', timeout: 4000 },
      );
      return r.status === 0 ? r.stdout.trim() : null;
    } // the value goes in over stdin, so it never shows in a list of running programs
    const cmd =
      act === 'set'
        ? `add-generic-password -U -s forenod -a ${q(account())} -w ${q(value)}\n`
        : `delete-generic-password -s forenod -a ${q(account())}\n`;
    const r = spawnSync('/usr/bin/security', ['-i'], { input: cmd, encoding: 'utf8', timeout: 4000 });
    return r.status === 0 && !/error|failed/i.test(r.stderr) ? value : null;
  }
  if (process.platform === 'linux' && process.env.DBUS_SESSION_BUS_ADDRESS) {
    const a = ['service', 'forenod', 'account', account()];
    const r =
      act === 'get'
        ? spawnSync('secret-tool', ['lookup', ...a], { encoding: 'utf8', timeout: 4000 })
        : act === 'set'
          ? spawnSync('secret-tool', ['store', '--label=Forenod', ...a], {
              input: value,
              encoding: 'utf8',
              timeout: 4000,
            })
          : spawnSync('secret-tool', ['clear', ...a], { encoding: 'utf8', timeout: 4000 });
    return r.status === 0 ? (act === 'get' ? r.stdout.trim() : value) : null;
  }
  return null;
}
interface Short {
  access: string;
  until: number;
}
export function keep(t: {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}): 'keychain' | 'file' {
  writeJson(at.session(), {
    access: t.access_token,
    until: Date.now() + t.expires_in * 1000,
  } satisfies Short);
  if (!inFile() && keychain('set', t.refresh_token) !== null && keychain('get') === t.refresh_token) {
    rmSync(at.credentials(), { force: true });
    return 'keychain';
  }
  writeJson(at.credentials(), { refresh: t.refresh_token });
  return 'file';
}
const longKey = (): string | null =>
  readJson<{ refresh: string }>(at.credentials())?.refresh ?? (inFile() ? null : keychain('get'));
export function forget(): void {
  rmSync(at.session(), { force: true });
  rmSync(at.credentials(), { force: true });
  if (!inFile()) keychain('delete');
}
/** The key at hand, if it is still good. A hook never waits for a new one. */
export const ready = (): string | null => {
  const s = readJson<Short>(at.session());
  return s && s.until - Date.now() > 20_000 ? s.access : null;
};
/** `patience` is for a hook, where somebody is waiting: how long it may take altogether. */
export async function signedIn(margin = 60_000, patience = 8000): Promise<string | null> {
  const s = readJson<Short>(at.session());
  if (s && s.until - Date.now() > margin) return s.access;
  const free = lock('refresh', 12_000);
  if (!free) {
    for (let i = 0; i < Math.min(25, Math.ceil(patience / 120)); i++) {
      await new Promise((r) => setTimeout(r, 120));
      const n = ready();
      if (n && n !== s?.access) return n;
    }
    return ready();
  }
  try {
    const n = readJson<Short>(at.session());
    if (n && n.until - Date.now() > margin) return n.access;
    const key = longKey();
    if (!key) return null;
    const r = await call('/device/refresh', { body: { refresh_token: key }, timeout: patience });
    if (r.status === 200) {
      keep(r.json);
      return r.json.access_token as string;
    }
    if (r.status === 401) forget();
    return null;
  } finally {
    free();
  }
}

/** After a failed call nobody waits for the server again for a minute. */
export const markDown = (e?: unknown): void =>
  writeText(at.down(), e instanceof Offline && e.slow ? 'slow' : 'gone');
export const downWhy = (): 'slow' | 'gone' | null =>
  isDown() ? (readText(at.down()) === 'slow' ? 'slow' : 'gone') : null;
export const isDown = (): boolean => {
  try {
    return Date.now() - statSync(at.down()).mtimeMs < 60_000;
  } catch {
    return false;
  }
};
export const markUp = (): void => {
  if (existsSync(at.down())) rmSync(at.down(), { force: true });
};

export const savedBundle = (): { b: Bundle | null; raw: (SignedBundle & { etag?: string }) | null } => {
  const c = config();
  const raw = readJson<{ etag?: string; bundle: SignedBundle }>(at.grants());
  return {
    b: c && raw ? openBundle(raw.bundle, trusted(c)) : null,
    raw: raw ? { ...raw.bundle, etag: raw.etag } : null,
  };
};

/** How to start this same program again, whether it runs as one file or from its source. */
export const self = (): string[] =>
  /(^|\/)(node|bun|tsx)$/.test(process.execPath) && process.argv[1]
    ? [process.execPath, ...process.execArgv, process.argv[1]]
    : [process.execPath];
/** Send what is waiting, without anybody having to wait for it. */
export function later(): void {
  if (process.env.FORENOD_NO_BACKGROUND) return;
  try {
    const [cmd, ...a] = self();
    spawn(cmd!, [...a, 'sync', '--quiet'], {
      detached: true,
      stdio: 'ignore',
      env: { ...process.env, FORENOD_NO_BACKGROUND: '1' },
    }).unref();
  } catch {
    /* the next hook tries again */
  }
}

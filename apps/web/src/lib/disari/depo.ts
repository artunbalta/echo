import 'server-only';
import { lookup } from 'node:dns/promises';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { back } from '@/lib/desk/back';
import type { Net } from './getir';
import type { Kept, Store } from './nobet';

const FILE = 'disari/gorulen.json', SPAN = 10 * 60_000;
const G = globalThis as unknown as { __forenodNobet?: number };
/** On one's own computer: a file beside the desk's own, never the live one. */
const here = (path: string): Store => ({
  read: () => readFile(path, 'utf8').then((t) => JSON.parse(t) as Kept, (e: NodeJS.ErrnoException) => { if (e.code === 'ENOENT') return null; throw e; }),
  async write(k) { await mkdir(dirname(path), { recursive: true }); const t = `${path}.${process.pid}.yeni`; await writeFile(t, JSON.stringify(k)); await rename(t, path); },
  async turn(now) { if (now - (G.__forenodNobet ?? 0) < SPAN / 10) return false; G.__forenodNobet = now; return true; },
});
/** On the live site: one more private file where the desks are kept. Whoever comes first in ten minutes goes, the others do not. */
const there = (db: NonNullable<ReturnType<typeof back>>): Store => ({
  read: async () => { const t = await db.read(FILE); return t === null ? null : (JSON.parse(t) as Kept); },
  write: (k) => db.write(FILE, JSON.stringify(k)),
  turn: async (now) => (await db.hit('disari-tur', 'hepsi', new Date(Math.floor(now / SPAN) * SPAN).toISOString()).catch(() => 2)) === 1,
});
export type Mode = { kind: 'kapali' } | { kind: 'ornek'; file: string } | { kind: 'acik'; store: Store };
/**
 * Whether anything is looked at. `FORENOD_DISARI` is `acik`, `kapali`, or a file ending in .json with sources to try the desk with. Unset it is open on
 * the live site and closed everywhere else, so that a test or somebody's copy never goes out; anything it does not understand is closed.
 */
export function mode(env = process.env): Mode {
  const live = env.VERCEL_ENV === 'production', v = env.FORENOD_DISARI?.trim() ?? (live ? 'acik' : 'kapali'); if (/\.json$/.test(v)) return live ? { kind: 'kapali' } : { kind: 'ornek', file: v }; if (v !== 'acik') return { kind: 'kapali' };
  if (!env.VERCEL) return { kind: 'acik', store: here(join(process.cwd(), '.data', 'disari.json')) }; const db = live ? back() : null; return db ? { kind: 'acik', store: there(db) } : { kind: 'kapali' };
}
export const net: Net = { fetch: (url, init) => fetch(url, init), resolve: async (host) => (await lookup(host, { all: true })).map((a) => a.address), pause: (ms) => new Promise((r) => setTimeout(r, ms)) };

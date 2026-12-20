import { utimesSync, renameSync } from 'node:fs';
import { newId } from '@forenod/record';
import { openBundle } from '@forenod/model';
import { Offline, call, isDown, markDown, markUp, savedBundle, signedIn, trusted } from './net.ts';
import { enqueue, event, waitingFiles, type Event } from './queue.ts';
import {
  append,
  at,
  complain,
  config,
  existsSync,
  forgetRevoked,
  join,
  lines,
  lock,
  readJson,
  readText,
  readdirSync,
  rmSync,
  setConfig,
  statSync,
  tidySeen,
  today,
  writeJson,
  type AgentId,
} from './store.ts';

export interface Synced {
  sent: number;
  dropped: number;
  waiting: number;
  grants: 'new' | 'same' | 'none';
  why?: string;
}
interface Ran {
  d: string;
  a: AgentId;
  m: string | null;
  y: string;
  /** auto mode refused it */ no?: 1;
  k: string;
  x: string;
  f: Record<string, unknown>;
  t: number;
  n: number;
  h: string;
}

/** What ran without a question: the numbers of a day, and at most a handful of new things worth asking about later. */
function foldRan(): void {
  const log = join(at.day(), 'ran.jsonl');
  if (!existsSync(log)) return;
  const work = join(at.day(), 'ran.work');
  if (!existsSync(work)) {
    try {
      renameSync(log, work);
    } catch {
      return;
    }
  }
  const rows = lines<Ran>(readText(work) ?? '');
  const by = new Map<
    string,
    {
      agent: AgentId;
      day: string;
      mode: string | null;
      n: Record<string, number>;
      no: Record<string, number>;
    }
  >();
  for (const r of rows) {
    const k = `${r.d}|${r.a}`;
    const x = by.get(k) ?? { agent: r.a, day: r.d, mode: r.m, n: {}, no: {} };
    const at = r.no ? x.no : x.n;
    at[r.y] = (at[r.y] ?? 0) + 1;
    x.mode = r.m ?? x.mode;
    by.set(k, x);
  }
  const told = join(at.day(), `told-${today()}.log`);
  const had = new Set((readText(told) ?? '').split('\n').filter(Boolean));
  const out: Event[] = [...by.values()].map((x) =>
    event(
      'agent.context',
      {
        day: x.day,
        counts: x.n,
        ...(Object.keys(x.no).length ? { refused: x.no } : {}),
        ...(x.mode ? { mode: x.mode } : {}),
      },
      { agent: x.agent },
    ),
  );
  for (const r of rows) {
    if (had.size >= 20) break;
    if (r.no || r.n > 0 || had.has(r.k) || /^(read\.|web\.search)/.test(r.y)) continue;
    had.add(r.k);
    append(told, r.k);
    out.push(
      event(
        'agent.ran',
        { action_type: r.y, shape: r.x, features: r.f },
        { id: newId('evt'), agent: r.a, session: r.h, at: r.t },
      ),
    );
  }
  enqueue(out);
  rmSync(work, { force: true });
}
/** Paused here, resumed on the website: the website has the newer word. It counts only once the server is known to have heard of the pause, so a pause made without a network is never lost. */
function heed(mode: string | undefined): void {
  const p = config()?.paused;
  if (!p || !mode) return;
  if (mode === 'paused') {
    if (!p.told)
      setConfig((c) => {
        if (c.paused) c.paused.told = true;
      });
  } else if (p.told)
    setConfig((c) => {
      c.paused = null;
    });
}
/** Fetch the grants if they changed, and believe them only when the signature is right. */
export async function fetchGrants(token: string, timeout = 8000): Promise<Synced['grants']> {
  const c = config()!;
  const had = readJson<{ etag?: string }>(at.grants());
  const good = savedBundle().b;
  const r = await call('/grants', { token, timeout, etag: good ? had?.etag : null });
  if (r.status === 304) {
    const n = new Date();
    utimesSync(at.grants(), n, n);
    const left = good ? Date.parse(good.expires_at) - Date.now() : 0;
    if (left < 43_200_000) {
      const f = await call('/grants', { token, timeout });
      if (f.status === 200 && openBundle(f.json, trusted(c)))
        writeJson(at.grants(), { etag: f.etag ?? undefined, bundle: f.json });
    }
    heed(savedBundle().b?.mode);
    return 'same';
  }
  if (r.status !== 200) return 'none';
  const b = openBundle(r.json, trusted(c));
  if (!b) {
    complain('grants', 'the signature is not right, so they were not taken');
    return 'none';
  }
  writeJson(at.grants(), { etag: r.etag ?? undefined, bundle: r.json });
  forgetRevoked(b.grants);
  heed(b.mode);
  return 'new';
}
export async function sync(): Promise<Synced> {
  const free = lock('sync');
  const none = (why: string): Synced => ({
    sent: 0,
    dropped: 0,
    waiting: waitingFiles().length,
    grants: 'none',
    why,
  });
  if (!free) return none('busy');
  try {
    foldRan();
    tidySeen();
    sweep();
    const token = await signedIn(600_000);
    if (!token) return none(config()?.device ? 'signed out' : 'not set up');
    let sent = 0,
      dropped = 0;
    for (const f of waitingFiles()) {
      const p = join(at.queue(), f);
      const evs = readJson<Event[]>(p);
      if (!evs?.length) {
        rmSync(p, { force: true });
        continue;
      }
      const r = await call('/events', { body: { events: evs }, token, timeout: 10_000 });
      if (r.status === 200) {
        sent += r.json.accepted.length;
        for (const d of r.json.dropped as { id: string; why: string }[]) {
          dropped++;
          complain('event', `${evs.find((e) => e.id === d.id)?.type} ${d.why}`);
        }
        rmSync(p, { force: true });
      } else if (r.status === 400 || r.status === 413) {
        dropped += evs.length;
        complain('event', `${evs.map((e) => e.type).join(',')} ${r.json?.error}`);
        rmSync(p, { force: true });
      } else break;
    }
    const grants = await fetchGrants(token);
    markUp();
    return { sent, dropped, waiting: waitingFiles().length, grants };
  } catch (e) {
    if (e instanceof Offline) {
      markDown(e);
      return none('offline');
    }
    throw e;
  } finally {
    free();
  }
}
/** Old sessions, old days and guesses nobody answered are thrown away. */
function sweep(now = Date.now()): void {
  const old = (dir: string, days: number) => {
    if (existsSync(dir))
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        try {
          if (now - statSync(p).mtimeMs > days * 86_400_000) rmSync(p, { force: true });
        } catch {
          /* gone already */
        }
      }
  };
  old(at.state(), 14);
  old(at.hands(), 14);
  old(at.seals(), 14);
  old(at.day(), 8);
  try {
    if (statSync(at.feed()).size > 2_000_000) renameSync(at.feed(), `${at.feed()}.old`);
  } catch {
    /* no feed yet */
  }
}
export const grantsAge = (): number => {
  try {
    return Date.now() - statSync(at.grants()).mtimeMs;
  } catch {
    return Infinity;
  }
};
export { isDown };

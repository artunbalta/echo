// The rooms people meet in (apps/realtime), opened by `npm start` beside the site on somebody's own computer.
// Without them the village is there but nobody meets anybody. Elsewhere they are a service of their own (docs/RUNBOOK.md).
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

/** The pages' own default (apps/web/src/lib/config.ts). */
export const ROOMS_URL = 'ws://localhost:2567';

/**
 * Where the site's pages look for the rooms, read as Next reads it when it builds them: the environment first, then
 * apps/web's files in Next's order. `here` is whether that is this computer, and so whether opening them here helps.
 */
export function roomsAddress(root, env = process.env) {
  let url = env.NEXT_PUBLIC_REALTIME_URL;
  for (const f of ['.env.production.local', '.env.local', '.env.production', '.env']) {
    const p = join(root, 'apps/web', f);
    if (!url && existsSync(p)) url = parseEnv(readFileSync(p, 'utf8')).NEXT_PUBLIC_REALTIME_URL;
  }
  url ||= ROOMS_URL;
  let u;
  try {
    u = new URL(url);
  } catch {
    return { url, port: 0, here: false };
  }
  const here = u.protocol === 'ws:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  return { url, port: Number(u.port) || 80, here };
}

/** What answers at a port: 'rooms' for this village's rooms, 'other' for anything else, null for nothing. */
export async function whoIsAt(port) {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(1500) });
    const j = await r.json().catch(() => null);
    return j?.service === 'echo-realtime' ? 'rooms' : 'other';
  } catch (e) {
    return e?.cause?.code === 'ECONNREFUSED' ? null : 'other';
  }
}

/**
 * Opens the rooms at `port` for the site at `web`, unless something answers there already. `state` is 'opened',
 * 'already' (open before; left alone), 'taken' (another program has the port) or 'failed' (`said` has its last lines).
 * `stop()` closes only what this opened, and waits until it has: rooms hand what happened in them to the site as they close.
 */
export async function openRooms({ root, port, web, loud = false, wait = 30_000, onClose = () => {} }) {
  const none = async () => {};
  const at = await whoIsAt(port);
  if (at) return { state: at === 'rooms' ? 'already' : 'taken', said: [], stop: none };
  const said = [];
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
    cwd: join(root, 'apps/realtime'),
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', ECHO_WEB_URL: web },
    stdio: ['ignore', loud ? 'inherit' : 'pipe', loud ? 'inherit' : 'pipe'],
    // Out of the window's reach: a closed window hangs up on everything it started, and a hang-up would end the
    // rooms at once. The start hears it alone and stops them as it does on Ctrl+C, so they hand over what happened.
    detached: true,
  });
  for (const s of [child.stdout, child.stderr])
    s?.on('data', (b) => {
      said.push(...String(b).split('\n').filter(Boolean));
      said.splice(0, Math.max(0, said.length - 12));
    });
  let gone = false,
    state = 'failed',
    stopping = false;
  const exited = new Promise((ok) => {
    const end = (e) => {
      if (gone) return;
      gone = true;
      if (e) said.push(e.message);
      if (state === 'opened' && !stopping) onClose(said);
      ok();
    };
    child.once('error', end);
    child.once('exit', () => end());
  });
  // a site that ends any way at all takes its rooms with it
  const orphan = () => gone || child.kill('SIGTERM');
  process.once('exit', orphan);
  for (const until = Date.now() + wait; !gone && Date.now() < until; await new Promise((ok) => setTimeout(ok, 200)))
    if ((await whoIsAt(port)) === 'rooms') {
      state = 'opened';
      break;
    }
  if (state === 'failed' && !gone) {
    stopping = true;
    child.kill('SIGKILL');
    await exited;
  }
  const stop = async () => {
    stopping = true;
    process.off('exit', orphan);
    if (gone) return;
    child.kill('SIGTERM');
    const late = setTimeout(() => child.kill('SIGKILL'), 8000);
    await exited;
    clearTimeout(late);
  };
  return { state, said, pid: child.pid, stop };
}

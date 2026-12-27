/**
 * The language model on the person's own computer, started when there is something to read and put away when there is not (C147). It
 * listens on a file only this person can open, not on a port, and keeps nothing. The larger model reads best; where it has not been
 * fetched the small one does the work.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

type Live = { child: ChildProcess; dir: string; socket: string; ready: Promise<void>; rest?: ReturnType<typeof setTimeout>; busy: number; gone?: boolean };
const REST = Number(process.env.FORENOD_MIND_REST) || 90_000, home = globalThis as { forenodMind?: Live; forenodWaking?: Promise<Live> }, there = (p: string) => access(p).then(() => true, () => false);
export async function modelHere() {
  const at = (f: string) => join(process.cwd(), '.data', f); if (process.env.FORENOD_MIND_MODEL) return process.env.FORENOD_MIND_MODEL;
  for (const f of ['gemma-4-12b-it-qat-q4_0.gguf', 'Qwen3.5-9B-Q4_K_M.gguf', 'Qwen3.5-4B-Q4_K_M.gguf']) if (await there(at(f))) return at(f); throw Error('model');
}
const call = (socket: string, path: string, body?: string, signal?: AbortSignal) => new Promise<{ status: number; text: string }>((ok, no) => {
  const r = request({ socketPath: socket, path, method: body ? 'POST' : 'GET', signal, headers: body ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } : {} }, (res) => { let s = ''; res.setEncoding('utf8'); res.on('data', (d) => (s += d)); res.on('end', () => ok({ status: res.statusCode ?? 0, text: s })); }); r.on('error', no); r.end(body);
});
function away(l: Live) { l.gone = true; clearTimeout(l.rest); if (home.forenodMind === l) home.forenodMind = undefined; l.child.kill('SIGKILL'); void rm(l.dir, { recursive: true, force: true }); }
/** A page's calendar is asked for in three questions at once. Each of them once opened a model of its own, and all but the last stayed open for good, seven gigabytes each (C169): now the first opens it and the others wait for that one. */
function wake(): Promise<Live> { const old = home.forenodMind; return old && !old.gone ? Promise.resolve(old) : (home.forenodWaking ??= start().finally(() => (home.forenodWaking = undefined))); }
async function start(): Promise<Live> {
  const model = await modelHere(), dir = await mkdtemp(join(tmpdir(), 'forenod-mind-')), socket = join(dir, 'm.sock');
  const child = spawn('llama-server', ['-m', model, '--host', socket, '-c', '16384', '-np', '1', '-ngl', '99', '--no-webui', '--no-slots'], { stdio: 'ignore' });
  const live: Live = { child, dir, socket, busy: 0, ready: Promise.resolve() };
  live.ready = (async () => { for (let i = 0; i < 720; i++) { if (live.gone) break; const h = await call(socket, '/health', undefined, AbortSignal.timeout(4000)).catch(() => null); if (h?.status === 200) return; await new Promise((r) => setTimeout(r, 250)); } const late = !live.gone; away(live); throw Error(late ? 'late' : 'model'); })();
  child.on('error', () => away(live)); child.on('exit', () => away(live)); process.once('exit', () => child.kill('SIGKILL')); home.forenodMind = live; return live;
}
/** One question to it. */
export async function askMind(system: string, turns: string[], tokens: number, signal?: AbortSignal, second = false): Promise<string> {
  const live = await wake(); clearTimeout(live.rest); live.busy++;
  try {
    await live.ready; const body = JSON.stringify({ messages: [{ role: 'system', content: system }, ...turns.map((content, i) => ({ role: i % 2 ? 'assistant' : 'user', content }))], temperature: 0, seed: 7, max_tokens: tokens, chat_template_kwargs: { enable_thinking: false } });
    const r = await call(live.socket, '/v1/chat/completions', body, signal); if (r.status !== 200) throw Error('model'); return String(JSON.parse(r.text).choices[0].message.content);
    // Closed from outside while it was reading: it is opened once more.
  } catch (e) {
    // The line drops a moment before the news that it has closed.
    if (!live.gone && !signal?.aborted && (e as { code?: string }).code) await new Promise((r) => setTimeout(r, 500));
    if (live.gone && !second && !signal?.aborted && (e as Error).message !== 'late') return askMind(system, turns, tokens, signal, true); throw e;
  } finally { live.busy--; if (!live.busy && !live.gone) { clearTimeout(live.rest); live.rest = setTimeout(() => away(live), REST); } }
}

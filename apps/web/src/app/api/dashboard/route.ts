import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtemp, writeFile, rm, access, readFile, rename, mkdir } from 'node:fs/promises';
import { writeScene, listen } from './scene';
import { KINDS, readAsks, readHomes, readSeats, readThings, readTies } from './mind';
import { readNews, readPlans } from './plans';
import { askMind } from './server';

export const runtime = 'nodejs';
const run = promisify(execFile);
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
let running = false;
let writing = false;
// The desk of whoever this computer belongs to. `.data` is not in the repository.
const account = () => process.env.FORENOD_ACCOUNT || join(process.cwd(), '.data', 'hesap.json');
let turn: Promise<unknown> = Promise.resolve();
// The local build accepts only same-origin loopback requests. No global account,
// token persistence, arbitrary upstream URLs or raw media decoders on the server.
export async function POST(req: Request) {
  const host = req.headers.get('host') ?? '';
  if (
    !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ||
    !['http://' + host, 'https://' + host].includes(req.headers.get('origin') || '') ||
    req.headers.get('x-forenod') !== 'local' ||
    process.env.NODE_ENV === 'production'
  )
    return json({ error: 'Bu bağlantı yalnızca yerel geliştirme sürümünde açık.' }, 403);
  const type = new URL(req.url).searchParams.get('source');
  if (type === 'hesap') {
    const bytes = Number(req.headers.get('content-length'));
    if (!bytes || bytes > 12_000_000 || req.headers.get('content-type') !== 'application/json')
      return json({}, 400);
    const { op, profile } = await req.json();
    if (op === 'oku')
      return json({
        profile: await readFile(account(), 'utf8')
          .then(JSON.parse)
          // No file is a new person. A file that cannot be read is put aside, so that the next save does not end it.
          .catch((e) => (e?.code === 'ENOENT' ? null : rename(account(), account() + '.okunamadi-' + Date.now()).then(() => null, () => null))),
      });
    if (op !== 'yaz' || !profile || !Array.isArray(profile.items) || typeof profile.name !== 'string')
      return json({}, 400);
    // One after another, and whole or not at all.
    turn = turn
      .catch(() => {})
      .then(async () => {
        const file = account(),
          part = file + '.' + process.pid + '.part';
        await mkdir(join(file, '..'), { recursive: true });
        // Another browser may still be open on what was erased here: that part of it is not written back.
        const gone = await readFile(file, 'utf8').then((s) => Number(JSON.parse(s).wiped) || 0, () => 0);
        const kept = gone > (profile.wiped ?? 0) ? { ...profile, wiped: gone, items: profile.items.filter((n: { at: string }) => Date.parse(n.at) > gone) } : profile;
        await writeFile(part, JSON.stringify(kept), { mode: 0o600 });
        await rename(part, file);
      });
    return turn.then(
      () => json({ ok: true }),
      () => json({ error: 'Hesap dosyası yazılamadı.' }, 500),
    );
  }
  if (type === 'journal') {
    const bytes = Number(req.headers.get('content-length'));
    if (!bytes || bytes > 24000 || req.headers.get('content-type') !== 'application/json')
      return json({}, 400);
    try {
      const body = await req.json();
      if (typeof body.text !== 'string' || body.text.length > 5600) return json({}, 400);
      return json(await listen(body.text, req.signal));
    } catch {
      return json({ error: 'Anlatı çözümlenemedi.' }, 503);
    }
  }
  if (type === 'anla') {
    const bytes = Number(req.headers.get('content-length'));
    if (!bytes || bytes > 400000 || req.headers.get('content-type') !== 'application/json') return json({}, 400);
    try {
      const { text, known = [], pairs = [], two = [], self, live, things } = await req.json(), words = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string' && s.length < 180).slice(0, 120) : []), ask = (system: string, turns: string[], tokens: number) => askMind(system, turns, tokens, req.signal);
      if (typeof text !== 'string' || text.length > 9000) return json({}, 400);
      // First who there is, and with that in hand what ties them.
      if (!Array.isArray(things)) return json({ things: await readThings(text, words(known), words(pairs), words(two), ask, typeof self === 'string' ? self.slice(0, 48) : '') });
      const all = things.slice(0, 120).map((t: { name: unknown; as: unknown; sort: unknown; who: unknown }) => ({ who: typeof t.who === 'string' ? t.who.slice(0, 60) : undefined, name: String(t.name).slice(0, 90), as: words(t.as), sort: KINDS.find((k) => k === t.sort) })), seats = await readSeats(all, ask), ties = await readTies(text, all, words(two), ask, seats);
      return json({ ties, seats, homes: await readHomes(text, all, seats, ask, typeof live === 'string' ? live.slice(0, 60) : '') });
    } catch {
      return json({ error: 'Anlatı okunamadı.' }, 503);
    }
  }
  // What is left open in it, if it matters.
  if (type === 'sor') {
    const bytes = Number(req.headers.get('content-length'));
    if (!bytes || bytes > 60000 || req.headers.get('content-type') !== 'application/json') return json({}, 400);
    try {
      const { text, facts = [], before = [], first = [], open = [] } = await req.json(), words = (x: unknown, n: number) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string' && s.length < 300).slice(0, n) : []);
      if (typeof text !== 'string' || text.length > 9000) return json({}, 400);
      const own = (x: unknown) => (Array.isArray(x) ? x : []).slice(0, 3).map((a: { id: unknown; text: unknown; why: unknown; who: unknown }) => ({ ...(typeof a.who === 'string' ? { who: a.who.slice(0, 80) } : {}), id: String(a.id).slice(0, 90), text: String(a.text).slice(0, 130), why: String(a.why ?? '').slice(0, 90) }));
      return json(await readAsks(text, words(facts, 60), words(before, 60), (system, turns, tokens) => askMind(system, turns, tokens, req.signal), own(first), own(open)));
    } catch {
      return json({ error: 'Okunamadı.' }, 503);
    }
  }
  // What the page puts on the calendar, and what became of what was on it.
  if (type === 'defter') {
    const bytes = Number(req.headers.get('content-length'));
    if (!bytes || bytes > 60000 || req.headers.get('content-type') !== 'application/json') return json({}, 400);
    try {
      const { text, known = [], open = [], today = '', story } = await req.json(), words = (x: unknown, n: number) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string' && s.length < 400).slice(0, n) : []), ask = (system: string, turns: string[], tokens: number) => askMind(system, turns, tokens, req.signal);
      if (typeof text !== 'string' || text.length > 9000) return json({}, 400);
      const news = await readNews(text, String(today).slice(0, 40), words(open, 30), ask);
      return json({ news, plans: await readPlans(text, words(known, 80), ask, story === true) });
    } catch {
      return json({ error: 'Defter doldurulamadı.' }, 503);
    }
  }
  if (type === 'scene') {
    if (writing) return json({ error: 'Önceki sahne hazırlanıyor.' }, 429);
    const bytes = Number(req.headers.get('content-length'));
    if (!bytes || bytes > 24000 || req.headers.get('content-type') !== 'application/json')
      return json({}, 400);
    writing = true;
    try {
      return json(await writeScene(await req.json(), req.signal));
    } catch {
      return json({ error: 'Yerel dil modeli sahneyi oluşturamadı.' }, 503);
    } finally {
      writing = false;
    }
  }
  if (type === 'granola') {
    const auth = req.headers.get('authorization');
    if (!auth?.startsWith('Bearer grn_'))
      return json({ error: 'Granola kişisel API anahtarını kontrol et.' }, 400);
    const id = new URL(req.url).searchParams.get('note');
    if (id && !/^not_[\w-]+$/.test(id)) return json({ error: 'Geçersiz not.' }, 400);
    try {
      const response = await fetch('https://public-api.granola.ai/v1/notes' + (id ? '/' + id : ''), {
        headers: { Authorization: auth },
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok)
        return json(
          { error: 'Granola erişimi başarısız (' + response.status + '). Hesap yetkilerini kontrol et.' },
          response.status,
        );
      const data = await response.json();
      if (id) return json({ summary: String(data.summary_text || '').slice(0, 16000) });
      return json({
        notes: data.notes.slice(0, 30).map((n: { id: string; title: string; created_at: string }) => ({
          id: n.id,
          title: n.title,
          at: n.created_at,
        })),
      });
    } catch {
      return json({ error: 'Granola’ya ulaşılamadı.' }, 502);
    }
  }
  if (type !== 'whisper') return json({}, 400);
  if (running) return json({ error: 'Bir kayıt hâlâ işleniyor.' }, 429);
  const length = Number(req.headers.get('content-length'));
  if (!length || length > 9600000 || length % 2 !== 0 || req.headers.get('content-type') !== 'audio/pcm')
    return json({ error: 'En fazla beş dakikalık bir ses kaydı seç.' }, 400);
  running = true;
  let dir: string | undefined;
  try {
    const pcm = Buffer.from(await req.arrayBuffer());
    if (pcm.byteLength !== length) return json({ error: 'Ses kaydı eksik.' }, 400);
    const header = Buffer.alloc(44);
    header.write('RIFF');
    header.writeUInt32LE(36 + length, 4);
    header.write('WAVEfmt ', 8);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(1, 22);
    header.writeUInt32LE(16000, 24);
    header.writeUInt32LE(32000, 28);
    header.writeUInt16LE(2, 32);
    header.writeUInt16LE(16, 34);
    header.write('data', 36);
    header.writeUInt32LE(length, 40);
    dir = await mkdtemp(join(tmpdir(), 'forenod-voice-'));
    const audio = join(dir, 'recording.wav');
    await writeFile(audio, Buffer.concat([header, pcm]), { mode: 0o600 });
    const dirModel = join(process.cwd(), '.data');
    const turbo = join(dirModel, 'ggml-large-v3-turbo-q5_0.bin');
    // The careful one takes its time and gets the names; where it is not there, what was written while they spoke stands.
    const careful = new URL(req.url).searchParams.get('iyi') === '1',
      large = join(dirModel, 'ggml-large-v3-q5_0.bin');
    if (careful && !(await access(large).then(() => true, () => false))) return json({ text: '' });
    const names = careful ? decodeURIComponent(req.headers.get('x-forenod-names') ?? '').replace(/[^\p{L}\d ,.'’&-]/gu, '').slice(0, 480) : '';
    const model = careful
      ? large
      : process.env.FORENOD_WHISPER_MODEL ||
      (await access(turbo).then(
        () => turbo,
        () => join(dirModel, 'ggml-base.bin'),
      ));
    const { stdout } = await run(
      'whisper-cli',
      [
        '-m',
        model,
        '-np',
        '-nt',
        '-l',
        new URL(req.url).searchParams.get('lang') === 'tr' ? 'tr' : 'auto',
        '-f',
        audio,
        ...(names ? ['--prompt', names + '.'] : []),
      ],
      { timeout: careful ? 400000 : 120000, maxBuffer: 4_000_000 },
    );
    return json({ text: stdout.trim() });
  } catch {
    return json(
      { error: 'Whisper çalışmadı. Yerel whisper-cli kurulumunu ve model dosyasını kontrol et.' },
      503,
    );
  } finally {
    running = false;
    if (dir) await rm(dir, { force: true, recursive: true });
  }
}

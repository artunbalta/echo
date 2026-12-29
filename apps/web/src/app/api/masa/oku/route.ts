import { deep, first, isReading, reading, READINGS } from '@/app/api/dashboard/readers';
import { fromHere } from '@/lib/fromHere';
import { back } from '@/lib/desk/back';
import { askCloud, readerOn } from '@/lib/desk/cloud';
import { answer, asking, book, looking, turn, whoIs } from '@/lib/desk/keep';
import { none, plus } from '@/lib/desk/spent';

/** What a signed-in person told, read (C151). Counted before it is asked, and given back where it could not be answered. */
export const runtime = 'nodejs';
/** A full life takes whoever reads best over a minute (C178). */
export const maxDuration = 180;
export async function POST(req: Request) {
  if (!fromHere(req)) return answer({ error: 'yer' }, 403);
  if (!readerOn()) return answer({ error: 'kapali' }, 503);
  const type = new URL(req.url).searchParams.get('source'), db = back(), p = db && (await whoIs(req, db));
  if (!db || !p) return answer({ error: 'giris' }, 401);
  if (!p.yes) return answer({ error: 'evet' }, 403);
  if (!isReading(type)) return answer({ error: 'eksik' }, 400);
  const text = await req.text();
  if (Buffer.byteLength(text) > READINGS[type]) return answer({ error: 'buyuk' }, 413);
  let body: { things?: unknown; text?: unknown };
  try { body = JSON.parse(text); } catch { return answer({ error: 'eksik' }, 400); }
  const go = type === 'dil' ? await asking(db, p, Date.now(), false, 'dil') : type === 'soru' || type === 'cevap' ? await asking(db, p, Date.now(), type === 'cevap') : deep(type) ? await looking(db, p, type) : await turn(db, p, first(type, body), Date.now(), typeof body.text === 'string' ? body.text.length : 0, typeof body.text === 'string' ? body.text : '');
  if (!go.ok) return answer({ error: go.why }, go.why === 'kredi' ? 402 : 429);
  let use = none(); const late = AbortSignal.any([req.signal, AbortSignal.timeout(170_000)]);
  try {
    const read = await reading(type, body, (system, turns, tokens, weigh) => askCloud(system, turns, tokens, late, weigh || (type !== 'anla' && type !== 'soru' && type !== 'dil'), (u) => (use = plus(use, u))));
    if (read) return answer(read, 200, type === 'soru' || type === 'cevap' || type === 'dil' || deep(type) ? {} : { 'X-Used': String(go.used) });
    await go.giveBack();
    return answer({ error: 'eksik' }, 400);
  } catch (e) {
    await go.giveBack();
    console.warn('[masa] reading failed', type, (e as { status?: number }).status ?? (e as Error).name);
    return answer({ error: 'okunamadi' }, 503);
  } finally {
    await book(db, p, use);
  }
}

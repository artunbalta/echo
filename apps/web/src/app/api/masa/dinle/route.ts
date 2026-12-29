import { back } from '@/lib/desk/back';
import { cost, earOn, Full, hear, HEAVY, KINDS, room, seat, shut } from '@/lib/desk/hearing';
import { answer, bill, hidden, whoIs } from '@/lib/desk/keep';
import { fromHere, ours } from '@/lib/fromHere';

/**
 * What somebody said, written down (C168). Asked in words, it says whether there is room to listen; given a recording, it gives back its words.
 * The recording is held for as long as that takes and is written nowhere.
 */
export const runtime = 'nodejs';
export const maxDuration = 60;
export async function POST(req: Request) {
  const kind = (req.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase(), sound = Object.hasOwn(KINDS, kind);
  if (!(sound ? ours(req) : fromHere(req))) return answer({ error: 'yer' }, 403);
  if (!earOn()) return answer({ error: 'kapali' }, 503);
  const db = back(), p = db && (await whoIs(req, db));
  if (!db || !p) return answer({ error: 'giris' }, 401);
  if (!p.yes) return answer({ error: 'evet' }, 403);
  const key = hidden(p.id);
  if (!sound) {
    const body = (await req.json().catch(() => null)) as { op?: unknown; kisa?: unknown } | null;
    return body?.op === 'yer' ? answer({ room: await room(db, p, key, body.kisa === true) }) : answer({ error: 'eksik' }, 400);
  }
  if (Number(req.headers.get('content-length')) > HEAVY) return answer({ error: 'buyuk' }, 413);
  const bytes = await req.arrayBuffer();
  if (bytes.byteLength > HEAVY) return answer({ error: 'buyuk' }, 413);
  if (bytes.byteLength < 200) return answer({ error: 'eksik' }, 400);
  let names = '';
  try { names = decodeURIComponent(req.headers.get('x-forenod-names') ?? ''); } catch { /* it listens without them */ }
  const mine = await seat(db, p, key);
  if (!mine) return answer({ error: 'dolu' }, 503);
  try {
    const { text, seconds } = await hear(bytes, kind, names, req.signal, new URL(req.url).searchParams.get('dil') === 'en' ? 'en' : 'tr');
    await bill(db, p, cost(seconds));
    return answer({ text });
  } catch (e) {
    await mine.back();
    // A minute that is full passes; a day that is full does not, and is said for everybody.
    if (e instanceof Full && e.wait <= 60) return answer({ error: 'yogun' }, 429, { 'Retry-After': String(e.wait) });
    if (e instanceof Full) await shut(db);
    console.warn('[masa] listening failed', (e as { status?: number }).status ?? (e as Error).name);
    return answer({ error: e instanceof Full ? 'dolu' : 'duyulmadi' }, 503);
  }
}

import { fromHere } from '@/lib/fromHere';
import { back } from '@/lib/desk/back';
import { answer, homeOf, kept, opened, whoIs } from '@/lib/desk/keep';
import { afterwards, tend } from '@/lib/desk/tend';

/** The desk itself, opened and written (C151). Only its owner's, and only over what they had seen (`kept`). */
export const runtime = 'nodejs';
export const maxDuration = 30;
export async function POST(req: Request) {
  if (!fromHere(req)) return answer({ error: 'yer' }, 403);
  const db = back(), p = db && (await whoIs(req, db));
  if (!db || !p) return answer({ error: 'giris' }, 401);
  const text = await req.text();
  if (Buffer.byteLength(text) > 4_000_000) return answer({ error: 'buyuk' }, 413);
  try {
    const { op, profile, rev } = JSON.parse(text) as { op?: string; profile?: { name?: unknown; items?: unknown }; rev?: unknown };
    if (op === 'oku') return answer(await opened(db, p.id));
    if (op !== 'yaz' || !profile || !Array.isArray(profile.items) || typeof profile.name !== 'string' || !Number.isInteger(rev)) return answer({ error: 'eksik' }, 400);
    const done = await kept(db, p.id, profile, rev as number);
    // The letters of the next mornings go by what stands here now; while a page is being read there is more to come (C190).
    if (done.ok && p.morning > 0 && !(profile.items as { analysis?: unknown }[]).some((n) => n?.analysis === 'pending')) afterwards(() => tend(db, p.id, homeOf(req)));
    return answer(done, done.ok ? 200 : 409);
  } catch (e) {
    return e instanceof SyntaxError ? answer({ error: 'eksik' }, 400) : answer({ error: 'olmadi' }, 503);
  }
}

import { askGranola } from '@/app/api/dashboard/granola';
import { fromHere } from '@/lib/fromHere';
import { back } from '@/lib/desk/back';
import { answer, hidden, whoIs, within } from '@/lib/desk/keep';
import { gives } from '@/lib/desk/plans';

/** Their meeting notes, for somebody signed in on the live site (C183). Neither the key nor a note is kept or written to a log. */
export const runtime = 'nodejs';
export const maxDuration = 30;
export async function POST(req: Request) {
  if (!fromHere(req)) return answer({ error: 'Bu sayfadan açılmadı.' }, 403);
  const db = back(), p = db && (await whoIs(req, db));
  if (!db || !p) return answer({ error: 'Önce hesabına gir.' }, 401);
  if (!gives(p.plan, 'apps')) return answer({ error: 'Uygulamalarını bağlamak Pro’da.' }, 402);
  if (!(await within(db, 'granola', hidden(p.id), 300))) return answer({ error: 'Bu saat için bu kadar. Bir saat sonra yeniden dene.' }, 429);
  const text = await req.text();
  let body: { key?: unknown; note?: unknown } | null = null;
  try { body = text.length < 2000 ? JSON.parse(text) : null; } catch { /* said below */ }
  const { status, data } = await askGranola(body?.key, body?.note, req.signal);
  return answer(data, status);
}

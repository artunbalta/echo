import { fromHere } from '@/lib/fromHere';
import { back, type Person } from '@/lib/desk/back';
import { around, readWork } from '@/app/api/dashboard/work';
import { askCloud, readerOn } from '@/lib/desk/cloud';
import { arranged, companyOf, founded, invited, joined, nameOf, parted, placed, relistened, sent, told, untold } from '@/lib/desk/company';
import { listen, round } from '@/app/(village)/dashboard/again';
import { about, answer, asking, book, hidden, whoIs, within } from '@/lib/desk/keep';
import { seen, shared, unitsIn, type Company, type Line } from '@/lib/desk/people';
import { none, plus } from '@/lib/desk/spent';

/**
 * A company's memory (C152). Everybody in it is given what they may hear and nothing else (`seen`), and nothing of anybody's own desk is in
 * here at all: only what they told the company on purpose.
 */
export const runtime = 'nodejs';
export const maxDuration = 60;
const line = (x: unknown, most: number) => (typeof x === 'string' ? x.replace(/[\p{C}<>]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, most) : '');
/**
 * What in it a delivery can be counted from, read as it is told and never later: only where whoever runs the company said so, and only this
 * one sentence, with the names and the deliveries its teller may see. Where it cannot be read the rules hear it, and it is told all the same.
 */
async function heard(db: NonNullable<ReturnType<typeof back>>, c: Company, p: Person, words: string, all: boolean, signal: AbortSignal): Promise<Line[] | undefined> {
  if (!c.reads || !readerOn() || !(await asking(db, p)).ok) return undefined;
  let use = none();
  try {
    return await readWork(words, around(shared(c, p.id, all), p.id), (system, turns, tokens) => askCloud(system, turns, tokens, AbortSignal.any([signal, AbortSignal.timeout(20_000)]), false, (u) => (use = plus(use, u))));
  } catch { return undefined; } finally { await book(db, p, use); }
}
/**
 * Once more to what was told of a delivery, after something new was said of it (C165): the page asks for it, so nobody waits for it before they are heard. It is
 * given only what whoever hears this one saying hears, and only words that were already read. Where it cannot be done, what was heard the first time stands.
 */
async function again(db: NonNullable<ReturnType<typeof back>>, c: Company, p: Person, id: string): Promise<Company> {
  const by = seen(c, p.id).people.find((m) => m.told.some((t) => t.id === id)), t = by?.told.find((x) => x.id === id), r = c.reads && t && !t.again ? round(seen(c, p.id), id) : null;
  if (!by || !r || !readerOn() || !(await asking(db, p)).ok) return c;
  let use = none();
  try {
    const got = await listen(r, (system, turns, tokens) => askCloud(system, turns, tokens, AbortSignal.timeout(45_000), true, (u) => (use = plus(use, u))));
    return got ? await relistened(db, c, by.id, id, got) : c;
  } catch { return c; } finally { await book(db, p, use); }
}
const some = (x: unknown) => (typeof x === 'string' && /^\w{4,40}$/.test(x) ? x : null);

export async function POST(req: Request) {
  if (!fromHere(req)) return answer({ error: 'yer' }, 403);
  const db = back(), p = db && (await whoIs(req, db));
  if (!db || !p) return answer({ error: 'giris' }, 401);
  const text = await req.text();
  if (Buffer.byteLength(text) > 20_000) return answer({ error: 'buyuk' }, 413);
  let body: Record<string, unknown>;
  try { body = JSON.parse(text); } catch { return answer({ error: 'eksik' }, 400); }
  if (!body || typeof body !== 'object') return answer({ error: 'eksik' }, 400);
  const op = body.op, show = async (c: Company | null, who: Person = p) => answer({ company: c && seen(c, who.id), me: await about(db, who, readerOn()) });
  try {
    if (op === 'davet') {
      if (!(await within(db, 'davet', hidden(p.id), 30))) return answer({ error: 'yavas' }, 429);
      const to = await invited(db, String(body.code ?? ''));
      return to ? answer({ invite: { id: to.id, name: to.name, units: to.units } }) : answer({ error: 'davet' }, 404);
    }
    if (op === 'kur') {
      const name = line(body.name, 60), units = unitsIn(typeof body.units === 'string' ? body.units.slice(0, 2000) : '');
      if (p.plan !== 'company' && p.plan !== 'unlimited') return answer({ error: 'plan' }, 402);
      if (!name) return answer({ error: 'ad' }, 400);
      if (p.company && (await companyOf(db, p))) return answer({ error: 'var' }, 409);
      if (!(await within(db, 'kur', hidden(p.id), 5))) return answer({ error: 'yavas' }, 429);
      const c = await founded(db, p, name, units);
      return await show(c, { ...p, company: c.id });
    }
    if (op === 'katil') {
      if (!(await within(db, 'davet', hidden(p.id), 30))) return answer({ error: 'yavas' }, 429);
      const c = await joined(db, p, String(body.code ?? ''), some(body.unit), line(body.role, 60));
      if (c === 'dolu') return answer({ error: 'dolu' }, 409);
      return c ? await show(c, (await db.person(p.id)) ?? p) : answer({ error: 'davet' }, 404);
    }
    const c = await companyOf(db, p);
    if (op === 'bak') return await show(c);
    if (!c) return answer({ error: 'yok' }, 404);
    if (op === 'ayril') { const now = await parted(db, p); return now ? await show(null, now) : answer({ error: 'olmadi' }, 502); }
    if (op === 'anlat') {
      const words = typeof body.text === 'string' ? body.text.replace(/[^\S\n]+/g, ' ').trim().slice(0, 4000) : '';
      if (!words) return answer({ error: 'eksik' }, 400);
      if (!(await within(db, 'anlat', hidden(p.id), 120))) return answer({ error: 'yavas' }, 429);
      // Told once already, and only the answer was lost: it is not read a second time either.
      const key = some(body.key), id = key ? nameOf(p, key) : undefined;
      if (id && c.people.some((m) => m.id === p.id && m.told.some((t) => t.id === id))) return await show(c);
      const now = await told(db, c, p, words, body.all === true, await heard(db, c, p, words, body.all === true, req.signal), id);
      return now ? await show(now) : answer({ error: 'yok' }, 404);
    }
    if (op === 'dinle') { if (!(await within(db, 'dinle', hidden(p.id), 120))) return answer({ error: 'yavas' }, 429); return await show(await again(db, c, p, some(body.id) ?? '')); }
    if (op === 'geri') return await show(await untold(db, c, p, String(body.id ?? '')));
    if (op === 'yer') { const now = await placed(db, c, p, some(body.who) ?? (typeof body.who === 'string' && /^[\w-]{8,64}$/.test(body.who) ? body.who : p.id), some(body.unit), line(body.role, 60)); return now ? await show(now) : answer({ error: 'izin' }, 403); }
    if (op === 'birim' || op === 'kod') {
      const drop = some(body.drop) ?? undefined, add = unitsIn(typeof body.units === 'string' ? body.units.slice(0, 2000) : '');
      if (op === 'birim' && !add.length && !drop) return answer({ error: 'eksik' }, 400);
      const now = await arranged(db, c, p, op === 'kod' ? { code: true } : drop ? { drop } : { add });
      return now ? await show(now) : answer({ error: 'izin' }, 403);
    }
    if (op === 'oku') { const now = await arranged(db, c, p, { reads: body.on === true }); return now ? await show(now) : answer({ error: 'izin' }, 403); }
    if (op === 'cikar') { const now = await sent(db, c, p, String(body.who ?? '')); return now ? await show(now) : answer({ error: 'izin' }, 403); }
    return answer({ error: 'eksik' }, 400);
  } catch {
    return answer({ error: 'olmadi' }, 503);
  }
}

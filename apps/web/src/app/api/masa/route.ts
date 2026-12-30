import { fromHere } from '@/lib/fromHere';
import { back, secret, type Person } from '@/lib/desk/back';
import { readerOn } from '@/lib/desk/cloud';
import { about, addressOf, answer, closed, hidden, homeOf, whoIs, within } from '@/lib/desk/keep';
import { post, postOn, undoes } from '@/lib/desk/letter';
import { afterwards, still, tend } from '@/lib/desk/tend';
import { pick } from '@/lib/say';
import { cookie, DAYS, seal, unseal } from '@/lib/desk/session';
import { invited, left, MOST } from '@/lib/desk/company';
import { sells, till, toPay } from '@/lib/desk/paid';
import { BUY, HOURS } from '@/lib/desk/plans';

/**
 * A desk of one's own (C151): signing up, coming in, going out, and what is changed of an account. One route, one word for what is
 * wanted. The session is a cookie no script can read; nothing here answers another site (`fromHere`).
 */
export const runtime = 'nodejs';
export const maxDuration = 60;
const safe = process.env.NODE_ENV === 'production', DAY = 86_400_000;
const mailOf = (x: unknown) => (typeof x === 'string' && x.length < 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x.trim()) ? x.trim().toLowerCase() : '');
const nameOf = (x: unknown) => (typeof x === 'string' ? x.replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 48) : '');
const wordOf = (x: unknown) => (typeof x === 'string' && x.length >= 8 && Buffer.byteLength(x) <= 72 ? x : '');
const inside = (p: Person) => cookie(seal({ uid: p.id, v: p.v, until: Date.now() + DAYS * DAY }, secret()), safe);

export async function POST(req: Request) {
  if (!fromHere(req)) return answer({ error: 'yer' }, 403);
  const db = back();
  if (!db) return answer({ error: 'kapali' }, 503);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null, op = body?.op;
  if (!body || typeof op !== 'string') return answer({ error: 'eksik' }, 400);
  const from = addressOf(req);

  if (op === 'kayit') {
    const mail = mailOf(body.mail), name = nameOf(body.name), password = wordOf(body.password);
    if (!name) return answer({ error: 'ad' }, 400);
    if (!mail) return answer({ error: 'posta' }, 400);
    if (!password) return answer({ error: 'kisa' }, 400);
    // A whole office signs up from one address in one morning: whoever is called to a company is counted with that call.
    const called = typeof body.davet === 'string' ? await invited(db, body.davet) : null;
    if (!(await (called ? within(db, 'kayit-davet', called.id, MOST) : within(db, 'kayit', from, 12)))) return answer({ error: 'yavas' }, 429);
    const p = await db.create(mail, password, name);
    if (p === 'taken') return answer({ error: 'kayitli' }, 409);
    if (p === 'weak') return answer({ error: 'kisa' }, 400);
    if (!p) return answer({ error: 'olmadi' }, 502);
    // Said at the door. Where it could not be written down the desk asks once more.
    const said = body.yes === true ? await db.change(p.id, { yes: Date.now() }).catch(() => null) : null;
    return answer({ me: await about(db, said ?? p, readerOn()) }, 200, { 'Set-Cookie': inside(p) });
  }
  if (op === 'gir') {
    const mail = mailOf(body.mail), password = typeof body.password === 'string' ? body.password.slice(0, 200) : '';
    // Counted for the address and for the account, so that neither one machine nor many can go through passwords.
    if (!(await within(db, 'gir', from, 40)) || (mail && !(await within(db, 'gir-hesap', hidden(mail), 20)))) return answer({ error: 'yavas' }, 429);
    const p = mail && password ? await db.enter(mail, password) : null;
    if (!p) return answer({ error: 'yanlis' }, 401);
    return answer({ me: await about(db, p, readerOn()) }, 200, { 'Set-Cookie': inside(p) });
  }
  if (op === 'cik') return answer({ ok: true }, 200, { 'Set-Cookie': cookie(null, safe) });
  if (op === 'unuttum') {
    const mail = mailOf(body.mail);
    if (!mail) return answer({ error: 'posta' }, 400);
    if (!(await within(db, 'unuttum', from, 6)) || !(await within(db, 'unuttum-hesap', hidden(mail), 3))) return answer({ error: 'yavas' }, 429);
    const p = await db.find(mail);
    // The same answer whether there is such an account or not; only a post that cannot be sent at all is told.
    if (!p) return answer({ ok: true });
    // The link goes only to an address of ours, whatever the request says its host is.
    const link = new URL('/start', homeOf(req));
    link.searchParams.set('yeni', seal({ uid: p.id, v: p.v, until: Date.now() + 3_600_000 }, secret(), 'sifre'));
    const turkish = pick(/(?:^|;\s*)lang=(\w+)/.exec(req.headers.get('cookie') ?? '')?.[1]) === 'tr';
    return (await (turkish ? post(p.mail, 'Forenod şifren', ['Şifreni bu bağlantıdan yenileyebilirsin. Bir saat geçerli.', link.toString(), 'Bunu sen istemediysen bir şey yapmana gerek yok.']) : post(p.mail, 'Your Forenod password', ['You can choose a new password with this link. It works for one hour.', link.toString(), 'If you did not ask for this, there is nothing you need to do.']))) ? answer({ ok: true }) : answer({ error: 'postasiz' }, 503);
  }
  if (op === 'yenile') {
    const pass = unseal(typeof body.token === 'string' ? body.token : '', secret(), 'sifre'), password = wordOf(body.password);
    if (!password) return answer({ error: 'kisa' }, 400);
    if (!(await within(db, 'yenile', from, 20))) return answer({ error: 'yavas' }, 429);
    const old = pass && (await db.person(pass.uid));
    if (!old || old.v !== pass!.v) return answer({ error: 'eski' }, 400);
    const p = await db.change(old.id, { password, v: old.v + 1 });
    return p ? answer({ me: await about(db, p, readerOn()) }, 200, { 'Set-Cookie': inside(p) }) : answer({ error: 'olmadi' }, 502);
  }

  const p = await whoIs(req, db);
  if (op === 'ben') return answer({ me: p && (await about(db, p, readerOn())) });
  if (!p) return answer({ error: 'giris' }, 401);
  if (op === 'ad') {
    const name = nameOf(body.name);
    if (!name) return answer({ error: 'ad' }, 400);
    const now = await db.change(p.id, { name });
    return now ? answer({ me: await about(db, now, readerOn()) }) : answer({ error: 'olmadi' }, 502);
  }
  if (op === 'pro') {
    const now = await db.change(p.id, { asked: true });
    return now ? answer({ me: await about(db, now, readerOn()) }) : answer({ error: 'olmadi' }, 502);
  }
  if (op === 'evet') {
    // As easy to take back as to give (C189): from then on nothing they told is read, until they say it again.
    const now = await db.change(p.id, { yes: body.yes === true ? Date.now() : 0 });
    if (now?.morning) afterwards(() => tend(db, p.id, homeOf(req)));
    return now ? answer({ me: await about(db, now, readerOn()) }) : answer({ error: 'olmadi' }, 502);
  }
  if (op === 'mektup' || op === 'takvim') {
    // What the desk does while it is closed (C190): the letter of the morning at their hour or none, and the calendar's address on, or dead for good.
    if (!(await within(db, 'kapali', hidden(p.id), 40))) return answer({ error: 'yavas' }, 429);
    const hour = op === 'mektup' ? (body.hour === 0 ? 0 : HOURS.find((h) => h === body.hour)) : undefined;
    if (op === 'mektup' && hour === undefined) return answer({ error: 'eksik' }, 400);
    if (hour && !p.yes) return answer({ error: 'evet' }, 403);
    if (hour && !p.morning && !(postOn() && (await undoes()))) {
      console.error('[masa] the letters: the post is not set up, or its key may only send');
      return answer({ error: 'postasiz' }, 503);
    }
    const now = await db.change(p.id, op === 'mektup' ? { morning: hour } : { feed: body.on === true ? (p.feed > 0 ? p.feed : 1 - p.feed) : -Math.abs(p.feed) });
    if (op === 'mektup') afterwards(() => tend(db, p.id, homeOf(req)));
    return now ? answer({ me: await about(db, now, readerOn()) }) : answer({ error: 'olmadi' }, 502);
  }
  if (op === 'ode' || op === 'kart' || op === 'bitir') {
    if (!sells()) return answer({ error: 'satis' }, 503);
    if (!(await within(db, 'ode', hidden(p.id), 20))) return answer({ error: 'yavas' }, 429);
    const lang = body.lang === 'tr' ? 'tr' : 'en';
    try {
      if (op === 'kart') return p.paid ? answer({ url: await till().manage({ customer: p.paid.customer, app: homeOf(req), lang }) }) : answer({ error: 'eksik' }, 400);
      if (op === 'bitir') return p.paid && !p.paid.ending ? answer({ url: await till().manage({ customer: p.paid.customer, sub: p.paid.sub, end: true, app: homeOf(req), lang }) }) : answer({ error: 'eksik' }, 400);
      const plan = BUY.find((x) => x === body.plan);
      if (!plan || p.plan === plan || p.plan === 'company' || p.plan === 'unlimited') return answer({ error: 'eksik' }, 400);
      const to = await toPay(db, p, plan, homeOf(req), till(), lang, body.door === true);
      return 'url' in to ? answer({ url: to.url }) : answer({ me: await about(db, to.person, readerOn()) });
    } catch (e) {
      console.error('[masa] the page to pay on did not open', (e as { code?: string }).code ?? (e as Error).name);
      return answer({ error: 'odeme' }, 502);
    }
  }
  if (op === 'sifre' || op === 'sil') {
    // What cannot be taken back asks for the password once more.
    if (!(await within(db, 'gir-hesap', hidden(p.mail), 20))) return answer({ error: 'yavas' }, 429);
    if (typeof body.password !== 'string' || !(await db.enter(p.mail, body.password.slice(0, 200)))) return answer({ error: 'yanlis' }, 401);
    if (op === 'sifre') {
      const fresh = wordOf(body.fresh);
      if (!fresh) return answer({ error: 'kisa' }, 400);
      const now = await db.change(p.id, { password: fresh, v: p.v + 1 });
      return now ? answer({ me: await about(db, now, readerOn()) }, 200, { 'Set-Cookie': inside(now) }) : answer({ error: 'olmadi' }, 502);
    }
    // First of all nothing is taken from them any more: a desk that is gone and still paid for would be the worst of it.
    if (p.paid || p.till)
      try {
        await till().end({ sub: p.paid?.sub, session: p.till ?? undefined });
      } catch {
        return answer({ error: 'durmadi' }, 502);
      }
    try {
      if (p.company) await left(db, p.company, p.id);
      // No letter is asked for from here on, then the ones at the post are taken back.
      if (p.morning > 0 && !(await db.change(p.id, { morning: 0 }))) return answer({ error: 'olmadi' }, 502);
      await still(db, p.id);
      await closed(db, p.id);
    } catch {
      return answer({ error: 'olmadi' }, 502);
    }
    return (await db.remove(p.id)) ? answer({ ok: true }, 200, { 'Set-Cookie': cookie(null, safe) }) : answer({ error: 'olmadi' }, 502);
  }
  return answer({ error: 'eksik' }, 400);
}

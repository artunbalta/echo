import { back, secret } from '@/lib/desk/back';
import type { Desk } from '@/lib/desk/dates';
import { homeOf, opened } from '@/lib/desk/keep';
import { unseal } from '@/lib/desk/session';
import { afterwards, tend } from '@/lib/desk/tend';

/**
 * The last line of every letter of the morning (C190). What opens links in a letter to look at them presses nothing, so opening it only shows a button; pressing it, or the
 * "unsubscribe" of the mail program itself, ends the letters, with nobody signed in.
 */
export const runtime = 'nodejs';
export const maxDuration = 60;
type At = { params: Promise<{ jeton: string }> };
const page = (en: boolean, title: string, inside: string) =>
  new Response(`<!doctype html><html lang="${en ? 'en' : 'tr'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:24px;text-align:center;font:18px/1.5 Helvetica,Arial,sans-serif;background:#fff;color:#111;padding:24px}h1{font-size:28px;margin:0}button,a{font:inherit;color:#fff;background:#111;border:0;padding:14px 28px;cursor:pointer;text-decoration:none;display:inline-block}</style><h1>${title}</h1>${inside}</html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
async function who({ params }: At) {
  const db = back(), pass = db && unseal((await params).jeton, secret(), 'mektup'), p = pass && (await db.person(pass.uid));
  return db && p ? { db, p, en: ((await opened(db, p.id).catch(() => null))?.profile as Desk | null)?.lang === 'en' } : null;
}
const gone = () => page(true, 'This link is not good any more.', '<p>Bu bağlantı artık geçerli değil.</p>');
export async function GET(_: Request, at: At) {
  const w = await who(at);
  if (!w) return gone();
  return w.p.morning > 0 ? page(w.en, w.en ? 'Stop the morning letters?' : 'Sabah mektupları bitsin mi?', `<form method="post"><button>${w.en ? 'Stop them' : 'Bitsin'}</button></form>`) : page(w.en, w.en ? 'You get no letters.' : 'Mektup almıyorsun.', `<p><a href="/dashboard">${w.en ? 'Open my desk' : 'Masamı aç'}</a></p>`);
}
export async function POST(req: Request, at: At) {
  const w = await who(at);
  if (!w) return gone();
  if (!(await w.db.change(w.p.id, { morning: 0 }))) return new Response(null, { status: 502 });
  afterwards(() => tend(w.db, w.p.id, homeOf(req)));
  return page(w.en, w.en ? 'Done. No more letters.' : 'Bitti. Artık mektup gelmeyecek.', `<p><a href="/dashboard">${w.en ? 'Open my desk' : 'Masamı aç'}</a></p>`);
}

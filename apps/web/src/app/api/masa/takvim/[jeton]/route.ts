import { createHash } from 'node:crypto';
import { back, secret } from '@/lib/desk/back';
import type { Desk } from '@/lib/desk/dates';
import { feed } from '@/lib/desk/feed';
import { hidden, opened, within } from '@/lib/desk/keep';
import { unseal } from '@/lib/desk/session';

/**
 * The calendar in their phone asks here by itself, with nobody signed in (C190): whoever holds the address sees the days, so it is long, signed, and good only
 * until they turn it off. Nothing but names, days and hours is behind it.
 */
export const runtime = 'nodejs';
export const maxDuration = 20;
const none = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
export async function GET(req: Request, { params }: { params: Promise<{ jeton: string }> }) {
  const db = back(), pass = db && unseal((await params).jeton.replace(/\.ics$/, ''), secret(), 'takvim');
  if (!db || !pass) return none(404);
  if (!(await within(db, 'takvim', hidden(pass.uid), 240))) return none(429);
  try {
    const p = await db.person(pass.uid);
    if (!p || p.feed !== pass.v) return none(410);
    const { profile } = await opened(db, p.id), desk = profile as Desk | null;
    const text = feed(desk && Array.isArray(desk.items) ? desk : { name: p.name, items: [] }, p.id, Date.now()), tag = '"' + createHash('sha256').update(text).digest('hex').slice(0, 24) + '"';
    const headers = { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="forenod.ics"', 'Cache-Control': 'private, no-cache', ETag: tag, 'X-Robots-Tag': 'noindex' };
    return req.headers.get('if-none-match') === tag ? new Response(null, { status: 304, headers }) : new Response(text, { headers });
  } catch {
    return none(503);
  }
}

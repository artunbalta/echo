import 'server-only';
import { createHash } from 'node:crypto';
import { clientIp, hashIp } from '@/lib/rateLimit';
import { back, secret, type Back, type Person } from './back';
import { earOn } from './hearing';
import { arrived, current, sells } from './paid';
import { ALWAYS, over, shut, stands, type File } from './order';
import { DESK, LISTEN, type Me } from './plans';
import { postOn } from './letter';
import { seal, taken, unseal } from './session';
import { microsOf, tenths, type Use } from './spent';

/** WHO IS ASKING, WHAT THEY HAVE LEFT, AND THEIR DESK (C151). Every route of the desk goes through here. */
export const answer = (data: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store', ...headers } });
export const hidden = (s: string) => createHash('sha256').update('forenod\n' + s).digest('hex').slice(0, 32);

/** Whoever the cookie says, looked up: a session that was ended, or somebody who left, is nobody. */
export async function whoIs(req: Request, db: Back | null = back()): Promise<Person | null> {
  const pass = db && unseal(taken(req.headers.get('cookie')), secret());
  const p = pass ? await db.person(pass.uid) : null;
  return p && p.v === pass!.v ? current(db!, p) : null;
}

const HOUR = 3_600_000, hour = (now: number) => new Date(Math.floor(now / HOUR) * HOUR).toISOString();
/** A month is kept under the day it ends, so that whoever clears old counters does not clear this one. */
export const month = (now = Date.now()) => { const d = new Date(now); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toISOString(); };
/** Tries from one address, or on one account, in an hour. Where they cannot be counted nobody is let in: a password is behind it. */
export async function within(db: Back, bucket: string, key: string, most: number, now = Date.now()): Promise<boolean> {
  try { return (await db.hit('masa-' + bucket, key, hour(now))) <= most; } catch { return false; }
}
/** Which of our own names they came by: a link or a way back goes there and nowhere else, whatever the request says its host is. */
export function homeOf(req: Request): string {
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '';
  return /^(www\.)?(forenod|echovirtualworld)\.com$/.test(host) ? 'https://' + host : process.env.NODE_ENV === 'production' ? 'https://echovirtualworld.com' : 'http://' + host;
}
export const addressOf = (req: Request) => hashIp(clientIp(req));

/** Until when what was used counts: the end of the month, or for good where it was given once. */
const counted = (p: Pick<Person, 'plan'>, now: number) => (DESK[p.plan].once ? ALWAYS : month(now));
export const used = (db: Back, p: Pick<Person, 'id' | 'plan'>, now = Date.now()) => db.count('masa-kredi', hidden(p.id), counted(p, now));
export type Turn = { ok: true; giveBack: () => Promise<void>; used: number } | { ok: false; why: 'kredi' | 'yogun' };
/**
 * May this be read? `spend` is a page's first listening and costs a credit, or two where much was said (`letters`); the rest of that page's reading is part of it. So that nobody can
 * read for nothing by never asking first, everything asked is also counted, by the hour and by the month, and for all of us by the day.
 * The same words sent again, by a second browser or after a line that dropped, are the same listening and cost nothing more (C169).
 */
export async function turn(db: Back, p: Person, spend: boolean, now = Date.now(), letters = 0, /** The words themselves: only a mark of them is kept. */ words = ''): Promise<Turn> {
  const { credits } = DESK[p.plan], key = hidden(p.id), free = credits === null, day = new Date(Math.floor(now / 86_400_000) * 86_400_000).toISOString();
  try {
    const [inHour, inMonth, today] = await Promise.all([db.hit('masa-saat', key, hour(now)), db.hit('masa-ay', key, counted(p, now)), db.hit('masa-hepsi', 'hepsi', day)]);
    if (inHour > (free ? 1500 : 240) || (!free && inMonth > credits * 8) || today > (Number(process.env.FORENOD_DAILY_READS) || 12_000)) return { ok: false, why: 'yogun' };
    if (!spend) { const n = await used(db, p, now); return free || n <= credits ? { ok: true, giveBack: async () => {}, used: n } : { ok: false, why: 'kredi' }; }
    const mark = words && hidden(p.id + '\n' + words), unmark = async () => { if (mark) await db.back('masa-metin', mark, counted(p, now)).catch(() => {}); };
    if (mark && (await db.hit('masa-metin', mark, counted(p, now))) > 1) return { ok: true, giveBack: unmark, used: await used(db, p, now) };
    const n = await db.hit('masa-kredi', key, counted(p, now)), one = () => db.back('masa-kredi', key, counted(p, now)).catch(() => {}), giveBack = async () => { await one(); await unmark(); };
    if (!free && n > credits) { await giveBack(); return { ok: false, why: 'kredi' }; }
    // A long one is two, but nobody is stopped in the middle of the last one they have.
    if (letters <= LISTEN || (!free && n >= credits)) return { ok: true, giveBack, used: n };
    const both = await db.hit('masa-kredi', key, counted(p, now));
    return { ok: true, giveBack: async () => { await one(); await giveBack(); }, used: both };
  } catch {
    return { ok: false, why: 'yogun' };
  }
}

export const ANSWERS = { month: 300, free: 60, all: 6000 };
/** A question asked of what was told costs no listening. It is counted by itself, so that asking never leaves a page unread; past the count the rule of words answers alone (C162). */
export async function asking(db: Pick<Back, 'hit'>, p: Pick<Person, 'id' | 'plan'>, now = Date.now(), /** Answered from all they told, which is read each time: about a third of a cent (C175). */ whole = false, /** What the desk wrote put into English is counted beside the questions and not among them (C186). */ what: 'soru' | 'dil' = 'soru'): Promise<Turn> {
  if (whole) try { const key = hidden(p.id), { credits, once } = DESK[p.plan], [inHour, inMonth, today] = await Promise.all([db.hit('masa-cevap-saat', key, hour(now)), db.hit('masa-cevap-ay', key, counted(p, now)), db.hit('masa-cevap-hepsi', 'hepsi', new Date(Math.floor(now / 86_400_000) * 86_400_000).toISOString())]); return inHour > 40 || inMonth > (once ? ANSWERS.free : ANSWERS.month * (credits === null ? 8 : 1)) || today > ANSWERS.all ? { ok: false, why: 'yogun' } : { ok: true, giveBack: async () => {}, used: 0 }; } catch { return { ok: false, why: 'yogun' }; }
  try { const key = hidden(p.id), most = (DESK[p.plan].credits === null ? 6000 : 1000) * (what === 'dil' ? 3 : 1), [inHour, inMonth, today] = await Promise.all([db.hit(`masa-${what}-saat`, key, hour(now)), db.hit(`masa-${what}-ay`, key, month(now)), db.hit(`masa-${what}-hepsi`, 'hepsi', new Date(Math.floor(now / 86_400_000) * 86_400_000).toISOString())]); return inHour > (what === 'dil' ? 240 : 120) || inMonth > most || today > 20_000 ? { ok: false, why: 'yogun' } : { ok: true, giveBack: async () => {}, used: 0 }; } catch { return { ok: false, why: 'yogun' }; }
}

/** What is open in their life, and the months ahead of it, looked for once more after they told something (C174). No listening of theirs is spent on it; it costs us more than a page does, so it is counted by the day, by the month and for all of us. */
export const LOOKS = { day: 10, month: 70, free: 24, all: 3000 }, /** What is open is read by the dearest of them, and gives ten cents' worth of answer each time (C181). */ OPENS = { day: 4, month: 45 };
export async function looking(db: Pick<Back, 'hit'>, p: Pick<Person, 'id' | 'plan'>, what: 'yol' | 'ay' | 'gun' | 'dogru', now = Date.now()): Promise<Turn> {
  try { const key = hidden(p.id), day = new Date(Math.floor(now / 86_400_000) * 86_400_000).toISOString(), wide = DESK[p.plan].credits === null ? 4 : 1, [inDay, inMonth, today] = await Promise.all([db.hit('masa-' + what + '-gun', key, day), db.hit('masa-' + what + '-ay', key, counted(p, now)), db.hit('masa-' + what + '-hepsi', 'hepsi', day)]); const most = what === 'yol' ? OPENS : LOOKS; return inDay > most.day * wide || inMonth > (DESK[p.plan].once ? LOOKS.free : most.month * wide) || today > LOOKS.all ? { ok: false, why: 'yogun' } : { ok: true, giveBack: async () => {}, used: 0 }; } catch { return { ok: false, why: 'yogun' }; }
}

/** What reading cost, written down for them and for all together (C158), also where the reading failed: it was paid for. Not being able to write it down stops nobody. */
export const book = (db: Pick<Back, 'hit'>, p: Pick<Person, 'id'>, u: Use, now = Date.now(), chance = Math.random()): Promise<void> => bill(db, p, microsOf(u), now, chance);
/** The same for what is not counted in words: listening (C168). */
export async function bill(db: Pick<Back, 'hit'>, p: Pick<Person, 'id'>, micros: number, now = Date.now(), chance = Math.random()): Promise<void> {
  const n = Math.min(200, tenths(micros, chance));
  await Promise.all(Array.from({ length: n }, () => [hidden(p.id), 'hepsi'].map((k) => db.hit('masa-para', k, month(now)).catch(() => 0))).flat());
}
/** Dollars, this month: their own, and everybody's. */
export async function spent(db: Pick<Back, 'count'>, p: Pick<Person, 'id'>, now = Date.now()): Promise<{ mine: number; all: number }> {
  const [mine, all] = await Promise.all([hidden(p.id), 'hepsi'].map((k) => db.count('masa-para', k, month(now))));
  return { mine: mine / 1000, all: all / 1000 };
}

export const deskOf = (id: string) => `kisi/${id}.json`;
const desk = (id: string): File => ({ path: deskOf(id), bucket: 'masa-yazi', key: hidden(id) });
export interface Kept { profile: unknown; rev: number }
/** A desk, and how many times it has been written. */
export async function opened(db: Back, id: string): Promise<Kept> { const { data, rev } = await stands(db, desk(id)); return { profile: data, rev }; }
/** Written only over what the writer had seen. Another browser that wrote in between is not written over: the page gets both and makes one of them. */
export const kept = async (db: Back, id: string, profile: object, rev: number): Promise<{ ok: true; rev: number } | ({ ok: false } & Kept)> => ((await over(db, desk(id), profile, rev)) ? { ok: true, rev: rev + 1 } : { ok: false, ...(await opened(db, id)) });
/** Gone, with whatever was on its way to it. */
export const closed = (db: Back, id: string) => shut(db, desk(id));
/** Their calendar's own address, for whoever it is given to (C190). */
export const feedOf = (p: Pick<Person, 'id' | 'feed'>): string => (p.feed > 0 ? `/api/masa/takvim/${seal({ uid: p.id, v: p.feed, until: Date.parse(ALWAYS) }, secret(), 'takvim')}.ics` : '');
export async function about(db: Back, who: Person, reader: boolean): Promise<Me> {
  const p = await arrived(db, who), cost = DESK[p.plan].credits === null ? await spent(db, p).catch(() => undefined) : undefined;
  return { id: p.id, name: p.name, mail: p.mail, plan: p.plan, used: await used(db, p).catch(() => 0), reader, ear: earOn(), asked: p.asked, yes: p.yes > 0, morning: p.morning, letters: postOn(), feed: feedOf(p), company: p.company, sells: sells(), paid: p.paid && { until: p.paid.until, ending: p.paid.ending, late: p.paid.late }, ...(cost ? { spent: cost } : {}) };
}

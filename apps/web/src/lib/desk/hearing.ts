import 'server-only';
import { keyOf } from '@/lib/sealed';
import type { Back, Person } from './back';
import { DESK } from './plans';

/**
 * THE LISTENER OF THE LIVE SITE (C168). A browser's own hearing gets twice as many words wrong as the open model that listens on one's own computer
 * (C167), so for somebody signed in who said yes to it the same model writes it down at Groq. What was said passes through here and is not kept, not
 * written to a log and not looked at.
 *
 * On one's own computer it is never on, whatever keys are there: what is told at home stays at home.
 */
export const MODEL = 'whisper-large-v3-turbo';
export const earOn = (): boolean => !!keyOf('GROQ_API_KEY') && (process.env.NODE_ENV === 'production' || process.env.FORENOD_EAR === '1');
const where = () => (process.env.NODE_ENV !== 'production' && process.env.FORENOD_EAR_URL) || 'https://api.groq.com/openai/v1/audio/transcriptions';

/** What a browser records in, and what such a file is called. */
export const KINDS: Record<string, string> = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/wav': 'wav' };
/** The most a deployment takes in one go is a little more than this. */
export const HEAVY = 4_300_000;

/**
 * The account at Groq has a hundred listenings a day for all of us together. So they are counted: everybody together, one person by themselves, and a question asked aloud stops being
 * heard here long before a day somebody tells does. Where there is no room the browser listens, as it did before.
 */
const DAY = 86_400_000, HOUR = 3_600_000, floor = (now: number, w: number) => new Date(Math.floor(now / w) * w).toISOString();
const all = () => Number(process.env.FORENOD_EAR_DAILY) || 95;
export const most = (p: Pick<Person, 'plan'>) => (DESK[p.plan].credits === null ? 60 : DESK[p.plan].month ? 30 : 12);
export async function room(db: Pick<Back, 'count'>, p: Pick<Person, 'plan'>, key: string, short: boolean, now = Date.now()): Promise<boolean> {
  try {
    const [today, mine, shut] = await Promise.all([db.count('masa-ses-gun', 'hepsi', floor(now, DAY)), db.count('masa-ses', key, floor(now, DAY)), db.count('masa-ses-dolu', 'hepsi', floor(now, HOUR))]);
    return !shut && mine < most(p) && today < all() * (short ? 0.6 : 0.95);
  } catch { return false; }
}
/** One listening, counted before it is asked for; `back` where it did not happen. */
export async function seat(db: Pick<Back, 'hit' | 'back' | 'count'>, p: Pick<Person, 'plan'>, key: string, now = Date.now()): Promise<{ back: () => Promise<void> } | null> {
  const day = floor(now, DAY), back = async () => { await Promise.all([db.back('masa-ses-gun', 'hepsi', day), db.back('masa-ses', key, day)]).catch(() => {}); };
  try { if (await db.count('masa-ses-dolu', 'hepsi', floor(now, HOUR))) return null; const [today, mine] = await Promise.all([db.hit('masa-ses-gun', 'hepsi', day), db.hit('masa-ses', key, day)]); if (today <= all() && mine <= most(p)) return { back }; await back(); return null; } catch { return null; }
}
/** Groq said that it is full, and for longer than somebody waits: nobody is sent there for the rest of this hour. */
export const shut = (db: Pick<Back, 'hit'>, now = Date.now()) => db.hit('masa-ses-dolu', 'hepsi', floor(now, HOUR)).then(() => {}, () => {});

/** The names it may meet, as one line it can be told: it takes about two hundred pieces of a word and no more. */
export function told(names: string): string { const s = names.replace(/[^\p{L}\d ,.'’&-]/gu, '').replace(/\s+/g, ' ').trim(); return s.length > 400 ? s.slice(0, 400).replace(/,[^,]*$/, '') : s; }

export class Full extends Error { constructor(readonly wait: number) { super('dolu'); } }
export async function hear(sound: ArrayBuffer, kind: string, names: string, signal?: AbortSignal, /** The language their desk speaks to them (C186). */ tongue: 'tr' | 'en' = 'tr'): Promise<{ text: string; seconds: number }> {
  const f = new FormData(), n = told(names);
  f.set('file', new Blob([sound], { type: kind }), 'ses.' + KINDS[kind]); f.set('model', MODEL); f.set('language', tongue); f.set('temperature', '0'); f.set('response_format', 'verbose_json');
  if (n) f.set('prompt', n + '.');
  const late = AbortSignal.timeout(45_000), r = await fetch(where(), { method: 'POST', headers: { Authorization: 'Bearer ' + keyOf('GROQ_API_KEY') }, body: f, signal: signal ? AbortSignal.any([signal, late]) : late });
  if (r.status === 429) throw new Full(Math.ceil(Number(r.headers.get('retry-after')) || 3600));
  if (!r.ok) throw Object.assign(Error('duyulmadi'), { status: r.status });
  const d = (await r.json()) as { text?: unknown; duration?: unknown };
  if (typeof d.text !== 'string') throw Error('duyulmadi');
  return { text: d.text.trim(), seconds: Number(d.duration) || 0 };
}
/** What it cost, in millionths of a dollar: four cents an hour on 2026-12-27, and ten seconds at the least. */
export const cost = (seconds: number) => Math.ceil((Math.max(10, seconds) / 3600) * 40_000);

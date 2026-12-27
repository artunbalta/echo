import 'server-only';
import { createHash } from 'node:crypto';
import type { Back } from './back';

/**
 * WHOSE TURN IT IS TO WRITE (C169). A file is read, changed and written back whole. Where two do that at once, the second writes over what the first one said, and neither is told. So
 * every writing has a number: one of all who saw the same number may take the next, and the file says which writing it is. Whoever finds the file behind the number knows that somebody
 * is writing this moment, and waits for it.
 */
export interface File { path: string; bucket: string; key: string }
export const ALWAYS = '2100-01-01T00:00:00.000Z';
export const fileAt = (path: string): File => ({ path, bucket: 'masa-sira', key: createHash('sha256').update('forenod\n' + path).digest('hex').slice(0, 32) });
const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** The file as it stands, and the number of its last writing. A writing that never came to its end is waited for no longer than `wait`. */
export async function stands<T extends object>(db: Back, f: File, wait = 2500): Promise<{ data: T | null; rev: number }> {
  for (let spent = 0; ; spent += 120) {
    const [n, text] = await Promise.all([db.count(f.bucket, f.key, ALWAYS), db.read(f.path)]), whole = text ? (JSON.parse(text) as T & { rev?: number }) : null;
    // One from before this was written down has no number, and counts as whole.
    const at = whole ? (whole.rev ?? n) : 0;
    // No file at all is one that was taken away, unless the very first writing is on its way.
    if ((whole ? at >= n : n !== 1) || spent >= wait) {
      if (!whole) return { data: null, rev: n };
      const { rev: _, ...data } = whole;
      return { data: data as unknown as T, rev: Math.max(n, at) };
    }
    await pause(120);
  }
}
/** Written over what the writer had seen, or not at all. */
export async function over(db: Back, f: File, data: object, seen: number): Promise<boolean> {
  if (!(await db.step(f.bucket, f.key, ALWAYS, seen))) return false;
  await db.write(f.path, JSON.stringify({ ...data, rev: seen + 1 }));
  return true;
}
/** Changed as it stands at that moment; nothing where it is gone, and nothing is written where there is nothing to change. */
export async function amend<T extends object>(db: Back, f: File, change: (now: T) => T | null): Promise<T | null> {
  for (let i = 0; i < 30; i++) {
    const { data, rev } = await stands<T>(db, f), next = data && change(data);
    if (!data || !next) return data;
    if (await over(db, f, next, rev)) return next;
    await pause(30 + Math.random() * 90);
  }
  throw Error('nobody let it write');
}
/** Laid down whole, whatever was there. */
export const lay = async (db: Back, f: File, data: object): Promise<void> => { for (let i = 0; i < 30; i++) if (await over(db, f, data, (await stands(db, f)).rev)) return; throw Error('nobody let it write'); };
/** Taken away after whoever is writing has finished, so that nothing they were writing comes back. */
export async function shut(db: Back, f: File): Promise<void> {
  for (let i = 0; i < 30; i++) if (await db.step(f.bucket, f.key, ALWAYS, (await stands(db, f)).rev)) break;
  await db.drop([f.path]);
}

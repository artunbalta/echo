/**
 * The microphone, the diary's reading and the scenes go through programs on one's own computer
 * (`/api/dashboard`). At any other address that route refuses, but by then what was said would have
 * been sent for nothing. So it is asked here first, and on the live site nothing is sent there. Speech on the live site is
 * written down by a listener of ours (`far.ts`) or by the browser (`voice.ts`), and only after somebody has read whose it is.
 */
export const LOCAL_ONLY = either('This works only while Forenod runs on your own computer.', 'Bu özellik yalnızca Forenod kendi bilgisayarında çalışırken açık.');
export const nearby = (): boolean =>
  ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname);

export function askNearby(source: string, init: RequestInit): Promise<Response> {
  if (!nearby()) return Promise.reject(Error(LOCAL_ONLY));
  return fetch('/api/dashboard?source=' + source, { method: 'POST', ...init });
}

import { putInto, undotted, unsaidIn } from './taught';
import { either, tongue } from './tongue';

/** Who reads what is told (C151): the model on their own computer; on the live site, for somebody signed in, the one we ask for them; or nobody, and then the rules alone. */
let cloud = false, spent: (used: number | null) => void = () => {};
export function readBy(on: boolean, tell: (used: number | null) => void) { cloud = on; spent = tell; }
export const reads = (): boolean => nearby() || cloud;
/** No listening left: what was told waits for one (C153). */
export class Spent extends Error {}
export async function askReader(source: 'gercek' | 'anla' | 'sor' | 'defter' | 'soru' | 'yol' | 'ay' | 'gun'| 'dogru' | 'cevap' | 'dil', body: object, signal?: AbortSignal): Promise<Response> {
  const r = await sent(source, body, signal); if (tongue() === 'tr' || !r.ok || !WRITES.has(source)) return r;
  // What the desk writes is shown in its own language from the first moment, and not a little later (C186).
  try { const own = String((body as { text?: unknown }).text ?? ''), got = undotted(await r.clone().json(), own), words = unsaidIn(got, own); if (words.length) await putInto(words, own, signal); return Response.json(got, { headers: r.headers.has('X-Used') ? { 'X-Used': r.headers.get('X-Used')! } : {} }); } catch { return r; /* it is put into it later */ }
}
const WRITES = new Set<string>(['anla', 'sor', 'defter', 'yol', 'ay', 'gun', 'dogru']);
async function sent(source: string, body: object, signal?: AbortSignal): Promise<Response> {
  if (nearby()) return askNearby(source, { headers: { 'Content-Type': 'application/json', 'x-forenod': 'local' }, cache: 'no-store', body: JSON.stringify(body), signal });
  if (!cloud) throw Error(LOCAL_ONLY);
  const r = await fetch('/api/masa/oku?source=' + source, { method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', body: JSON.stringify(body), signal }), used = Number(r.headers.get('X-Used'));
  if (r.ok && used) spent(used);
  if (r.status === 402) { spent(null); throw new Spent('kredi'); }
  return r;
}

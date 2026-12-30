import 'server-only';
import { keyOf } from '@/lib/sealed';

/**
 * Letters from the desk. A plain one goes at once; the ones of the morning wait at the post for their hour (C190), and can be taken back until then.
 * Nothing here throws: where the post is not set up, or did not take it, that is what is said.
 */
const FROM = 'Forenod <info@echovirtualworld.com>', AT = 'https://api.resend.com/emails';
export const postOn = (): boolean => !!keyOf('RESEND_API_KEY');
async function ask(path: string, body?: object, more: Record<string, string> = {}): Promise<Response | null> {
  const key = keyOf('RESEND_API_KEY');
  if (!key) return null;
  try {
    return await fetch(AT + path, { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', ...more }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(10_000) });
  } catch {
    return null;
  }
}
/** A plain letter from the desk. False where the post is not set up or did not take it. */
export async function post(to: string, subject: string, lines: string[]): Promise<boolean> {
  return !!(await ask('', { from: FROM, to: [to], subject, text: lines.join('\n\n') }))?.ok;
}
const safe = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** The same words as a page: black on white, one column, two links. */
const page = (lines: string[], open: [string, string], off: [string, string]) =>
  `<div style="font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;color:#111;background:#fff;max-width:480px;padding:8px 0">${lines.map((l) => { const [head, ...rest] = l.split('\n'); return `<p style="margin:0 0 18px">${rest.length ? `<strong>${safe(head)}</strong><br>${rest.map(safe).join('<br>')}` : safe(head)}</p>`; }).join('')}<p style="margin:0 0 28px"><a href="${safe(open[1])}" style="color:#111">${safe(open[0])}</a></p><p style="margin:0;font-size:12px;color:#777"><a href="${safe(off[1])}" style="color:#777">${safe(off[0])}</a></p></div>`;
/** One that waits for its hour. Its number at the post, or nothing where it was not taken. `key` keeps the same one from being laid down twice. */
export async function wait(to: string, x: { subject: string; lines: string[]; at: number; open: [string, string]; off: [string, string]; key: string }): Promise<string | null> {
  const r = await ask('', { from: FROM, to: [to], subject: x.subject, text: [...x.lines, x.open.join(': '), x.off.join(': ')].join('\n\n'), html: page(x.lines, x.open, x.off), scheduled_at: new Date(x.at).toISOString(), headers: { 'List-Unsubscribe': `<${x.off[1]}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }, { 'Idempotency-Key': x.key });
  const id = r?.ok ? ((await r.json().catch(() => null)) as { id?: unknown } | null)?.id : undefined;
  return typeof id === 'string' ? id : null;
}
/** Taken back. One that has gone already cannot be, and that is no fault: only where the post could not be asked is it false. */
export async function takeBack(id: string): Promise<boolean> {
  const r = await ask(`/${encodeURIComponent(id)}/cancel`);
  return !!r && (r.ok || (r.status >= 400 && r.status < 500 && r.status !== 429 && r.status !== 401 && r.status !== 403));
}
/** Whether what is laid down could be taken back again: a key that may only send cannot, and then no letter waits at all, because it could go out with a day that is no longer true. */
export const undoes = (): Promise<boolean> => takeBack('00000000-0000-4000-8000-000000000000');

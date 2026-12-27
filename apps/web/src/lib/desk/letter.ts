import 'server-only';
import { keyOf } from '@/lib/sealed';

/** A plain letter from the desk. False where the post is not set up or did not take it. */
export async function post(to: string, subject: string, lines: string[]): Promise<boolean> {
  const key = keyOf('RESEND_API_KEY');
  if (!key) return false;
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: 'Forenod <info@echovirtualworld.com>', to: [to], subject, text: lines.join('\n\n') }), signal: AbortSignal.timeout(10_000) });
    return r.ok;
  } catch {
    return false;
  }
}

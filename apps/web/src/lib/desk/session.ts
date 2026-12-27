import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * WHO IS AT THE DESK, in a cookie nobody else can write (C151). It says whose it is, which session of theirs, and until when, and is
 * signed with a key only the server has. Changing a password starts a new session number, and every older cookie is then worth nothing.
 * The same shape, with another purpose signed into it, is the link in a "forgot my password" letter.
 */
export interface Pass { uid: string; v: number; until: number }
export const COOKIE = 'forenod.masa', DAYS = 90;
const mark = (secret: string, what: string, body: string) => createHmac('sha256', secret).update(what + '\n' + body).digest('base64url');
export function seal(pass: Pass, secret: string, what = 'masa'): string {
  const body = Buffer.from(JSON.stringify([pass.uid, pass.v, pass.until])).toString('base64url');
  return body + '.' + mark(secret, what, body);
}
export function unseal(token: string | undefined, secret: string, what = 'masa', now = Date.now()): Pass | null {
  const [body, said, more] = (token ?? '').split('.');
  if (!secret || !body || !said || more !== undefined) return null;
  const a = Buffer.from(said), b = Buffer.from(mark(secret, what, body));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const [uid, v, until] = JSON.parse(Buffer.from(body, 'base64url').toString()) as [string, number, number];
    return typeof uid === 'string' && /^[\w-]{8,64}$/.test(uid) && Number.isInteger(v) && until > now ? { uid, v, until } : null;
  } catch {
    return null;
  }
}
export function cookie(token: string | null, secure: boolean): string {
  return `${COOKIE}=${token ?? ''}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? DAYS * 86400 : 0}${secure ? '; Secure' : ''}`;
}
export const taken = (header: string | null): string | undefined => header?.split(/;\s*/).find((c) => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1) || undefined;

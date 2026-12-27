import { back } from '@/lib/desk/back';
import { homeOf, whoIs } from '@/lib/desk/keep';
import { current, granted, sells, till } from '@/lib/desk/paid';

/**
 * Back from Stripe's page (C154). What was paid is asked of Stripe and not believed from the address, and it opens only the desk it was
 * bought for. `?session` comes from paying; without one they were at their card and their bills, and how it stands is asked again.
 */
export const runtime = 'nodejs';
export const maxDuration = 30;
export async function GET(req: Request) {
  const db = back(), p = db && (await whoIs(req, db)), session = new URL(req.url).searchParams.get('session'), to = (path: string) => new Response(null, { status: 303, headers: { Location: homeOf(req) + path, 'Cache-Control': 'private, no-store' } });
  if (!db || !p) return to('/start?in');
  if (!sells()) return to('/dashboard');
  if (!session) { await current(db, p, Date.now(), undefined, true); return to('/dashboard#ayarlar'); }
  if (!/^cs_\w{8,120}$/.test(session)) return to('/dashboard');
  try {
    const x = await till().came(session);
    if (!x || !('sold' in x) || x.sold.who !== p.id) return to('/dashboard?odeme=hayir#ayarlar');
    await granted(db, p, x.sold);
    return to('/dashboard?odeme=evet');
  } catch (e) {
    // They paid, and it could not be asked just now: it is asked again when the desk opens (`arrived`).
    console.error('[masa] what was paid could not be asked', (e as { code?: string }).code ?? (e as Error).name);
    return to('/dashboard?odeme=bekle');
  }
}

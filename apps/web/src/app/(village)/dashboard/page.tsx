import type { Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { PARCEL_REGION_K } from '@echo/planet';
import { back } from '@/lib/desk/back';
import { readerOn } from '@/lib/desk/cloud';
import { about, whoIs } from '@/lib/desk/keep';
import { planet } from '@/lib/planet';
import { isPreview, PASS_COOKIE } from '@/lib/previewPass';
import { OPEN_VILLAGE } from '@/lib/openVillage';
import { here } from '@/server/lang';

import Door from './Door';
import './desk.css';

export async function generateMetadata() {
  const { t } = await here();
  return { title: t('Forenod · Your desk', 'Forenod · Kişisel dünya'), robots: { index: false, follow: false }, manifest: '/app/masa.webmanifest', appleWebApp: { capable: true, title: 'Forenod', statusBarStyle: 'black' as const } };
}
/** The bars of a phone are of the desk's own colour, and the screen's edges are left to the phone: nothing of the desk stands under them (C190). */
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#121212' };

/** On one's own computer the desk is a file beside it. Anywhere else it is somebody's, and opens for them; `?ornek` is the made-up life, for anyone. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [jar, h, q] = [await cookies(), await headers(), await searchParams];
  const own = process.env.NODE_ENV !== 'production' && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(h.get('host') ?? '');
  const db = own ? null : back(), person = db && (await whoIs(new Request('http://masa', { headers: { cookie: jar.toString() } }), db)), me = db && person ? await about(db, person, readerOn()) : null;
  const guest = !own && q.ornek !== undefined;
  if (!own && !me && !guest) redirect('/start');
  const { world, calibration, commons } = planet();
  const look = isPreview(jar.get(PASS_COOKIE)?.value);
  return (
    <Door
      site={(await here()).lang}
      me={guest ? null : me}
      guest={guest}
      village={{
        cell: OPEN_VILLAGE,
        seed: world.seed,
        k: PARCEL_REGION_K,
        seaLevel: calibration.seaLevel,
        peakElevation: calibration.peakElevation,
        radiusKm: world.radiusKm,
        commons: commons.cells,
        stations: null,
        look,
        night: null,
      }}
    />
  );
}

import { cookies } from 'next/headers';
import { PARCEL_REGION_K } from '@echo/planet';
import { planet } from '@/lib/planet';
import { isPreview, PASS_COOKIE } from '@/lib/previewPass';
import { OPEN_VILLAGE } from '@/lib/openVillage';

import Dashboard from './Dashboard';
import './desk.css';

export const metadata = { title: 'Forenod · Kişisel dünya', robots: { index: false, follow: false } };

export default async function Page() {
  const { world, calibration, commons } = planet();
  const look = isPreview((await cookies()).get(PASS_COOKIE)?.value);
  return (
    <Dashboard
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

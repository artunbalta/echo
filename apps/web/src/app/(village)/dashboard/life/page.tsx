import { PARCEL_REGION_K } from '@echo/planet';
import { planet } from '@/lib/planet';
import { here } from '@/server/lang';
import Door from './Door';
import './life.css';

export async function generateMetadata() {
  const { t } = await here();
  return { title: t('Forenod · Five years', 'Forenod · Beş yıl'), robots: { index: false, follow: false } };
}

export default async function Page() {
  const { world, calibration, commons } = planet();
  return <Door site={(await here()).lang} place={{ seed: world.seed, k: PARCEL_REGION_K, seaLevel: calibration.seaLevel, peakElevation: calibration.peakElevation, radiusKm: world.radiusKm, commons: commons.cells }} />;
}

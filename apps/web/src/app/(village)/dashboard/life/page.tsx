import { PARCEL_REGION_K } from '@echo/planet';
import { planet } from '@/lib/planet';
import LifeFilm from './LifeFilm';
import './life.css';

export const metadata = { title: 'Forenod · Beş yıl', robots: { index: false, follow: false } };

export default function Page() {
  const { world, calibration, commons } = planet();
  return <LifeFilm place={{ seed: world.seed, k: PARCEL_REGION_K, seaLevel: calibration.seaLevel, peakElevation: calibration.peakElevation, radiusKm: world.radiusKm, commons: commons.cells }} />;
}

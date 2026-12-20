import { PARCEL_REGION_K } from "@echo/planet";
import { planet } from "@/lib/planet";
import { OPEN_VILLAGE } from "@/lib/openVillage";
import TestRun from "./TestRun";

export const dynamic = "force-dynamic";
export const metadata = { title: "Village performance test · ECHO", robots: { index: false, follow: false } };

export default function Page() {
  const { world, calibration, commons } = planet();
  return (
    <TestRun
      seed={world.seed}
      seaLevel={calibration.seaLevel}
      peakElevation={calibration.peakElevation}
      cell={OPEN_VILLAGE}
      radiusKm={world.radiusKm}
      commons={commons.cells}
      k={PARCEL_REGION_K}
    />
  );
}

/**
 * The planet, once per process (C119): the same field, sea and commons every visitor's browser works out for itself.
 *
 * THE DOOR. The planet's own frame has y to the NORTH; everything this package gives out is in the ground frame of
 * `@echo/brain` (metres, x east, y SOUTH, headings as atan2(dy, dx)). `flip` is the one place that difference lives:
 * a point or a heading crosses it once, when it is read from the planet, and never again.
 */
import { PLANET_PARAMS, calibratePlanet, chooseCommons, createTerrain, landFractionSampler, type Calibration, type TerrainField } from "@echo/planet";

/** The world's seed, as `world_manifest` holds it. */
export const SEED = "echo-capacity-1";

export interface Planet {
  seed: string;
  field: TerrainField;
  calibration: Calibration;
  commons: readonly string[];
  radiusKm: number;
}

const planets = new Map<string, Planet>();

export function planetOf(seed: string = SEED): Planet {
  let p = planets.get(seed);
  if (!p) {
    const field = createTerrain(seed);
    const calibration = calibratePlanet(field, PLANET_PARAMS.landFractionTarget);
    const land = landFractionSampler(field, calibration.seaLevel, 2);
    const commons = chooseCommons(PLANET_PARAMS.commonsResolution!, land, PLANET_PARAMS.minLandFraction).cells;
    planets.set(seed, (p = { seed, field, calibration, commons, radiusKm: PLANET_PARAMS.radiusKm }));
  }
  return p;
}

/** A planet as somebody else has it: the page's, whose sea level is the registry's word. Whose its commons are is not asked here. */
export const planetAs = (seed: string, calibration: Calibration, radiusKm: number): Planet => ({ seed, field: createTerrain(seed), calibration, commons: [], radiusKm });

export interface Point {
  x: number;
  y: number;
}

/** Local to ground, and ground to local: the same step both ways. -0 is kept out of the records. */
export const flip = (y: number): number => (y === 0 ? 0 : -y);

export const wrap = (a: number): number => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
};

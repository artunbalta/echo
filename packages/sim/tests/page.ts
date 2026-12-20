/**
 * The page without a screen: the browser's own layers for one cell and day, as `PlanetWorld`'s constructor builds them,
 * less the renderer (C119). What the tests ask the sim, they ask this too.
 */
import * as THREE from "three";
import { DEFAULT_REGION_OPTIONS, DEFAULT_SCENE_OPTIONS, WORLD_DAY_S, WORLD_EPOCH, createSceneHeight, createTangentPatch, regionBound, villageAt, walkableAt, worldClock, type LifeChange } from "@echo/planet";
import { DRURNSCREE, TILE_M, planetOf } from "../src/index";
import { parcelEnvironmentLayers } from "../../../apps/web/src/game/world/parcelWorld";
import { blockedByHouse } from "../../../apps/web/src/game/world/settlementLayer";
import { buildVillage } from "../../../apps/web/src/game/world/villageGeometry";
import type { LayerContext, WorldFrame, WorldLayer } from "../../../apps/web/src/game/world/PlanetWorld";
import type { ScatterLayer } from "../../../apps/web/src/game/world/scatterLayer";
import type { VillagersLayer } from "../../../apps/web/src/game/world/villagersLayer";

export const CELL = DRURNSCREE, DAY = 12480, clock = worldClock(WORLD_EPOCH);

export async function mountPage({ cell = CELL, day = DAY, hour01 = 0.4 } = {}) {
  const { seed, field, calibration, commons, radiusKm } = planetOf();
  const patch = createTangentPatch(cell, radiusKm), bound = regionBound(cell, 1, radiusKm);
  const heightScaleM = DEFAULT_SCENE_OPTIONS.heightScaleM, resolutionM = DEFAULT_REGION_OPTIONS.resolution;
  const height = createSceneHeight(patch, field, calibration, { heightScaleM, resolution: resolutionM });
  const toLocalM = (x: number, y: number): [number, number] => [x * TILE_M, -y * TILE_M], fromLocalM = (x: number, y: number): [number, number] => [x / TILE_M, -y / TILE_M];
  const heightAtTile = (x: number, y: number) => height(...toLocalM(x, y));
  const frame: WorldFrame = {
    patch, tileM: TILE_M, heightScaleM, resolutionM, heightAtTile, toLocalM, fromLocalM,
    walkableTile: (x, y) => walkableAt(patch, field, calibration.seaLevel, ...toLocalM(x, y), bound),
    toScene: (x, y, lift = 0, out = new THREE.Vector3()) => out.set(x * TILE_M, Math.max(0, heightAtTile(x, y)) + lift, y * TILE_M),
    fromScene: (v) => [v.x / TILE_M, v.z / TILE_M],
  };
  /** The village as a page makes it, when it opens and again when a conversation has changed something (`PlanetWorld.revillage`). */
  const settle = (changes: readonly LifeChange[]) => villageAt(seed, cell, field, calibration, radiusKm, { commons, day, k: 1, heightScaleM, resolutionM, changes })!;
  const village = settle([]);
  const layers = new Map<string, WorldLayer>(), camera = new THREE.PerspectiveCamera();
  /** Where the page's player stands, tiles; and the hour and the day. The tests set all three. */
  const me = { x: village.spawn.x / TILE_M, y: -village.spawn.y / TILE_M }, at = { hour01, day };
  layers.set("sky", { name: "sky", timeOfDay: () => at.hour01, state: () => ({ sun: { y: 1 } }) } as never);
  layers.set("player", { name: "player", position: () => me, seat: () => null } as never);
  const ctx = {
    scene: new THREE.Scene(), camera, renderer: { domElement: { parentElement: null } }, frame, field, calibration, seed, radiusKm,
    region: { cell, k: 1, bound, extentM: bound.radiusM, spawn: village.spawn, spawnTile: fromLocalM(village.spawn.x, village.spawn.y), village },
    layer: (name: string) => layers.get(name),
  } as unknown as LayerContext;
  const now = Date.now;
  Date.now = () => clock.epochMs + (at.day + at.hour01) * WORLD_DAY_S * 1000;
  const env = parcelEnvironmentLayers({ clock });
  const scatter = env.find((l) => l.name === "scatter") as ScatterLayer, people = env.find((l) => l.name === "villagers") as VillagersLayer;
  for (const l of [scatter, people]) layers.set(l.name, l), await l.build(ctx, new AbortController().signal);
  const boxes = buildVillage(frame, village, day).footprints;
  return {
    ctx, frame, village, settle, layers, camera, me, at, scatter, people, bound, height,
    /** Is there a house's wall here? Ground metres. */
    walls: (x: number, y: number, r: number) => boxes.some((f) => blockedByHouse(f, false, x, -y, r)),
    /** Give the clock back. */
    leave: () => void (Date.now = now),
  };
}

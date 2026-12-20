/**
 * The character controller contract (plan §4), and the host the activities depend on.
 *
 * The mover itself lives in @echo/shared (`mover.ts`) since C119: the browser, the room server and the
 * headless village step a body with the same function. Everything it exports is exported from here too, so
 * nothing that imports this file had to change.
 */

import type { ActivityKind, EntitySnapshot } from "@echo/shared";

export {
  MOVER,
  facingFromHeading,
  footprintToLocalM,
  initialMover,
  jumpHeightM,
  localMToTile,
  nextState,
  parcelMovement,
  stepMover,
  tileToLocalM,
  type MoveInput,
  type MoveState,
  type MovementProfile,
  type MoverState,
  type StateCues,
} from "@echo/shared";

// ── the host the activities depend on ───────────────────────────────────────────

/**
 * What an activity controller (flow1Beats, flow5Probes) may ask of whatever is drawing the world.
 * ThreeWorld satisfies it structurally today; PlanetWorld's loop layer satisfies it on the planet.
 * The activities are re-pointed at this interface (W4-1) so they no longer name a renderer.
 */
export interface FlowHost {
  getSelfTile(): { x: number; y: number };
  setSelfActivityState(
    kind: ActivityKind | null,
    opts?: { carrying?: boolean; intensity?: number; owner?: string },
  ): void;
  addEntity(snap: EntitySnapshot): void;
  removeEntity(id: string): void;
  setEntitySprite(id: string, spriteUrl: string): void;
  setEntityDisplayHeight(id: string, px: number): void;
}

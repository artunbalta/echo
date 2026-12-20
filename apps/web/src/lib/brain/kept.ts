/**
 * What the village has kept of somebody in this browser, for the page about them (`/me`): how long it has known them, on how
 * many days, and how well it had guessed them when it was last kept. It is read and nothing is written; nothing of it is sent;
 * and the network is not needed for it, so the page stays light.
 */
import { toldOf, type Kept } from "@echo/brain";

import { landingConsent } from "@/game/world/measure";
import { daysOf } from "./save";
import { BRAIN_DB, openStore } from "./store";

export interface Walked {
  kept: Kept;
  days: number;
}

/** Null for somebody the village has nothing of. */
export async function walked(): Promise<Walked | null> {
  // opening would make an empty record: somebody who has never said yes is left with nothing on this device
  if (landingConsent() !== "accepted" || typeof indexedDB === "undefined") return null;
  if (indexedDB.databases && !(await indexedDB.databases()).some((d) => d.name === BRAIN_DB)) return null;
  const store = await openStore();
  try {
    const point = await store?.point(), kept = point ? toldOf(point.data) : null;
    return kept?.ticks ? { kept, days: daysOf((await store!.sessions()).filter((s) => s.ticks > 0)).length } : null;
  } finally {
    store?.close();
  }
}

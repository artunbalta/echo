import "server-only";

/**
 * What a guest's page shows for their key (DECISIONS C131), read and nothing else: a page opened a hundred
 * times, by anyone or anything, changes nothing.
 */
import { guestOfKey, metBy, nightData, phaseOf, shownTo } from "@/lib/night";
import { nightStore } from "@/lib/nightStore";

import type { DoorView } from "./NightDoor";

export async function viewOf(key: string, now: number = Date.now()): Promise<DoorView> {
  const store = nightStore();
  if (!store) return { kind: "unavailable" };
  const found = await guestOfKey(store, key);
  if (found === "unavailable" || found === "not_found") return { kind: found };
  const { guest, night } = found;
  if (guest.removedAt !== null) return { kind: "removed" };
  const phase = phaseOf(night, now);
  const at = { key, start: night.start, end: night.end, reveal: night.reveal };
  if (phase === "before" || ((phase === "door" || phase === "on") && guest.enteredAt === null)) return { kind: "door", ...at, phase };
  const data = await nightData(store, night.id);
  if (!data) return { kind: "unavailable" };
  if (phase === "shown") return { kind: "shown", shown: shownTo(night, guest.n, data.guests, data.pairs, data.votes, now) };
  return {
    kind: "exit",
    ...at,
    on: phase === "on" || phase === "door",
    track: guest.track,
    met: metBy(night, guest.n, data.guests, data.pairs, data.votes),
    again: guest.again,
    contact: guest.contact ?? "",
    pay: process.env.ECHO_NIGHT_PAY_URL || null,
  };
}

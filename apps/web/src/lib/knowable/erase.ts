/**
 * Erasing the envelopes, in one place (DECISIONS C94, second reading).
 *
 * WHY ONE PLACE. Three pages can erase a person (the mirror, the old `/account`, the demo's end) and
 * each had its own list of keys. Two readings of this code in one night each found one of them leaving
 * the envelopes behind: first the mirror and the demo (the page wrote them back), then `/account`,
 * which cleared five keys, none of them these, and said "not even your echo". A list kept in three
 * places is a list that is wrong in one of them (L5).
 *
 * WHAT IT DOES, in the order that leaves nothing nobody can reach:
 *
 *   1. what this browser added to the village's count (C91) is removed by its id, and only then is the
 *      id let go. If the count cannot be reached the id is KEPT, and this says so (`left`): an id
 *      cleared first would leave rows that nobody could ever ask to have removed. The envelopes'
 *      panel then offers "remove mine" for as long as the id is there.
 *   2. the page's keeper is told (`FORGET_EVENT`), so the record goes from memory and nothing more is
 *      kept on this page; and the keys go from the browser, whether or not a keeper was listening.
 *
 *   3. what the echo learned here from how somebody plays, and the record it learned from (C117): the
 *      point, the ticks, what happened beside them, the sessions (`lib/brain/store.ts`). Whoever holds
 *      it on this page lets go first, and learns nothing more until a reload or a new yes.
 *
 *   4. a place their echo is still keeping in a village room (C104) is given up: the body goes there, and with it the
 *      copy of the point it was played by (C119). And the key this browser's recaps are opened with (`lib/recap.ts`).
 *   5. what Forenod has of that echo under their account, where they let it have some: the last walks it was
 *      sent on and the numbers of how it plays (`lib/atForenod.ts`).
 *
 * The envelopes and the record were only ever in the browser, so none of this waits on the server's own erasure.
 *
 * A DEMO'S END passes `count: false`. A demo runs on someone else's machine and adds nothing to the
 * count (`useEnvelopes`' `countable`), so the only rows under this browser's id are the machine's
 * owner's, and a guest erasing themselves must not take those with them. Nor does a demo sense anybody:
 * what was learned on that machine is its owner's too, and stays.
 */
import { BOOK_KEY } from "./envelopes";
import { FORGET_EVENT } from "./keeper";
import { keyForMemory } from "./habits";
import { peekUserId } from "../identity";
import { purgeFirst } from "../first/store";
import { eraseBrain } from "../brain/store";
import { forgetParcel } from "../heldParcel";
import { ROOM_KEPT_KEY, dropRecapKey } from "../recap";
import { eraseThere } from "../atForenod";

/** This browser's yes to adding to the count, and the id it adds under (`components/world/Envelopes.tsx`). */
export const ADDING_KEY = "echo.calls.crowd";
export const VISITOR_KEY = "echo.calls.visitor";

/** What became of this browser's rows in the count: it had none, they were removed, or they are still there. */
export type CountErased = "none" | "removed" | "left";

/** Take this browser's rows out of the count. The id is let go only once they are gone. */
export async function eraseFromCount(): Promise<CountErased> {
  let visitor: string | null = null;
  try {
    visitor = localStorage.getItem(VISITOR_KEY);
    localStorage.removeItem(ADDING_KEY);
  } catch {
    // a private window: no id was kept, so nothing was added
  }
  if (!visitor) return "none";
  const gone = await fetch("/api/calls", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ visitor }) })
    .then((r) => r.ok)
    .catch(() => false);
  if (!gone) return "left";
  try {
    localStorage.removeItem(VISITOR_KEY);
  } catch {
    // nothing was kept to remove
  }
  return "removed";
}

/** What a room still has of them goes (C119). The room's own code is asked for only where a place is being kept. */
async function giveUp(): Promise<void> {
  dropRecapKey();
  try {
    if (localStorage.getItem(ROOM_KEPT_KEY)) await (await import("../villageRoom")).giveUpPlace();
  } catch {
    // no browser storage, or no room to be told: the keeping there ends by itself
  }
}

/** Erase everything the envelopes keep, and everything the echo learned here: the count's rows first, then the record here and on the page. */
export async function eraseEnvelopes(opts: { count?: boolean } = {}): Promise<CountErased> {
  // at once, and not after the count has answered: the page stops learning before anything else is asked
  const brain = opts.count === false ? null : eraseBrain(), place = opts.count === false ? null : giveUp();
  const there = opts.count === false ? null : eraseThere();
  if (opts.count !== false) {
    purgeFirst();
    forgetParcel();
    try { localStorage.removeItem(keyForMemory(peekUserId())); } catch { /* no browser storage */ }
  }
  const count = opts.count === false ? "none" : await eraseFromCount();
  await brain;
  await place;
  await there;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(FORGET_EVENT));
  try {
    localStorage.removeItem(BOOK_KEY);
  } catch {
    // nothing was kept to remove
  }
  return count;
}

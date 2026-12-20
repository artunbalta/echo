/**
 * Lending a room a copy of what one's echo has learned (DECISIONS C119; section 14 of the owner's instruction), so that it
 * can play in one's place there rather than walk one's own way back.
 *
 * THE ONE TIME ANYTHING OF THE POINT LEAVES THIS DEVICE, and this is the one file that sees to it. Only with the yes to "let
 * my echo take my place" (C103), and only while this page is in a room whose server has the network the point was learned
 * through. `useStandIn` asks; nothing else does.
 *
 * HOW IT GOES. The worker makes the copy (`lib/brain/copy.ts`). The web app is sent its fingerprint and vouches for it in
 * the brief it signs. The copy itself goes from this page to the room and to nobody else (`villageRoom.ts`), and the room
 * wipes it when the keeping is over. Here it is in the page's memory, for as long as the page.
 *
 * HOW FRESH. With less than a minute learned it is nobody in particular, and their own way walked back is more theirs: no
 * copy. After that one at once, and a new one every few minutes while they play on, as long as another minute was learned.
 *
 * ERASED (C95), it goes from the room as well: whoever asks for the record on this device to go asks for this first.
 *
 * HOW THEY WRITE goes with it (C129), and is six numbers of it. When the yes to that is taken back, the copy there is goes at
 * once, from wherever it was lent to, also from a room where the echo keeps their place; the next one is made without them.
 */
import { brain } from "./brain/client";
import type { Made } from "./brain/copy";
import { holdsBrain } from "./brain/store";
import { onWriting, writing } from "./brain/writing";
import { dropRecapKey } from "./recap";
import { takeBack } from "./villageRoom";

/** Ticks learned from before there is a copy, and between one and the next: a minute. */
const ENOUGH = 600;
/** And no sooner than this after the last, ms. */
const EVERY_MS = 3 * 60_000;

/** Whether there is enough of them to make one from. */
export const enough = (report: typeof brain.report = brain.report): boolean => !!report && report.ticks >= ENOUGH;

/** A copy and its fingerprint (SHA-256, hex), which is all of it that the web app is sent. */
export interface Lending extends Made {
  sha256: string;
}

let now: Lending | null = null;
let at = 0;
let making: Promise<boolean> | null = null;

/** The copy there is to lend, or null. */
export const lending = (): Lending | null => now;

const sha256 = async (text: string): Promise<string> => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");

/** Make a copy for one of these networks if it is time for one. Whether there is a new one to be vouched for. */
export function renew(nets: readonly string[], from: Pick<typeof brain, "report" | "copy"> = brain, when = Date.now()): Promise<boolean> {
  const { report } = from;
  if (making || !report || !enough(report) || !nets.includes(report.net.version)) return Promise.resolve(false);
  if (now && now.net === report.net.version && (when - at < EVERY_MS || report.ticks - now.ticks < ENOUGH)) return Promise.resolve(false);
  return (making = make(from, when).finally(() => {
    making = null;
  }));
}
async function make(from: Pick<typeof brain, "copy">, when: number): Promise<boolean> {
  const since = erased;
  const made = await from.copy();
  if (!made) return false;
  const next = { ...made, sha256: await sha256(made.text) };
  // Erased, or a no said, while it was being made: there is nobody to lend.
  if (since !== erased) return false;
  now = next;
  at = when;
  return true;
}

let erased = 0;
/** What there was to lend is so no longer: one that is being made is not used either, and the next is made afresh. */
function stale(): void {
  erased++;
  now = null;
}
/** There is no copy here any more, nor what opens the moments a room told of one: after a no. */
export function dropLending(): void {
  stale();
  dropRecapKey();
}
let pens = writing() === true;
onWriting(() => {
  const had = pens;
  pens = writing() === true;
  if (!had || pens) return;
  stale();
  void takeBack();
});
// Erased here: nothing of it stays, in this page or in a room.
holdsBrain(async () => {
  dropLending();
  await takeBack();
});

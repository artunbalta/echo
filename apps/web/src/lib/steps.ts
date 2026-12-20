/**
 * How far people come (DECISIONS C92): the steps of the way in, and the one line that counts a page
 * reaching one.
 *
 * WHY. Nothing measured landing → walking in → being watched → opening the envelopes → a friend's
 * link. The only funnel in the code was the old /play's, kept in localStorage and sent nowhere. Without
 * these numbers the first question anyone asks ("how many who arrive open an envelope, and how many of
 * those bring a friend?") has no answer.
 *
 * WHAT IS COUNTED. A number per day per step, and nothing else: no id, nothing kept in the browser,
 * nothing that says who. A page counts each step once (the set below lives as long as the page), so
 * the numbers are page loads that got that far. A reload counts again; that is the price of keeping
 * nothing.
 *
 * AND BY WHICH LINK (C115). A link can carry a tag (`?ref=x`, `lib/ref.ts`), and a step reached by someone
 * who followed it adds one to that tag's number as well. A tag names a link, not a person.
 *
 * It fails silently by design: a count that could break the page it counts is worse than no count.
 */

import { visitRef } from "./ref";

export const STEPS = [
  // The four a launch is read by (C115): the game was begun with Play, its fourth choice made
  // (`ferry_finished`), the village drawn, an email left (`joined`).
  "play", "village_ready",
  "village_failed", // a look that could not open: no WebGL 2, a failed build, a page that died loading
  "ferry_arrived", "ferry_chose", "ferry_finished", "ferry_revealed",
  "ferry_duel", "ferry_compared", "ferry_met", "ferry_returned","duel_arrived","duel_finished",
  "landing", // the landing was opened
  "joined", // an email was left for the waitlist (C97), from any form on the site
  "walk_in", // the way into the village was pressed: since C97, a short look
  "gated", // a look reached its end and was shown the waitlist (C97)
  "arrived", // the open world was mounted; `village_ready` is when there is something to see
  "watched", // said yes to the echo watching
  "declined", // said no
  "met", // a first moment was seen and settled
  "opened", // envelopes were opened with at least one inside
  "worded", // the six lines were given
  "linked", // a friend's link was made
  "guess_opened", // a friend's link was opened
  "guessed", // the friend answered them all
  "guess_walk_in", // the friend chose to walk in
  "bench", // the evidence was opened
  // The audit tool was opened. Running it is deliberately NOT a step: its promise is that nothing
  // leaves the page once a panel is in it, and a count sent then would be a request, however empty.
  "audit",
] as const;

export type Step = (typeof STEPS)[number];

export const isStep = (x: unknown): x is Step => typeof x === "string" && (STEPS as readonly string[]).includes(x);

const counted = new Set<Step>();

/** The launch's four, in the order a visitor meets them. What the owner's funnel shows. */
export const FUNNEL = ["play", "ferry_finished", "village_ready", "joined"] as const satisfies readonly Step[];

/** Count this page as having reached a step. Once a page; never throws; nothing is kept of who. */
export function step(name: Step): void {
  if (typeof window === "undefined" || counted.has(name)) return;
  counted.add(name);
  try {
    const ref = visitRef();
    void fetch("/api/steps", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(ref ? { step: name, ref } : { step: name }), keepalive: true }).catch(() => undefined);
  } catch {
    // not counted
  }
}

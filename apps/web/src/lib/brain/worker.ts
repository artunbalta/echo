/**
 * The worker: `Mind` with a page to talk to. Nothing is decided here (see `mind.ts`); the page stays at sixty frames a
 * second because none of it happens there.
 */
import { Mind, type FromMind, type ToMind } from "./mind";
import { openStore } from "./store";
import { loadSkill, loadWeights } from "./weights";

const page = self as unknown as {
  postMessage(m: FromMind, transfer: Transferable[]): void;
  onmessage: ((e: MessageEvent<ToMind>) => void) | null;
};

const mind = new Mind({
  // also the one their point was learned through: a line that drops is no reason to put the point under another (weights.ts)
  weights: (net) => loadWeights(undefined, net),
  skill: loadSkill,
  store: openStore,
  post: (m, transfer = []) => page.postMessage(m, transfer),
  later: (fn, ms = 0) => void setTimeout(fn, ms),
});
page.onmessage = (e) => mind.hear(e.data);

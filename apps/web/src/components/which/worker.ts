/// <reference lib="webworker" />
/**
 * Where the two walks are walked, and where the village of an opened test is built again (`lib/which/walk.ts`). It reads
 * the point this browser keeps and writes nothing; what it makes goes to the page that asked and nowhere else.
 */
import { Copy, Live } from "@echo/brain";

import { fits } from "@/lib/brain/across";
import { openStore } from "@/lib/brain/store";
import { loadSkill, loadWeights } from "@/lib/brain/weights";
import { pack } from "@/lib/which/link";
import { again, instead, make, type Who } from "@/lib/which/walk";
import { chartOf } from "../street/chart";
import type { FromWhich, ToWhich } from "./say";

const say = (m: FromWhich) => self.postMessage(m);

const chance = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;

/** The echo of whoever's browser this is, and the invented one every network brings along. Null where nobody is known. */
async function echoes(): Promise<{ me: Who; invented: Who | null } | null> {
  const store = await openStore(), kept = await store?.point();
  store?.close();
  if (!kept) return null;
  // the network their point was learned through, which need not be the newest (across.ts)
  const [weights, any] = await Promise.all([loadWeights(3, kept.net).catch(() => loadWeights(3)), loadSkill()]), live = new Live({ weights, skill: fits(any, weights.version), saved: kept.data }), { net, point } = live, own = live.player.skill;
  // as they are after so long away, which is how their echo would set out now
  point.leave(Math.max(0, (Date.now() - kept.at) / 1000));
  const other = weights.other && new Copy(weights.other, net);
  return { me: { net, skill: own, lean: (z) => (point.ask(z), point.lean()) }, invented: other ? { net, skill: own, lean: (z) => other.lean(z) } : null };
}

async function made(m: Extract<ToWhich, { kind: "make" | "instead" }>): Promise<void> {
  const who = await echoes();
  if (!who) return say({ kind: "failed", why: "nobody" });
  if (m.kind === "make" && !who.invented) return say({ kind: "failed", why: "this network brings nobody along" });
  const which = m.kind === "make" ? make(who.me, who.invented!, m.name, chance) : instead(m.which, who.me, m.name, chance);
  say(which ? { kind: "made", text: pack(which) } : { kind: "failed", why: "same" });
}

self.onmessage = ({ data: m }: MessageEvent<ToWhich>) => {
  const fail = (e: unknown) => say({ kind: "failed", why: String(e).slice(0, 200) });
  if (m.kind !== "show") return void made(m).catch(fail);
  try {
    const { village, people } = again(m.which);
    say({ kind: "shown", chart: chartOf(village, 70), people });
  } catch (e) {
    fail(e);
  }
};

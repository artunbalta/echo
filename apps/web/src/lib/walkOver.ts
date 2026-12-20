/**
 * The room says that a keeping is over (C105), and it may be one that an agent of theirs had sent out (DECISIONS C125). The page
 * that sent it is told by the room itself; this is for when that page is shut.
 *
 * WHOSE WALK IT WAS is found by the fingerprint that page left with it (`walk.ts`): Forenod, which runs in this same app, keeps
 * nobody's name in the village, and is not told it here either. What it gets is what the settings page shows and the agent may
 * ask for: the moments and the story in words, for as long as their person leaves the switch on.
 *
 * Nothing waits on it: a room's report is kept whatever comes of this.
 */
import type { AwayReport } from "@echo/shared";

import { ENGLISH, seenOf } from "./walkWords";

const MOST_MS = 2500;

export async function walkOver(r: Pick<AwayReport, "sub" | "room" | "until" | "log" | "recap">): Promise<void> {
  // With no database of its own, and asked nothing since this process began, there is no agent that could have sent anybody.
  if (!process.env.DATABASE_URL && !(globalThis as { __forenod?: unknown }).__forenod) return;
  const tell = async () => {
    const { ctx, walks } = await import("@forenod/api");
    await walks.fromVillage(await ctx(), { subject: r.sub, room: r.room, ended: r.until }, seenOf(ENGLISH, r.log, r.recap));
  };
  await Promise.race([tell().catch(() => {}), new Promise<void>((ok) => setTimeout(ok, MOST_MS))]);
}

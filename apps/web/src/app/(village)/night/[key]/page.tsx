/**
 * A guest's own page for a night (DECISIONS C131): `/night/<key>`, the link the host sent them.
 *
 * Opening it changes nothing, however often and by whatever opens it (a messaging app's preview included):
 * it only reads (`view.ts`). Before the night, the night in a few lines, the door's sentence and "Come in"
 * (whose POST is the only way to a ticket). After it, or after leaving early, the people they met and the
 * night's questions. At noon the next day, the yeses that were mutual.
 */
import type { Metadata } from "next";

import NightDoor from "./NightDoor";
import { viewOf } from "./view";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "ECHO", robots: { index: false, follow: false } };

export default async function NightPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return <NightDoor view={await viewOf(key)} />;
}

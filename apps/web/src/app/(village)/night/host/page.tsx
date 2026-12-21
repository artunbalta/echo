/**
 * The host's page for nights (DECISIONS C131): `/night/host`. Moderators only; the page asks the route, which
 * checks. Never shows who said yes or no to whom.
 */
import type { Metadata } from "next";

import NightHost from "./NightHost";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "ECHO", robots: { index: false, follow: false } };

export default function NightHostPage() {
  return <NightHost />;
}

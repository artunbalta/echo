/**
 * The walk it learned from (C117): the record in somebody's own browser, drawn for them, and theirs to save as a file.
 * The live page in the village leads here. Nothing is on it for anybody who has not said yes.
 */
import type { Metadata } from "next";

import Replay from "@/components/replay/Replay";

const title = "The walk it learned from · Forenod";
const description = "Your own walk, drawn from above, with what your echo expected at each moment.";
export const metadata: Metadata = { title, description, robots: { index: false, follow: false }, openGraph: { title, description, type: "website", siteName: "Forenod" } };

export default function WalkPage() {
  return <Replay />;
}

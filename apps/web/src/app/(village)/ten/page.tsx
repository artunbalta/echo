/**
 * Ten friends, two days (C127): where the first people this is ever measured on sit down, on the owner's own computer.
 * Nothing leads here from the site; the start page and the plan of the analysis do (docs/paper/ANALYSIS-PLAN.md).
 */
import type { Metadata } from "next";

import Ten from "@/components/ten/Ten";

const title = "Ten friends, two days · Forenod";
const description = "Does it know a person? Ten friends, twenty minutes on each of two days, and a count that was written down before.";
export const metadata: Metadata = { title, description, robots: { index: false, follow: false }, openGraph: { title, description, type: "website", siteName: "Forenod" } };

export default function TenPage() {
  return <Ten />;
}

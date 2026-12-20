import type { Metadata } from "next";
import PairTest from "./PairTest";

export const metadata: Metadata = {
  title: "Friends · ECHO playtest",
  description: "A short playtest for two adult friends on one phone.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function Page() {
  return <PairTest />;
}

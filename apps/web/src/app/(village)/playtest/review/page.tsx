import type { Metadata } from "next";
import StudyReview from "./StudyReview";

export const metadata: Metadata = {
  title: "Study review · ECHO research",
  description: "A local review of voluntary Village letters exports.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function Page() {
  return <StudyReview />;
}

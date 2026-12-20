import type { Metadata } from "next";
import BlindStudy from "./BlindStudy";

export const metadata: Metadata = {
  title: "Village letters · ECHO research",
  description: "A voluntary study for adults. Reply to 24 short letters in one sitting.",
  openGraph: {
    title: "Village letters · ECHO",
    description: "A voluntary study for adults. Reply to 24 short letters.",
  },
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function Page() {
  return <BlindStudy />;
}

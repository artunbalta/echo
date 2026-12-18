import type { Metadata } from "next";
import FriendDuel from "@/components/first/FriendDuel";

export const metadata: Metadata = {
  title: "Who knows me better? · ECHO",
  description:
    "Three decisions on the way to the last ferry. Predict what your friend will choose and send your sealed guesses back.",
  openGraph: {
    type: "website",
    title: "Do you know me better than my Echo?",
    description: "The Last Ferry · Three choices, one sealed letter.",
    images: [{ url: "/social/echo.png", alt: "ECHO" }],
  },
  robots: { index: false },
  referrer: "no-referrer",
};

export default function DuelPage() {
  return <FriendDuel />;
}

/**
 * "Which one is you?": two echoes, and a friend who says which is whose. The test travels in the link, after the #; the
 * live page in the village leads here.
 */
import type { Metadata } from "next";

import Which from "@/components/which/Which";

/** In the voice of whoever sends it: this is what a friend reads in a message before they open it. */
export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const tr = (await searchParams).lang === "tr";
  const title = tr ? "Hangisi benim?" : "Which one is me?";
  const description = tr
    ? "İki yankı aynı köyde aynı kırk saniyeyi yürüyor. Biri yürümeyi benden öğrendi. Bul bakalım."
    : "Two echoes walk the same forty seconds in one village. One of them learned to walk from me. Find it.";
  return { title, description, robots: { index: false, follow: false }, openGraph: { title, description, type: "website", siteName: "Forenod" }, twitter: { card: "summary_large_image", title, description } };
}

export default function WhichPage() {
  return <Which />;
}

import { TwoWalks, card, size } from "@/server/card";

export { size };
export const contentType = "image/png";
export const alt = "Two echoes in one village, the same forty seconds, seen from above. Which one is me?";
export const dynamic = "force-dynamic";
export default async function Picture() {
  return card({ title: ["Which one", "is me?"], ask: "One of them learned from me.", art: await TwoWalks(), big: 112, wide: 560 });
}

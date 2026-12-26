/**
 * A game of "Who's human?" (DECISIONS C140) at the address its link is: `/human/<code>`. With a ticket for it, the game;
 * without one, the door, where a friend types a name and nothing else. Opening the link changes nothing, whatever opens
 * it: the ticket comes from the door's POST.
 */
import { PARCEL_REGION_K } from "@echo/planet";
import { normalizeRoomCode } from "@echo/shared";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import HumanDoor from "@/components/human/HumanDoor";
import HumanGame from "@/components/world/HumanGame";
import { HUMAN_COOKIE, humanPath, ticketFor } from "@/lib/human";
import { planet } from "@/lib/planet";
import { here } from "@/server/lang";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  const title = t("Who’s human? Come in.", "Kim insan? İçeri gel."), description = t("Everyone in the village looks alike. Some are your friends. A computer moves the rest.", "Köyde herkes birbirine benziyor. Bir kısmı arkadaşın. Gerisini bilgisayar yürütüyor.");
  const images = [{ url: "/social/human.jpg", width: 1200, height: 630, alt: "A village square with a dozen people about in it, all alike." }];
  return { title, description, robots: { index: false, follow: false }, openGraph: { title, description, type: "website", siteName: "Forenod", images }, twitter: { card: "summary_large_image", title, description, images } };
}

export default async function HumanPage({ params }: { params: Promise<{ code: string }> }) {
  const raw = decodeURIComponent((await params).code), code = normalizeRoomCode(raw);
  if (!code) redirect("/human");
  if (code !== raw) redirect(humanPath(code));
  const token = (await cookies()).get(HUMAN_COOKIE)?.value, ticket = ticketFor(token, code, Date.now());
  if (!ticket) return <HumanDoor code={code} lang={(await here()).lang} />;
  const { world, calibration, commons } = planet();
  return (
    <main data-village className="relative h-[100dvh] w-screen overflow-hidden bg-white">
      <HumanGame
        code={code}
        ticket={token!}
        host={ticket.host}
        cell={ticket.cell}
        k={PARCEL_REGION_K}
        seed={world.seed}
        seaLevel={calibration.seaLevel}
        peakElevation={calibration.peakElevation}
        radiusKm={world.radiusKm}
        commons={commons.cells}
      />
    </main>
  );
}

/**
 * Walk into your parcel (build order step 10), and the one address the demo has (task A3).
 *
 * Section 9 requires that a new owner can walk in immediately: a waitlist that assigns land and
 * shows nothing walkable spends the user's only visit and gets nothing back. The scene is built in
 * the browser from the same terrain module the globe used, so this is not a picture of the parcel,
 * it is the parcel.
 *
 * THIS ROUTE IS ALSO THE DEMO NOW. There is no /demo world any more, only /demo the redirect: the
 * demo is this page with `?stations=slice` on the demo cell, which is why the parameter is read
 * here on the server rather than sniffed in the browser. What the parameter may and may not do,
 * and why it is a parameter at all, is written once in lib/stationSet.ts.
 *
 * The refusal is logged and never shown. A parcel that was asked for stations it cannot have looks
 * exactly like a parcel nobody asked anything of, which is correct for the world and useless for
 * the person who typed it, so the reason goes to the server log where whoever is running the thing
 * will find it.
 *
 * IT IS 100dvh AND NOT 100vh (DECISIONS C23), and on a phone that was the difference between a
 * playable route and a dead one. On iOS Safari 100vh is the LARGE viewport, the one with the bars
 * hidden, and globals.css locks this page's overflow — so the bars never retract, 180 px of an
 * iPhone's box are permanently off screen, and everything anchored to the bottom is under the tab
 * bar. That included both of the consent card's buttons, which is the FIRST thing this route asks
 * and the gate everything else waits behind: a person could reach their parcel and never get past
 * the question. The landing hero (app/page.tsx) already had this right; this route was the outlier.
 *
 * THE WAY BACK TO THE PLANET is the HUD's now (components/world/WorldHud.tsx, C68), beside the map and
 * the menu, where it cannot be covered by anything the HUD does not also own.
 *
 * `k` is passed rather than left to the host. It moves no ground today, because PlanetWorld's own
 * default is already 1, and that is the reason to name it: a route that leans on a host default
 * for the size of the world it builds is a route that silently builds a different world the day
 * the default moves, and the demo would have kept its ring while this parcel lost six neighbours.
 *
 * A VISITOR WITHOUT A TURN IS GIVEN A LOOK (DECISIONS C97). The village opens in turns, so this route
 * asks the one place that knows (`lib/previewPass.ts`) whether this arrival walks the village or looks
 * at it for a short while (`lib/preview.ts`) and is then shown the waitlist. It is decided here, on the server, from the
 * deployment's settings and the arrival's cookie, and handed down as one prop. A development server
 * can be asked for a look with `?look=1`, which is how a browser test sees one.
 */
import { PARCEL_REGION_K } from "@echo/planet";
import type { Metadata } from "next";
import { cookies } from "next/headers";

import ParcelVisit from "@/components/planet/ParcelVisit";
import { shortId } from "@/lib/heldParcel";
import { isParcel } from "@/lib/parcelGlobe";
import type { NightProp } from "@/components/world/NightPanel";
import { NIGHT_COOKIE, nightOfCookie } from "@/lib/night";
import { planet } from "@/lib/planet";
import { PASS_COOKIE, isPreview } from "@/lib/previewPass";
import { OPEN_VILLAGE } from "@/lib/openVillage";
import { STATIONS_PARAM, stationSetFor } from "@/lib/stationSet";

export const dynamic = "force-dynamic";

const VILLAGE_SAYS = "A living village by the sea, in your browser. Nobody asks you anything: a small network learns how you move, look, stop and talk. Then let it play as you.";
const VILLAGE_CARD = { url: "/social/village.jpg", width: 1200, height: 630, alt: "Somebody walks from the jetty into a village by the sea. Walk in. It learns you." };

/**
 * A parcel's link shows that parcel (C115): the planet with the one spot on it, drawn by `card.png` beside
 * this file. It says a place and nothing about anyone. An address that is no parcel keeps the site's own.
 */
export async function generateMetadata({ params }: { params: Promise<{ cell: string }> }): Promise<Metadata> {
  const { cell } = await params;
  if (!isParcel(cell)) return {};
  // the village itself is where this site begins: it is shared in the site's own words, with its own picture
  if (cell === OPEN_VILLAGE)
    return {
      title: "Walk in. It learns you. · Forenod",
      description: VILLAGE_SAYS,
      alternates: { canonical: `/parcel/${cell}` },
      openGraph: { title: "Walk in. It learns you.", description: VILLAGE_SAYS, type: "website", url: `/parcel/${cell}`, siteName: "Forenod", images: [VILLAGE_CARD] },
      twitter: { card: "summary_large_image", title: "Walk in. It learns you.", description: VILLAGE_SAYS, images: [VILLAGE_CARD] },
    };
  const title = `Parcel ${shortId(cell)} · ECHO`;
  const description = "One place on a small planet. Walk on it in your browser.";
  const images = [{ url: `/parcel/${cell}/card.png`, width: 1200, height: 630, alt: `A small planet with parcel ${shortId(cell)} marked on it.` }];
  return {
    title,
    description,
    alternates: { canonical: `/parcel/${cell}` },
    openGraph: { title, description, type: "website", url: `/parcel/${cell}`, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function ParcelPage({
  params,
  searchParams,
}: {
  params: Promise<{ cell: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { cell } = await params;
  const { world, calibration, commons } = planet();

  const query = await searchParams;
  const { set, refused } = stationSetFor(cell, query[STATIONS_PARAM]);
  if (refused) console.warn(`[parcel] ${refused}`);

  // A night's guest (C131), come in through its door to its own copy: invited, so never given a look.
  const night: NightProp | null = nightOfCookie((await cookies()).get(NIGHT_COOKIE)?.value, cell, query.room, Date.now());
  const look = !night && (isPreview((await cookies()).get(PASS_COOKIE)?.value) || (process.env.NODE_ENV !== "production" && query.look === "1"));

  return (
    <main data-village className="relative h-[100dvh] w-screen overflow-hidden bg-white">
      <ParcelVisit
        look={look}
        night={night}
        cell={cell}
        k={PARCEL_REGION_K}
        stations={set}
        seed={world.seed}
        seaLevel={calibration.seaLevel}
        peakElevation={calibration.peakElevation}
        radiusKm={world.radiusKm}
        commons={commons.cells}
      />
    </main>
  );
}

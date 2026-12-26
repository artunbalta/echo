"use client";

/**
 * What stands where the village will be while it is on its way: the village, as one arrives in it, in black and white.
 * The real one comes out of it in colour and in the same place, because the world's lens is fixed by its height: one
 * picture cut at its sides is what any window will show. Nobody is in it, since whoever comes has a body of their own.
 *
 * Only the village everybody is sent to has a picture; another parcel is white while it loads, and so is what could not
 * be opened. It is taken by `scripts/doorPicture.mjs`, from the village itself.
 */
import { useParams } from "next/navigation";

import { useLang } from "@/lib/lang";
import { OPEN_VILLAGE } from "@/lib/openVillage";

const WIDE = "/assets/door-wide-7aa4392efc1e.webp";
const TALL = "/assets/door-tall-f2079e4a3901.webp";
/** It goes over this long once the world stands there, milliseconds (the class below says the same). */
export const LEAVES_MS = 700;

export default function VillageLoad({ error, leaving = false }: { error?: string; leaving?: boolean }) {
  const tr = useLang() === "tr", params = useParams<{ cell?: string; code?: string }>();
  // a game (C140) is in that village too, at an address that names the game
  const seen = !error && (params?.cell === OPEN_VILLAGE || !!params?.code);
  const name = (
    <a href="/" className="text-4xl font-bold tracking-[-.075em]">
      Forenod
    </a>
  );
  const words = error ?? (tr ? "Köy yükleniyor…" : "Loading the village…");
  const over = leaving ? " pointer-events-none opacity-0 transition-opacity duration-700 motion-reduce:transition-none" : "";
  if (seen)
    return (
      <div data-village-loading className={`absolute inset-0 z-[100] bg-white text-black${over}`}>
        <picture>
          <source media="(max-aspect-ratio: 1/1)" srcSet={TALL} />
          <img src={WIDE} alt="" decoding="sync" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
        </picture>
        <div
          role="status"
          className="absolute inset-x-0 bottom-0 flex items-baseline justify-between gap-6 border-t border-black bg-white px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          {name}
          <p className="text-[17px] tracking-tight">{words}</p>
        </div>
      </div>
    );
  return (
    <div data-village-loading className={`absolute inset-0 z-[100] grid place-items-center bg-white text-black${over}`}>
      <div className="w-[88vw] max-w-xl text-center" role={error ? "alert" : "status"}>
        {name}
        <p className="mt-5 text-[17px] tracking-tight">{words}</p>
        {error && (
          <a href="/games" className="mt-6 inline-block bg-black px-6 py-3 text-white">
            {tr ? "Bir oyun oyna" : "Play a game"}
          </a>
        )}
      </div>
    </div>
  );
}

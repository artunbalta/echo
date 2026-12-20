"use client";

/**
 * "Another game" (C134): a slim tab at the left edge of the open world, for whoever is tired of it for a minute. It opens
 * the twenty small games; each is played on a page of its own, and comes back here after. The world stays where somebody
 * is learned best: a game teaches the same point, one answer at a time, and only with the same yes.
 *
 * Black ink on white, as the site is, whatever the world is painted in around it.
 */
import { useEffect, useState } from "react";

import { GAMES, IDS } from "@/components/games/rules";
import { useLang } from "@/lib/lang";

const FACE = '"Helvetica Neue", Helvetica, Arial, sans-serif';

export default function GamesRail() {
  const lang = useLang(), tr = lang === "tr" ? 1 : 0;
  const [open, setOpen] = useState(false);
  const [back, setBack] = useState("");
  useEffect(() => {
    if (!open) return;
    setBack(encodeURIComponent(window.location.pathname + window.location.search));
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);
  return (
    <div data-games-rail className={`pointer-events-none absolute left-0 top-1/2 flex -translate-y-1/2 items-center ${open ? "z-[45]" : "z-20"}`} style={{ fontFamily: FACE, letterSpacing: "-0.01em" }}>
      {open ? (
        // marked as a card of the HUD's: the world's other card steps aside while this one is open
        <nav data-hud-card aria-label={tr ? "Oyunlar" : "Games"} className="pointer-events-auto max-h-[72vh] w-[min(240px,62vw)] overflow-y-auto border border-l-0 border-black bg-white text-black">
          {IDS.map((id) => (
            <a key={id} href={`/games/${id}?back=${back}`} className="block border-b border-black px-4 py-[9px] text-[15px] leading-tight text-black no-underline hover:bg-black hover:text-white md:py-[6px] md:text-[14px]">
              {GAMES[id].name[tr]}
            </a>
          ))}
          <a href={`/games?back=${back}`} className="block px-4 py-[10px] text-[14px] text-black underline underline-offset-4 hover:no-underline md:py-[7px]">
            {tr ? "Yirmisi bir arada" : "All twenty"}
          </a>
        </nav>
      ) : null}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="pointer-events-auto border border-r-0 border-black bg-white px-[9px] py-4 text-[14px] font-medium text-black hover:bg-black hover:text-white"
        style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
      >
        {tr ? "Başka bir oyun" : "Another game"}
      </button>
    </div>
  );
}

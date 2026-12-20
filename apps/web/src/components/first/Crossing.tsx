"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { OPEN_VILLAGE_PATH } from "@/lib/openVillage";
import type { Picks } from "@/lib/first/story";
import { crossingReading } from "@/lib/first/reading";
import type { Voyage } from "@/lib/first/voyage";
import { useLang } from "@/lib/lang";
import { visitRef } from "@/lib/ref";

// The crossing survives client navigation to the village and back only.
// No player answers in the URL, browser history state, or village save.
type Transfer = { round: Voyage | null; friend?: Picks; transfer: (round: Voyage | null, friend?: Picks) => void };
const Crossing = createContext<Transfer>({ round: null, transfer: () => {} });
export const useCrossing = () => useContext(Crossing);

export function CrossingProvider({ children }: { children: ReactNode }) {
  const [handoff, set] = useState<{ round: Voyage | null; friend?: Picks }>({ round: null });
  const { round, friend } = handoff;
  const transfer = useMemo(
    () => (round: Voyage | null, picks?: Picks) => set({ round, friend: round ? picks : undefined }),
    [],
  );
  const path = usePathname();
  // The tag on the link they came by (C115) is read on whichever page they land on, before they leave it.
  useEffect(() => void visitRef(), []);
  useEffect(() => {
    if (!round) return;
    const clear = () => transfer(null);
    if (path !== "/echo/first" && path !== OPEN_VILLAGE_PATH) return clear();
    const erasedInAnotherTab = (event: StorageEvent) => {
      if (event.key === null || (event.key === "echo.first.ferry.1" && event.newValue === null)) clear();
    };
    window.addEventListener("echo:first-erased", clear);
    window.addEventListener("storage", erasedInAnotherTab);
    return () => {
      window.removeEventListener("echo:first-erased", clear);
      window.removeEventListener("storage", erasedInAnotherTab);
    };
  }, [round, path, transfer]);
  const value = useMemo(() => ({ round, transfer, friend }), [round, friend, transfer]);
  return <Crossing.Provider value={value}>{children}</Crossing.Provider>;
}

export function LetterLink({ className }: { className: string }) {
  const { round } = useCrossing();
  const tr = useLang() === "tr";
  if (!round) return null;
  const reading = crossingReading(round, tr ? "tr" : "en");
  return (
    <Link prefetch={false} className={className} href="/echo/first#letters" data-letters>
      {reading ? (tr ? "Tahminler" : "Guesses") + " · " + reading.hits + "/3" : tr ? "Zarflarım" : "My letters"}
    </Link>
  );
}

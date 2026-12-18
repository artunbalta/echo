"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { OPEN_VILLAGE_PATH } from "@/lib/openVillage";
import type { Voyage } from "@/lib/first/voyage";
import { useLang } from "@/lib/lang";

// The crossing survives client navigation to the village and back only.
// No player answers in the URL, browser history state, or village save.
type Transfer = { round: Voyage | null; transfer: (round: Voyage | null) => void };
const Crossing = createContext<Transfer>({ round: null, transfer: () => {} });
export const useCrossing = () => useContext(Crossing);

export function CrossingProvider({ children }: { children: ReactNode }) {
  const [round, transfer] = useState<Voyage | null>(null);
  const path = usePathname();
  useEffect(() => {
    if (!round) return;
    const clear = () => transfer(null);
    if (path !== "/first" && path !== OPEN_VILLAGE_PATH) return clear();
    const erasedInAnotherTab = (event: StorageEvent) => {
      if (event.key === null || (event.key === "echo.first.ferry.1" && event.newValue === null)) clear();
    };
    window.addEventListener("echo:first-erased", clear);
    window.addEventListener("storage", erasedInAnotherTab);
    return () => {
      window.removeEventListener("echo:first-erased", clear);
      window.removeEventListener("storage", erasedInAnotherTab);
    };
  }, [round, path]);
  const value = useMemo(() => ({ round, transfer }), [round]);
  return <Crossing.Provider value={value}>{children}</Crossing.Provider>;
}

export function LetterLink({ className }: { className: string }) {
  const { round } = useCrossing();
  const tr = useLang() === "tr";
  if (!round) return null;
  return (
    <Link prefetch={false} className={className} href="/first#letters" data-letters>
      {tr ? "Zarflarım" : "My letters"}
    </Link>
  );
}

"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { OPEN_VILLAGE_PATH } from "@/lib/openVillage";
import type { Picks } from "@/lib/first/story";
import { crossingReading } from "@/lib/first/reading";
import type { Voyage } from "@/lib/first/voyage";
import { useLang } from "@/lib/lang";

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
    <Link prefetch={false} className={className} href="/first#letters" data-letters>
      {reading ? (tr ? "Tahminler" : "Guesses") + " · " + reading.hits + "/3" : tr ? "Zarflarım" : "My letters"}
    </Link>
  );
}

// Show once on arrival. Moving off or dismissing leaves the permanent
// Guesses button in place. Never put the note over a first-visit prompt.
export function ArrivalNote({ hidden, preview }: { hidden: boolean; preview: boolean }) {
  const { round, friend } = useCrossing();
  const tr = useLang() === "tr";
  const [closed, dismiss] = useState(false);
  const active = !!round && !round.opened && !hidden && !closed;
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => dismiss(true), 14500);
    const move = (e: KeyboardEvent) => {
      if (
        ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Escape"].includes(
          e.code,
        )
      )
        dismiss(true);
    };
    const outside = (e: PointerEvent) => {
      if (e.target instanceof Element && !e.target.closest("[data-arrival]")) dismiss(true);
    };
    window.addEventListener("keydown", move);
    window.addEventListener("pointerdown", outside);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", move);
      window.removeEventListener("pointerdown", outside);
    };
  }, [active]);
  if (!round || !active) return null;
  const reading = crossingReading(round, tr ? "tr" : "en");
  if (!reading) return null;
  return (
    <aside
      data-arrival
      className={`hud-in pointer-events-auto relative mt-1 w-[min(305px,calc(100vw-2rem))] bg-white px-4 pt-3 text-black [@media(max-height:450px)]:hidden ${preview ? "max-sm:mt-14" : ""}`}
    >
      <h2
        className="pr-7 text-[22px] leading-tight tracking-tight"
        style={{ fontFamily: '"Times New Roman",serif' }}
      >
        {reading.score}
      </h2>
      <p data-score-basis className="mt-2 text-[14px] leading-snug">{reading.summary}</p>
      <button
        type="button"
        data-arrival-close
        aria-label={tr ? "Kapat" : "Dismiss"}
        onClick={() => dismiss(true)}
        className="absolute right-0 top-0 h-11 w-11 text-xl"
      >
        ×
      </button>
      <p className="mt-1.5 text-[14px] leading-snug">{reading.note}</p>
      <Link
        href="/first#challenge"
        prefetch={false}
        data-arrival-compare
        className="inline-flex min-h-11 items-center gap-2 text-[14px] font-medium underline underline-offset-4"
      >
        {friend
          ? tr
            ? "Sonuçları karşılaştır"
            : "Compare scores"
          : tr
            ? "Arkadaşın daha iyi bilir mi?"
            : "Can a friend beat Echo?"}
        <span aria-hidden="true">→</span>
      </Link>
      <Link
        href="/first#ticket"
        prefetch={false}
        data-arrival-ticket
        className="block pb-3 text-[13px] underline underline-offset-4"
      >
        {tr ? "Yarınki bilet" : "Tomorrow’s ticket"}
      </Link>
    </aside>
  );
}

"use client";

/**
 * "Let it play" (C119), in the world: the body given to one's echo, and had back.
 *
 * ONE PRESS EACH WAY, and every way to press it comes here: `O`, the button beside the corner, the line in the menu,
 * the button on the page behind the corner. To have it back none of them is needed: a key that walks, the stick, or a
 * drag of the eye does it in that frame, inside the body itself (`game/world/playerLayer.ts`). So the button is for
 * somebody who looks for one, and it says at every moment which of the two it would do.
 *
 * WHAT IS SAID WHEN IT BEGINS is how much of this person there is in what follows (`sayPlays`): it can be as much like
 * them as that and no more, and whoever watches should know it before the first step. When it cannot begin, the reason
 * is said where the world's own lines are, because a press that does nothing reads as broken.
 *
 * It holds no state. Whose the body is is the brain's to say (`lib/brain/client.ts`), and the body's to change.
 */
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

import { sayPlays } from "@/components/live/reading";
import { brain, type BrainState, type NotNow } from "@/lib/brain/client";
import { t, useLang, type Key, type Lang } from "@/lib/i18n";
import { closePanel, openPanel } from "@/lib/panels";
import { seat } from "@/lib/ten/seat";

const noFocus = (e: React.MouseEvent) => e.preventDefault();

/** How long it is said for, once the body is handed over. */
const LINE_MS = 8000;

const NOT_NOW: Record<NotNow, Key> = { boat: "play.boat", talk: "play.talk", asleep: "play.asleep" };

export const useStanding = (): BrainState => useSyncExternalStore(brain.subscribe, () => brain.state, () => "off" as BrainState);

/** Whether there is somebody here to play, or somebody playing. One of the ten (C127) plays their two days themselves. */
export const canPlay = (state: BrainState): boolean => (state === "learning" || state === "echo") && !seat();

/** The one press. */
export function letItPlay(lang: Lang): void {
  if (seat()) return;
  if (brain.state === "echo") return brain.takeBack();
  // It is not learning: the page that says why, and has the button for it.
  if (brain.state !== "learning") return void (brain.state !== "asking" && openPanel("live"));
  if (brain.handOver()) return closePanel();
  closePanel();
  window.dispatchEvent(new CustomEvent("echo:moment-line", { detail: { text: t(lang, NOT_NOW[brain.notNow ?? "asleep"]) } }));
}

const typing = (at: EventTarget | null) => at instanceof HTMLElement && (at.tagName === "INPUT" || at.tagName === "TEXTAREA" || at.tagName === "SELECT" || at.isContentEditable);

/**
 * Its key (`keyed`: not where `O` is already somebody's), and the line said for a while once the body is handed over.
 * For whoever is there as long as the world is, so that a panel opened or closed neither loses the key nor says it twice.
 */
export function usePlayKey(keyed: boolean): string | null {
  const lang = useLang();
  const on = useStanding() === "echo";
  useEffect(() => {
    if (!keyed) return;
    const press = (e: KeyboardEvent) => {
      if (e.code === "KeyO" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target)) letItPlay(lang);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [keyed, lang]);

  const [line, setLine] = useState<string | null>(null);
  useEffect(() => {
    if (!on) return;
    setLine(sayPlays(brain.report?.seconds ?? 0, lang));
    const id = setTimeout(() => setLine(null), LINE_MS);
    return () => {
      clearTimeout(id);
      setLine(null);
    };
  }, [on, lang]);
  return line;
}

/** The button that stands beside the corner. A corner made quiet has none, but whose body it is now is always said. */
export function PlayButton({ keycap, quiet }: { keycap: boolean; quiet: boolean }) {
  const lang = useLang();
  const state = useStanding();
  const on = state === "echo";
  if (!canPlay(state) || (quiet && !on)) return null;
  return (
    <button
      type="button"
      data-let-it-play={on ? "echo" : "mine"}
      onMouseDown={noFocus}
      onClick={() => letItPlay(lang)}
      className={`inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap border px-3.5 text-[13px] font-medium tracking-tight ${on ? "border-white bg-white text-black" : "border-white/25 bg-[#0c0c0c] text-white hover:border-white"}`}
    >
      {t(lang, on ? "play.back" : "play.let")}
      {keycap ? <kbd className={`border px-1.5 font-sans text-[10px] font-normal leading-[1.1rem] ${on ? "border-black/30 text-black/60" : "border-white/25 text-white/60"}`}>O</kbd> : null}
    </button>
  );
}

/** The menu's line for the same press. */
export function PlayItem({ className, glyph, keycap, onPress }: { className: string; glyph: ReactNode; keycap: ReactNode; onPress: () => void }) {
  const lang = useLang();
  const state = useStanding();
  if (!canPlay(state)) return null;
  return (
    <button
      type="button"
      role="menuitem"
      data-hud-play
      onMouseDown={noFocus}
      onClick={() => {
        onPress();
        letItPlay(lang);
      }}
      className={className}
    >
      {glyph}
      <span className="flex-1">{t(lang, state === "echo" ? "play.back" : "play.let")}</span>
      {keycap}
    </button>
  );
}

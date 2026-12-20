import { clearFriend } from "./friend";
import { STORY_KEY, expired, intact, type Voyage } from "./voyage";

export const ERASED = "echo:first-erased";
export function purgeFirst(announce = true) {
  try {
    localStorage.removeItem(STORY_KEY);
    // Also clear a stale invitation from a damaged or expired game.
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key?.startsWith("echo.first.friend.")) clearFriend(key.slice("echo.first.friend.".length));
    }
    if (announce) window.dispatchEvent(new Event(ERASED));
  } catch {
    /* Private mode never depends on storage. */
  }
}

export async function loadFirst(): Promise<{ v: Voyage | null; error?: "expired" | "damaged" }> {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORY_KEY);
  } catch {
    return { v: null };
  }
  if (!raw) return { v: null };
  let error: "expired" | "damaged" = "damaged";
  try {
    const v = JSON.parse(raw) as Voyage;
    if (expired(v)) error = "expired";
    else if (await intact(v)) return { v };
  } catch {
    /* never show a corrupt guess as real */
  }
  try {
    if (localStorage.getItem(STORY_KEY) === raw) purgeFirst(false);
  } catch {
    /* browser storage was disabled */
  }
  return { v: null, error };
}

export function persist(v: Voyage, previous?: Voyage) {
  if (expired(v)) return false;
  try {
    const raw = localStorage.getItem(STORY_KEY);
    if (previous ? raw !== JSON.stringify(previous) : raw !== null) return false;
    localStorage.setItem(STORY_KEY, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}

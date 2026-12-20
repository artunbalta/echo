/**
 * What your echo did in a room while you were away, as this browser reads it (DECISIONS C119).
 *
 * WITH EACH LINE COMES WHAT THE ECHO SAW when it chose that (`m`, a moment as `@echo/brain` writes one out), because "that is not me" is
 * said about exactly that, and the point it is said to is in this browser. Back in the room while the echo still has your place, it
 * comes straight from the room. After that it comes with the record the web app keeps for you, and there it is closed: with a key
 * that this browser made and handed to the room beside the copy, and that the web app never has. On another device the same lines can
 * be read, and raise what the echo has to show (C105), and no point is moved by them: the point they are about is not there.
 *
 * The key is nothing of you. It goes when what your echo learned is forgotten and when you say no to its taking your place (`lib/lend.ts`),
 * and with everything else when you are erased from a page with no village on it (`lib/knowable/erase.ts`).
 */
import type { Recap } from "@echo/shared";

export const RECAP_KEY = "echo.recap.key";
/** Where your echo is keeping your place (C105): the room you left with a brief handed in. `villageRoom.ts` writes it; named here for whoever erases it without a village open. */
export const ROOM_KEPT_KEY = "echo.room.kept";

const bytes = (b64: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const text = (b: Uint8Array): string => btoa(String.fromCharCode(...b));

/** This browser's key, made the first time it is asked for. Null where nothing can be kept: then the moments come back from the room only. */
export function recapKey(): string | null {
  try {
    const had = localStorage.getItem(RECAP_KEY);
    if (had && bytes(had).length === 32) return had;
    const made = text(crypto.getRandomValues(new Uint8Array(32)));
    localStorage.setItem(RECAP_KEY, made);
    return made;
  } catch {
    return null;
  }
}

/** After a no, and when you are erased: what was closed with it is closed for good. */
export function dropRecapKey(): void {
  try {
    localStorage.removeItem(RECAP_KEY);
  } catch {
    // no browser storage, so nothing in it
  }
}

/** A kept recap with its moments back in their lines, where this browser closed them; else as it came. */
export async function opened(r: Recap): Promise<Recap> {
  if (!r.sealed) return r;
  const { sealed, ...rest } = r;
  try {
    const had = localStorage.getItem(RECAP_KEY);
    if (!had) return rest;
    const shut = bytes(sealed), key = await crypto.subtle.importKey("raw", bytes(had), "AES-GCM", false, ["decrypt"]);
    const open = await crypto.subtle.decrypt({ name: "AES-GCM", iv: shut.subarray(0, 12) }, key, shut.subarray(12));
    const each = new Map((JSON.parse(new TextDecoder().decode(open)) as [number, string, Recap["lines"][number]["chose"]][]).map(([i, m, chose]) => [i, { m, chose }]));
    return { ...rest, lines: rest.lines.map((l, i) => ({ ...l, ...each.get(i) })) };
  } catch {
    // Another browser's: what it says is read all the same.
    return rest;
  }
}

/**
 * Which network the villagers live by, and from which world day (C121). THE ONE SWITCH is a list in
 * `public/brain/villagers.json`, newest anywhere in it:
 *
 *   [{ "from": 12500, "net": "/brain/v1.json", "skill": null }]
 *
 * A day takes the entry with the largest `from` that is not after it, and keeps it to its end: a day never changes
 * network half way (12.2), because two people standing in one village would then see two villages. So give a new entry
 * a day that has not begun: a world day is twelve minutes, and one that lies an hour ahead has reached every page by
 * then. Pages left open ask for the list again whenever the day turns. For the same reason a file that is named here is
 * never written over: another network is another file.
 *
 * TO SWITCH IT OFF: an entry with `"net": null`, or an empty list, or no file at all. The villagers then walk their
 * plans exactly as they did before any of this was written.
 */
export interface Since {
  from: number;
  net: string | null;
  skill?: string | null;
}
export const VILLAGERS = "/brain/villagers.json";

export function sinceOf(list: unknown, day: number): Since | null {
  let best: Since | null = null;
  if (Array.isArray(list)) for (const e of list as Since[]) if (typeof e?.from === "number" && e.from <= day && (!best || e.from >= best.from)) best = e;
  return best && typeof best.net === "string" ? best : null;
}

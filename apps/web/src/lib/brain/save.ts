/**
 * The record handed over by the person whose it is (C117, section 16 of the owner's instruction): a day of it as a file.
 *
 * THEY SAVE IT AND THEY GIVE IT. Nothing here sends anything: it makes the bytes (`saveWalk` in `@echo/brain`) and a
 * browser's own download does the rest. What goes in is the ticks, and when each sitting began. Which village it was is
 * on the device and stays there; a tick has no name in it, no place on the planet and no word anybody said.
 *
 * A DAY AT A TIME, because what is asked of such a file is whether one day tells whose another day is. So two days never
 * go into one file, and a day is a person's and not the calendar's: somebody who plays past midnight is still in the
 * same evening, and a new day begins once there is another date and a few hours went by without them.
 */
import { T, TICK, saveWalk, unpack } from "@echo/brain";

import type { KeptSession, Store } from "./store";

/** Without them for this long, and with another date on the wall, it is another day. */
const NIGHT_MS = 3 * 3600_000;

export interface Day {
  /** The date it began on, where they are: 2026-12-20. */
  date: string;
  sessions: KeptSession[];
  ticks: number;
  /** When it was last written to. */
  until: number;
}

const dateOf = (at: number): string => {
  const d = new Date(at), two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

/** The days somebody played, the first of them first. */
export function daysOf(sessions: readonly KeptSession[]): Day[] {
  const days: Day[] = [];
  for (const s of [...sessions].sort((a, b) => a.at - b.at)) {
    const last = days.at(-1);
    if (last && (dateOf(s.at) === last.date || s.at - last.until < NIGHT_MS)) {
      last.sessions.push(s);
      last.ticks += s.ticks;
      last.until = Math.max(last.until, s.until);
    } else days.push({ date: dateOf(s.at), sessions: [s], ticks: s.ticks, until: s.until });
  }
  return days;
}

/** One day's play as the bytes of a file, every sitting of it in order. */
export async function dayFile(store: Pick<Store, "minutes" | "events">, day: Day, saved = Date.now()): Promise<Uint8Array<ArrayBuffer>> {
  const parts: { began: string; hour?: number; wrote: number[][]; ticks: Uint8Array }[] = [], first = new Float32Array(TICK);
  for (const s of day.sessions) {
    const minutes = await store.minutes(s.id);
    if (!minutes.length) continue;
    const ticks = new Uint8Array(minutes.reduce((n, m) => n + m.data.byteLength, 0));
    let at = 0;
    for (const m of minutes) ticks.set(new Uint8Array(m.data), at), (at += m.data.byteLength);
    // the ring may have let its first minutes go: it begins where what is left of it does
    unpack(new DataView(minutes[0]!.data), 0, first);
    const hour = ((Math.atan2(first[T.hourSin]!, first[T.hourCos]!) / (2 * Math.PI)) * 24 + 24) % 24;
    const from = first[T.t]!, wrote = (await store.events(s.id)).flatMap((e) => e.list).flatMap((e) => (e.pen && e.t >= from ? [[Math.round((e.t - from) * 10) / 10, ...e.pen]] : []));
    parts.push({ began: new Date(s.at + from * 1000).toISOString(), hour: Math.round(hour * 10) / 10, wrote, ticks });
  }
  return saveWalk(dateOf(saved), parts) as Uint8Array<ArrayBuffer>;
}

/** Into their own folder of downloads, under this name. */
export function handOver(bytes: Uint8Array<ArrayBuffer>, name: string): void {
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" })), a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  // the browser has taken it by then; what is left is memory to give back
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

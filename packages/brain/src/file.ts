/**
 * A record in a file (section 16, phase 4): what somebody saves with their own hand from the page where they look at it,
 * and gives to whoever they like. Nothing sends it, and the page that makes it says what is in it.
 *
 * One line of writing that says what this is, then the ticks as they are kept (`pack` in tick.ts), session after session.
 * There is no name in it, no place on the planet and no word anybody said: a tick holds none of those.
 */
import { PACKED } from "./tick.js";

export interface WalkSession {
  /** When it began, as the clock of that computer had it. */
  began: string;
  ticks: number;
  /** The hour of the world when it began. */
  hour?: number;
  /** Only with a yes of its own (C129): for each line they typed, when it was sent, seconds into the session, and how it was written (`Written` in @echo/shared). Never a letter of it. */
  wrote?: (readonly number[])[];
}
export interface WalkFile {
  forenod: "walk";
  v: 1;
  saved: string;
  sessions: WalkSession[];
}
export interface Walk {
  about: WalkFile;
  /** The ticks of each session. */
  parts: DataView[];
}

export function saveWalk(saved: string, sessions: { began: string; hour?: number; wrote?: (readonly number[])[]; ticks: Uint8Array }[]): Uint8Array {
  const whole = sessions.map((s) => ({ ...s, ticks: s.ticks.subarray(0, s.ticks.length - (s.ticks.length % PACKED)) })).filter((s) => s.ticks.length);
  const about: WalkFile = { forenod: "walk", v: 1, saved, sessions: whole.map((s) => ({ began: s.began, ticks: s.ticks.length / PACKED, ...(s.hour == null ? {} : { hour: s.hour }), ...(s.wrote?.length ? { wrote: s.wrote } : {}) })) };
  const head = new TextEncoder().encode(JSON.stringify(about) + "\n"), out = new Uint8Array(head.length + whole.reduce((n, s) => n + s.ticks.length, 0));
  out.set(head);
  let at = head.length;
  for (const s of whole) out.set(s.ticks, at), (at += s.ticks.length);
  return out;
}

/** Throws with the reason where it is not such a file, or not a whole one. */
export function openWalk(b: Uint8Array): Walk {
  const end = b.subarray(0, 1 << 20).indexOf(10);
  let about: WalkFile | null = null;
  try {
    about = end > 0 ? JSON.parse(new TextDecoder().decode(b.subarray(0, end))) : null;
  } catch {
    /* said below */
  }
  if (about?.forenod !== "walk" || !Array.isArray(about.sessions)) throw new Error("not a walk");
  if (about.v !== 1) throw new Error(`a walk written in a later way (${about.v})`);
  const parts: DataView[] = [];
  let at = end + 1;
  for (const s of about.sessions) {
    const n = s.ticks * PACKED;
    if (!Number.isInteger(s.ticks) || s.ticks < 1 || at + n > b.length) throw new Error("a walk with its end missing");
    parts.push(new DataView(b.buffer, b.byteOffset + at, n));
    at += n;
  }
  return { about, parts };
}

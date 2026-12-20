import { append, base, existsSync, fileSha, join, lines, readText, rmSync, statSync } from './store.ts';

/**
 * How somebody works with their agent, from times alone (DECISIONS C130; section 13.3 of the owner's instruction): how long before
 * they answer it, when they stop it, what they take back, what they change by hand.
 *
 * A YES OF ITS OWN (`forenod rhythm on`), and without it nothing is written. What is written is when, and which of nine things
 * it was: no code, no command, no file name, not a word of a message. It is one file in Forenod's own folder on this computer, and no
 * line of this program sends it anywhere or decides anything by it.
 *
 * THE SAME MATHEMATICS AS IN THE VILLAGE. Something that has not happened yet says something too: whoever has not answered
 * for forty seconds is less likely to answer in the next five than at the start. So what is learned is a rate that changes with
 * how long it has been, λ(w), and the chance that nothing has happened by w is exp(−∫λ). A wait nobody ended (the window was closed,
 * the agent was stopped) counts for as long as it lasted and not as an answer.
 */
export type What = 'yes' | 'no' | 'left' | 'said' | 'done' | 'stop' | 'wrote' | 'back' | 'hand';
export interface Beat {
  /** when, ms */ t: number;
  k: What;
  /** which session, as a number that says nothing */ s: string;
  /** how long after what it answers, ms; not there when nobody could tell */ w?: number;
}
export const rhythmFile = (): string => join(base(), 'rhythm.jsonl');
/** The caller has made sure of their yes (`hook.ts` `clock`). */
export function beat(k: What, t: number, s: string, w?: number | null): void {
  append(
    rhythmFile(),
    JSON.stringify({ t, k, s: s.slice(-8), ...(w == null ? {} : { w: Math.max(0, Math.round(w)) }) }),
  );
}
export const beats = (): Beat[] =>
  existsSync(rhythmFile())
    ? lines<Beat>(readText(rhythmFile()) ?? '').filter((b) => Number.isFinite(b.t) && typeof b.k === 'string')
    : [];
export const forgetRhythm = (): void => rmSync(rhythmFile(), { force: true });

/** A file the agent wrote: what it was before and after, as two digests, in this session's own journal. */
export interface Wrote {
  k: 'wrote';
  t: number;
  file: string;
  was: string | null;
  sha: string | null;
}
/** What a formatter or a hook does right after the agent's own edit is not somebody's hand, ms. */
const ITS_OWN = 2_000;
/**
 * Has somebody else changed it since, and when? `put` where they put it back to what it was. Null: no, or nobody can say, because the
 * agent went over it again or ran something that could have.
 */
export function changed(
  w: Wrote,
  agentSince: (until: number) => boolean,
): { k: 'hand' | 'back'; at: number } | null {
  let at: number;
  try {
    at = statSync(w.file).mtimeMs;
  } catch {
    return null;
  }
  if (at < w.t + ITS_OWN || agentSince(at)) return null;
  const now = fileSha(w.file);
  return now === null || now === w.sha ? null : { k: now === w.was ? 'back' : 'hand', at };
}

/** Rates are taken as one within each of these, seconds: finer at the start, where most is decided. */
const EDGES = [0, 2, 5, 10, 20, 45, 90, 180, 360, 720, 1800, 7200];
export interface Wait {
  /** seconds */ w: number;
  /** it was ended by what is asked about, and not by something else */ ended: boolean;
}
export interface Rates {
  n: number;
  ended: number;
  /** a second, in each stretch */ rate: number[];
}
/** Each stretch leans on the person's own rate over all of them by as much as one event would weigh. */
export function learn(all: readonly Wait[]): Rates {
  const d = EDGES.slice(1).map(() => 0),
    e = EDGES.slice(1).map(() => 0);
  for (const { w, ended } of all)
    for (let b = 0; b < d.length; b++) {
      e[b]! += Math.max(0, Math.min(w, EDGES[b + 1]!) - EDGES[b]!);
      if (ended && w >= EDGES[b]! && (w < EDGES[b + 1]! || b === d.length - 1)) d[b]!++;
    }
  const sum = (v: number[]) => v.reduce((a, x) => a + x, 0),
    ended = sum(d),
    mean = ended / Math.max(1e-9, sum(e));
  return { n: all.length, ended, rate: d.map((x, b) => (mean ? (x + 1) / (e[b]! + 1 / mean) : 0)) };
}
/** The chance that nothing has happened by then. */
export const still = (r: Rates, w: number): number =>
  Math.exp(
    -r.rate.reduce((a, v, b) => a + v * Math.max(0, Math.min(w, EDGES[b + 1]!) - EDGES[b]!), 0) -
      r.rate.at(-1)! * Math.max(0, w - EDGES.at(-1)!),
  );
/** Within how long it has happened this often, seconds; null when not within two hours. */
export function within(r: Rates, share: number): number | null {
  let lo = 0,
    hi = EDGES.at(-1)!;
  if (1 - still(r, hi) < share) return null;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if (1 - still(r, m) < share) lo = m;
    else hi = m;
  }
  return hi;
}
/** Having waited so long, the chance that it happens in the next so many seconds. */
export const soon = (r: Rates, waited: number, more: number): number =>
  1 - still(r, waited + more) / Math.max(1e-300, still(r, waited));

/** What the waits in a record were. */
export function waits(all: readonly Beat[]): { answer: Wait[]; next: Wait[]; stop: Wait[]; hand: Wait[] } {
  const out = { answer: [] as Wait[], next: [] as Wait[], stop: [] as Wait[], hand: [] as Wait[] };
  const by = new Map<string, Beat[]>();
  for (const b of [...all].sort((a, z) => a.t - z.t)) (by.get(b.s) ?? by.set(b.s, []).get(b.s)!).push(b);
  for (const list of by.values()) {
    const end = list.at(-1)!.t;
    let done: number | null = null,
      said: number | null = null;
    for (const b of list) {
      if ((b.k === 'yes' || b.k === 'no' || b.k === 'left') && b.w !== undefined)
        out.answer.push({ w: b.w / 1000, ended: b.k !== 'left' });
      if (b.k === 'said') {
        if (done !== null) out.next.push({ w: (b.t - done) / 1000, ended: true });
        ((done = null), (said = b.t));
      }
      if (b.k === 'stop' || b.k === 'done') {
        if (said !== null) out.stop.push({ w: (b.t - said) / 1000, ended: b.k === 'stop' });
        ((said = null), (done = b.t));
      }
      if (b.k === 'hand' || b.k === 'back') out.hand.push({ w: (b.w ?? 0) / 1000, ended: true });
    }
    // a file nobody touched was left alone for as long as the session went on
    const wrote = list.filter((b) => b.k === 'wrote'),
      touched = list.filter((b) => b.k === 'hand' || b.k === 'back').length;
    for (const b of wrote.slice(0, Math.max(0, wrote.length - touched)))
      out.hand.push({ w: (end - b.t) / 1000, ended: false });
  }
  return out;
}

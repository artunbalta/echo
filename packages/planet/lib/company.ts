/**
 * People coming across each other in the middle of a day (DECISIONS C141).
 *
 * Everybody's day is made alone (`day.ts`) and leaves them a little time for whoever is about. This file gives that time
 * to somebody. Three ways it happens, as it does anywhere:
 *
 *   ON THE WAY. Somebody going from one thing to the next passes near a person they have a tie to, goes over, stops for
 *   a word, and gets to what they were going to do that much later.
 *
 *   A CALL. Somebody with time looks for a person they have a tie to who is out of doors and within reach, walks over,
 *   and the other stops what they were doing and turns to them. Nobody within reach: they stand by the well, as they
 *   would have, and see who comes.
 *
 *   IN PASSING. Two whose ways cross stop where they are for some seconds, and go on.
 *
 * NOBODY'S DAY IS PUSHED BACK. A call is fitted between leaving one place and having to be at the next; a word on the way
 * is taken off the thing it made them late for. So everything else in both days is where it was, and in everybody else's.
 *
 * WHO IS LEFT OUT. Those whose day can be another one for a reason nobody here can see: a trader or a carter (on some days
 * they are on the road to the market), a crew (a stranger can keep a boat in). Otherwise a trader leaving would change
 * the day of whoever had meant to look in on them.
 *
 * Pure: no clock, no I/O.
 */

import { WORLD_DAY_S } from "./worldclock.js";
import { hash01 } from "./society.js";
import { pathLength } from "./nav.js";
import type { Tie } from "./social.js";
import type { Point } from "./village.js";
import { along, dist, toward, type Grounds, type Seg } from "./day.js";

const S = 1 / WORLD_DAY_S;

export const COMPANY = {
  /** The least a call is worth, and the longest anybody stands about, seconds. */
  talkS: [9, 46],
  /** How far somebody goes to look somebody up, seconds. */
  reachS: 24,
  /** Two who stand and talk are this far apart, metres. */
  apartM: 1.1,
  /** Between two talks of one person, seconds; and how many calls one person is paid in a day. */
  restS: 45,
  paid: 3,
  /** In passing: how near two ways come, how long they stop, and how often one person does in a day. */
  passM: 1.9,
  passS: [4.5, 9.5],
  passes: 2,
  /** On the way: how much longer the walk may get for it, how long they stop, the least walk it is done on, and how often. */
  detourS: 15,
  wordS: [9, 24],
  walkS: 7,
  words: 2,
} as const;

/** Somebody's day, as far as meeting goes. */
export interface Met {
  id: string;
  /** Metres in a day. */
  v: number;
  segs: Seg[];
  /** When their evening begins: that is spent as it always was, and nothing here touches it. */
  evening: number;
  /** Whether they can be met at all, and how readily they talk, -1..1. */
  open: boolean;
  warm: number;
  house: string;
}

/** The place in a run of pieces that has this moment in it; -1 when there is none. */
function at(segs: readonly Seg[], t: number): number {
  for (let i = 0; i < segs.length; i++) if (t >= segs[i].t0 && t < segs[i].t1) return i;
  return -1;
}

/** Sat on a bench or against their own wall, looking where that looks: they are talked to from in front, and do not turn round. */
const seated = (host: Seg): boolean => host.activity === "sit" && (host.what === "bench" || host.where === "step");

/** Where to stand to talk to somebody who is at `p`, coming from `from`. */
function beside(g: Grounds, host: Seg, from: Point): Point | null {
  const p = host.to, { dock } = g.plan;
  // On the dock there is only along it; on a bench, only in front of it.
  if (host.where === "dock" && dock) return along(p, dock.heading + Math.PI, COMPANY.apartM);
  if (host.what === "bench") return along(p, host.heading, COMPANY.apartM + 0.15);
  const a = seated(host) ? host.heading : toward(p, from);
  for (const turn of seated(host) ? [0, 0.6, -0.6] : [0, 0.7, -0.7, 1.4, -1.4, 2.3, -2.3]) {
    const q = along(p, a + turn, COMPANY.apartM);
    if (g.clear(q)) return q;
  }
  return null;
}

/**
 * So much later from the piece at `i` on, until there is something long enough to take it off: what is walked in between
 * is walked later, and nothing that somebody else is waiting for is moved. Whether there was room for it; with `dry`
 * nothing is changed.
 */
function later(l: Met, i: number, by: number, dry = false): boolean {
  if (by <= 0) return true;
  const fixed = new Set(["met", "call", "gathering", "sea", "landing", "watch", "supper", "bed", "visit", "road"]);
  for (let n = i; n < Math.min(l.segs.length, i + 16); n++) {
    const s = l.segs[n];
    if (s.t1 > l.evening || fixed.has(s.what) || (n > i && s.t0 - l.segs[n - 1].t1 > 1e-9)) return false;
    // A while of anything can be shorter; a walk, a pause at a door or drawing water cannot.
    if (s.kind === "leg" || (s.t1 - s.t0 - by) * WORLD_DAY_S < (s.kind === "in" ? 14 : 7)) continue;
    if (dry) return true;
    for (let k = i; k < n; k++) (l.segs[k].t0 += by), (l.segs[k].t1 += by);
    s.t0 += by;
    return true;
  }
  return false;
}

/** Lay calls and words in passing over a village's days. The runs are changed in place. */
export function meet(g: Grounds, lives: readonly Met[], ties: ReadonlyMap<string, readonly Tie[]>): void {
  const by = new Map(lives.map((l) => [l.id, l]));
  const paid = new Map<string, number>(), talked = new Map<string, number[]>();
  const rested = (id: string, from: number, to: number) => (talked.get(id) ?? []).every((t) => t < from - COMPANY.restS * S || t > to + COMPANY.restS * S);
  const note = (id: string, t: number) => talked.set(id, [...(talked.get(id) ?? []), t]);

  const tied = (a: string, b: string) => (ties.get(a) ?? []).find((t) => t.other === b)?.strength ?? 0;

  // ── calls ──────────────────────────────────────────────────────────────────
  const asked = lives.flatMap((l) => (l.open ? l.segs.filter((q) => q.free).map((q) => ({ l, q })) : []));
  asked.sort((a, b) => a.q.t0 - b.q.t0 || (a.l.id < b.l.id ? -1 : 1));
  for (const { l, q } of asked) {
    // Somebody may have come up to them already.
    if (!q.free) continue;
    const i = l.segs.indexOf(q), go = l.segs[i - 1], next = l.segs[i + 1];
    if (i < 1 || !go || !next || go.kind !== "leg" || go.spell !== q.spell || next.kind !== "leg" || next.t0 - q.t1 > 1e-9 || next.t1 > l.evening) continue;
    const near = (ties.get(l.id) ?? [])
      .map((t) => ({ other: by.get(t.other), k: t.strength * 0.3 + hash01(`${l.id}/looks-in/${t.other}/${g.day}`) }))
      .filter((x) => x.other !== undefined && x.other !== l && x.other.open && (paid.get(x.other.id) ?? 0) < COMPANY.paid)
      .sort((a, b) => b.k - a.k);
    for (const { other } of near) if (call(l, i, other!)) break;
  }

  /** One call: whether it could be fitted into both days. */
  function call(l: Met, i: number, o: Met): boolean {
    const go = l.segs[i - 1], q = l.segs[i], next = l.segs[i + 1], from = go.from;
    // Where the other will be by the time they get there: asked again, because the walk decides it.
    const f = find(l, from, go.t0, q.t0, o, COMPANY.reachS);
    if (f === null) return false;
    const { host, spot, t } = f;
    const walk = (g.metres(from, spot) / l.v), back = g.metres(spot, next.to) / l.v, leave = next.t1 - back;
    let start = t;
    // Too long to stand about: they set off later, if they were somewhere before.
    const before = l.segs[i - 2];
    const over = leave - start - COMPANY.talkS[1] * S;
    let later = Math.max(0, start - walk - go.t0);
    if (over > 0 && before && before.kind === "stay" && before.what !== "step" && go.t0 - before.t1 < 1e-9 && start + over < host.t1) (later += over), (start += over);
    if (later > 0 && !(before && before.kind === "stay" && go.t0 - before.t1 < 1e-9)) return false;
    if (leave - start < COMPANY.talkS[0] * S || !rested(o.id, start, leave) || !rested(l.id, start, leave)) return false;

    if (!breakIn(o, host, spot, start, leave, l.id)) return false;

    if (later > 0) before!.t1 = go.t0 + later;
    const about = { what: "call" as const, where: "theirs" as const, who: [o.id], open: false, free: false };
    l.segs.splice(i - 1, 3,
      { ...go, ...about, t0: start - walk, t1: start, to: spot, via: g.way(from, spot) },
      { ...q, ...about, t0: start, t1: leave, from: spot, to: spot, heading: toward(spot, host.to), activity: "stand" },
      { ...next, t0: leave, from: spot, via: g.way(spot, next.to) });
    paid.set(o.id, (paid.get(o.id) ?? 0) + 1);
    for (const id of [l.id, o.id]) note(id, start), note(id, leave);
    return true;
  }

  /** The other's side: they stop where they are, turn to whoever came, and take the same thing up again after it. */
  function breakIn(o: Met, host: Seg, spot: Point, start: number, leave: number, who: string): boolean {
    const k = o.segs.indexOf(host), sits = host.activity === "sit", still = seated(host);
    const broken = (): Seg => ({ ...host, t0: start, t1: leave, heading: still ? host.heading : toward(host.to, spot), activity: sits ? "sit" : "stand", wander: 0, task: undefined, carry: undefined, what: "met", who: [who], open: false, free: false });
    let m = -1, ready = leave;
    for (let n = k; n < o.segs.length && o.segs[n].spell === host.spell; n++) {
      const s = o.segs[n];
      if (s.kind !== "stay") continue;
      const till = leave + (n === k ? 0 : g.metres(host.to, s.to) / o.v);
      if (s.t1 >= till + 2.5 * S) {
        (m = n), (ready = till);
        break;
      }
    }
    if (m < 0) {
      // Nothing of it left to go back to: the rest of this one is done after, and what follows it is later by as much.
      const by = leave - start;
      if (host.t1 - start < 2 * S || !later(o, k + 1, by)) return false;
      o.segs.splice(k, 1, { ...host, t1: start, free: false }, broken(), { ...host, t0: leave, t1: host.t1 + by, free: false });
      return true;
    }
    const goOn = o.segs[m], pieces: Seg[] = [{ ...host, t1: start, free: false }];
    pieces.push(broken());
    if (m === k) pieces.push({ ...host, t0: leave, free: false });
    else {
      if (ready > leave) pieces.push({ ...goOn, kind: "leg", t0: leave, t1: ready, from: host.to, to: goOn.to, via: g.way(host.to, goOn.to), activity: "walk", wander: 0, task: undefined, open: false, free: false });
      pieces.push({ ...goOn, t0: ready, free: false });
    }
    o.segs.splice(k, m - k + 1, ...pieces.filter((s) => s.t1 > s.t0));
    return true;
  }

  /** Who is where they can be spoken to, once somebody setting off from `from` at `t0` has got to them. */
  function find(l: Met, from: Point, t0: number, t: number, o: Met, reachS: number): { host: Seg; spot: Point; t: number } | null {
    for (let n = 0; n < 4; n++) {
      const k = at(o.segs, t);
      if (k < 0) return null;
      let h = o.segs[k];
      // Between two places of the same work: they will be at the next.
      if (h.kind === "leg" && o.segs[k + 1]?.spell === h.spell && h.t1 - h.t0 < 4 * S) h = o.segs[k + 1];
      if (h.kind !== "stay" || !h.open || h.t1 > o.evening) return null;
      const spot = beside(g, h, from);
      if (spot === null) return null;
      const secs = (g.metres(from, spot) / l.v) * WORLD_DAY_S;
      if (secs > reachS) return null;
      const arrive = Math.max(t0 + secs * S, h.t0 + 1.2 * S);
      if (Math.abs(arrive - t) < 0.05 * S && arrive < h.t1) return { host: h, spot, t: arrive };
      t = arrive;
    }
    return null;
  }

  // ── on the way ─────────────────────────────────────────────────────────────
  for (const l of [...lives].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (!l.open) continue;
    let words = 0;
    for (let i = 0; i < l.segs.length && words < COMPANY.words; i++) {
      const leg = l.segs[i];
      if (leg.kind !== "leg" || (leg.t1 - leg.t0) * WORLD_DAY_S < COMPANY.walkS || leg.t1 > l.evening || leg.what === "gathering" || leg.what === "call" || leg.what === "met") continue;
      const key = `${l.id}/word/${g.day}/${i}`;
      if (hash01(key) > 0.62 + 0.3 * l.warm) continue;
      // Those they have a tie to first; and in a village of forty nobody is a stranger.
      const near = lives
        .filter((o) => o !== l && o.open && o.house !== l.house && (paid.get(o.id) ?? 0) < COMPANY.paid)
        .map((o) => ({ o, k: tied(l.id, o.id) + 1.4 * hash01(`${key}/${o.id}`) }))
        .filter((x) => x.k > 0.8 - 0.4 * l.warm)
        .sort((a, b) => b.k - a.k);
      for (const { o } of near) {
        if (!word(l, i, o, COMPANY.wordS[0] + (COMPANY.wordS[1] - COMPANY.wordS[0]) * hash01(`${key}/long`))) continue;
        words++;
        i += 2;
        break;
      }
    }
  }

  /** A word with somebody on the way to something, so many seconds of it: whether there was time in both days. */
  function word(l: Met, i: number, o: Met, secs: number): boolean {
    const leg = l.segs[i], to = leg.to;
    // Only somebody who is more or less on the way there.
    const by0 = o.segs[at(o.segs, leg.t0 + 6 * S)]?.to;
    if (!by0 || (dist(leg.from, by0) + dist(by0, to) - dist(leg.from, to)) / l.v > COMPANY.detourS * S * 1.3) return false;
    const f = find(l, leg.from, leg.t0, leg.t0 + 6 * S, o, 90);
    if (!f) return false;
    // At once: nobody waits about for somebody to be done with a step.
    if (f.t - leg.t0 - g.metres(leg.from, f.spot) / l.v > 0.5 * S) return false;
    const leave = f.t + secs * S;
    const detour = (g.metres(leg.from, f.spot) + g.metres(f.spot, to) - g.metres(leg.from, to)) / l.v, ready = leave + g.metres(f.spot, to) / l.v, by = ready - leg.t1;
    if (detour > COMPANY.detourS * S || !rested(o.id, f.t, leave) || !rested(l.id, f.t, leave) || !later(l, i + 1, by, true)) return false;
    if (!breakIn(o, f.host, f.spot, f.t, leave, l.id)) return false;
    later(l, i + 1, by);
    const talk = { what: "call" as const, where: "theirs" as const, who: [o.id], open: false, free: false };
    l.segs.splice(i, 1,
      { ...leg, ...talk, t1: f.t, to: f.spot, via: g.way(leg.from, f.spot) },
      { ...leg, ...talk, kind: "stay", t0: f.t, t1: leave, from: f.spot, to: f.spot, via: [], heading: toward(f.spot, f.host.to), activity: "stand" },
      { ...leg, t0: leave, t1: ready, from: f.spot, via: g.way(f.spot, to) });
    paid.set(o.id, (paid.get(o.id) ?? 0) + 1);
    for (const id of [l.id, o.id]) note(id, f.t), note(id, leave);
    return true;
  }

  // ── in passing ─────────────────────────────────────────────────────────────
  const stops = new Map<string, number>(), asleep = new Set<string>();
  // Second by second, whoever is walking: a village has a handful of them at a time.
  const walkers = lives.filter((l) => l.open);
  const step = 0.6 * S;
  for (let t = 0.2; t < 0.7; t += step) {
    const out: { l: Met; i: number; p: Point }[] = [];
    for (const l of walkers) {
      if (t >= l.evening || (stops.get(l.id) ?? 0) >= COMPANY.passes) continue;
      const i = at(l.segs, t), leg = l.segs[i];
      if (!leg || leg.kind !== "leg" || t - leg.t0 < 2 * S || leg.t1 - t < 2 * S) continue;
      out.push({ l, i, p: onWay(leg, t) });
    }
    for (let a = 0; a < out.length; a++)
      for (let b = a + 1; b < out.length; b++) {
        const A = out[a], B = out[b], d = dist(A.p, B.p);
        if (d > COMPANY.passM || A.l.house === B.l.house) continue;
        const pair = A.l.id < B.l.id ? `${A.l.id}+${B.l.id}` : `${B.l.id}+${A.l.id}`;
        if (asleep.has(pair)) continue;
        asleep.add(pair);
        const k = 0.22 + 0.2 * tied(A.l.id, B.l.id) + 0.15 * (A.l.warm + B.l.warm);
        if (hash01(`${pair}/passing/${g.day}`) > k || (stops.get(A.l.id) ?? 0) >= COMPANY.passes || (stops.get(B.l.id) ?? 0) >= COMPANY.passes) continue;
        const secs = COMPANY.passS[0] + (COMPANY.passS[1] - COMPANY.passS[0]) * hash01(`${pair}/word/${g.day}`);
        // It has to come off what each of them does next.
        const room = [A, B].every(({ l, i }) => later(l, i + 1, secs * S, true));
        if (!room || !rested(A.l.id, t, t + secs * S) || !rested(B.l.id, t, t + secs * S)) continue;
        for (const [me, you] of [[A, B], [B, A]] as const) {
          stop(me.l, me.i, t, secs * S, me.p, you.p, you.l.id);
          stops.set(me.l.id, (stops.get(me.l.id) ?? 0) + 1);
          note(me.l.id, t);
        }
      }
  }
}

/** Where a walk has got to, on its own line. */
function onWay(leg: Seg, t: number): Point {
  const pts = [leg.from, ...leg.via, leg.to];
  let left = (pathLength(pts) * (t - leg.t0)) / (leg.t1 - leg.t0);
  for (let i = 1; i < pts.length; i++) {
    const m = dist(pts[i - 1], pts[i]);
    if (left <= m) {
      const k = m === 0 ? 0 : left / m;
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k };
    }
    left -= m;
  }
  return leg.to;
}

/** A walk broken off at `t` for so long, turned to somebody; and what follows begins that much later. */
function stop(l: Met, i: number, t: number, long: number, p: Point, you: Point, who: string): void {
  later(l, i + 1, long);
  const leg = l.segs[i], pts = [leg.from, ...leg.via, leg.to];
  let left = (pathLength(pts) * (t - leg.t0)) / (leg.t1 - leg.t0), k = 1;
  while (k < pts.length - 1 && left > dist(pts[k - 1], pts[k])) (left -= dist(pts[k - 1], pts[k])), k++;
  l.segs.splice(i, 1,
    { ...leg, t1: t, to: p, via: pts.slice(1, k) },
    { ...leg, kind: "stay", t0: t, t1: t + long, from: p, to: p, via: [], heading: toward(p, you), activity: "stand", what: "met", where: "lane", who: [who] },
    { ...leg, t0: t + long, t1: leg.t1 + long, from: p, via: pts.slice(k, pts.length - 1) });
}

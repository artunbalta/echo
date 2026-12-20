/**
 * What an echo did with its person's body while they were away, short enough to be read on coming back (DECISIONS C119): where
 * it went, whom it was with, what it did, and what it left because it may not do it.
 *
 * FROM WHAT HAPPENED. A place is in it because the body came there or stood there, somebody because they stood close or spoke to
 * it. Nothing in it says how well the echo did: there is no number for that, here or on the page.
 *
 * "NOT ME" OF A LINE goes two ways (C105, C119). Where the line is of a moment or a line said, it raises what the echo has to show
 * before it does such a thing again: so the line carries that entry of the log (`e`). And it moves the point away from what was
 * chosen: so the line carries what the echo saw when it chose it (`m`, `momentText`) and which of the answers it was (`chose`).
 * The point is in its person's browser, and the moment goes to them and to nobody else.
 *
 * WHAT IT LEFT is what came to it and was not its to do (C103: the log has what it would have done), and what it would have begun of
 * its own accord if it might: the network is asked how likely each act on offer is either way, and for those that are not free
 * (`FREE`) the dice are thrown here and nothing is done.
 *
 * WHOEVER IT WAS WITH is named as everybody here is, by the name they go by in this copy (C107), and it is not said whether that was a
 * person, a villager or a body an echo keeps. The echo itself never hears a name: these are put in as the line is written.
 *
 * It reads the body and the echo and changes nothing of them, and takes no watcher (C105).
 */
import { DECIDE_S, G, HEAD, KINDS, O, SIZE, actNo, groupOf, momentText, type Command, type Echo, type Headed } from "@echo/brain";
import { FREE, TICK_S, VERBS, type Body, type Village } from "@echo/sim";
import { RECAP, type AwayEntry, type Chose, type Recap, type RecapLine } from "@echo/shared";

import { ON } from "./echoBody.js";

/** This near somebody is with them, metres. */
const WITH_M = 3;
/** For this long in all, or it was passing by, seconds. */
const WHILE_S = 5;
/** A bare place it went to is named by what stands no further than this from it, metres. */
const BY_M = 10;
/** Somewhere stood at without being headed for counts from this long on, seconds. */
const STOOD_S = 10;
/** Lines said for its person that are told: the last of them. The rest are in the log. */
const SAID = 3;
/** The body is looked at this often for where it stands and who is close: ticks. */
const EVERY = 10;

export interface Choice {
  m: string;
  chose: Chose;
}
/** What grows and lies about. */
const GROWS = new Set<number>([G.tree, G.plant, G.rock]);
const NATURE = new Set<string>(KINDS.filter((k) => GROWS.has(k.group)).map((k) => k.kind));

interface Some {
  at: number;
  s: number;
  choice: Choice | null;
}
interface Place extends Some {
  thing: string;
  times: number;
}
interface Company extends Some {
  who: string;
  spoke?: "them" | "both";
}
interface Deed extends Some {
  thing: string;
  act: string;
  who?: string;
}
/** An entry of the log, and the choice it is about, when the body was near enough to have one. */
interface Met {
  e: AwayEntry;
  ref: string;
  choice: Choice | null;
  /** Looked for this often more: a moment is dear to look at again. */
  tries: number;
}

const line = (what: RecapLine["what"], s: Some, more: Partial<RecapLine>): RecapLine => ({ what, at: s.at, ...more, ...(s.s >= WHILE_S ? { s: Math.round(s.s) } : {}), ...(s.choice ?? {}) });
/** The `most` of them that weigh most, in the order they happened. */
const some = <T extends { at: number }>(from: Iterable<T>, most: number, weight: (t: T) => number): T[] =>
  [...from].sort((a, b) => weight(b) - weight(a)).slice(0, Math.max(0, most)).sort((a, b) => a.at - b.at);

export class Story {
  private metres = 0;
  private last: { x: number; y: number };
  private n = 0;
  private places = new Map<string, Place>();
  private people = new Map<string, Company>();
  private deeds = new Map<string, Deed>();
  private wishes = new Map<string, Deed>();
  private met: Met[] = [];
  private said: AwayEntry[] = [];
  private going: { to: Headed; ref: string | null; choice: Choice } | null = null;
  private doing: Deed | null = null;
  /** Close by now, and no choice known yet that led there. */
  private fresh: Company[] = [];

  /** `nameOf`: what somebody is called, by their name in the village. `row`: the tick the echo is asked with, written anew each time. */
  constructor(private village: Village, private body: Body, private echo: Echo, private row: Float32Array, private rand: () => number, private nameOf: (ref: string) => string | null) {
    this.last = { x: body.x, y: body.y };
  }

  /** A tenth of a second, right after the echo was asked: `c` is what it decided, when it did. */
  step(now: number, c: Command | null, busy: boolean): void {
    const { body: b, last, echo } = this;
    this.metres += Math.hypot(b.x - last.x, b.y - last.y);
    (last.x = b.x), (last.y = b.y);
    if (c) this.decided(now, c, busy);
    const { going } = this;
    if (going && echo.driver.goal !== going.to) this.going = null;
    else if (going && Math.hypot(going.to.x - b.x, going.to.y - b.y) <= going.to.r) this.arrived(now, going), (this.going = null);
    if (this.doing) b.acting ? (this.doing.s += b.acting.arrived ? TICK_S : 0) : (this.doing = null);
    for (const m of this.met) if (!m.choice && m.tries > 0 && b.near?.ref === m.ref) m.tries--, (m.choice = this.offered(m.ref, b.near.kind, m.e.call));
    if (this.n++ % EVERY === 0) this.around(now);
  }

  private choice(chose: Chose): Choice {
    return { m: momentText(this.echo.enc, this.row), chose };
  }

  /** What was decided just now, from the moment as it stands in `row`. */
  private decided(now: number, c: Command, busy: boolean): void {
    const { echo, body: b } = this, { goal } = echo.driver;
    if (c.goal?.pick !== undefined && goal && goal !== this.going?.to) this.going = { to: goal, ref: goal.slot ? b.sensed.ref(goal.slot) : null, choice: this.choice({ goal: c.goal.pick }) };
    if (c.act && b.acting && b.acting.no === actNo(c.act.kind, c.act.verb)) this.doing = this.deed(this.deeds, now, c.act.kind, c.act.verb, c.act.pair);
    else if (!busy && !b.acting) this.wish(now);
    if (!this.fresh.length) return;
    // who has just come close, or been come close to: it was going this way, or standing, as it had chosen to
    const choice = this.choice({ a: c.a });
    for (const p of this.fresh) p.choice ??= choice;
    this.fresh = [];
  }

  private deed(all: Map<string, Deed>, now: number, kind: number, verb: number, pair: number, who?: string): Deed {
    const v = VERBS[kind]!, act = v.verbs[verb]!.id, key = who ? `${act} ${who}` : `${act} ${v.id}`;
    let d = all.get(key);
    if (!d) all.set(key, (d = { at: now, s: 0, thing: v.id, act, choice: this.choice({ act: pair }), ...(who ? { who } : {}) }));
    return d;
  }

  /** What it would have begun if it might: as likely as the network says, and then not done. */
  private wish(now: number): void {
    const { sight: s, player } = this.echo, { row, body: b } = this, { rate } = player.guess, refs: (string | null)[] = [];
    const asks = (k: number): boolean => {
      if (FREE.has(s.pairAct[k]!)) return false;
      const ref = (refs[k] ??= b.sensed.ref(row[HEAD + s.pairThing[k]! * SIZE + O.slot]!));
      // at a moment that came to it the brief says what it does, and the log has what it left
      return ref !== null && !ref.startsWith("moment:");
    };
    let total = 0;
    for (let k = 0; k < s.pairs; k++) if (asks(k)) total += rate[k]!;
    if (!(this.rand() < 1 - Math.exp(-DECIDE_S * total))) return;
    let u = this.rand() * total;
    for (let k = 0; k < s.pairs; k++) {
      if (!asks(k) || (u -= rate[k]!) > 0) continue;
      const kind = row[HEAD + s.pairThing[k]! * SIZE + O.kind]!, g = groupOf(kind), who = g === G.villager || g === G.person ? this.nameOf(refs[k]!) : null;
      let verb = 0;
      while (verb < 8 && actNo(kind, verb) !== s.pairAct[k]) verb++;
      if (verb < 8 && !(g === G.villager || g === G.person ? !who : false)) this.deed(this.wishes, now, kind, verb, k, who ?? undefined);
      return;
    }
  }

  /** The moment now, and which of the acts on offer is `call` at that thing. Null where it is not on offer. */
  private offered(ref: string, kind: number, call: string): Choice | null {
    const { echo, row, body: b } = this, verb = VERBS[kind]?.verbs.findIndex((v) => v.id === call) ?? -1;
    if (verb < 0) return null;
    echo.see(row);
    const { sight: s } = echo, no = actNo(kind, verb);
    for (let k = 0; k < s.pairs; k++) if (s.pairAct[k] === no && b.sensed.ref(row[HEAD + s.pairThing[k]! * SIZE + O.slot]!) === ref) return this.choice({ act: k });
    return null;
  }

  /** It came to where it was headed. */
  private arrived(now: number, { to, ref, choice }: NonNullable<Story["going"]>): void {
    const g = groupOf(to.kind);
    if (ref && (g === G.villager || g === G.person)) {
      const p = this.with(now, ref);
      if (p) p.choice = choice;
      return;
    }
    const thing = ref ? { id: KINDS[to.kind - 1]?.kind ?? "" } : this.by(to.x, to.y, BY_M);
    if (!thing?.id) return;
    const p = this.place(now, thing);
    p.times++;
    p.choice ??= choice;
  }

  /** One line for a kind of thing: that it went to a bench and then to another is nothing anybody wants told twice. */
  private place(now: number, t: { id: string }): Place {
    let p = this.places.get(t.id);
    if (!p) this.places.set(t.id, (p = { at: now, s: 0, choice: null, thing: t.id, times: 0 }));
    return p;
  }
  private with(now: number, ref: string): Company | null {
    let p = this.people.get(ref);
    if (p) return p;
    const who = this.nameOf(ref);
    if (!who) return null;
    this.people.set(ref, (p = { at: now, s: 0, choice: null, who }));
    this.fresh.push(p);
    return p;
  }

  /** What the village has standing nearest this spot, no further than `most` from its edge. */
  private by(x: number, y: number, most: number): { id: string } | null {
    let best: { id: string } | null = null, top = most;
    for (const t of this.village.things) {
      const d = Math.hypot(t.x - x, t.y - y) - Math.min(1.6, t.sizeM);
      if (d < top) (top = d), (best = t);
    }
    return best;
  }

  /** Once a second: where it stands, and who stands close. */
  private around(now: number): void {
    const { body: b, village: v } = this, s = EVERY * TICK_S;
    if (b.speed < 0.2 && !b.acting && !b.talk) {
      const t = this.by(b.x, b.y, 1.5);
      if (t) this.place(now, t).s += s;
    }
    const close = (x: number, y: number) => Math.hypot(x - b.x, y - b.y) <= WITH_M;
    for (const p of v.villagers) if (p.out && !p.atSea && close(p.x, p.y)) this.near(now, p.ref, s);
    for (const o of v.bodies) if (o !== b && close(o.x, o.y)) this.near(now, o.ref, s);
  }
  private near(now: number, ref: string, s: number): void {
    const p = this.with(now, ref);
    if (p) p.s += s;
  }

  // ── what the body was told of, as it was ────────────────────────────────────

  /** What it is about to do at this thing, seen before it is begun: for `entry`. */
  about(ref: string, call: string): Choice | null {
    const { near } = this.body;
    return near?.ref === ref ? this.offered(ref, near.kind, call) : null;
  }
  /** A moment came to it, and it did something at it or held back (C103). One it held back at may yet come near enough to say what was on offer. */
  entry(e: AwayEntry, ref: string, choice: Choice | null = null): void {
    this.met.push({ e, ref, choice, tries: e.did === ON ? 3 : 0 });
  }
  /** Somebody in the room spoke to it. */
  heard(now: number, ref: string): void {
    const p = this.with(now, ref);
    if (p) p.spoke ??= "them";
  }
  /** It said a line for its person (C109). */
  spoke(now: number, ref: string, e: AwayEntry | null): void {
    const p = this.with(now, ref);
    if (p) p.spoke = "both";
    if (e) this.said.push(e);
  }

  tell(): Recap {
    const held = new Map<string, Met>(), did: RecapLine[] = [];
    const of = ({ e, choice }: Met): RecapLine => ({ what: e.did === ON ? "left" : "did", at: e.at, act: e.call, e: { ...e }, ...(choice ?? {}) });
    // of each kind it held back at, the last time
    for (const m of this.met) m.e.did !== ON ? did.push(of(m)) : m.e.call !== ON && held.set(`${m.e.kind} ${m.e.call}`, m);
    const said = this.said.slice(-SAID).map((e): RecapLine => ({ what: "did", at: e.at, act: e.call, e: { ...e } })), kept = [...held.values()].map(of);
    // what came to it and what it took up itself both have room, whichever there is more of
    const own = Math.min(this.deeds.size, Math.max(2, RECAP.did - said.length - did.length)), wished = Math.min(this.wishes.size, Math.max(2, RECAP.left - kept.length));
    const last = (l: { at: number }) => l.at, inOrder = (a: RecapLine, b: RecapLine) => a.at - b.at;
    // a tree or a shell only where there is nothing a village has to tell of
    const places = [...this.places.values()].filter((p) => p.times > 0 || p.s >= STOOD_S), named = places.filter((p) => !NATURE.has(p.thing));
    return {
      metres: Math.round(this.metres),
      lines: [
        ...some(named.length ? named : places, RECAP.went, (p) => p.times * 20 + p.s).map((p) => line("went", p, { thing: p.thing })),
        ...some([...this.people.values()].filter((p) => p.spoke || p.s >= WHILE_S), RECAP.with, (p) => (p.spoke ? 1e6 : 0) + p.s).map((p) => line("with", p, { who: p.who, ...(p.spoke ? { spoke: p.spoke } : {}) })),
        ...[...said, ...some(did, RECAP.did - said.length - own, last), ...some(this.deeds.values(), own, (d) => d.s).map((d) => line("did", d, { thing: d.thing, act: d.act }))].sort(inOrder),
        ...[...some(kept, RECAP.left - wished, last), ...some(this.wishes.values(), wished, last).map((d) => line("left", d, { act: d.act, ...(d.who ? { who: d.who } : { thing: d.thing }) }))].sort(inOrder),
      ],
    };
  }
}

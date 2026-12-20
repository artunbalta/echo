/**
 * What the panels tell the sense (C117): what can be done now, what was begun, what came of it, and the talk.
 *
 * The sense layer reads the world for itself: the body, the eye, who is near. What it cannot read is what the
 * PANELS know: which verbs stand in the prompt, that one of them was pressed, that a talk is open and whose line
 * it waits on. Those live in React, between frames, and the layer lives in the frame. This is the one place they
 * meet: the panels write here when something changes, the layer reads here when it writes a tick, and neither
 * has to know the other.
 *
 * TIMES ARE EXACT. A thing is noted the moment it happens (`performance.now()`), not at the next tick: how long
 * somebody waits before answering is a fact about them, and a tenth of a second is a lot of it.
 *
 * NOTHING IS NOTED BEHIND A NO. What happened is written down only while somebody is `listening`, and the sense
 * listens only with a yes. No names either: a thing is its reference here, and in the record only a number.
 *
 * It also carries the one thing that goes the other way: the echo asking the prompt to begin an act
 * (`beginByEcho`), which is `Interact`'s own `begin`, the same one a key calls.
 */
import { kindNo, verbIndex } from "@echo/brain";
import type { Written } from "@echo/shared";

/** A thing with something to do at it now: where it stands, and a bit for every act that can be done. */
export interface Offer {
  ref: string;
  kind: number;
  verbs: number;
  /** Planet-local metres, for a thing the layer has no other way to know of. */
  x: number;
  y: number;
  sizeM: number;
}

/** Something that happened, and exactly when. `verb` is its place among its kind's verbs, -1 for none. */
export interface Happened {
  what: "begun" | "done" | "left" | "talk" | "over" | "answer" | "line" | "wrote";
  at: number;
  ref: string;
  kind: number;
  verb: number;
  /** For `over`: 1 when the person ended it. For `answer`: the seconds they took. */
  n: number;
  byEcho: boolean;
  /** For `wrote`, and only with a yes of its own (C129): how the line was written, never a letter of it. */
  pen?: Written;
}

/** The act being done now, for the tick's `act` and how much of it is done. */
export interface Doing {
  ref: string;
  kind: number;
  verb: number;
  /** Its length in seconds; 0 lasts until they get up. */
  holdS: number;
  byEcho: boolean;
}

export interface Doings {
  /** Whether what happens is written down at all. The sense sets it, and only with a yes. */
  listening: boolean;
  /** The thing the prompt is about, or null. */
  readonly offered: Offer | null;
  /** Whoever the prompt would talk to, beside that thing; null when there is nobody, or it is the same one. */
  readonly talkable: Offer | null;
  readonly doing: Doing | null;
  readonly talking: boolean;
  /** A line of someone else's is waiting for an answer. */
  readonly awaited: boolean;
  /** What happened since the layer last looked, oldest first. The layer empties it. */
  readonly happened: Happened[];

  offer(thing: { ref: string; kind: string; x: number; y: number; sizeM: number } | null, verbs: readonly { id: string }[]): void;
  offerTalk(who: { id: string; room?: boolean } | null): void;
  begun(thing: { ref: string; kind: string }, verb: { id: string; holdS: number }, byEcho: boolean): void;
  /** The act is over: finished, or left before it was. */
  ended(finished: boolean): void;
  talkOpened(who: { id: string; room?: boolean }): void;
  talkClosed(mine: boolean): void;
  /** Their line is shown and nothing has been said to it yet. `line` tells one line from the next. */
  waiting(line: string | null): void;
  /** The person has begun to answer: the first key, or the press of a ready reply. */
  answering(): void;
  /** They sent a line they had typed, and have said that how they write may be learned (writing.ts). */
  wrote(how: Written): void;

  /** The echo asks for an act at a thing. `Interact` sets it; it answers whether the act was begun. */
  beginByEcho: ((ref: string, verb: number) => boolean) | null;
  /** What happened is read: nothing of it is kept. */
  clear(): void;
}

/** In the registry someone who came into a room is a villager's card; in the sense they are a person (C107, C117). */
export const kindOf = (ref: string, kind: string): number => kindNo(ref.startsWith("person:") ? "person" : kind);
export const refOf = (who: { id: string; room?: boolean }): string => `${who.room ? "person" : "villager"}:${who.id}`;

/** Nothing here grows without end: a panel that outlives its layer is not listened to. */
const MOST = 256;

export function createDoings(now: () => number = () => performance.now()): Doings {
  let offered: Offer | null = null;
  let talkable: Offer | null = null;
  let offerKey = "";
  let talkKey = "";
  let doing: Doing | null = null;
  let partner: { ref: string; kind: number } | null = null;
  let line: string | null = null;
  let answered: string | null = null;
  let since = 0;
  const happened: Happened[] = [];
  const tell = (what: Happened["what"], ref: string, kind: number, verb = -1, n = 0, byEcho = false, pen?: Written) => {
    if (!self.listening) return;
    if (happened.length >= MOST) happened.shift();
    happened.push({ what, at: now(), ref, kind, verb, n, byEcho, ...(pen ? { pen } : {}) });
  };

  const self: Doings = {
    listening: false,
    get offered() {
      return offered;
    },
    get talkable() {
      return talkable;
    },
    get doing() {
      return doing;
    },
    get talking() {
      return partner !== null;
    },
    get awaited() {
      return partner !== null && line !== null && line !== answered;
    },
    happened,
    beginByEcho: null,

    offer(thing, verbs) {
      const key = thing ? `${thing.ref}|${verbs.map((v) => v.id).join(",")}` : "";
      if (key === offerKey) return;
      offerKey = key;
      if (!thing) {
        offered = null;
        return;
      }
      const kind = kindOf(thing.ref, thing.kind);
      let bits = 0;
      for (const v of verbs) {
        const i = verbIndex(kind, v.id);
        if (i >= 0) bits |= 1 << i;
      }
      offered = { ref: thing.ref, kind, verbs: bits, x: thing.x, y: thing.y, sizeM: thing.sizeM };
    },
    offerTalk(who) {
      const key = who ? refOf(who) : "";
      if (key === talkKey) return;
      talkKey = key;
      if (!who) {
        talkable = null;
        return;
      }
      const kind = kindNo(who.room ? "person" : "villager");
      talkable = { ref: key, kind, verbs: 1 << Math.max(0, verbIndex(kind, "talk")), x: 0, y: 0, sizeM: 0 };
    },
    begun(thing, verb, byEcho) {
      const kind = kindOf(thing.ref, thing.kind);
      const i = verbIndex(kind, verb.id);
      doing = { ref: thing.ref, kind, verb: i, holdS: verb.holdS, byEcho };
      tell("begun", thing.ref, kind, i, 0, byEcho);
    },
    ended(finished) {
      if (!doing) return;
      tell(finished ? "done" : "left", doing.ref, doing.kind, doing.verb, 0, doing.byEcho);
      doing = null;
    },
    talkOpened(who) {
      const ref = refOf(who);
      const kind = kindNo(who.room ? "person" : "villager");
      partner = { ref, kind };
      line = answered = null;
      tell("talk", ref, kind, verbIndex(kind, "talk"));
    },
    talkClosed(mine) {
      if (!partner) return;
      tell("over", partner.ref, partner.kind, -1, mine ? 1 : 0);
      partner = null;
      line = answered = null;
    },
    waiting(next) {
      if (next === line) return;
      line = next;
      if (!partner || next === null || next === answered) return;
      since = now();
      tell("line", partner.ref, partner.kind);
    },
    answering() {
      if (!partner || line === null || line === answered) return;
      answered = line;
      tell("answer", partner.ref, partner.kind, -1, (now() - since) / 1000);
    },
    wrote(how) {
      if (partner) tell("wrote", partner.ref, partner.kind, -1, how[3], false, how);
    },
    clear() {
      happened.length = 0;
    },
  };
  return self;
}

/** The page's own: one world to a page, so one of these (the next parcel's world reads the same one, C57). */
export const doings = createDoings();

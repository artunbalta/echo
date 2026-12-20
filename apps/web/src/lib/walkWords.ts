/**
 * What an echo did in a room, in words, for the agent that sent it there and for its person's settings page in Forenod
 * (DECISIONS C125; section 13.1 of the owner's instruction).
 *
 * The room writes down what it met (`AwayEntry`): the moment, what its person would do there, how sure it was, and whether it
 * did it. And where the echo played, the short story of it (`Recap`, C119): where it went, whom it was with, what it took up by
 * itself and what it left. Here both become words, by the same names the village has for them. Whoever it was with has the name
 * drawn for them in that copy, and nothing says whether that was a person, a villager or an echo (C107). Nothing anybody said to
 * it is in here: only lines it said itself, for its person.
 *
 * Read by the page (`useWalk.ts`), in the language it is in, and by the route a room reports to. The village's words are the
 * page's (`i18n.ts` needs a browser), so the route says it in the world's own English, which is what an agent reads.
 */
import { MOMENTS, thingName, verbOf, type MomentKind, type ThingKind } from "@echo/planet";
import { TALK_KIND, type AwayEntry, type Recap, type RecapLine } from "@echo/shared";

import { ON, known } from "@/lib/knowable/calls";

/** The shape Forenod keeps it in (`apps/api/src/walk.ts` `Seen`). */
export interface Seen {
  met: { at: number; what: string; way: string | null; done: boolean; sure: number }[];
  said: string[];
  /** Where it played: how far it walked, metres, and the story of it. */
  story?: Record<RecapLine["what"], Told[]> & { metres: number };
}
/** One line of the story: what it is about, and what of it. */
export interface Told {
  at: number;
  what: string;
  more: string;
}
/** No more than Forenod takes of either. */
const MET = 60;
const SAID = 30;

/** What a moment is called, one way it can go, and a line of the story. */
export interface Words {
  moment(kind: MomentKind): string;
  way(kind: MomentKind, call: string): string;
  line(l: RecapLine): { head: string; more: string };
}
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const named = (kind: string): string => {
  const name = thingName(kind as ThingKind) ?? kind;
  return capital(name.startsWith("your ") ? name : `the ${name}`);
};
/** As an English page says them (`recapWords`), which a test holds this to. */
export const ENGLISH: Words = {
  moment: (kind) => capital(MOMENTS[kind].name),
  way: (kind, call) => verbOf(kind, call)?.label ?? call,
  line(l) {
    const s = !l.s ? "" : l.s < 60 ? `${l.s} s` : `${Math.round(l.s / 60)} min`, head = l.who ?? named(l.thing ?? ""), of = (...p: string[]) => p.filter(Boolean).join(" · ");
    if (l.what === "went") return { head, more: s };
    if (l.what === "with") return { head, more: of(l.spoke ? (l.spoke === "both" ? "spoke with it" : "spoke to it") : "", s && `near each other for ${s}`) };
    const verb = l.act ? (verbOf((l.thing ?? "villager") as ThingKind, l.act)?.label ?? l.act) : "";
    return { head, more: l.what === "did" ? of(verb, s) : `would have: ${verb}` };
  },
};

/** What is in the log is told from there, so a line of the story that is about an entry of it (`e`) is not told twice. */
function storyOf(words: Words, r: Recap): NonNullable<Seen["story"]> {
  const of = (what: RecapLine["what"]): Told[] =>
    r.lines
      .filter((l) => l.what === what && !l.e)
      .map((l) => ({ at: Math.max(0, Math.round(l.at)), ...words.line(l) }))
      .flatMap(({ at, head, more }) => (head ? [{ at, what: head, more }] : []));
  return { metres: Math.round(r.metres), went: of("went"), with: of("with"), did: of("did"), left: of("left") };
}

export function seenOf(words: Words, log: readonly AwayEntry[], recap?: Recap): Seen {
  const met: Seen["met"] = [];
  const said: string[] = [];
  for (const e of log) {
    if (e.kind === TALK_KIND) {
      if (e.said?.trim()) said.push(e.said);
    } else if (known(e.kind))
      met.push({
        at: Math.max(0, Math.round(e.at)),
        what: words.moment(e.kind),
        way: e.call === ON ? null : words.way(e.kind, e.call),
        done: e.call !== ON && e.did === e.call,
        sure: Math.min(1, Math.max(0, e.p)),
      });
  }
  return { met: met.slice(-MET), said: said.slice(-SAID), ...(recap ? { story: storyOf(words, recap) } : {}) };
}

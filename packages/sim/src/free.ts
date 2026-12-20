/**
 * What an echo may do of its own accord, wherever it has a body (10.4): walk, stand, look, sit, and the acts below.
 *
 * ONE RULE, NOT A LIST KEPT BY HAND. An act is free when it leaves nothing behind (no mark on the world, nothing given,
 * taken or spent), is done to nobody (no person, no animal, no moment that came to this person alone), and is at nothing
 * that is somebody's: not a household's, and not their own land, house and furnishings, where what is done stays done.
 * Everything else that can be done waits for a yes of its own: in a room the levels of C103, and money, parcels and
 * accounts not at all.
 *
 * It is the page's rule for "let it play" too (`apps/web/src/lib/brain/play.ts` `MAY`); a test there holds the two
 * together, so an echo does not have other rights in a room than under its person's eyes.
 */
import { ACTS, G, groupOf } from "@echo/brain";
import { VERBS } from "./rules.js";

const SOMEBODY = new Set<number>([G.villager, G.person, G.animal, G.moment]);
const THEIRS = new Set(["land", "home", "furnishing"]);

/** The acts an echo may begin, by `@echo/brain`'s numbers (`actNo`). */
export const FREE: ReadonlySet<number> = new Set(
  ACTS.flatMap((a, i) => {
    const { id, verbs } = VERBS[a.kind], v = verbs[a.verb], marks = v.deed !== null || (v.effect !== null && v.effect.lastsDays > 0);
    const free = !SOMEBODY.has(groupOf(a.kind)) && !THEIRS.has(id) && !marks && !v.gives && !v.takes && !v.spends && !v.needs && v.owner !== "household" && v.stakes !== "high";
    return free ? [i + 1] : [];
  }),
);

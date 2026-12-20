/**
 * Whether the village puts cards in front of anybody (C116): ONE SWITCH, and it is off.
 *
 * Until December 2026 a visit to the open village was also a string of small questions: letters from the village to
 * answer, guesses sealed in envelopes to open, a rehearsal with one's echo, a bar saying how many more choices it
 * wanted, a count of what people chose. All of it fed the echo choices somebody had written down for it. The echo
 * learns now from how a person moves and stands and looks (C117, C118), which needs nobody to be asked anything, so a
 * person who walks in is left to play.
 *
 * NOTHING WAS REMOVED. The files are where they were, each still has its own tests, the visits that were built round
 * them (the demo, C72) keep them, and `NEXT_PUBLIC_ECHO_CARDS=1` at build time puts every one of them back, which is
 * how their browser tests run (`playwright.config.ts`). `components/planet/ParcelCanvas.tsx` is the one place that asks.
 *
 * What an echo may do in somebody's place (C103) is earned by those sealed guesses. With the cards off nobody earns
 * more of it here, and what was earned stands.
 */
export const CARDS: boolean = process.env.NEXT_PUBLIC_ECHO_CARDS === "1";

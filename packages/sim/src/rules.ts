/**
 * The numbers the village and a body share, and what each kind of thing affords. Each is the browser's, under the name
 * the browser has for it; `tests/browser.test.ts` reads them there and here.
 */
import { verbsOf, type ThingKind, type Verb } from "@echo/planet";
import { KINDS } from "@echo/brain";

/** A tick, and the steps of a body in it: ten rows a second, thirty frames. */
export const TICK_S = 0.1;
export const STEPS = 3;
/** Half the width of somebody else, for a body that walks into them (`villagersLayer.BODY_M`). */
export const OTHER_M = 0.3;
/** Anybody this near can be spoken to (`villagersLayer.SPEAKING_M`); the prompt has them from `ARM_M`. */
export const SPEAK_M = 7;
export const ARM_M = 3;
/** `FOLLOW_CAMERA`, and where a page puts it behind somebody who has just come to a village. */
export const CAMERA = { pitchMin: -0.2, pitchMax: 1.35, nearM: 2.5, farM: 18, startPitch: 0.105, startM: 4.35, radPerPx: 0.006, perNotch: 1.15 } as const;
/**
 * What the page's sense hands over (`senseLayer.ts`): everything this far; of what grows and lies about, the nearest so
 * many within its own reach; and how wide each stands for the eye.
 */
export const SEE = { farM: 64, propM: 48, propMost: 80, personM: 0.6, smallM: 0.4, animalM: 0.8, treeM: 1.4, plantM: 0.8, rockM: 1, houseM: 5, waterM: 2 } as const;
export const wideM = (sizeM: number): number => Math.max(0.6, sizeM * 2);

/** What each kind affords, by `@echo/brain`'s number: the registry's verbs in its order, and the farthest reach of any. */
export const VERBS: readonly { id: string; verbs: readonly Verb[]; reachM: number }[] = [
  { id: "", verbs: [], reachM: 0 },
  ...KINDS.map((k) => {
    const all = verbsOf((k.kind === "person" ? "villager" : k.kind) as ThingKind), verbs = k.verbs.map((v) => all.find((x) => x.id === v.id)!);
    return { id: k.kind, verbs, reachM: Math.max(0, ...verbs.map((v) => v.reachM)) };
  }),
];

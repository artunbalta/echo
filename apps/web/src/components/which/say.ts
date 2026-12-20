/** What the page of "which one is you?" and its worker tell each other. */
import type { About } from "@/lib/which/walk";
import type { Which } from "@/lib/which/link";
import type { Chart } from "../street/chart";

export type ToWhich =
  /** Two echoes are to walk: this browser's own person's, and somebody invented's. */
  | { kind: "make"; name: string }
  /** This browser's own person's echo is to walk where the invented one's did, in a test that came. `name`: whose it is about. */
  | { kind: "instead"; which: Which; name: string }
  /** The village of a test that was opened, to be drawn. */
  | { kind: "show"; which: Which };
export type FromWhich =
  | { kind: "made"; text: string }
  | { kind: "shown"; chart: Chart; people: [About, About] }
  /** `nobody`: there is no point in this browser to walk by. `same`: the test that came is about this browser's own person. */
  | { kind: "failed"; why: "nobody" | "same" | string };

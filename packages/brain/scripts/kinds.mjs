/**
 * Writes src/kinds.gen.ts: every kind of thing the world can hold, the acts each affords, and the words an act
 * is described by, read from @echo/planet (one list, one place: L5). The order is for ever: a kind's number is
 * written into records and into the shared network's weights, so a new kind goes at the end and none is moved.
 *
 * Run `npm run kinds -w @echo/brain` when affordances.ts gains a kind or a verb. tests/kinds.test.ts fails until then.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { allThingKinds, verbsOf } from "@echo/planet";

const out = new URL("../src/kinds.gen.ts", import.meta.url);

export const GROUPS = ["villager", "person", "animal", "home", "seat", "well", "boat", "field", "grave", "moment", "tree", "plant", "rock", "water"];
const GROUP = {
  villager: "villager", person: "person", dog: "animal", goat: "animal", hen: "animal", bird: "animal",
  house: "home", ruin: "home", home: "home", land: "home", furnishing: "home",
  bench: "seat", well: "well", dock: "boat", boat: "boat", field: "field", mine: "field", grave: "grave", water: "water",
  conifer: "tree", broadleaf: "tree", "buttress-tree": "tree", "canopy-palm": "tree", acacia: "tree", "dead-tree": "tree",
  "vine-tangle": "plant", bromeliad: "plant", thicket: "plant", fern: "plant", "berry-bush": "plant", "grass-tuft": "plant", "dead-shrub": "plant", cactus: "plant", reeds: "plant", "moss-patch": "plant",
  "fallen-log": "rock", boulder: "rock", scree: "rock", "lichen-rock": "rock", "snow-drift": "rock", "dune-ripple": "rock", driftwood: "rock", shell: "rock", tidepool: "rock", "shore-rock": "rock",
};

export function render() {
  const before = existsSync(out) ? [...readFileSync(out, "utf8").matchAll(/^  \{ kind: "([^"]+)"/gm)].map((m) => m[1]) : [];
  const now = ["villager", "person", "bird", ...allThingKinds().filter((k) => k !== "villager")];
  const order = [...before, ...now.filter((k) => !before.includes(k))];
  const rows = order.map((k) => {
    // whatever is not a place, a body or something that grows is one of the village's moments
    const group = GROUP[k] ?? "moment";
    // a person in a room affords what a villager does at arm's length (C110)
    const verbs = verbsOf(k === "person" ? "villager" : k).map((v) => ({
      id: v.id,
      words: ["id:" + v.id, "gesture:" + v.gesture, "pose:" + v.pose, "stakes:" + v.stakes, ...(v.effect ? ["effect:" + v.effect.kind] : []), ...(v.deed ? ["deed:" + v.deed.reading] : []), "owner:" + v.owner],
    }));
    return `  { kind: ${JSON.stringify(k)}, group: ${GROUPS.indexOf(group)}, verbs: [${verbs.map((v) => `{ id: ${JSON.stringify(v.id)}, words: ${JSON.stringify(v.words.join(" "))} }`).join(", ")}] },`;
  });
  return `/** Written by scripts/kinds.mjs from @echo/planet. Do not edit: run \`npm run kinds -w @echo/brain\`. */
export const GROUPS = ${JSON.stringify(GROUPS)} as const;
/** Every kind of thing, in an order that never changes: its place here + 1 is its number in a record. */
export const KINDS: readonly { kind: string; group: number; verbs: readonly { id: string; words: string }[] }[] = [
${rows.join("\n")}
];
`;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  writeFileSync(out, render());
  console.log("wrote", out.pathname);
}

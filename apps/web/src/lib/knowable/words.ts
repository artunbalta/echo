import type { Domain } from "./habits";
import { allThingKinds, verbOf, type ThingKind } from "@echo/planet";
import { verbLabel } from "../i18n";
export const domains: Record<Domain, [string, string]> = {
  help: ["Helping", "Yardım"],
  animals: ["Animals", "Hayvanlar"],
  people: ["People", "İnsanlar"],
  study: ["Looking closely", "İnceleme"],
  collect: ["Gathering", "Toplama"],
  make: ["Making things", "Üretim"],
  roam: ["Exploring", "Keşif"],
  rest: ["Resting", "Dinlenme"],
  play: ["Play", "Oyun"],
  trade: ["Trading", "Takas"],
  pace: ["Pace", "Tempo"],
};
const actionLabels: Record<string, [string, string]> = {
  jump: ["Jump", "Zıpla"],
  stroll: ["Walk", "Yürü"],
  run: ["Run", "Koş"],
  map: ["Read the map", "Haritaya bak"],
  attend: ["Join a gathering", "Topluluğa katıl"],
  row: ["Row", "Kürek çek"],
  "ask-work": ["Ask about their day", "Gününü sor"],
  "ask-more": ["Ask a follow-up", "Devamını sor"],
  "ask-need": ["Ask if they need help", "Yardım gerekip gerekmediğini sor"],
  "ask-place": ["Ask where you are", "Nerede olduğunu sor"],
  "ask-next": ["Continue the story", "Hikâyeye devam et"],
  ask: ["Ask for directions", "Yol sor"],
  make: ["Craft an item", "Bir eşya yap"],
  hold: ["Carry", "Taşı"],
  drop: ["Put away", "Kaldır"],
  discard: ["Discard", "Bırak"],
};
export const validKinds = new Set<string>(allThingKinds());
export function actionName(verb: string, kind: string, tr: boolean) {
  const label = validKinds.has(kind) ? verbOf(kind as ThingKind, verb)?.label : null;
  if (label) return verbLabel(tr ? "tr" : "en", label);
  return actionLabels[verb]?.[tr ? 1 : 0] ?? verb.replaceAll("-", " ");
}

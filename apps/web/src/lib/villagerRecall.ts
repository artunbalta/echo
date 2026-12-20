import { NEEDS, type Deed } from "@echo/planet";
import type { VillageStore, VillagerMemory } from "./villageStore";

/** Closed vocabulary. No transcripts, inferred names, or player-supplied
 * facts pass through to this store. Order is most recent first. */
const topics = {
  work: ["Ne iş yaptığımı sormuştun. Bugün de işin başındayım.", "You asked what I do for a living. Still at it."],
  home: ["Ailemden konuşmuştuk. Seninkiler nasıl?", "We talked about my family. How’s yours?"],
  help: [
    "Bir eksiğim var mı diye sormuştun. Aklımda kaldı.",
    "You asked if I needed anything. That stayed with me.",
  ],
  pier: ["İskeleyi sormuştun. Yolunu bulabildin mi?", "You asked about the pier. Did you find your way?"],
  well: ["Kuyudan söz etmiştik. Tekrar uğradın mı?", "We spoke about the well. Been back there?"],
  light: [
    "Fenerden konuşmuştuk. Işığı nereye götürmeye karar verdin?",
    "We talked about the lantern. Where did you decide to take the light?",
  ],
  village: [
    "Köyü merak ediyordun. Buralara alışabildin mi?",
    "You were curious about the village. Finding your way around?",
  ],
  weather: [
    "Havadan konuşuyorduk. Gökyüzüne baktın mı bugün?",
    "We talked about the weather. Seen the sky today?",
  ],
} as const;
export type Topic = keyof typeof topics;
export function topicOf(line: string): Topic | undefined {
  const q = line
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Mark}/gu, "")
    .replaceAll("ı", "i");
  if (/\b(fener\w*|lantern)\b/.test(q)) return "light";
  if (/\b(kuyu\w*|the well|where.s a well)\b/.test(q)) return "well";
  if (/\b(iskele\w*|pier|dock)\b/.test(q)) return "pier";
  if (/\b(yardim\w*|ihtiyac\w*|lazim|help|need|bring)\b/.test(q)) return "help";
  if (/\b(aile\w*|evli\w*|esin|cocuk\w*|family|married|partner|children)\b/.test(q)) return "home";
  if (/\b(mesle\w*|is\w* yapiyor\w*|isin\w*|calis\w*|ne yapiyor\w*|work|job|trade|what do you do)\b/.test(q))
    return "work";
  if (/\b(hava\w*|yagmur\w*|weather|rain\w*|snow\w*)\b/.test(q)) return "weather";
  if (/\b(bura\w*|koy\w*|village)\b/.test(q)) return "village";
}
export function recall(memory: VillagerMemory | null, tr: boolean, older = false) {
  const topic = memory?.topics?.[older ? 1 : 0];
  if (topic && Object.hasOwn(topics, topic)) return topics[topic][tr ? 0 : 1];
  return null;
}
export function topicContext(memory: VillagerMemory | null) {
  if (!memory?.topics?.length) return "";
  return (
    "Topics you have discussed, most recent first: " +
    memory.topics.join(", ") +
    ". If appropriate, ask one natural follow-up. No promise or action can be inferred from a topic."
  );
}
export function welcome(memory: VillagerMemory | null, tr: boolean, day: number) {
  if (!memory || memory.meetings <= 1) return null;
  const days = day - memory.lastDay;
  const hi =
    days > 5
      ? tr
        ? "Ne zamandır görünmüyordun."
        : "It’s been a while."
      : days === 1
        ? tr
          ? "Daha dün karşılaşmıştık."
          : "I saw you yesterday."
        : days > 1
          ? tr
            ? "Birkaç gündür seni görmedim."
            : "Haven’t seen you in a few days."
          : tr
            ? "Yine karşılaştık."
            : "Good to see you again.";
  return [hi, recall(memory, tr)].filter(Boolean).join(" ");
}

// Backward compatible with the existing 600-character note column.
// Decode only the machine prefix. Every other note is old prose.
export function packNote(m: VillagerMemory) {
  const labels = m.topics
    ?.slice(0, 3)
    .filter((t) => Object.hasOwn(topics, t))
    .join(",");
  const prefix = labels ? "~1[" + labels + "]" : "";
  return (prefix + m.note).slice(0, 600).replace(/[\ud800-\udbff]$/, "");
}
export function unpackNote(note: string): Pick<VillagerMemory, "note" | "topics"> {
  const match = /^~1\[([a-z]+(?:,[a-z]+){0,2})\]/.exec(note);
  if (!match) return { note };
  const labels = match[1].split(",") as Topic[];
  if (!labels.every((t) => Object.hasOwn(topics, t))) return { note };
  return { topics: labels, note: note.slice(match[0].length) };
}
export async function countVisit(
  store: VillageStore | null,
  subject: string,
  cell: string,
  person: string,
  day: number,
) {
  if (!store) return null;
  for (let i = 0; i < 3; i++) {
    const found = await store.memoryOf(subject, cell, person);
    if (found === null) return null;
    const previous = found === "none" ? null : found;
    const next = {
      ...previous,
      note: previous?.note ?? "",
      meetings: (previous?.meetings ?? 0) + 1,
      firstDay: previous?.firstDay ?? day,
      lastDay: day,
    };
    if (await store.remember(subject, cell, person, next, found))
      return { current: next, previousDay: previous?.lastDay ?? day };
  }
  return null;
}
export async function rememberLine(
  store: VillageStore | null,
  subject: string,
  cell: string,
  person: string,
  memory: VillagerMemory | null,
  message: string,
  note?: string,
) {
  if (!store || !memory) return false;
  const topic = topicOf(message);
  const previous = memory.topics ?? [];
  const next = {
    ...memory,
    note: note?.trim() || memory.note,
    ...(topic ? { topics: [topic, ...previous.filter((v) => v !== topic)].slice(0, 3) } : {}),
  };
  if (packNote(next) === packNote(memory)) return true;
  // A late reply cannot resurrect a deleted meeting or replace a newer note.
  return store.remember(subject, cell, person, next, memory);
}

/** Personal credit is grounded in the deed ledger, never inferred from a question. */
export function helpedThisWeek(deeds: readonly Deed[], person: string, day: number) {
  const start = Math.floor(day / NEEDS.weekDays) * NEEDS.weekDays;
  return deeds.some((d) => d.day <= day && d.day >= start && d.met?.includes(person));
}

export function continueWith(memory: VillagerMemory | null, tr: boolean) {
  const topic = memory?.topics?.[0];
  if (!topic) return null;
  const prompts: Record<Topic, [string, string]> = {
    help: ["Hâlâ bir şeye ihtiyacın var mı?", "Do you still need anything?"],
    home: ["Ailen nasıl?", "How’s your family?"],
    work: ["İşin nasıl gidiyor?", "How’s work?"],
    pier: ["İskeleye nasıl gidilir?", "Which way to the pier?"],
    village: ["Köyün adı neydi?", "What’s the village called?"],
    well: ["Kuyuya nasıl giderim?", "Where’s the well?"],
    light: ["Feneri nereye götüreyim?", "Where should I take the lantern?"],
    weather: ["Bugün hava nasıl?", "How’s the weather today?"],
  };
  return prompts[topic][tr ? 0 : 1];
}

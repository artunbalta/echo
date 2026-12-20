import type { LifeEvent } from "@echo/planet";

const trades: Record<string, string> = {
  farmer: "çiftçi",
  fisher: "balıkçı",
  herder: "çoban",
  forester: "ormancı",
  miner: "madenci",
  stonecutter: "taş ustası",
  smith: "demirci",
  potter: "çömlekçi",
  weaver: "dokumacı",
  carpenter: "marangoz",
  healer: "şifacı",
  teacher: "öğretmen",
  trader: "tüccar",
  carter: "arabacı",
  innkeeper: "hancı",
  labourer: "işçi",
  "a child": "çocuk",
};

export const tradeWord = (trade: string) => trades[trade] ?? trade;

/** Use the same order of events as the English nameplate. Names are read
 * directly from the simulation and never inflected by a word guesser. */
export function lifeLineTR(events: readonly LifeEvent[], day: number, names: Map<string, string>) {
  const last = (kind: LifeEvent["kind"]) => [...events].reverse().find((e) => e.kind === kind && e.day <= day);
  const who = (e: LifeEvent) => names.get(e.with[0] ?? "") ?? "bir başkası";
  const ago = (e: LifeEvent) => {
    const n = Math.floor((day - e.day) / 365);
    return n > 0 ? n + " yıl önce" : "Bu yıl";
  };
  const home = last("came-home"),
    arrived = last("arrived");
  if (home && day - home.day < 5 * 365) return ago(home) + " köyüne döndü.";
  if (arrived?.detail?.startsWith("visit:") && arrived.day === day) return "Bugün başka bir köyden misafir geldi.";
  if (arrived?.detail?.startsWith("from:") && day - arrived.day < 10 * 365)
    return ago(arrived) + " başka bir köyden geldi.";
  const widow = last("widowed"),
    lost = last("child-died");
  if (widow) return ago(widow) + " eşini kaybetti. Eşi " + who(widow) + " köy mezarlığında yatıyor.";
  if (lost && day - lost.day < 25 * 365) return ago(lost) + " bir evladını kaybetti. Adı " + who(lost) + " idi.";
  const married = last("married"),
    taught = last("taught");
  if (taught)
    return "Yetiştirdiği çırak " + who(taught) + "." + (married ? " " + who(married) + " ile evli." : "");
  if (married) return ago(married) + " " + who(married) + " ile evlendi.";
  if (arrived?.detail === "married-in") return ago(arrived) + " buraya taşındı.";
  const learned = last("learned-trade"),
    friend = last("befriended");
  if (learned && learned.with.length) return "Ustası " + who(learned) + ".";
  if (friend) return "En yakın arkadaşı " + who(friend) + ".";
  return "Burada doğdu, hayatı bu köyde geçti.";
}

const items: Record<string, string> = {
  berries: "bir avuç yemiş",
  shell: "içi pembe bir deniz kabuğu",
  stone: "yassı bir taş",
  driftwood: "kıyıya vurmuş bir odun",
  reed: "birkaç kamış",
  ore: "bir parça cevher",
  hammer: "bir çekiç",
  basket: "bir sepet",
  torch: "bir meşale",
  "hook and line": "bir olta",
  fish: "bir balık",
  "a handful of grain": "bir avuç tahıl",
  cheese: "bir parça peynir",
  "dry branch": "kuru bir dal",
  knife: "bir bıçak",
  pot: "bir çömlek",
  cloth: "bir parça kumaş",
  bowl: "bir kâse",
  herbs: "bir demet şifalı ot",
  bread: "bir somun ekmek",
};

/** A thing, by item id, as a Turkish villager names it ("içi pembe bir deniz kabuğu"), or null. */
export const itemWordTR = (item: string): string | null => items[item] ?? null;

export function tradeLineTR(reply: { why?: string; gives?: string; words?: string }) {
  const gift = (reply.gives && items[reply.gives]) || "bunu";
  const lines: Record<string, string> = {
    need: `Tam da aradığım şey! Al, sana da ${gift} vereyim.`,
    glad: `İyi olur. Karşılığında ${gift} verebilirim.`,
    wants: `Tam işime yarar. Al, ${gift} de senin olsun.`,
    friend: `Pek ihtiyacım yok ama bize iyiliğin dokundu. Al, ${gift} vereyim.`,
    owed: `O gün çok yardımın dokundu. Sana ${gift} ayırdım.`,
    young: "Bunlar benim değil. Evdekilere sormalısın.",
    wronged: "Yaptığından sonra seninle alışveriş etmem.",
    busy: "Seninle bugün zaten alışveriş yaptık. Yarın uğra.",
    spare: "Bugün elimde verebileceğim bir şey kalmadı.",
    own: "Bende bundan bolca var zaten.",
    "no-use": "Kusura bakma, işime yaramaz.",
    "not-owed": "Sana bir borcum olduğunu hatırlamıyorum.",
    pack_full: "Çantanda yer yok. Önce bir şey bırakman gerek.",
  };
  return lines[reply.why ?? ""] ?? reply.words ?? "";
}

/**
 * How somebody begins to ask the stranger for something (C132), as who they are: a child calls out, someone
 * old calls the stranger near. Said before {@link needWords}, so the ask does not come out of nowhere.
 */
export function needAddress(age: number, turkish: boolean): string {
  if (age < 13) return turkish ? "Hey! Yabancı!" : "Hey! Stranger!";
  if (age < 18) return turkish ? "Baksana." : "Hey, you.";
  if (age >= 65) return turkish ? "Evlat, bir dakika." : "You there. A moment.";
  return turkish ? "Bakar mısın?" : "Excuse me.";
}

/** What they say when the stranger comes by again before it is done (C132): they remember asking. */
export function needAgain(need: import("@echo/planet").Need, age: number, turkish: boolean): string {
  if (need.verb === "tend") return turkish ? "Tarlaya bakabildin mi?" : "Did you get to the field?";
  if (need.verb === "tidy") return turkish ? "Mezara uğrayabildin mi?" : "Did you get up to the grave?";
  if (age < 13) return turkish ? "Bulabildin mi?" : "Did you find any?";
  return turkish ? "Bir şey çıktı mı?" : "Any luck?";
}

export function needWords(need: import("@echo/planet").Need, turkish: boolean) {
  if (!turkish) return need.text.replace(/([^.!?])$/, "$1.");
  if (need.goal?.kind === "own-house") return "Evin duvarını örüyorum. Yassı bir taş bulursan getirir misin?";
  if (need.goal?.kind === "own-boat") return "Tekneyi bitirmeye az kaldı. Kıyıya vurmuş sağlam bir odun bulabilir misin?";
  if (need.verb === "tend") return "Tarlayı ezmişler. Bir ucundan da sen tutar mısın?";
  if (need.verb === "tidy") return "Mezarlığa yolun düşerse taşın dibindeki otları temizleyebilir misin?";
  return need.item && items[need.item]
    ? `Elime ${items[need.item]} geçse işimi görürdü. Denk gelirsen bana getirir misin?`
    : "Biraz yardıma ihtiyacım var. Yakınımda kalır mısın?";
}

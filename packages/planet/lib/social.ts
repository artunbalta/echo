/**
 * Who in a village is close to whom, and what they say to each other (DECISIONS C49).
 *
 * THE GRAPH. Four kinds of tie, from what the substrate already knows, strongest first:
 *   family    (3) partner, parents, children, brothers and sisters;
 *   friend    (2) the close friendships C40's lives record (`befriended`);
 *   neighbour (1) the households on the next plots;
 *   workmate  (1) the nearest in age in the same trade.
 * Nothing is drawn here: the graph is a reading of lives already lived. Memoised per settlement and day.
 *
 * WORD TRAVELS ALONG IT (`deeds.ts`). What a stranger did reaches people one tie a day: a small thing
 * stays among family, a thing that matters goes on to friends, and a thing nobody will forget — a door
 * forced, a crop trampled — goes round the whole village in a few days. That replaces C45's rule
 * that word never went past family, and C49 records why.
 *
 * WHAT THEY SAY (`conversation`). Two people standing together on the green talk, and a passing stranger
 * hears them: the weather, the work, the village's news (a birth, a death, someone leaving), family
 * things, and the stranger — if what the stranger did has reached them. One opens, the other answers
 * what was said as who they are, and the first sometimes has the last word (C132). Lines are chosen
 * deterministically from the pair, the day and the hour, so two strangers passing the same pair hear the
 * same thing. No model is asked: there are thousands of pairs, and what they say is a reading of what is true.
 *
 * Pure.
 */

import { WRONGS } from "./affordances.js";
import type { LifeChange } from "./changes.js";
import { ITEMS } from "./items.js";
import { lives, present, temperamentOf } from "./life.js";
import { ageYears, hash01, occupationOn, type Occupation, type Person, type Settlement } from "./society.js";
import type { VillagePlan } from "./village.js";
import type { Deed } from "./deeds.js";
import { comingOn, gatheringsOn, type Coming } from "./events.js";
import type { Need } from "./needs.js";
import type { Weather, WeatherKind } from "./weather.js";

export type TieKind = "family" | "friend" | "neighbour" | "workmate";

export interface Tie {
  other: string;
  kind: TieKind;
  strength: 1 | 2 | 3;
}

export const SOCIAL = {
  /** Plots whose centres are this close are neighbours. */
  neighbourM: 15,
  /** How many workmates a person counts: the nearest in age in their trade. */
  workmates: 3,
} as const;

const memo = new WeakMap<Settlement, Map<string, Map<string, Tie[]>>>();

/** Everyone's ties on a day. The plan adds neighbours; without it there are none. */
export function socialGraph(s: Settlement, day: number, plan: VillagePlan | null = null): Map<string, Tie[]> {
  let byDay = memo.get(s);
  if (!byDay) {
    byDay = new Map();
    memo.set(s, byDay);
  }
  const key = `${day}/${plan ? "plan" : "none"}`;
  const known = byDay.get(key);
  if (known) return known;

  const here = s.people.filter((p) => present(s, p, day));
  const isHere = new Set(here.map((p) => p.index));
  const out = new Map<string, Tie[]>(here.map((p) => [p.id, []]));
  const seen = new Set<string>();
  const tie = (a: Person, b: Person, kind: TieKind, strength: 1 | 2 | 3) => {
    if (a.index === b.index || !isHere.has(a.index) || !isHere.has(b.index)) return;
    const k = a.index < b.index ? `${a.index}-${b.index}` : `${b.index}-${a.index}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.get(a.id)!.push({ other: b.id, kind, strength });
    out.get(b.id)!.push({ other: a.id, kind, strength });
  };

  for (const p of here) {
    if (p.partner !== null) tie(p, s.people[p.partner], "family", 3);
    for (const c of p.children) tie(p, s.people[c], "family", 3);
    if (p.parents) for (const sib of s.people[p.parents[0]].children) tie(p, s.people[sib], "family", 3);
  }
  const byId = new Map(s.people.map((p) => [p.id, p]));
  for (const [id, events] of lives(s)) {
    const a = byId.get(id);
    if (!a) continue;
    for (const e of events) if (e.kind === "befriended" && e.day <= day) for (const o of e.with) tie(a, byId.get(o)!, "friend", 2);
  }
  if (plan) {
    const home = new Map<number, { x: number; y: number }>();
    for (const plot of plan.plots) for (const h of plot.households) home.set(h, plot);
    const houseOf = (p: Person) => home.get(p.partnerDay !== null && p.partnerDay <= day ? p.household : p.bornInto);
    for (let i = 0; i < here.length; i++) {
      const hi = houseOf(here[i]);
      if (!hi || ageYears(here[i], day) < 13) continue;
      for (let j = i + 1; j < here.length; j++) {
        const hj = houseOf(here[j]);
        if (!hj || hj === hi || ageYears(here[j], day) < 13) continue;
        if (Math.hypot(hi.x - hj.x, hi.y - hj.y) <= SOCIAL.neighbourM) tie(here[i], here[j], "neighbour", 1);
      }
    }
  }
  const adults = here.filter((p) => ageYears(p, day) >= 16);
  for (const p of adults) {
    const trade = occupationOn(p, day);
    adults
      .filter((q) => q.index !== p.index && occupationOn(q, day) === trade)
      .sort((a, b) => Math.abs(a.birthDay - p.birthDay) - Math.abs(b.birthDay - p.birthDay))
      .slice(0, SOCIAL.workmates)
      .forEach((q) => tie(p, q, "workmate", 1));
  }
  byDay.set(key, out);
  return out;
}

/**
 * The day each person comes to know of a deed, and from whom: the witnesses at once, the people it
 * was done to the next morning, and then one tie a day — through family only for a small thing
 * (weight 1), through family and friends for a thing that matters (2), through everyone for a thing
 * nobody forgets (3).
 */
export function spread(s: Settlement, d: Deed, day: number, plan: VillagePlan | null = null): Map<string, { day: number; from: string | null }> {
  const graph = socialGraph(s, day, plan);
  const minStrength = d.weight === 1 ? 3 : d.weight === 2 ? 2 : 1;
  const maxHops = d.weight === 1 ? 1 : d.weight === 2 ? 2 : Infinity;
  const known = new Map<string, { day: number; from: string | null; hops: number }>();
  const queue: string[] = [];
  for (const w of d.witnesses) {
    known.set(w, { day: d.day, from: null, hops: 0 });
    queue.push(w);
  }
  for (const o of d.owners) {
    if (!known.has(o)) {
      known.set(o, { day: d.day + 1, from: null, hops: 0 });
      queue.push(o);
    }
  }
  // Earliest day first: a plain BFS is right because every hop costs the same day.
  queue.sort((a, b) => known.get(a)!.day - known.get(b)!.day);
  for (let i = 0; i < queue.length; i++) {
    const at = known.get(queue[i])!;
    if (at.hops >= maxHops) continue;
    for (const t of graph.get(queue[i]) ?? []) {
      if (t.strength < minStrength) continue;
      const next = at.day + 1;
      const was = known.get(t.other);
      if (!was || next < was.day) {
        known.set(t.other, { day: next, from: queue[i], hops: at.hops + 1 });
        queue.push(t.other);
      }
    }
  }
  const out = new Map<string, { day: number; from: string | null }>();
  for (const [id, k] of known) if (k.day <= day) out.set(id, { day: k.day, from: k.from });
  return out;
}

/**
 * Friends' circles on the green: who stands with whom in the evening. Greedy and deterministic: in id
 * order, each person not yet in a circle starts one and grows it along friendship, breadth first, up to
 * {@link CIRCLE_MAX}. Friendship is transitive enough to join half a village into one
 * ring, which nobody stands in; this keeps each circle a person and their friends. Each person's
 * circle is named by its first member's id. Only grown people under the bench age are put in circles
 * (`schedule.ts` sends no one else to the evening green).
 */
export const CIRCLE_MAX = 7;

export function friendCircles(s: Settlement, day: number): Map<string, string> {
  const graph = socialGraph(s, day);
  const byId = new Map(s.people.map((p) => [p.id, p]));
  const gathers = (id: string) => {
    const p = byId.get(id);
    const age = p ? ageYears(p, day) : 0;
    return age >= 13 && age < 68;
  };
  const friends = (id: string) =>
    (graph.get(id) ?? [])
      .filter((t) => t.kind === "friend" && gathers(t.other))
      .map((t) => t.other)
      .sort();
  const out = new Map<string, string>();
  for (const id of [...graph.keys()].sort()) {
    if (out.has(id) || !gathers(id)) continue;
    // Grow the circle along friendship, breadth first from this person, up to the limit: friendships
    // run in chains (A and B, B and C), and a circle that follows the chain keeps most of them whole.
    const circle = [id];
    out.set(id, id);
    for (let i = 0; i < circle.length && circle.length < CIRCLE_MAX; i++) {
      for (const f of friends(circle[i])) {
        if (circle.length >= CIRCLE_MAX) break;
        if (out.has(f)) continue;
        out.set(f, id);
        circle.push(f);
      }
    }
  }
  return out;
}

// ── what they say ───────────────────────────────────────────────────────────────

export interface ChatterContext {
  weather: Weather | null;
  /** Localise the same event without changing the order or count of candidates. */
  lang?: "en" | "tr";
  /** The stranger's deeds here, if this browser has them: what the village may be saying about you. */
  deeds?: readonly Deed[];
  changes?: readonly LifeChange[];
  plan?: VillagePlan | null;
  /** What each villager would ask a stranger for this week (C50, `needsOn`): it is on their mind with friends too. */
  needs?: ReadonlyMap<string, Need>;
  /**
   * What this passer-by has already heard a pair open with (C132): nobody opens with the same thing twice
   * to one stranger. It changes what is said, never whether a pair talks.
   */
  heard?: ReadonlySet<string>;
}

/** One line of a conversation, and whose (C132). */
export interface Turn {
  by: Person;
  text: string;
}

const pickOf = <T>(xs: readonly T[], u: number): T => xs[Math.min(xs.length - 1, Math.floor(u * xs.length))];

/** A line in both languages, English first. */
type Say = readonly [en: string, tr: string];
/** The other's answer to a line, and the first speaker's last word on it, if they have one. */
type Answer = readonly [reply: Say, close?: Say];
/** Who answers decides the answer: a child, someone of a trade, someone old, anyone, most particular first. */
type Answers = { any: Answer } & Partial<Record<Occupation | "child" | "old", Answer>>;
/** Some things are said only in the morning ("am") or only once the day's work is done ("pm"). */
type Topic = readonly [Say, Answers, ("am" | "pm")?];

/** The sky, as a grown-up says it: one line a speaker a day, so two pairs on one green say different things. */
const SKY: Record<WeatherKind, readonly Topic[]> = {
  storm: [
    [["Nobody's going out in that.", "Bu havada kim dışarı çıkar?"], {
      any: [["Not me.", "Ben çıkmam."]],
      fisher: [["The boats are tied fast.", "Tekneleri sıkıca bağladım."]],
      child: [["I want to see the waves!", "Ben dalgaları görmek istiyorum!"], ["You'll stay in.", "Evde kalacaksın."]],
    }],
    [["The boats stayed in, at least.", "Neyse ki tekneler kıyıda."], {
      any: [["Just as well.", "İyi ki de."]],
      fisher: [["Mine's pulled right up.", "Benimkini iyice yukarı çektim."]],
    }],
    [["Listen to it.", "Rüzgârı duyuyor musun?"], {
      any: [["It'll blow out by night.", "Geceye diner."]],
      old: [["I've heard worse.", "Daha betersini duydum."]],
      child: [["Will the roof fly off?", "Çatı uçacak mı?"], ["No. Come here.", "Yok. Gel buraya."]],
    }],
    [["My roof won't last another one of these.", "Çatı bir fırtına daha kaldırmaz."], {
      any: [["I'll help you with it.", "Ben yardım ederim."], ["Tomorrow, then.", "Yarın o zaman."]],
      carpenter: [["I'll look at it tomorrow.", "Yarın bir bakarım."], ["Thank you.", "Sağ ol."]],
    }],
  ],
  rain: [
    [["It's set in for the day.", "Bu yağmur akşama kadar sürer."], {
      any: [["Let it. We need it.", "Yağsın. İhtiyacımız var."]],
      child: [["Can we still go out?", "Yine de çıkabilir miyiz?"], ["In your boots.", "Çizmelerini giy."]],
    }],
    [["The fields could use it.", "Toprağın suya ihtiyacı vardı."], {
      any: [["Not this much.", "Bu kadarına değil."]],
      farmer: [["Mine could. The barley was dry.", "Benimkinin vardı. Arpa kurumuştu."]],
    }],
    [["Wet again.", "Yine ıslandık."], {
      any: [["Come in and dry off.", "Gel, içeride kurulan."]],
      fisher: [["Wet's the job.", "Bizim iş zaten ıslak."]],
    }],
    [["I'll not get my washing dry.", "Bugün de çamaşırlar kurumayacak."], {
      any: [["Hang it by the fire.", "Ocağın yanına as."]],
    }],
  ],
  fog: [
    [["Can't see past the well.", "Kuyunun ötesi görünmüyor."], {
      any: [["Then stay close.", "Yakında dur o zaman."]],
      fisher: [["I'll wait till it lifts.", "Kalkmasını bekleyeceğim."]],
    }],
    [["Thick as wool, this.", "Süt gibi sis çöktü."], {
      any: [["It'll lift soon.", "Birazdan açılır."]],
      child: [["Good for hiding!", "Saklanmak için iyi!"]],
    }],
    [["Mind you don't walk into the well.", "Aman, kuyuya dikkat et."], {
      any: [["I know where it is.", "Yerini biliyorum."], ["Even so.", "Yine de."]],
      child: [["I'll be careful!", "Dikkat ederim!"]],
    }],
  ],
  snow: [
    [["Snow, already.", "Şimdiden kar mı?"], {
      any: [["Early this year.", "Bu yıl erken geldi."]],
      old: [["My bones said so.", "Kemiklerim söylemişti."]],
      child: [["Can we go out in it?", "Dışarı çıkabilir miyiz?"], ["Wrap up first.", "Önce sıkı giyin."]],
    }],
    [["The little ones will be out in it.", "Çocuklar birazdan dışarı doluşur."], {
      any: [["Let them. We did.", "Bırak. Biz de çıkardık."]],
      child: [["Can I go?", "Ben de gidebilir miyim?"], ["Go on.", "Hadi git."]],
    }],
    [["Cold enough for you?", "Sen de üşüdün mü?"], {
      any: [["To the bone.", "İliklerime kadar."]],
      smith: [["Not by the forge.", "Ocağın başında değil."]],
    }],
  ],
  cloudy: [
    [["It'll rain before long.", "Birazdan yağar."], {
      any: [["Then I'll hurry.", "Acele edeyim o zaman."]],
      farmer: [["Good. The ground's hard.", "İyi. Toprak sertleşti."]],
    }],
    [["Grey old day.", "Bugün de güneş yüzünü göstermedi."], {
      any: [["They all are, lately.", "Son günlerde hep böyle."]],
    }],
  ],
  clear: [
    [["Fine day for it.", "Tam dışarıda çalışılacak hava."], {
      any: [["Too fine to be inside.", "İçeride durulmaz."]],
      fisher: [["Flat sea. Good for the nets.", "Deniz çarşaf gibi. Ağlara iyi."]],
      farmer: [["Hay weather.", "Ot biçme havası."]],
    }],
    [["Warm, for once.", "Nihayet biraz ısındık."], {
      any: [["Make the most of it.", "Tadını çıkar."]],
      old: [["Sit in the sun with me.", "Gel, güneşte otur benimle."], ["A while, then.", "Biraz, o zaman."]],
    }],
    [["You don't get many like this.", "Her gün böyle olsa keşke."], {
      any: [["No, you don't.", "Ah, keşke."]],
    }],
  ],
};

/** The sky after dark, for whoever is still out in it. */
const SKY_NIGHT: Record<WeatherKind, Topic> = {
  clear: [["Stars out tonight.", "Bu gece yıldızlar çıkmış."], { any: [["Cold by morning, then.", "Sabaha soğuk olur."]], old: [["I used to count them.", "Eskiden onları sayardım."]] }],
  cloudy: [["No moon tonight.", "Bu gece ay yok."], { any: [["Mind your step, then.", "Adımına dikkat et o zaman."]] }],
  rain: [["Still raining.", "Hâlâ yağıyor."], { any: [["It'll stop by morning.", "Sabaha diner."]] }],
  storm: [["Listen to that wind.", "Şu rüzgârı dinle."], { any: [["Stay in tonight.", "Bu gece evde kal."]], fisher: [["I tied the boat twice.", "Tekneyi iki kez bağladım."]] }],
  fog: [["Can't see a lamp in this.", "Bu siste fener bile görünmüyor."], { any: [["Walk slowly, then.", "Yavaş yürü o zaman."]] }],
  snow: [["Snowing in the dark.", "Karanlıkta kar yağıyor."], { any: [["White by morning.", "Sabaha her yer bembeyaz."]] }],
};

/** The sky, as a child says it. */
const SKY_CHILD: Record<WeatherKind, Topic> = {
  storm: [["I'm scared of the thunder.", "Gök gürültüsünden korkuyorum."], { any: [["It can't hurt you inside.", "İçeride sana bir şey olmaz."]], child: [["Me too.", "Ben de."]] }],
  rain: [["Puddles!", "Su birikintisi!"], { any: [["Not in those shoes.", "O ayakkabılarla olmaz."]], child: [["Race you through them!", "Hadi, içinden koşalım!"]] }],
  fog: [["Let's play hide and seek.", "Saklambaç oynayalım."], { any: [["Not near the water.", "Suya yakın olmaz."]], child: [["You count!", "Sen say!"], ["Not fair!", "Haksızlık!"]] }],
  snow: [["Snowball fight!", "Kartopu savaşı!"], { any: [["Gloves first.", "Önce eldiven."]], child: [["You're on!", "Hadi bakalım!"]] }],
  cloudy: [["Is it going to rain?", "Yağmur yağacak mı?"], { any: [["Soon, by the look of it.", "Birazdan, bu gidişle."]], child: [["Hope so.", "Umarım."]] }],
  clear: [["Race you to the well!", "Kuyuya kadar yarışalım!"], { any: [["Walk, don't run.", "Koşma, yürü."]], child: [["You'll lose!", "Kaybedeceksin!"]] }],
};

/** The day's work, by trade, said by whoever does it, and answered by whoever hears it. */
const WORK: Partial<Record<Occupation, readonly Topic[]>> = {
  fisher: [
    [["Going out when the tide turns.", "Gelgit dönünce çıkacağım."], {
      any: [["Good luck out there.", "Rastgele."]],
      fisher: [["I'll be right behind you.", "Ben de arkandan gelirim."]],
      old: [["Watch the sky.", "Gökyüzüne dikkat et."]],
    }, "am"],
    [["Poor catch today.", "Bugün ağlar boş kaldı."], {
      any: [["Tomorrow, then.", "Yarın olur."]],
      fisher: [["Mine too. They've gone deep.", "Benimki de. Balık derine kaçmış."]],
      old: [["It comes and goes. Always has.", "Gelir gider. Hep öyleydi."]],
    }, "pm"],
    [["The nets need mending again.", "Ağlar yine yırtılmış."], {
      any: [["I'll help after supper.", "Akşam yemekten sonra yardım ederim."], ["I'd be glad.", "Çok iyi olur."]],
      weaver: [["Bring them to me.", "Bana getir."], ["Thank you.", "Sağ ol."]],
      child: [["Can I help?", "Ben de yardım edebilir miyim?"], ["Small hands are good for knots.", "Küçük eller düğüme iyi gelir."]],
    }],
  ],
  farmer: [
    [["The barley's coming on.", "Arpa boy atmış, gördün mü?"], {
      any: [["We'll eat this winter, then.", "Bu kış karnımız doyar."]],
      farmer: [["Mine's behind yours.", "Benimki seninkinin gerisinde."]],
    }],
    [["A long day in the field ahead.", "Tarlada uzun bir gün beni bekliyor."], {
      any: [["Take bread with you.", "Yanına ekmek al."]],
      farmer: [["Mine too.", "Benimki de."]],
    }, "am"],
    [["My back, after today.", "Bugün belim koptu."], {
      any: [["Sit down a while.", "Biraz otur."]],
      healer: [["Come by. I've something for it.", "Uğra. Bir merhemim var."]],
      old: [["Wait till you're my age.", "Benim yaşıma gel de gör."]],
    }, "pm"],
  ],
  herder: [[["One of the ewes is limping.", "Koyunlardan biri topallıyor."], {
    any: [["Poor thing.", "Yazık."]],
    healer: [["Bring her round.", "Getir, bir bakayım."]],
    herder: [["Look at the hoof. A stone, likely.", "Toynağına bak. Taş kaçmıştır."]],
  }]],
  forester: [
    [["The big oak comes down today.", "Koca meşe bugün devrilecek."], {
      any: [["Shame. It's older than all of us.", "Yazık. Hepimizden yaşlı."]],
      carpenter: [["Save me the heartwood.", "Özünü bana ayır."], ["It's yours.", "Senindir."]],
    }, "am"],
    [["Felled the big oak today.", "Bugün koca meşeyi kestim."], {
      any: [["It was older than all of us.", "O ağaç hepimizden yaşlıydı."]],
      carpenter: [["Save me the heartwood.", "Özünü bana ayır."], ["It's yours.", "Senindir."]],
    }, "pm"],
  ],
  miner: [[["Another seam gone dry.", "Bir damar daha bitti."], {
    any: [["There's always another.", "Bir yenisi çıkar."]],
    miner: [["We'll dig west tomorrow.", "Yarın batıya doğru kazarız."]],
  }]],
  stonecutter: [[["The stone's splitting wrong.", "Taş ters çatlıyor."], {
    any: [["The frost got into it.", "Don girmiştir."]],
    stonecutter: [["Follow the grain.", "Damarını takip et."]],
  }]],
  smith: [[["The forge keeps going out.", "Ocak durmadan sönüyor."], {
    any: [["The damp gets in.", "Rutubetten."]],
    carpenter: [["I'll bring you dry wood.", "Sana kuru odun getiririm."], ["Do.", "Getir."]],
  }]],
  potter: [[["Half the kiln cracked.", "Fırının yarısı çatladı."], { any: [["Bad clay?", "Kil mi kötüydü?"], ["Bad fire.", "Ateş kötüydü."]] }]],
  weaver: [[["The loom's eating my days.", "Tezgâh bütün günümü yiyor."], { any: [["It shows. Fine cloth.", "Belli. Güzel kumaş."]] }]],
  carpenter: [[["A splinter. Again.", "Yine kıymık battı."], {
    any: [["Let me see.", "Göster bakayım."]],
    healer: [["Come here. I'll get it out.", "Gel, çıkarayım."]],
  }]],
  healer: [[["Coughing in three houses now.", "Üç evde öksürük var artık."], { any: [["Is it bad?", "Kötü mü?"], ["Not yet.", "Henüz değil."]] }]],
  teacher: [[["The children won't sit still.", "Çocuklar yerinde durmuyor."], {
    any: [["Were we any better?", "Biz daha mı iyiydik?"]],
    child: [["It wasn't me!", "Ben değildim!"]],
  }]],
  trader: [[["Nobody's buying.", "Kimse bir şey almıyor."], { any: [["Wait for market day.", "Pazarı bekle."]] }]],
  carter: [[["The road's all ruts.", "Yol çukur içinde."], { any: [["Somebody should fill them.", "Biri doldursa keşke."], ["Somebody. Not me.", "Biri. Ben değil."]] }]],
  innkeeper: [[["Not one traveller this week.", "Bu hafta tek yolcu gelmedi."], { any: [["They'll come.", "Gelirler."]] }]],
  labourer: [[["My hands are raw from the stone.", "Taştan ellerim yara oldu."], { any: [["Rest them a while.", "Biraz dinlendir."]] }]],
};

/** What one says, what the other answers, and the first one's last word, in the context's language. */
interface Opening {
  text: string;
  reply: string | null;
  close: string | null;
}

/** `a` is one of `b`'s parents. */
const parentOf = (a: Person, b: Person) => b.parents !== null && b.parents.includes(a.index);
const siblings = (a: Person, b: Person) =>
  a.index !== b.index && a.parents !== null && b.parents !== null && (a.parents[0] === b.parents[0] || a.parents[1] === b.parents[1]);
/** Partner, parent, child, brother or sister. */
const kin = (a: Person, b: Person) => a.partner === b.index || b.partner === a.index || parentOf(a, b) || parentOf(b, a) || siblings(a, b);

/**
 * A conversation between two people standing together (C49, C132), or null for a pair that is quiet just
 * now: one says something true of the village, of the day or of the stranger; the other answers THAT, as
 * who they are (a fisher hears of a storm as a fisher, a child as a child, family as family); and the first
 * sometimes has the last word. Two or three short lines, never one said twice. The same pair, day and hour
 * always say the same thing, for every passer-by, except that nobody opens twice with what this passer-by
 * has already heard ({@link ChatterContext.heard}).
 */
export function conversation(s: Settlement, speaker: Person, listener: Person, day: number, hour: number, ctx: ChatterContext): Turn[] | null {
  const slot = Math.floor(hour * 48); // a new exchange every half hour of the world's day
  const key = speaker.index < listener.index ? `${speaker.id}+${listener.id}` : `${listener.id}+${speaker.id}`;
  const u = hash01(`${key}/chatter/${day}/${slot}`);
  if (u < 0.35) return null; // not every pair talks every half hour
  const v = hash01(`${key}/chatter/${day}/${slot}/what`);
  const options = openings(s, speaker, listener, day, hour, ctx, hash01(`${key}/chatter/${day}/${slot}/answer`));
  const fresh = ctx.heard?.size ? options.filter((o) => !ctx.heard!.has(o.text)) : options;
  if (fresh.length === 0) return null;
  const o = pickOf(fresh, v);
  const turns: Turn[] = [{ by: speaker, text: o.text }];
  if (o.reply && o.reply !== o.text) {
    turns.push({ by: listener, text: o.reply });
    if (o.close && o.close !== o.text && o.close !== o.reply) turns.push({ by: speaker, text: o.close });
  }
  return turns;
}

/** The first line of {@link conversation}: what a passer-by hears one of a pair say. */
export function chatter(s: Settlement, speaker: Person, listener: Person, day: number, hour: number, ctx: ChatterContext): string | null {
  return conversation(s, speaker, listener, day, hour, ctx)?.[0].text ?? null;
}

/** Everything the speaker might open with, each with the listener's answer: the same count and order in every language. */
function openings(s: Settlement, speaker: Person, listener: Person, day: number, hour: number, ctx: ChatterContext, w: number): Opening[] {
  const tr = ctx.lang === "tr";
  const byId = new Map(s.people.map((p) => [p.id, p]));
  const options: Opening[] = [];
  const say = (x: Say) => x[tr ? 1 : 0];
  const line = (text: Say, answer: Answer | null): Opening => ({ text: say(text), reply: answer ? say(answer[0]) : null, close: answer?.[1] ? say(answer[1]) : null });
  const age = (p: Person) => ageYears(p, day);
  const isChild = (p: Person) => age(p) < 13;
  const tradeOf = (p: Person) => (age(p) >= 16 ? occupationOn(p, day) : null);
  const answerOf = (a: Answers, p: Person): Answer => {
    const t = tradeOf(p);
    return (isChild(p) ? a.child : undefined) ?? (t ? a[t] : undefined) ?? (age(p) >= 65 ? a.old : undefined) ?? a.any;
  };
  const topic = ([text, answers]: Topic) => line(text, answerOf(answers, listener));

  // The stranger, if what they did has reached the speaker; answered by whether it has reached the listener too.
  for (const d of ctx.deeds ?? []) {
    if (day - d.day > 20) continue;
    const reach = spread(s, d, day, ctx.plan ?? null);
    const k = reach.get(speaker.id);
    if (!k) continue;
    const name = d.thingName;
    const lines: Record<string, Say> = {
      "force-door": [`That stranger forced the door of ${name}. In broad day.`, "Yabancı güpegündüz kapıyı zorlamış. Duydun mu?"],
      trample: d.kind === "grave" ? [`The stranger walked right over ${name}. Can you credit it?`, "Yabancı mezarın üstünden geçmiş. Pes doğrusu."] : [`Someone saw the stranger trampling ${name}.`, "Yabancıyı tarlayı çiğnerken görmüşler."],
      "pick-up": ["The stranger's been helping themselves, I hear.", "Yabancı başkasının malını almış diyorlar."],
      board: [`The stranger took ${name} out. Didn't ask.`, "Yabancı tekneyi alıp çıkmış. İzin bile istememiş."],
      moor: [`The stranger brought ${name} back, at least.`, "Yabancı en azından tekneyi geri getirmiş."],
      tend: [`The stranger helped weed ${name}. Without being asked.`, "Yabancı kimse söylemeden tarlanın otlarını ayıklamış."],
      tidy: [`Someone's been tending ${name}. The stranger, they say.`, "Mezarın başını temizleyen o yabancıymış."],
      give: [`The stranger left ${ITEMS[d.item ?? ""]?.name ?? "a gift"} at ${name}.`, "Yabancı bir hediye bırakmış."],
      work: ["The stranger did a shift at the mine. Not bad at it, either.", "Yabancı madende çalışmış. Eli yatkınmış hani."],
      "peer-in": ["I saw the stranger looking in at windows.", "Yabancıyı pencereden içeri bakarken gördüm."],
      stroke: [`The stranger's made a friend of ${name}.`, "Yabancı hayvanlarla hemen dost olmuş."],
      feed: d.kind === "hen" ? ["The stranger was feeding the hens, if you please.", "Yabancı tavuklara yem veriyordu."] : [`The stranger's been feeding ${name}. Spoiling it.`, "Yabancı yine elinden besliyormuş. Alışacak şimdi."],
      play: [`I saw the stranger playing with ${name}. Like a child.`, "Yabancıyı gördün mü? Çocuk gibi oynuyordu."],
      shoo: [`The stranger shooed ${name} off. Didn't care for that.`, "Yabancı hayvanı kovaladı. Hiç hoşuma gitmedi."],
      chase: [`The stranger's been chasing ${name} about. What for?`, "Yabancı neden hayvanın peşinden koşup duruyor?"],
      attend: d.kind === "grave" ? ["The stranger came to the burial. Stood at the back, quiet.", "Yabancı da cenazeye geldi. Arkada sessizce durdu."] : d.kind === "villager" ? ["The stranger came to the wedding, did you see?", "Yabancı da düğüne gelmiş, gördün mü?"] : ["The stranger called at the door for the baby, with the rest of us.", "Yabancı da bebeği görmeye uğradı."],
    };
    const wrong = WRONGS.has(d.reading);
    const knows = reach.has(listener.id);
    const teller = k.from ? (byId.get(k.from)?.given ?? null) : null;
    const source: Say = d.witnesses.includes(speaker.id) ? ["I did. With my own eyes.", "Ben gördüm. Kendi gözümle."] : d.owners.includes(speaker.id) ? ["It was ours.", "Bizimkiydi."] : teller ? [`${teller} told me.`, `${teller} söyledi.`] : ["Everyone's saying it.", "Herkes bunu konuşuyor."];
    const l = lines[d.verb];
    const answer: Answer = wrong
      ? knows
        ? pickOf<Answer>([[["I heard. Keep an eye on them.", "Duydum. Gözümüz üstünde olsun."]], [["I heard. Lock your door.", "Duydum. Kapını kilitle."]]], w)
        : !l ? [["Why? What's happened?", "Neden? Ne oldu ki?"], ["You'll hear.", "Duyarsın."]]
        : d.verb === "peer-in" ? [["You saw it yourself?", "Kendin mi gördün?"], ["With my own eyes.", "Kendi gözümle."]]
        : [["No! Who saw it?", "Yok artık! Kim gördü?"], source]
      : knows
        ? [["I heard. Good of them.", "Duydum. İyi etmiş."]]
        : [["Did they? Good.", "Öyle mi? İyi."], ["Not every stranger's trouble.", "Her yabancı dert değil."]];
    if (l) options.push(line(l, answer), line(l, answer)); // the stranger is the news, when there is news
    if (wrong && d.weight >= 3) options.push(line(l ?? ["That stranger. I don't like it.", "O yabancıya pek güvenemiyorum."], answer));
  }
  // The sky: a child's own words for it, a grown-up's one line of the day.
  if (ctx.weather) {
    if (isChild(speaker)) options.push(topic(SKY_CHILD[ctx.weather.kind] ?? SKY_CHILD.clear));
    else if (hour < 0.25 || hour > 0.8) options.push(topic(SKY_NIGHT[ctx.weather.kind] ?? SKY_NIGHT.clear));
    else {
      const lines = SKY[ctx.weather.kind] ?? SKY.clear;
      options.push(topic(lines[Math.floor(hash01(`${speaker.id}/sky/${day}`) * lines.length)]));
    }
  }
  // The work, for whoever is old enough to have a trade.
  const trade = tradeOf(speaker);
  if (trade) for (const t of WORK[trade] ?? []) if (t[2] === undefined || (t[2] === "am") === hour < 0.45) options.push(topic(t));
  // What is on their mind this week (C50): the thing they would ask a stranger for, and whether the other can help.
  const need = ctx.needs?.get(speaker.id);
  if (need) {
    const t: Topic | null =
      need.goal?.kind === "own-boat"
        ? [["Still short of wood for the boat.", "Tekneye hâlâ kereste lazım."], {
            any: [["Try the shore. The sea brings wood in.", "Kıyıya bak. Deniz odun getirir."]],
            forester: [["I've some put by. Come and take it.", "Bende kenara ayrılmış var. Gel al."], ["I will. Thank you.", "Gelirim. Sağ ol."]],
            carpenter: [["I've offcuts. Come by.", "Bende artık parçalar var. Uğra."], ["I will. Thank you.", "Gelirim. Sağ ol."]],
          }]
        : need.goal?.kind === "own-house"
          ? [["The walls eat stone faster than I can find it.", "Duvara taş yetiştiremiyorum."], {
              any: [["The stream bed's full of it.", "Dere yatağı taş dolu."]],
              stonecutter: [["I've stone to spare.", "Bende fazla taş var."], ["You're a friend.", "Sen gerçek dostsun."]],
              miner: [["Take what we throw out.", "Bizim attıklarımızı al."], ["You're a friend.", "Sen gerçek dostsun."]],
            }]
          : need.verb === "tend"
            ? [["Have you seen what was done to our field?", "Tarlamızı ne hâle getirmişler, gördün mü?"], {
                any: [["I saw. Who'd do that?", "Gördüm. Kim yapar bunu?"], ["I mean to find out.", "Öğreneceğim."]],
                farmer: [["I'll help you put it right.", "Düzeltmene yardım ederim."], ["Thank you.", "Sağ ol."]],
              }]
            : need.verb === "tidy"
              ? [["I've let the grave go. I must get up there.", "Mezarın başı ot bürüdü. Bir ara uğramalıyım."], {
                  any: [["I'll come with you.", "Seninle gelirim."], ["Tomorrow, then.", "Yarın o zaman."]],
                }]
              : need.item
                ? [[`I could do with ${ITEMS[need.item]?.name ?? "a hand"}.`, "Lazım olanı bir türlü bulamadım. Sen de göz kulak olur musun?"], {
                    any: pickOf<Answer>([[["I'll keep an eye out.", "Gözümü açık tutarım."]], [["Ask the stranger. They find things.", "Yabancıya sor. O bulur."]]], w),
                    child: [["I know where there's one!", "Ben nerede olduğunu biliyorum!"], ["Show me!", "Göster!"]],
                  }]
                : null;
    if (t) options.push(topic(t));
  }
  // The day's burial, wedding or callers, and what is coming (C52): the talk of the village today, answered
  // as family answers, or as a neighbour does.
  if (ctx.plan) {
    for (const g of gatheringsOn(s, ctx.plan, day)) {
      const n = (id: string) => byId.get(id)?.given ?? "them";
      const mine = g.family.includes(speaker.id) || g.centre.includes(speaker.id);
      const theirs = g.family.includes(listener.id) || g.centre.includes(listener.id);
      if (g.kind === "funeral") {
        const dead = n(g.about[0]);
        if (mine)
          options.push(
            line([`I don't know how we'll manage without ${dead}.`, `${dead} olmadan ne yapacağız bilmiyorum.`], theirs ? [["Nor do I.", "Ben de bilmiyorum."]] : [["You will. We're all here.", "Yapacaksınız. Hepimiz buradayız."]]),
            line([`${dead} would have hated all this fuss.`, `${dead} bu kadar telaşı hiç sevmezdi.`], [[`${dead} would have laughed at us.`, `${dead} görse bize gülerdi.`]]),
          );
        else if (hour < g.t0)
          options.push(
            theirs
              ? line([`I'm sorry about ${dead}.`, `${dead} için başın sağ olsun.`], [["Thank you. Come this afternoon.", "Sağ ol. Öğleden sonra gel."], ["I will.", "Gelirim."]])
              : line([`They bury ${dead} this afternoon.`, `Bugün öğleden sonra ${dead} için toplanıyoruz.`], [["I know. I'll be there.", "Biliyorum. Geleceğim."]]),
            theirs
              ? line([`${dead} was always good to me.`, `${dead} bana hep iyi davranırdı.`], [["To everyone.", "Herkese öyleydi."]])
              : line([`Are you going up to the yard for ${dead}?`, `${dead} için mezarlığa gidecek misin?`], pickOf<Answer>([[["I am. Walk with me.", "Gideceğim. Beraber gidelim."]], [["I can't. Say goodbye for me.", "Gelemiyorum. Benim yerime de veda et."]]], w)),
          );
        else if (hour > g.t1)
          options.push(
            line([`The whole village came out for ${dead}.`, `${dead} için bütün köy geldi.`], theirs ? [["It meant a lot to us.", "Bizim için çok anlamlıydı."]] : [[`${dead} was owed that.`, `${dead} bunu hak etmişti.`]]),
            line([`It was a good send-off, for ${dead}.`, `${dead} için güzel bir veda oldu.`], [["It was. I'll miss them.", "Öyleydi. Çok özleyeceğim."]]),
          );
      } else if (g.kind === "wedding") {
        const [a, b] = g.about.map(n);
        const wed = g.about.includes(speaker.id);
        if (hour < g.t0)
          options.push(
            wed
              ? line(["I can't eat a thing.", "Boğazımdan bir şey geçmiyor."], [["Nerves. You'll be fine.", "Heyecandandır. Bir şey olmaz."]])
              : line([`${a} and ${b} are married this afternoon!`, `${a} ile ${b} bugün evleniyor!`], theirs ? [["I know! I've been baking since dawn.", "Biliyorum! Sabahtan beri hamur açıyorum."]] : [["At last!", "Nihayet!"]]),
            line(["I've not a thing to wear to the wedding.", "Düğüne giyecek bir şeyim yok."], [["Wear the blue. It suits you.", "Maviyi giy. Sana yakışıyor."]]),
          );
        else if (hour > g.t1)
          options.push(
            wed
              ? line(["I'm married!", "Evlendim!"], [["You are! Be happy.", "Evlendin! Mutlu ol."]])
              : line([`Did you see ${a}'s face?`, `${a} ne kadar mutluydu, gördün mü?`], [["I've never seen anyone so happy.", "Hiç böyle mutlu birini görmemiştim."]]),
            line([`${a} and ${b}. Who'd have thought it.`, `${a} ile ${b}… Kimin aklına gelirdi?`], [["I did. I saw it coming.", "Ben tahmin etmiştim."]]),
          );
      } else if (hour < g.t1) {
        const baby = n(g.about[0]);
        options.push(
          mine
            ? line(["Come and see the baby. Quietly.", "Gel, bebeği gör. Sessizce."], [["I will. What's the name?", "Gelirim. Adı ne?"], [`${baby}.`, `${baby}.`]])
            : line(["Have you been to see the new baby?", "Bebeği görmeye gittin mi?"], theirs ? [["It's ours! Come by.", "Bizim bebek! Uğrasana."]] : pickOf<Answer>([[["This morning. So small.", "Sabah gittim. Minicik."]], [["Not yet. Is it well?", "Daha değil. İyi mi?"], ["Loud, I'm told.", "Sesi çok çıkıyormuş."]]], w)),
        );
      }
    }
    for (const c of comingOn(s, ctx.plan, day, ctx.changes ?? [])) {
      if (c.day === day && c.kind !== "expecting" && c.kind !== "ailing" && c.kind !== "omen") continue; // today's gatherings are above
      if (c.about.includes(speaker.id) || c.about.includes(listener.id)) continue; // nobody is told their own news
      const [a, b] = c.about.map((id) => byId.get(id)?.given ?? (tr ? "Komşumuz" : "them"));
      const news: Record<Coming["kind"], string> = {
        expecting: `${a} her an doğurabilir. Bir uğrasak mı?`,
        ailing: `${a} hastaymış, yataktan kalkamıyormuş.`,
        omen: `${a} bu havada ${c.day === day ? "bugün" : "yarın"} balığa çıkacakmış. İçim rahat değil.`,
        funeral: `${a} bugün vefat etti. Yarın öğleden sonra uğurlayacağız.`,
        wedding: `${a} ile ${b} meydanda evlenecekmiş. ${c.day === day + 1 ? "Düğün yarın." : "Düğüne " + (c.day - day) + " gün kalmış."}`,
        naming: "Bebeği görmeye gidecek misin?",
      };
      const answers: Record<Coming["kind"], Answer> = {
        expecting: [["I'll take some soup round.", "Ben bir çorba götürürüm."]],
        ailing: [[`I'll look in on ${a}.`, "Bir uğrayıp bakarım."]],
        omen: [[`Tell ${a} to wait a day.`, "Söyle, bir gün beklesin."], ["As if anyone listens.", "Sanki dinleyen var."]],
        funeral: [["I'll be there.", "Orada olacağım."]],
        wedding: [["About time.", "Vakti gelmişti."]],
        naming: [["I'll go tomorrow.", "Yarın giderim."]],
      };
      const answer = answers[c.kind];
      options.push({ text: tr ? news[c.kind] : `${c.words}.`, reply: say(answer[0]), close: answer[1] ? say(answer[1]) : null });
    }
  }
  // The village's news: who has decided to leave, who is new, who is gone, whose boat is coming on.
  for (const c of ctx.changes ?? []) {
    const p = byId.get(c.person);
    if (!p || day - c.madeDay > 30 || p.id === speaker.id) continue;
    const you = p.id === listener.id;
    const close = kin(listener, p);
    if (c.kind === "leave" && p.leftDay > day)
      options.push(
        you
          ? line(["You're leaving, they say.", "Gidiyormuşsun, duydum."], [["I am. It's time.", "Evet. Vakti geldi."]])
          : line(c.toCell ? [`${p.given}'s off to another village, they say.`, `${p.given} başka köye taşınacakmış.`] : [`${p.given}'s leaving, they say.`, `${p.given} gidiyormuş. Duydun mu?`], close ? [["I know. We can't stop them.", "Biliyorum. Durduramıyoruz."]] : [["Why? This is home.", "Neden ki? Burası yuvası."], ["Who knows.", "Kim bilir."]]),
      );
    if (c.kind === "arrive" && c.day <= day && p.fromCell !== null) {
      const warm = temperamentOf(s, p)[0];
      const like: Say = warm >= 0.2 ? ["Kind. Laughs a lot.", "İyi biri. Çok güler."] : warm <= -0.2 ? ["Quiet. Keeps to themselves.", "Sessiz. Kendi hâlinde."] : ["Hard to say yet.", "Daha belli değil."];
      options.push(
        you ? line(["Settling in?", "Alışabildin mi?"], [["Slowly.", "Yavaş yavaş."]]) : line([`Have you met ${p.given}? Come from another village.`, `${p.given} ile tanıştın mı? Başka köyden geldi.`], [["Not yet. What are they like?", "Daha değil. Nasıl biri?"], like]),
        you ? line(["Found your way about yet?", "Yolları öğrenebildin mi?"], [["Mostly.", "Çoğunu."]]) : line([`${p.given} still doesn't know where anything is.`, `${p.given} hâlâ yolları karıştırıyor.`], [["Show them round, then.", "Gezdirsene o zaman."], ["I might.", "Belki."]]),
      );
    }
    if (c.kind === "trade") options.push(you ? line(["A new trade, I hear.", "Yeni bir işe başlamışsın."], [["Somebody had to.", "Biri yapacaktı."]]) : line([`${p.given}'s gone and taken up the ${c.occupation}'s trade, of all things.`, `${p.given} bambaşka bir işe başlamış.`], [["Good luck to them.", "Hayırlı olsun."]]));
    if (c.kind === "met" && c.goal === "own-boat") options.push(line([`${p.given}'s boat is coming on. Somebody brought wood for it.`, `${p.given} tekneyi ilerletmiş. Biri kereste getirmiş.`], [["Good. It's been long enough.", "İyi. Epey oldu."]]));
    if (c.kind === "met" && c.goal === "own-house") options.push(line([`${p.given}'s walls are going up. Somebody's been bringing stone.`, `${p.given} duvar örüyor. Birileri taş taşımış.`], [["I'll help with the roof.", "Çatıya ben de yardım ederim."]]));
  }
  // The dead of the month, and the month's new children.
  const recent = s.people.filter((p) => p.deathDay <= day && day - p.deathDay < 30 && present(s, p, p.deathDay - 1));
  for (const p of recent.slice(-2)) options.push(line([`I keep thinking about ${p.given}.`, `${p.given} aklımdan çıkmıyor.`], kin(listener, p) ? [["So do I. Every morning.", "Benim de. Her sabah."]] : [["So do I.", "Benim de."]]));
  const born = s.people.filter((p) => p.birthDay <= day && day - p.birthDay < 30 && p.parents !== null);
  for (const p of born.slice(-2)) {
    const parent = s.people[p.parents![0]];
    options.push(
      parentOf(speaker, p)
        ? line(["The baby kept us up all night.", "Bebek bütün gece uyutmadı."], [["They do that. It passes.", "Hepsi öyle. Geçer."]])
        : parentOf(listener, p)
          ? line(["How's the little one?", "Bebek nasıl?"], [["Not sleeping. Nor am I.", "Uyumuyor. Ben de uyuyamıyorum."]])
          : line([`Have you seen ${parent.given}'s little one?`, `${parent.given} bebekle nasıl, gördün mü?`], pickOf<Answer>([[["Yes. Tiny thing.", "Gördüm. Minicik."]], [["Not yet. I must.", "Daha değil. Gitmem lazım."]]], w)),
    );
  }
  // Family talk as family talks: husband and wife of supper, a parent of food and the dark, children of turns.
  if (speaker.partner === listener.index)
    options.push(
      hour < 0.5
        ? line(["I'll be late tonight.", "Bu akşam geç kalırım."], [["Again?", "Yine mi?"], ["Last time. I promise.", "Son kez. Söz."]])
        : line(["What shall we eat tonight?", "Akşama ne yesek?"], tradeOf(listener) === "fisher" ? [["Fish. What else?", "Balık. Başka ne olacak?"]] : [["Whatever's left.", "Ne kaldıysa."]]),
    );
  else if (parentOf(speaker, listener) && age(listener) < 18)
    options.push(
      hour < 0.45
        ? line(["Have you eaten?", "Bir şey yedin mi?"], [["Not yet.", "Daha değil."], ["Go on, then. There's bread.", "Hadi o zaman. Ekmek var."]])
        : line(["Home before dark.", "Hava kararmadan evde ol."], [["Yes, yes.", "Tamam, tamam."]]),
    );
  else if (parentOf(listener, speaker) && age(speaker) < 18) options.push(line(["Can I go and play?", "Oynamaya gidebilir miyim?"], [["Not far.", "Uzağa gitme."], ["I won't!", "Gitmem!"]]));
  else if (siblings(speaker, listener))
    options.push(
      isChild(speaker) && isChild(listener)
        ? line(["It's my turn.", "Sıra bende."], [["Is not.", "Değil işte."], ["Is too!", "Bende işte!"]])
        : line(["Come for supper. It's been too long.", "Akşama yemeğe gel. Çok oldu."], [["I will.", "Gelirim."]]),
    );
  // Children's own talk, and what passes between a child and a grown-up who is not theirs.
  if (isChild(speaker) && isChild(listener))
    options.push(
      line(ctx.plan?.dock ? ["I found a crab.", "Bir yengeç buldum."] : ["I found a frog.", "Bir kurbağa buldum."], [["Where? Show me!", "Nerede? Göster!"], ctx.plan?.dock ? ["Under the pier.", "İskelenin altında."] : ["By the water.", "Suyun kenarında."]]),
      line(["Hide and seek?", "Saklambaç?"], [["You count.", "Sen say."], ["Not fair!", "Haksızlık!"]]),
    );
  else if (isChild(speaker) && !kin(speaker, listener)) {
    const t = tradeOf(listener);
    options.push(line(["Can I help?", "Yardım edebilir miyim?"], [t === "fisher" ? ["Hold this net, then.", "Şu ağı tut o zaman."] : t === "farmer" ? ["Pull the weeds, then.", "Otları yol o zaman."] : ["Carry this, then.", "Şunu taşı o zaman."]]));
  } else if (isChild(listener) && !kin(speaker, listener)) {
    const mother = listener.parents ? s.people[listener.parents[0]] : null;
    if (mother && present(s, mother, day)) options.push(line(["Where's your mother?", "Annen nerede?"], [["At home.", "Evde."], ["Run along to her, then.", "Hadi, koş yanına."]]));
  }
  // The hour, between grown-ups.
  if (age(speaker) >= 13 && age(listener) >= 13) {
    if (hour >= 0.22 && hour < 0.36) options.push(line(["Up early.", "Erkencisin."], pickOf<Answer>([[["Couldn't sleep.", "Uyku tutmadı."]], [["Somebody has to be.", "Biri erken kalkacak."]]], w)));
    else if (hour >= 0.48 && hour < 0.56) options.push(line(["Eaten yet?", "Yemek yedin mi?"], [["Not yet. You?", "Daha değil. Sen?"], ["Bread and cheese.", "Ekmekle peynir."]]));
    else if (hour >= 0.74 && hour < 0.88) options.push(line(["Long day.", "Uzun bir gündü."], [["They all are.", "Hepsi öyle."]]));
    else if (hour >= 0.88 || hour < 0.2) options.push(line(["You should be asleep.", "Yatma vaktin geçti."], [["So should you.", "Seninki de."]]));
  }
  return options;
}

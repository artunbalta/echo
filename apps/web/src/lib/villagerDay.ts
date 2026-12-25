/**
 * A villager's own day, in words (DECISIONS C141): what they are at, where they have come from and where to next, what
 * they have done since they got up, and why. Read off the same plan everybody sees them walk (`DayPlan.doings`), so what they
 * say is what they did: a villager who says they fetched water fetched it, at that hour, at that well.
 *
 * Two readers. The model is told it as fact (`dayLines`, English, "you"), and the written answers say it themselves
 * (`dayAnswer`, in the stranger's language, "I"). What nobody can know beforehand is not told as to come: whom they will
 * run into on the way.
 *
 * Pure.
 */
import { SCHEDULE, WORLD_DAY_S, ageYears, dayPlans, doingAt, occupationOn, whereabouts, type Doing, type LifeChange, type Person, type Settlement, type VillagePlan, type Whereabouts } from "@echo/planet";

export interface OwnDay {
  /** What they are about now; null while they are not in the village at all. */
  now: Doing | null;
  w: Whereabouts;
  /** On their way to it, or already at it (or, with something in their hands, on their way home from it). */
  how: "going" | "at" | "back";
  /** What is behind them since they got up, in order, and what they mean to do yet. */
  done: Doing[];
  next: Doing[];
}

/** Things too small to be told as what one did, or means to do. */
const SMALL = new Set<Doing["what"]>(["waking", "rest", "nap", "indoors", "step", "bed", "company", "landing"]);

/** Their day as it stands at an hour, or null if they have none today (an infant, the ill). */
export function ownDay(s: Settlement, plan: VillagePlan, me: Person, day: number, hour: number, changes: readonly LifeChange[] = []): OwnDay | null {
  const { plans, boats, moorings } = dayPlans(s, plan, day, changes);
  const d = plans.find((x) => x.person === me.id);
  if (!d) return null;
  const i = doingAt(d, hour), now = i < 0 ? null : d.doings[i], w = whereabouts(d, hour, boats, moorings);
  // On the way: a walk of more than a step or two that is part of this. With the thing it was for in their hands, it is the way back.
  const leg = d.legs.find((l) => hour >= l.t0 && hour < l.t1 && (l.t1 - l.t0) * WORLD_DAY_S > 4);
  const been = now !== null && d.stays.some((q) => q.t0 >= now.t0 - 1e-9 && q.t1 <= hour + 1e-9 && (q.t1 - q.t0) * WORLD_DAY_S > 4);
  const how = !leg ? "at" : been && leg.carry ? "back" : been ? "at" : "going";
  // Since they got up: the night's sleep is not something done today, and a watch that began yesterday is.
  const done = now === null ? [] : d.doings.slice(0, i).filter((q) => q.what !== "bed" && q.what !== "waking");
  const next = now === null ? [] : d.doings.slice(i + 1).filter((q) => q.what !== "met");
  return { now, w, how, done, next };
}

type Two = readonly [en: string, tr: string];
/**
 * One thing in all its tenses. English goes after "I'm", "I", "I'll"; with "you" for "I" it is the model's. Turkish is the
 * whole of the sentence, first person, without its capital or its stop.
 */
interface Said {
  going: Two;
  at: Two;
  back?: Two;
  did: Two;
  will: Two;
  why: Two;
}

const HANDS: Two = ["It has to be done.", "Yapılması lazım."];
const BREAD: Two = ["It’s what feeds us.", "Ekmeğimiz ondan."];
const LEGS: Two = ["My legs wanted it.", "Bacaklarım yoruldu."];
/** Why people look for people: each has their own answer to it. */
const COMPANY: readonly Two[] = [
  ["Nobody should be alone all day.", "İnsan bütün gün yalnız durmamalı."],
  ["I like the talk.", "Konuşmayı seviyorum."],
  ["You hear things.", "Bir şeyler duyuyorsun."],
  ["The house gets quiet.", "Ev çok sessiz oluyor."],
];

/** Work, by where it is and whose. */
function workSaid(q: Doing, trade: string, my: string): Said {
  const at = (going: Two, now: Two, did: Two, will: Two, why: Two = BREAD): Said => ({ going, at: now, did, will, why });
  switch (q.where) {
    case "field":
      return at([`on ${my} way to the field`, "tarlaya gidiyorum"], ["working in the field", "tarlada çalışıyorum"], ["worked in the field", "tarlada çalıştım"], ["work in the field", "tarlada çalışacağım"]);
    case "dock":
      return at([`on ${my} way down to the nets`, "iskeleye, ağların başına gidiyorum"], ["mending nets on the dock", "iskelede ağ onarıyorum"], ["mended nets on the dock", "iskelede ağ onardım"], ["mend nets on the dock", "iskelede ağ onaracağım"], ["A torn net brings nothing in.", "Yırtık ağ balık tutmaz."]);
    case "mine":
      return at([`on ${my} way to the mine`, "ocağa gidiyorum"], ["breaking rock at the mine", "ocakta taş kırıyorum"], ["broke rock at the mine", "ocakta taş kırdım"], ["break rock at the mine", "ocakta taş kıracağım"]);
    case "edge":
      return at([`on ${my} way to the trees`, "ağaçların oraya gidiyorum"], ["cutting wood at the edge of the village", "köyün kıyısında odun kesiyorum"], ["cut wood at the edge of the village", "köyün kıyısında odun kestim"], ["cut wood at the edge of the village", "köyün kıyısında odun keseceğim"]);
    case "stall":
      return at([`on ${my} way to ${my} stall`, "tezgâhıma gidiyorum"], [`minding ${my} stall`, "tezgâhımın başındayım"], [`minded ${my} stall`, "tezgâhımın başındaydım"], [`mind ${my} stall`, "tezgâhımın başında olacağım"]);
    case "inn":
      return at([`on ${my} way to the inn`, "hana gidiyorum"], ["seeing to the inn", "hana bakıyorum"], ["saw to the inn", "hana baktım"], ["see to the inn", "hana bakacağım"]);
    case "lane":
      return at(["fetching goods in from the road", "yoldan yük almaya gidiyorum"], ["carting goods in from the road", "yoldan gelen yükü taşıyorum"], ["carted goods in from the road", "yoldan yük taşıdım"], ["cart goods in from the road", "yoldan yük taşıyacağım"]);
    case "away":
      return at([`on ${my} way out past the last houses, to work`, "köyün dışına, işe gidiyorum"], ["at work out beyond the village", "köyün dışında çalışıyorum"], ["worked out beyond the village", "köyün dışında çalıştım"], ["work out beyond the village", "köyün dışında çalışacağım"]);
  }
  const craft: Record<string, [Two, Two, Two]> = {
    smith: [["at the anvil", "örsün başındayım"], ["worked at the anvil", "örste çalıştım"], ["work at the anvil", "örste çalışacağım"]],
    potter: [["at the wheel, making pots", "çarkın başında çömlek yapıyorum"], ["made pots", "çömlek yaptım"], ["make pots", "çömlek yapacağım"]],
    weaver: [["at the loom", "dokuma tezgâhının başındayım"], ["wove at the loom", "tezgâhta dokudum"], ["weave at the loom", "tezgâhta dokuyacağım"]],
    carpenter: [["sawing planks by the door", "kapının önünde tahta kesiyorum"], ["sawed planks", "tahta kestim"], ["saw some planks", "tahta keseceğim"]],
    healer: [["grinding herbs", "ot dövüyorum"], ["ground herbs", "ot dövdüm"], ["grind some herbs", "ot döveceğim"]],
  };
  const c = craft[trade] ?? [["seeing to some jobs about the house", "evin işlerine bakıyorum"], ["saw to some jobs about the house", "evin işlerine baktım"], ["see to some jobs about the house", "evin işlerine bakacağım"]];
  return at([`going home to ${my} work`, "eve, işimin başına gidiyorum"], c[0], c[1], c[2], craft[trade] ? BREAD : HANDS);
}

/** One thing somebody does, said. `name` is of whoever it is about or with. */
function said(q: Doing, me: { trade: string; child: boolean; given: string }, my: string, name: (id: string) => string | null): Said {
  const names = q.who.map(name).filter((n): n is string => n !== null), who = names[0] ?? null, some = names.length > 1;
  const list = (and: string) => (names.length < 2 ? (who ?? "") : names.length > 3 ? `${names.slice(0, 2).join(", ")} ${and} ${and === "and" ? "the others" : "diğerleri"}` : `${names.slice(0, -1).join(", ")} ${and} ${names.at(-1)}`);
  const place: Two = q.where === "dock" ? ["the sea", "denize"] : q.where === "field" ? ["the fields", "tarlalara"] : q.where === "graveyard" ? ["the graves", "mezarlığa"] : ["the road", "yola"];
  const company = COMPANY[[...me.given].reduce((n, c) => n + c.charCodeAt(0), 0) % COMPANY.length];
  switch (q.what) {
    case "work":
      return workSaid(q, me.trade, my);
    case "goats":
      return { going: [`on ${my} way out to the goats`, "keçilerin yanına gidiyorum"], at: ["minding the goats", "keçilere bakıyorum"], did: ["minded the goats", "keçilere baktım"], will: ["mind the goats", "keçilere bakacağım"], why: ["They wander off if nobody looks.", "Bakmazsan dağılırlar."] };
    case "lesson":
      return me.child
        ? { going: [`on ${my} way to ${my} lesson`, "derse gidiyorum"], at: [`at ${my} lesson`, "dersteyim"], did: ["had a lesson on the green", "meydanda ders gördüm"], will: [`go to ${my} lesson`, "derse gideceğim"], why: ["They say I have to.", "Gitmem lazımmış."] }
        : { going: ["going over to teach the children", "çocuklara ders vermeye gidiyorum"], at: ["teaching the children", "çocuklara ders veriyorum"], did: ["taught the children", "çocuklara ders verdim"], will: ["teach the children", "çocuklara ders vereceğim"], why: ["Somebody has to answer their questions.", "Sorularına birinin cevap vermesi lazım."] };
    case "sea":
      return { going: ["going down to the boat", "tekneye iniyorum"], at: q.where === "boat" ? ["out fishing", "balıktayım"] : ["waiting by the boat", "teknenin başında bekliyorum"], did: ["went out fishing", "balığa çıktım"], will: ["go out fishing", "balığa çıkacağım"], why: BREAD };
    case "landing":
      return { going: ["bringing the catch home", "balığı eve götürüyorum"], at: ["bringing the catch up from the boat", "tekneden balığı çıkarıyorum"], back: ["carrying the catch home", "balığı eve götürüyorum"], did: ["brought the catch in", "balığı getirdim"], will: ["bring the catch in", "balığı getireceğim"], why: ["It won’t keep.", "Bekletmeye gelmez."] };
    case "market":
      return { going: [`on ${my} way to the market`, "pazara gidiyorum"], at: ["selling at the market", "pazarda satış yapıyorum"], did: ["sold at the market", "pazarda satış yaptım"], will: ["sell at the market", "pazarda satış yapacağım"], why: BREAD };
    case "road":
      return { going: ["taking the road", "yola çıkıyorum"], at: ["on the road", "yoldayım"], did: ["came by the road", "yoldan geldim"], will: ["take the road", "yola çıkacağım"], why: ["It’s a long way, so I start early.", "Yol uzun, erken çıkmak lazım."] };
    case "watch":
      return { going: [`on ${my} round, keeping the watch`, "nöbet için dolaşıyorum"], at: ["keeping the night watch", "gece nöbetindeyim"], did: ["kept the night watch", "gece nöbet tuttum"], will: ["keep the watch tonight", "bu gece nöbet tutacağım"], why: ["Somebody has to be awake.", "Birinin uyanık durması lazım."] };
    case "water":
      return { going: [`on ${my} way to the well for water`, "kuyuya, su almaya gidiyorum"], at: ["drawing water", "su çekiyorum"], back: ["carrying the water home", "suyu eve götürüyorum"], did: ["fetched water from the well", "kuyudan su getirdim"], will: ["fetch water from the well", "kuyudan su getireceğim"], why: ["We need it at home.", "Evde su lazım."] };
    case "wood":
      return { going: ["going out for firewood", "odun almaya gidiyorum"], at: ["cutting firewood", "odun kesiyorum"], back: ["taking the wood home", "odunu eve götürüyorum"], did: ["brought firewood in", "odun getirdim"], will: ["bring some firewood in", "odun getireceğim"], why: ["It’s for the fire.", "Ocak için."] };
    case "washing":
      return { going: [`taking the washing ${q.where === "dock" ? "down to the water" : "to the well"}`, q.where === "dock" ? "çamaşırı suya götürüyorum" : "çamaşırı kuyuya götürüyorum"], at: ["doing the washing", "çamaşır yıkıyorum"], back: ["taking the washing home", "çamaşırı eve götürüyorum"], did: ["did the washing", "çamaşır yıkadım"], will: ["do the washing", "çamaşır yıkayacağım"], why: ["It doesn’t wash itself.", "Kendi kendine yıkanmıyor."] };
    case "hens":
      return { going: ["going to feed the hens", "tavuklara yem vermeye gidiyorum"], at: ["feeding the hens", "tavuklara yem veriyorum"], did: ["fed the hens", "tavuklara yem verdim"], will: ["feed the hens", "tavuklara yem vereceğim"], why: ["They shout at me if I don’t.", "Vermezsem bağırıyorlar."] };
    case "sweep":
      return { going: [`going to sweep by ${my} door`, "kapının önünü süpürmeye gidiyorum"], at: [`sweeping by ${my} door`, "kapının önünü süpürüyorum"], did: [`swept by ${my} door`, "kapının önünü süpürdüm"], will: [`sweep by ${my} door`, "kapının önünü süpüreceğim"], why: ["You should have seen it before.", "Önceki hâlini görecektin."] };
    case "garden":
      return { going: [`going home to ${my} garden`, "eve, bahçeye bakmaya gidiyorum"], at: [`weeding the bed by ${my} door`, "kapının önündeki otları ayıklıyorum"], did: [`weeded the bed by ${my} door`, "kapının önündeki otları ayıkladım"], will: [`weed the bed by ${my} door`, "kapının önündeki otları ayıklayacağım"], why: ["Turn your back and it’s all weeds.", "Arkanı dön, her yeri ot basıyor."] };
    case "mending":
      return { going: ["going home to mend something", "eve, ufak bir iş için gidiyorum"], at: [`busy with a small job by ${my} door`, "kapının önünde ufak bir işle uğraşıyorum"], did: [`did a small job by ${my} door`, "kapının önünde ufak bir iş hallettim"], will: [`do a small job by ${my} door`, "kapının önünde ufak bir iş halledeceğim"], why: HANDS };
    case "waking":
      return { going: ["just up", "yeni kalktım"], at: ["just up", "yeni kalktım"], did: ["got up", "kalktım"], will: ["get up", "kalkacağım"], why: ["It’s morning.", "Sabah oldu."] };
    case "meal":
    case "supper": {
      const home = q.where === "home", eve = q.what === "supper";
      return { going: home ? ["going home to eat", "yemeğe, eve gidiyorum"] : ["finding a spot to eat", "yemek yiyecek bir yer bakıyorum"], at: ["having something to eat", "yemek yiyorum"], did: eve ? ["had supper", "akşam yemeğini yedim"] : ["ate at midday", "öğlen yemek yedim"], will: eve ? ["go home for supper", "akşam yemeği için eve gideceğim"] : ["have something to eat", "bir şeyler yiyeceğim"], why: ["I’m hungry.", "Acıktım."] };
    }
    case "indoors":
      return { going: ["going in for a bit", "biraz eve giriyorum"], at: ["at home", "evdeyim"], did: ["was at home for a bit", "biraz evdeydim"], will: ["go in for a bit", "biraz eve gireceğim"], why: LEGS };
    case "nap":
    case "bed":
      return { going: ["going to bed", "yatmaya gidiyorum"], at: ["at home", "evdeyim"], did: ["slept", "uyudum"], will: ["go to bed", "yatacağım"], why: ["I’m tired.", "Yoruldum."] };
    case "rest":
      return { going: ["looking for somewhere to sit", "oturacak bir yer bakıyorum"], at: ["resting a minute", "biraz dinleniyorum"], did: ["rested a minute", "biraz dinlendim"], will: ["rest a minute", "biraz dinleneceğim"], why: LEGS };
    case "bench":
      return { going: [`on ${my} way to ${my} bench on the green`, "meydandaki sırama gidiyorum"], at: ["sitting on the green", "meydanda oturuyorum"], did: ["sat on the green", "meydanda oturdum"], will: ["sit on the green", "meydanda oturacağım"], why: ["You see everybody from there.", "Oradan herkesi görüyorsun."] };
    case "step":
      return { going: [`going to sit by ${my} door`, "kapımın önüne oturmaya gidiyorum"], at: [`by ${my} own door, doing nothing much`, "kapımın önünde duruyorum"], did: [`sat by ${my} door`, "kapımın önünde oturdum"], will: [`sit by ${my} door`, "kapımın önünde oturacağım"], why: LEGS };
    case "stroll":
      return { going: [`going for a look at ${place[0]}`, `${place[1]} bakmaya gidiyorum`], at: [`having a look at ${place[0]}`, `${place[1]} bakıyorum`], did: [`went for a look at ${place[0]}`, `${place[1]} bakmaya gittim`], will: [`go for a look at ${place[0]}`, `${place[1]} bakmaya gideceğim`], why: ["No reason. I like it there.", "Öylesine. Orası hoşuma gidiyor."] };
    case "play":
      return { going: ["going to play", "oynamaya gidiyorum"], at: ["playing", "oynuyorum"], did: ["played", "oynadım"], will: ["play", "oynayacağım"], why: ["Because it’s fun!", "Eğlenceli çünkü!"] };
    case "grave":
      return who
        ? { going: [`going up to ${who}’s grave`, `mezarlığa gidiyorum, ${who} için`], at: [`at ${who}’s grave`, `mezarlıktayım, ${who} için`], did: [`went to ${who}’s grave`, `mezarlığa gittim, ${who} için`], will: [`go to ${who}’s grave`, `mezarlığa gideceğim, ${who} için`], why: ["I don’t like to leave it long.", "Arayı açmak istemiyorum."] }
        : { going: ["going up to the graves", "mezarlığa gidiyorum"], at: ["at the graves", "mezarlıktayım"], did: ["went to the graves", "mezarlığa gittim"], will: ["go to the graves", "mezarlığa gideceğim"], why: ["I don’t like to leave it long.", "Arayı açmak istemiyorum."] };
    case "call":
      return { going: [`going to see ${who ?? "somebody"}`, `${who ?? "biri"} ile görüşmeye gidiyorum`], at: [`visiting ${who ?? "somebody"}`, `${who ?? "biri"} ile konuşuyorum`], did: [`went to see ${who ?? "somebody"}`, `${who ?? "biri"} ile görüştüm`], will: [`go and see ${who ?? "somebody"}`, `${who ?? "biri"} ile görüşeceğim`], why: company };
    case "met":
      return { going: [`talking with ${who ?? "somebody"}`, `${who ?? "biri"} ile konuşuyorum`], at: [`talking with ${who ?? "somebody"}`, `${who ?? "biri"} ile konuşuyorum`], did: [`had a word with ${who ?? "somebody"}`, `${who ?? "biri"} ile ayaküstü konuştum`], will: [`talk with ${who ?? "somebody"}`, `${who ?? "biri"} ile konuşacağım`], why: company };
    case "circle":
      return { going: ["going over to the green, to the others", "meydana, bizimkilerin yanına gidiyorum"], at: who ? [`on the green with ${list("and")}`, `meydanda ${list("ve")} ile beraberim`] : ["on the green with friends", "meydanda bizimkilerleyim"], did: who ? [`was on the green with ${list("and")}`, `meydanda ${list("ve")} ile beraberdim`] : ["was on the green with friends", "meydanda bizimkilerleydim"], will: who && !some ? [`meet ${who} on the green`, `meydanda ${who} ile buluşacağım`] : ["go to the green, to the others", "meydana, bizimkilerin yanına gideceğim"], why: company };
    case "late":
      return { going: ["going over to the well, to sit a while", "kuyunun başına, biraz oturmaya gidiyorum"], at: ["sitting by the well", "kuyunun başında oturuyorum"], did: ["sat by the well", "kuyunun başında oturdum"], will: ["sit by the well a while", "biraz kuyunun başında oturacağım"], why: ["It’s too early to sleep.", "Uyumak için erken."] };
    case "goal":
      return who
        ? { going: [`going to find ${who}`, `${who} ile konuşmaya gidiyorum`], at: [`with ${who}`, `${who} ile beraberim`], did: [`went to find ${who}`, `${who} ile konuşmaya gittim`], will: [`go and find ${who}`, `${who} ile konuşmaya gideceğim`], why: ["It’s been on my mind.", "Aklımdaydı."] }
        : { going: ["seeing to something of my own", "kendi işime gidiyorum"], at: ["seeing to something of my own", "kendi işimle uğraşıyorum"], did: ["saw to something of my own", "kendi işimle uğraştım"], will: ["see to something of my own", "kendi işimle uğraşacağım"], why: ["It’s been on my mind.", "Aklımdaydı."] };
    case "gathering": {
      const g = q.where === "graveyard" ? "the burial" : "the wedding";
      const tr = q.where === "graveyard" ? ["cenazeye", "cenazedeyim"] : q.where === "green" ? ["düğüne", "düğündeyim"] : ["yeni bebeği görmeye", "yeni bebeği görmeye geldim"];
      return { going: [q.where === "theirs" ? "going to see the new baby" : `on ${my} way to ${g}`, `${tr[0]} gidiyorum`], at: [q.where === "theirs" ? "seeing the new baby" : `at ${g}`, tr[1]], did: [q.where === "theirs" ? "went to see the new baby" : `was at ${g}`, `${tr[0]} gittim`], will: [q.where === "theirs" ? "go and see the new baby" : `go to ${g}`, `${tr[0]} gideceğim`], why: ["Everybody’s going.", "Herkes gidiyor."] };
    }
    case "visit":
      return { going: [`going to see ${who ?? "somebody"}`, `${who ?? "biri"} ile görüşmeye gidiyorum`], at: [`visiting ${who ?? "somebody"}`, `${who ?? "biri"} ile beraberim`], did: [`visited ${who ?? "somebody"}`, `${who ?? "biri"} ile görüştüm`], will: [`visit ${who ?? "somebody"}`, `${who ?? "biri"} ile görüşeceğim`], why: ["I came a long way for it.", "Bunun için uzaktan geldim."] };
    case "company":
      return { going: ["going over to the green, to see who’s about", "meydana, kim var diye bakmaya gidiyorum"], at: who ? [`talking with ${who}`, `${who} ile konuşuyorum`] : ["on the green, seeing who’s about", "meydandayım, kim var diye bakıyorum"], did: ["was on the green a while", "biraz meydandaydım"], will: ["go over to the green for a while", "biraz meydana çıkacağım"], why: company };
  }
}

/** Where it was, as where somebody comes from. */
const FROM: Readonly<Record<Doing["where"], Two>> = {
  home: ["From home.", "Evden."], step: ["From home.", "Evden."], yard: ["From home.", "Evden."], well: ["From the well.", "Kuyudan."], green: ["From the green.", "Meydandan."],
  field: ["From the field.", "Tarladan."], dock: ["From the dock.", "İskeleden."], boat: ["In from the sea.", "Denizden."], mine: ["From the mine.", "Ocaktan."], pasture: ["From the goats.", "Keçilerin yanından."],
  away: ["From out past the last houses.", "Köyün dışından."], road: ["From the road.", "Yoldan."], graveyard: ["From the graves.", "Mezarlıktan."], edge: ["From the trees.", "Ağaçların oradan."], stall: ["From the stall.", "Tezgâhtan."],
  inn: ["From the inn.", "Handan."], lane: ["From just down the lane.", "Şu aşağıdan."], theirs: ["From a neighbour’s.", "Bir komşudan."], round: ["From my round.", "Nöbetten."],
};

const Cap = (x: string, tr: boolean) => (tr ? x.charAt(0).toLocaleUpperCase("tr") : x.charAt(0).toUpperCase()) + x.slice(1);
/** The same thing twice in a day is told once: what comes out in the same words is the same thing. `last` keeps the last of them, else the first. */
const once = (all: readonly Doing[], words: (q: Doing) => string, last: boolean): Doing[] => all.filter((q, i) => !(last ? all.slice(i + 1) : all.slice(0, i)).some((r) => words(r) === words(q)));
/** What of a day is worth telling: people before work, work before small jobs; told in the order it happened. */
const WEIGHT: Partial<Record<Doing["what"], number>> = { gathering: 9, visit: 8, sea: 7, watch: 7, grave: 6, market: 6, work: 5, goats: 5, lesson: 5, call: 5, goal: 5, circle: 4, met: 3.5, washing: 3, wood: 3, play: 3, water: 2.5, garden: 2.5, stroll: 2, bench: 2, mending: 1.5, late: 1.5, sweep: 1, hens: 1, supper: 0.6, meal: 0.5 };
const tellable = (all: readonly Doing[], words: (q: Doing) => string, n: number): Doing[] => {
  const some = once(all.filter((q) => !SMALL.has(q.what)), words, true);
  const best = [...some].sort((a, b) => (WEIGHT[b.what] ?? 0) - (WEIGHT[a.what] ?? 0) || b.t0 - a.t0).slice(0, n);
  return some.filter((q) => best.includes(q));
};

/** What a stranger may ask of somebody's day. */
export type DayAsk = "doing" | "where" | "from" | "done" | "next" | "why";

/** Which of these a line asks, read folded (no accents, lower case); null when it is about something else. */
export function dayAsk(t: string): DayAsk | null {
  if (/\b(hava\w*|yagmur\w*|weather|rain\w*|snow\w*)\b/.test(t)) return null;
  if (/\b(nereden (gel|don)\w*|nerden (gel|don)\w*|neredeydin|nerdeydin|where (have you been|were you|did you come from|are you coming from|do you come from)|been (all day|today))\b/.test(t)) return "from";
  if (/\b(nereye|where (are|were) you (going|headed|off)|where you(’|')?re (going|headed)|where to|where next|going (somewhere|anywhere)|off (somewhere|anywhere))\b/.test(t)) return "where";
  if (/\b(sonra|birazdan|daha sonra|aksama?|bundan sonra)\b.*\b(ne (yap|ed)\w*|yapacak\w*|plan\w*)|\bne yapacak\w*|\b(what (are you|will you|do you) (doing|do|going to do|have to do|plan\w*) (next|later|after|tonight|this evening|afterwards)|what(’|')?s next|plans? (for|today|tonight|later)|going to do|what will you do|after (this|that))\b/.test(t)) return "next";
  if (/\b(neler? yaptin\w*|bugun ne(ler)? (yap|et)\w*|gunun nasil\w*|gun\w* nasil gec\w*|bugun nasil\w*|what (did|have) you (do|done|been (doing|up to))|how(’|')?s (your|the) day|how was (your|the) (day|morning|afternoon|evening)|(your|busy) (day|morning))\b/.test(t)) return "done";
  if (/\b(ne yap(iyor|iyo)\w*|napiyo\w*|n(’|')?apiyo\w*|ne ile ugras\w*|neyle ugras\w*|ne tasi\w*|elindeki ne|what (are|were) you (doing|up to|carrying|making|working on)|what(’|')?s (that|in your hands?|in the (bucket|basket))|(are you )?busy)\b/.test(t)) return "doing";
  if (/\b(neden|niye|nicin|why)\b.*\b(gidiyor\w*|yapiyor\w*|tasi\w*|calis\w*|going|doing|carrying|there|that)\b/.test(t)) return "why";
  return null;
}

/** Said by the villager, about their own day; null when there is nothing of it to say. */
export function dayAnswer(ask: DayAsk, d: OwnDay, s: Settlement, me: Person, day: number, tr: boolean): string | null {
  const name = (id: string) => (id === me.id ? null : (s.people.find((p) => p.id === id)?.given ?? null));
  const who = { trade: occupationOn(me, day), child: ageYears(me, day) < SCHEDULE.childYears, given: me.given };
  const of = (q: Doing) => said(q, who, "my", name), t = (x: Two) => x[tr ? 1 : 0], k = tr ? 1 : 0;
  if (!d.now) return null;
  const now = of(d.now), is = d.how === "going" ? now.going : d.how === "back" ? (now.back ?? now.at) : now.at;
  const nowSays = tr ? `${Cap(is[1], true)}.` : `I’m ${is[0]}.`;
  // What they mean to do next that is worth saying; the end of every day is bed.
  const coming = once(d.next, (q) => of(q).will[0], false).filter((q) => q.what !== "waking" && !(q.what === d.now!.what && q.where === d.now!.where)), then = coming.find((q) => !SMALL.has(q.what)) ?? coming[0] ?? null;
  const willSay = (q: Doing, after: boolean) => (tr ? `${after ? "Sonra " : ""}${of(q).will[1]}.` : `${after ? "Then " : ""}I’ll ${of(q).will[0]}.`);
  switch (ask) {
    case "doing":
      return nowSays;
    case "why":
      return t(now.why);
    case "where":
      if (d.how !== "at") return nowSays;
      return then ? `${tr ? "Şimdilik hiçbir yere." : "Nowhere just yet."} ${Cap(willSay(then, true), tr)}` : t(["Nowhere. I’m staying put.", "Hiçbir yere. Buradayım."]);
    case "from": {
      const last = [...d.done].reverse().find((q) => q.what !== "met" && !(q.where === d.now!.where && d.how === "at" && q.what === d.now!.what));
      // At home, and not been anywhere since they got up: there is nowhere they come from.
      const HOME = ["home", "step", "yard"];
      if (d.how === "at" && HOME.includes(d.now.where) && (!last || HOME.includes(last.where))) return `${t(["Nowhere yet.", "Daha bir yere çıkmadım."])} ${nowSays}`;
      if (d.how === "back") return `${t(FROM[d.now.where])} ${nowSays}`;
      return `${t(last ? FROM[last.where] : FROM.home)} ${nowSays}`;
    }
    case "next": {
      const two = coming.filter((q) => !SMALL.has(q.what)).slice(0, 2);
      if (two.length === 0) return t(["Nothing more today. Home, and bed.", "Bugünlük bu kadar. Eve, sonra da yatağa."]);
      return two.length === 1 ? Cap(willSay(two[0], false), tr) : tr ? `${Cap(of(two[0]).will[1], true)}, sonra ${of(two[1]).will[1]}.` : `I’ll ${of(two[0]).will[0]}, then ${of(two[1]).will[0]}.`;
    }
    case "done": {
      const told = tellable(d.done, (q) => of(q).did[0], 3).map((q) => of(q).did[k]);
      if (told.length === 0) return `${t(["Not much yet.", "Daha pek bir şey yapmadım."])} ${nowSays}`;
      if (told.length === 1) return tr ? `${Cap(told[0], true)}.` : `I ${told[0]}.`;
      return tr ? `Önce ${told[0]}, sonra ${told.slice(1).join(", sonra da ")}.` : told.length === 2 ? `I ${told[0]}, then ${told[1]}.` : `I ${told[0]}, then ${told[1]}. After that I ${told[2]}.`;
    }
  }
}

/** The same for the model: what they are at, what is behind them and what they mean to do, as fact and in the second person. */
export function dayLines(d: OwnDay, s: Settlement, me: Person, day: number): { now: string; rest: string } | null {
  if (!d.now) return null;
  const name = (id: string) => (id === me.id ? null : (s.people.find((p) => p.id === id)?.given ?? null));
  const who = { trade: occupationOn(me, day), child: ageYears(me, day) < SCHEDULE.childYears, given: me.given }, of = (q: Doing) => said(q, who, "your", name);
  const now = of(d.now), did = tellable(d.done, (q) => of(q).did[0], 6).map((q) => of(q).did[0]), last = d.done.at(-1);
  const will = once(d.next, (q) => of(q).will[0], false).filter((q) => !SMALL.has(q.what) && !(q.what === d.now!.what && q.where === d.now!.where)).slice(0, 3).map((q) => of(q).will[0]);
  const rest = [
    did.length > 0 ? `So far today you ${did.join("; ")}.` : "You have not done much yet today.",
    last && d.how !== "at" ? `You were ${of(last).at[0]} before this.` : null,
    will.length > 0 ? `Later today you mean to ${will.join("; then ")}.` : "There is nothing more you mean to do today but go to bed.",
    "Asked about your day, where you are going or why, say it from this and nothing else, in your own words.",
  ];
  return { now: (d.how === "going" ? now.going : d.how === "back" ? (now.back ?? now.at) : now.at)[0], rest: rest.filter(Boolean).join(" ").replaceAll("of my own", "of your own") };
}

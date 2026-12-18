import { needWords } from "./residentLanguage";
import type { VillagerMemory } from "./villageStore";
import { recall, topicOf } from "./villagerRecall";
import {
  ageYears,
  occupationOn,
  present,
  temperamentOf,
  weatherAt,
  type Person,
  type Settlement,
  type VillagePlan,
  type Need,
} from "@echo/planet";

type Line = { role: "stranger" | "villager"; text: string };
const work = {
  farmer: [
    "Tarlayla uğraşıyorum. Toprağı bir avuç sıkınca ne istediğini anlıyorsun.",
    "I farm. A handful of soil tells you more than a day of looking at it.",
  ],
  fisher: [
    "Balıkçıyım. Ağda tek bir delik kalmasın diye akşamları gözlerim ağrıyor.",
    "I fish. It’s the mending that wears my eyes out.",
  ],
  herder: [
    "Sürüye bakıyorum. Birinin eksildiğini, seslerinden anlıyorum artık.",
    "I tend the herd. I can hear when one’s missing.",
  ],
  forester: [
    "Ormancıyım. Ağacın nereye yatacağını önceden kestirmek gerek.",
    "I work in the woods. The trick is knowing which way a tree will fall.",
  ],
  miner: [
    "Madende çalışıyorum. Günün sonunda en çok açık havayı özlüyorum.",
    "I work the mine. I miss the sky down there.",
  ],
  stonecutter: [
    "Taş kesiyorum. Damarı yakalarsan tek vuruş yeter.",
    "I cut stone. Find the grain and one tap will do it.",
  ],
  smith: [
    "Demir dövüyorum. Ne kadar kızdığını renginden anlarım.",
    "I’m a smith. You learn to read the heat by colour.",
  ],
  potter: [
    "Çömlekçiyim. Kil biraz hızlı kurusun, bütün emek boşa gidiyor.",
    "I make pots. Let the clay dry too fast and there goes a day’s work.",
  ],
  weaver: [
    "Dokumacıyım. Bir ipliği yanlış geçirince gözüm başka bir şey görmüyor.",
    "I weave. One thread out of place and it’s all I can see.",
  ],
  carpenter: ["Marangozum. Şu ellerimde hep bir kıymık var.", "I’m a carpenter. Always a splinter somewhere."],
  healer: [
    "Hastalara bakıyorum. Bazen neyin ağrıdığını söylemeleri bile uzun sürüyor.",
    "I tend the sick. Sometimes it takes a while to hear what really hurts.",
  ],
  teacher: [
    "Ders veriyorum. En çok da sorulan sorular hoşuma gidiyor.",
    "I teach. The questions are my favourite part.",
  ],
  trader: [
    "Alıp satıyorum. Bir şeyin ederini anlamak için biraz beklemek gerek.",
    "I trade. Give it a while and you’ll see what a thing’s worth.",
  ],
  carter: [
    "Yük taşıyorum. Bir tekerin sesinden hemen anlıyorum derdini.",
    "I haul goods. I can tell what a wheel needs by the noise it makes.",
  ],
  innkeeper: [
    "Han işletiyorum. Kimler geçip gidiyor buradan, bir bilsen.",
    "I keep an inn. You’d be surprised who passes through.",
  ],
  labourer: [
    "Nerede bir iş varsa oradayım. Akşam olunca ayaklarıma sor bir de.",
    "I take work where I can get it. Ask my feet how that’s going.",
  ],
};
const trWords =
  /[ğışçüö]|\b(selam|merhaba|naber|kimsin|neresi|nerede|ne|hangi|var|kuyu|fener|aile|evli|sana|sen|bana|beni|neden|peki|evet|hayir|yardim|kolay gelsin|nasilsin|adin|meslek|hava|iskele|bu|burası|saat|gunaydin|tesekkur)\b/i;

/** Fallback on the same authorised conversation as the model. Look only at
 * the current exchange and actual village facts. Never issue a life change,
 * extract a name, persist free text or manufacture a previous meeting. */
export function localReply(
  s: Settlement,
  me: Person,
  day: number,
  hour: number,
  plan: VillagePlan,
  message: string,
  history: readonly Line[],
  need: Need | null,
  memory: VillagerMemory | null = null,
  helped = false,
) {
  const q = message.trim().toLowerCase().normalize("NFC");
  const prev = history.at(-1)?.text ?? "";
  const earlier = history.at(-2)?.text ?? "";
  const turkish =
    trWords.test(q) || (!/\b(what|where|who|are|you|i|how|hello|why|thanks)\b/.test(q) && trWords.test(earlier));
  const say = (tr: string, en: string) => (turkish ? tr : en);
  const t = q
    .normalize("NFD")
    .replace(/\p{Mark}/gu, "")
    .replaceAll("ı", "i");
  const warm = temperamentOf(s, me)[0] >= 0.5;
  const age = Math.floor(ageYears(me, day));
  const partner = me.partner === null ? null : s.people[me.partner];
  const job = occupationOn(me, day);
  const follow = /^(why|how so|what else|really|neden|niye|sonra|peki|baska|anlat|nasil yani)[ ?.]*$/.test(t);
  const repeated = earlier.toLowerCase().trim() === q;
  const help = () => {
    if (!need && helped)
      return say(
        "Sen zaten elinden geleni yaptın. O günkü yardımın için hâlâ minnettarım.",
        "You already helped me out. I’m still grateful for that.",
      );
    if (!need)
      return say("Şimdilik bir eksiğim yok. Sorman iyi geldi.", "I’m all right for now. Thanks for asking.");
    return needWords(need, turkish);
  };
  const familiar = !!memory && memory.meetings > 1;
  const last = recall(memory, turkish);
  if (
    /\b(hatirliyor\w*|taniyor\w*|ne konus\w*|hatirla\w*|kaldik|kalmistik|remember|know me|left off|leave off|talk about)\b/.test(
      t,
    )
  ) {
    if (!familiar && !history.length)
      return say(
        "Sanırım ilk kez karşılaşıyoruz. Ben " + me.given + ".",
        "I think this is the first time we’ve met. I’m " + me.given + ".",
      );
    if (helped && memory?.topics?.[0] === "help") return help();
    if (last)
      return (
        (prev.includes(last) ? recall(memory, turkish, true) : last) ??
        say("Başka bir şey hatırlayamadım.", "That’s all I remember.")
      );
    return say(
      "Yüzün tanıdık. Ne konuştuğumuzu çıkaramadım.",
      "I know your face. Remind me what we talked about?",
    );
  }
  if (age < 13 && /oynuyor|play here/.test(t))
    return say("Meydanda top oynuyoruz. Sen de gelir misin?", "We play ball on the green. Want to join in?");
  if (follow && prev) {
    const topic = topicOf(earlier) ?? memory?.topics?.[0];
    if (topic === "help")
      return need
        ? need.item
          ? say(
              "Bulduğunda eline alıp yanıma gel. Doğrudan bana verebilirsin.",
              "Carry it over to me when you find it. You can hand it to me.",
            )
          : help()
        : say(
            "Bir şey olursa sana seslenirim. Şimdilik biraz oturalım mı?",
            "I’ll call if anything comes up. Sit a while?",
          );
    if (topic === "home" && partner && present(s, partner, day))
      return say(
        "Bir gün " + partner.given + " ile de tanışırsın belki.",
        "Maybe you’ll meet " + partner.given + " one day.",
      );
    if (topic === "work" && age >= 13)
      return need
        ? help()
        : say(
            "Bir gün yanıma gel. Anlatmaktansa göstermek daha kolay.",
            "Come along one day. Easier to show you than explain.",
          );
    if (topic === "light" || topic === "well")
      return say(
        "Yol ayrımında durup dinle. Çanın sesi oradan daha iyi geliyor.",
        "Stop and listen at the fork. The bell sounds clearer there.",
      );
  }
  if (/\b(bye|goodbye|gorusuruz|hosca kal|sag ol|tesekkur\w*|thanks?|thank you)\b/.test(t))
    return say("Yolun açık olsun.", "Safe travels.");
  if (/\b(kuyu\w*|fener\w*|cani|can sesi|lantern|well|bell)\b/.test(t)) {
    if (plan.dock && /fener|lantern/.test(t))
      return say(
        "İskeleye kadar götürürsen su karanlıkta bile ışığı taşır. Girişte bırakırsan yolunu arayan görür.",
        "The water will carry the light from the pier. Leave it by the road and someone can find their way home.",
      );
    return say(
      "Kuyu meydanda. Başını eğ, sesin geri gelene kadar bekle.",
      "The well’s on the green. Lean over and wait for your voice to come back.",
    );
  }
  if (/\b(nerede\w*|neresi|hangi koy|bura\w*|koyun adi|where|village|pier|iskele\w*)\b/.test(t)) {
    if (/pier|iskele/.test(t))
      return plan.dock
        ? say(
            "Suya doğru in. Tahta iskelenin başını göreceksin.",
            "Walk down to the water. You’ll see the wooden pier.",
          )
        : say("Bizim burada iskele yok.", "There’s no pier here.");
    return say(
      `Burası ${s.name}. Kaybolursan meydandaki kuyuyu bul.`,
      `You’re in ${s.name}. If you get turned around, look for the well on the green.`,
    );
  }
  if (/\b(yas\w*|how old|age)\b/.test(t)) return say(`${age} yaşındayım. Ya sen?`, `I’m ${age}. You?`);
  if (/\b(kimsin|adin\w*|ismin\w*|name|who are you)\b/.test(t))
    return repeated
      ? say(`${me.given} ${me.family}. Ya senin adın?`, `${me.given} ${me.family}. What’s yours?`)
      : say(`Ben ${me.given}. Sana nasıl hitap edeyim?`, `I’m ${me.given}. What should I call you?`);
  if (/\b(aile\w*|evli\w*|esin|cocuk\w*|family|married|partner|children)\b/.test(t)) {
    const child = me.children.map((i) => s.people[i]).find((p) => present(s, p, day));
    if (child && (/cocuk|children/.test(t) || !partner))
      return say(
        `${child.given} benim çocuğum. Buralarda karşılaşabilirsiniz.`,
        `${child.given} is my child. You might meet around here.`,
      );
    if (partner && present(s, partner, day))
      return say(`Eşimin adı ${partner.given}. Tanıştınız mı?`, `My partner’s ${partner.given}. Have you met?`);
    return say("Aile meselesi biraz uzun. Sonra konuşalım mı?", "That’s a long story. Another time?");
  }
  if (/\b(ihtiyac\w*|yardim\w*|lazim|gerek\w*|need|help|bring|anything)\b/.test(t)) return help();
  if (/\b(mesle\w*|is\w* yapiyor\w*|isin\w*|calis\w*|ne yapiyor\w*|work|job|trade|what do you do)\b/.test(t)) {
    if (age < 13) return say("Ben daha küçüğüm. Sen ne iş yapıyorsun?", "I’m still little. What do you do?");
    const answer = work[job][turkish ? 0 : 1];
    return prev === answer ? help() : answer;
  }
  if (/\b(hava\w*|yagmur\w*|weather|rain\w*|snow\w*)\b/.test(t)) {
    const w = weatherAt(s.seed, s.cell, s.geography, day, hour, s);
    return {
      clear: say("Gökyüzü açık. Biraz yürümek için iyi.", "Clear skies. Good for a walk."),
      cloudy: say("Bulutlar toplandı. Yağar mı dersin?", "Clouds gathering. Think it’ll rain?"),
      rain: say("Yağmur var. Saçağın altına gelsene.", "It’s raining. Come under the eaves."),
      snow: say("Kar yağıyor. Adımına dikkat et.", "Snow’s coming down. Watch your step."),
      storm: say("Fırtına var. Açıkta kalma.", "Storm’s up. Best stay under cover."),
      fog: say("Pus var bugün. Yolu gözden kaçırma.", "A misty day. Keep the road in sight."),
    }[w.kind];
  }
  if (follow && prev)
    return need && prev !== help()
      ? help()
      : say("Önce sen söyle. Seni buraya getiren ne?", "Tell me something first. What brought you here?");
  if (/\b(hello|hey|hi|selam\w*|merhaba|nasilsin|how are you|gunaydin|kolay gelsin)\b/.test(t)) {
    if (helped && !need && !history.length) return help();
    if (familiar && !history.length)
      return last ?? say("Yeniden hoş geldin. Nasıl gidiyor?", "Good to see you again. How’s it going?");
    const greeting =
      hour < 0.22 || hour > 0.72
        ? say("İyi akşamlar", "Evening")
        : hour < 0.45
          ? say("Günaydın", "Morning")
          : say("Merhaba", "Hello");
    return history.length
      ? say("Dinliyorum, ne oldu?", "I’m listening. What is it?")
      : `${greeting}. ${warm ? say(`Ben ${me.given}. Sen de mi buradan geçiyordun?`, `I’m ${me.given}. Just passing through?`) : say("Birine mi bakmıştın?", "Looking for someone?")}`;
  }

  if (repeated)
    return say(
      "Bunu sana doğru düzgün anlatamam. Başka birine de sorsan?",
      "I can’t explain that very well. Maybe ask someone else?",
    );
  return warm
    ? say("Biraz açar mısın? Tam anlayamadım.", "Could you say a bit more? I’m not sure I follow.")
    : say(
        "Orasını pek bilmiyorum. Köyle ilgili bir şey mi arıyorsun?",
        "I’m not sure. Looking for something in the village?",
      );
}

import { itemWordTR, needWords, tradeWord } from "./residentLanguage";
import type { VillagerMemory } from "./villageStore";
import { dayAnswer, dayAsk, type OwnDay } from "./villagerDay";
import { recall, topicOf } from "./villagerRecall";
import {
  ITEMS,
  WRONGS,
  ageYears,
  occupationOn,
  present,
  temperamentOf,
  weatherAt,
  type Deed,
  type Person,
  type Settlement,
  type VillagePlan,
  type Need,
} from "@echo/planet";

type Line = { role: "stranger" | "villager"; text: string };

/**
 * What a villager knows of this stranger besides what was said (C45, C47, C50, C132): read off the deed
 * ledger by the route, never inferred from anything typed.
 */
export interface StrangerKnown {
  /** The last thing this stranger gave them, by item id. */
  gave?: string | null;
  /** The last thing this stranger did here that they saw, that was done to them, or that they heard of. */
  did?: Deed | null;
}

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

/**
 * The questions a villager asks back (C132), English then Turkish, as they end the villager's line: the
 * stranger's next words are heard as the answer to the one just asked.
 */
const ASKED = {
  passing: ["Just passing through?", "Sen de mi buradan geçiyordun?"],
  someone: ["Looking for someone?", "Birine mi bakmıştın?"],
  call: ["What should I call you?", "Sana nasıl hitap edeyim?"],
  yours: ["What’s yours?", "Ya senin adın?"],
  rain: ["Think it’ll rain?", "Yağar mı dersin?"],
  sit: ["Sit a while?", "Şimdilik biraz oturalım mı?"],
  join: ["Want to join in?", "Sen de gelir misin?"],
  age: ["You?", "Ya sen?"],
  met: ["Have you met?", "Tanıştınız mı?"],
  brought: ["What brought you here?", "Seni buraya getiren ne?"],
  later: ["Another time?", "Sonra konuşalım mı?"],
  something: ["Looking for something in the village?", "Köyle ilgili bir şey mi arıyorsun?"],
  yourWork: ["What do you do?", "Sen ne iş yapıyorsun?"],
  areYou: ["Are you the stranger?", "Yabancı sen misin?"],
  headed: ["Where are you headed?", "Nereye gidiyorsun?"],
  back: ["What brings you back?", "Seni yine ne getirdi?"],
} as const;
type Asked = keyof typeof ASKED;

const trWords =
  /[ğışçüö]|\b(selam|merhaba|naber|kimsin|neresi|nerede|ne|hangi|var|kuyu|fener|aile|evli|sana|sen|bana|beni|neden|peki|evet|hayir|yardim|kolay gelsin|nasilsin|adin|meslek|hava|iskele|bu|burası|saat|gunaydin|tesekkur|nereye|nereden|nerden|nereli|niye|nicin|nasil|bugun|sonra|birazdan|neler|yaptin|yapacaksin|napi\w*|\w*[iu]yor\w*)\b/i;

const fold = (x: string) =>
  x
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Mark}/gu, "")
    .replaceAll("ı", "i")
    .replaceAll("’", "'");

/** Turkish asks "Mara mı?", "Haim mi?", "Bo mu?": the question word follows the name's last vowel. */
const mi = (name: string) => {
  const v = [...name.toLowerCase()].reverse().find((c) => "aeıioöuü".includes(c));
  return v === "a" || v === "ı" ? "mı" : v === "o" || v === "u" ? "mu" : v === "ö" || v === "ü" ? "mü" : "mi";
};

/** Fallback on the same authorised conversation as the model. Look only at
 * the current exchange and actual village facts. Never issue a life change,
 * extract a name, persist free text or manufacture a previous meeting.
 *
 * A CONVERSATION, NOT A LOOKUP (C132). A question the villager asked is answered by the stranger's next
 * words ("yes", "no", a number, anything but a question); a villager of the village the stranger names is
 * someone they know, and say who; what the stranger gave or did here is what a returning greeting is
 * about; and no line is said twice in one conversation. */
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
  known: StrangerKnown = {},
  /** Their own day as it stood when the stranger stopped them (C141): what they answer about it from. */
  own: OwnDay | null = null,
) {
  const q = message.trim().toLowerCase().normalize("NFC");
  const prev = history.at(-1)?.text ?? "";
  const earlier = history.at(-2)?.text ?? "";
  const turkish =
    trWords.test(q) || (!/\b(what|where|who|are|you|i|how|hello|why|thanks)\b/.test(q) && trWords.test(earlier));
  const say = (tr: string, en: string) => (turkish ? tr : en);
  const t = fold(q);
  const warm = temperamentOf(s, me)[0] >= 0.5;
  const age = Math.floor(ageYears(me, day));
  const partner = me.partner === null ? null : s.people[me.partner];
  const job = occupationOn(me, day);
  const follow = /^(why|how so|what else|really|neden|niye|sonra|peki|baska|anlat|nasil yani)[ ?.]*$/.test(t);
  const repeated = earlier.toLowerCase().trim() === q;
  const said = new Set(history.filter((l) => l.role === "villager").map((l) => l.text));
  /** The first of these not yet said in this conversation, or the last. */
  const freshOf = (...lines: string[]) => lines.find((l) => !said.has(l)) ?? lines[lines.length - 1];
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

  const reply = answer();
  if (!said.has(reply)) return reply;
  // Never the same line twice in one conversation (C132): say so, or turn it back to the stranger.
  return freshOf(
    say("Onu sana söyledim zaten.", "I’ve told you that one."),
    say(`Sıra sende. ${ASKED.headed[1]}`, `Your turn. ${ASKED.headed[0]}`),
    say("Başka bir şey sor bana.", "Ask me something else."),
    say("Burada bırakalım mı?", "Shall we leave it there?"),
    "…",
  );

  function answer(): string {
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
    // The stranger answering what the villager just asked them.
    const asked = (Object.keys(ASKED) as Asked[]).find((k) => prev.endsWith(ASKED[k][0]) || prev.endsWith(ASKED[k][1]));
    if (asked && !q.includes("?")) {
      const back = answered(asked);
      if (back) return back;
    }
    // Their own day: what they are at, where they come from and are going, what they have done, and why (C141).
    const about = own && (follow && prev && /^(why|neden|niye)/.test(t) && dayAsk(fold(earlier)) ? "why" : dayAsk(t));
    if (own && about) {
      const mine = dayAnswer(about, own, s, me, day, turkish);
      if (mine) return mine;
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
      if (topic === "weather")
        return say("Burada gökyüzünü okumayı öğrenirsin. Mecbursun.", "You learn to read the sky here. You have to.");
      if (topic === "village" || topic === "pier")
        return say("Küçük bir yer. Herkes herkesi tanır.", "It’s small. Everyone knows everyone.");
    }
    if (/\b(bye|goodbye|gorusuruz|hosca kal|sag ol|tesekkur\w*|thanks?|thank you)\b/.test(t))
      return hour > 0.85 || hour < 0.2
        ? freshOf(say("Karanlıkta dikkatli yürü.", "Mind the dark on your way."), say("Yine gel.", "Come again."))
        : freshOf(say("Yolun açık olsun.", "Safe travels."), say("Dikkatli git.", "Mind how you go."), say("Yine gel.", "Come again."));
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
    // Someone of this village, by name: who they are to this villager.
    const named = s.people.find(
      (p) =>
        p.id !== me.id &&
        p.given.length >= 3 &&
        present(s, p, day) &&
        new RegExp(`(^|[^\\p{L}])${fold(p.given).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}])`, "u").test(t),
    );
    if (named) return whoIs(named);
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
    if (/\b(yas\w*|how old|age)\b/.test(t)) return say(`${age} yaşındayım. ${ASKED.age[1]}`, `I’m ${age}. ${ASKED.age[0]}`);
    if (/\b(kimsin|adin\w*|ismin\w*|name|who are you)\b/.test(t))
      return repeated
        ? say(`${me.given} ${me.family}. ${ASKED.yours[1]}`, `${me.given} ${me.family}. ${ASKED.yours[0]}`)
        : say(`Ben ${me.given}. ${ASKED.call[1]}`, `I’m ${me.given}. ${ASKED.call[0]}`);
    if (/\b(aile\w*|evli\w*|esin|cocuk\w*|family|married|partner|children)\b/.test(t)) {
      const child = me.children.map((i) => s.people[i]).find((p) => present(s, p, day));
      if (child && (/cocuk|children/.test(t) || !partner))
        return say(
          `${child.given} benim çocuğum. Buralarda karşılaşabilirsiniz.`,
          `${child.given} is my child. You might meet around here.`,
        );
      if (partner && present(s, partner, day))
        return say(`Eşimin adı ${partner.given}. ${ASKED.met[1]}`, `My partner’s ${partner.given}. ${ASKED.met[0]}`);
      return say(`Aile meselesi biraz uzun. ${ASKED.later[1]}`, `That’s a long story. ${ASKED.later[0]}`);
    }
    if (/\b(ihtiyac\w*|yardim\w*|lazim|gerek\w*|need|help|bring|anything)\b/.test(t)) return help();
    if (/\b(mesle\w*|is\w* yapiyor\w*|isin\w*|calis\w*|ne yapiyor\w*|work|job|trade|what do you do)\b/.test(t)) {
      if (age < 13) return say(`Ben daha küçüğüm. ${ASKED.yourWork[1]}`, `I’m still little. ${ASKED.yourWork[0]}`);
      const story = work[job][turkish ? 0 : 1];
      return prev === story ? help() : story;
    }
    if (/\b(hava\w*|yagmur\w*|weather|rain\w*|snow\w*)\b/.test(t)) {
      const w = weatherAt(s.seed, s.cell, s.geography, day, hour, s);
      return {
        clear: say("Gökyüzü açık. Biraz yürümek için iyi.", "Clear skies. Good for a walk."),
        cloudy: say(`Bulutlar toplandı. ${ASKED.rain[1]}`, `Clouds gathering. ${ASKED.rain[0]}`),
        rain: say("Yağmur var. Saçağın altına gelsene.", "It’s raining. Come under the eaves."),
        snow: say("Kar yağıyor. Adımına dikkat et.", "Snow’s coming down. Watch your step."),
        storm: say("Fırtına var. Açıkta kalma.", "Storm’s up. Best stay under cover."),
        fog: say("Pus var bugün. Yolu gözden kaçırma.", "A misty day. Keep the road in sight."),
      }[w.kind];
    }
    if (follow && prev)
      return need && prev !== help()
        ? help()
        : say(`Önce sen söyle. ${ASKED.brought[1]}`, `Tell me something first. ${ASKED.brought[0]}`);
    if (/\b(hello|hey|hi|selam\w*|merhaba|nasilsin|how are you|gunaydin|kolay gelsin)\b/.test(t)) {
      if (history.length) return say("Dinliyorum, ne oldu?", "I’m listening. What is it?");
      if (helped && !need) return help();
      // What the stranger gave them, or did here, is what a greeting is about (C132): not a question of theirs.
      const gave = known.gave ? { en: ITEMS[known.gave]?.name, tr: itemWordTR(known.gave) } : null;
      if (gave?.en && gave.tr) return say(`Bana ${gave.tr} getirmiştin. Unutmadım.`, `You brought me ${gave.en}. I haven’t forgotten.`);
      if (known.did)
        return WRONGS.has(known.did.reading)
          ? say("Ne yaptığını biliyorum.", "I know what you did.")
          : say("Hakkında iyi şeyler duydum.", "I’ve heard good things of you.");
      if (familiar)
        return memory!.meetings >= 4
          ? say("Yine sen! Artık bizden sayılırsın.", "You again! You’re almost one of us.")
          : say(`Yine geldin. ${ASKED.back[1]}`, `Back again. ${ASKED.back[0]}`);
      const greeting =
        hour < 0.22 || hour > 0.72
          ? say("İyi akşamlar", "Evening")
          : hour < 0.45
            ? say("Günaydın", "Morning")
            : say("Merhaba", "Hello");
      if (age < 13) return say(`Merhaba! ${ASKED.areYou[1]}`, `Hello! ${ASKED.areYou[0]}`);
      if (age < 18) return say("Selam. Buralı değilsin.", "Hey. You’re not from here.");
      if (age >= 65)
        return say(`${greeting}. Yaklaş biraz, kulaklarım eskisi gibi değil.`, `${greeting}. Come closer. My ears aren’t what they were.`);
      return `${greeting}. ${warm ? say(`Ben ${me.given}. ${ASKED.passing[1]}`, `I’m ${me.given}. ${ASKED.passing[0]}`) : say(ASKED.someone[1], ASKED.someone[0])}`;
    }

    if (repeated)
      return say(
        "Bunu sana doğru düzgün anlatamam. Başka birine de sorsan?",
        "I can’t explain that very well. Maybe ask someone else?",
      );
    return warm
      ? freshOf(
          say("Biraz açar mısın? Tam anlayamadım.", "Could you say a bit more? I’m not sure I follow."),
          say("Hı. Devam et.", "Hm. Go on."),
          say("Seni tam anlayamadım.", "I don’t quite follow you."),
        )
      : freshOf(
          say(`Orasını pek bilmiyorum. ${ASKED.something[1]}`, `I’m not sure. ${ASKED.something[0]}`),
          say("Orada sana yardım edemem.", "Can’t help you there."),
          say("Belki başka birine sorarsın.", "Ask someone else, maybe."),
        );
  }

  /** The stranger's answer to the villager's own question, as the villager hears it; null if it is no answer. */
  function answered(kind: Asked): string | null {
    const yes = /^(yes|yeah|yep|yup|sure|of course|i am|i do|i have|i did|ok|okay|aye|right|indeed|evet|tabii|tabi|olur|aynen|tamam|he|elbette)\b/.test(t);
    const no = /^(no|nope|nah|not really|not yet|i'?m not|i am not|i haven'?t|i don'?t|hayir|yok|degil|yo|istemem|henuz|hic)\b/.test(t);
    // An answer that is not yes or no: a few words, and not a goodbye.
    const words = !/\b(bye|goodbye|gorusuruz|hosca kal|tesekkur\w*|thanks?|thank you)\b/.test(t) && t.split(/\s+/).filter(Boolean).length <= 6;
    switch (kind) {
      case "passing":
        return yes
          ? say("Gitmeden kuyudan su iç. Suyu iyidir.", "Drink from the well before you go. The water’s good.")
          : no
            ? say("Kalıyor musun? İyi. Pek gelen olmaz.", "Staying? Good. We don’t get many.")
            : words
              ? say("Gez o zaman. Kimse bir şey demez.", "Then look around. Nobody minds.")
              : null;
      case "someone":
        return yes
          ? say("Kimi? Burada herkesi tanırım.", "Who? I know everyone here.")
          : no
            ? say("Gez o zaman. Kimse bir şey demez.", "Then look around. Nobody minds.")
            : null;
      case "call":
      case "yours":
        // Whatever they call themselves is theirs: heard, never said back or kept.
        return yes || no || !words ? null : say("Tamam. Artık burada bir tanıdığın var.", "Good. Now you know someone here.");
      case "rain":
        return yes
          ? say("O zaman çamaşırları toplayayım.", "Then I’ll get the washing in.")
          : no
            ? say("Umarım haklısındır.", "I hope you’re right.")
            : null;
      case "sit":
        return yes
          ? say("İyi. Bu saatte burası sakin olur.", "Good. It’s quiet here at this hour.")
          : no
            ? say("Başka zaman o zaman.", "Another time, then.")
            : null;
      case "join":
        return yes
          ? say("Hadi gel! Sen benim takımımdasın.", "Come on, then! You’re on my side.")
          : no
            ? say("Kaybetmekten mi korkuyorsun?", "Scared you’ll lose?")
            : null;
      case "age": {
        const n = Number(/\b(\d{1,3})\b/.exec(t)?.[1] ?? NaN);
        if (!Number.isFinite(n)) return null;
        // Said as who they are: a child is impressed by anyone grown, the old by how young everyone is.
        return n === age
          ? say("Benimle aynı!", "Same as me!")
          : n > age
            ? age < 13
              ? say("Çok büyüksün!", "That’s old!")
              : say("Benden büyüksün yani.", "Older than me, then.")
            : age >= 60 && age - n >= 25
              ? say("Daha çocuksun yani.", "Just a child, then.")
              : say("Benden küçüksün!", "Younger than me!");
      }
      case "met":
        return yes
          ? say("O zaman bilirsin. İyi bir insandır.", "Then you know. A good soul.")
          : no
            ? say("Tanışırsın. Benden selam söyle.", "You will. Say I sent you.")
            : null;
      case "brought":
      case "back":
        return words && !yes && !no ? say("Umarım aradığını burada bulursun.", "I hope you find it here.") : null;
      case "later":
        return yes
          ? say("Sonra o zaman.", "Later, then.")
          : no
            ? say("Kısaca: burada herkes birbirine akraba.", "In short: everyone here is kin to someone.")
            : null;
      case "something":
        return yes
          ? say("Sor o zaman. Bildiğimi söylerim.", "Ask, then. I’ll tell you what I know.")
          : no
            ? say("Geziyorsun demek. Güzel.", "Just walking, then. Good.")
            : null;
      case "yourWork":
        return words && !yes && !no ? say("Büyüyünce ben de yaparım.", "I’ll do that when I’m big.") : null;
      case "areYou":
        return yes
          ? say("Biliyordum! Geldiğin yer uzak mı?", "I knew it! Is it far, where you’re from?")
          : no
            ? say("Öylesin. Komik konuşuyorsun.", "You are. You talk funny.")
            : null;
      case "headed":
        return words && !yes && !no ? say("İyi. Kaybolma ama.", "Good. Don’t get lost.") : null;
      default:
        return null;
    }
  }

  /** Someone of this village the stranger named: family as family, anyone else by their trade. */
  function whoIs(p: Person): string {
    const n = p.given;
    const f = p.sex === "f";
    const q = `${n} ${mi(n)}?`;
    if (me.partner === p.index) return say(`${q} Eşim.`, `${n}? My ${f ? "wife" : "husband"}.`);
    if (p.parents?.includes(me.index)) return say(`${q} ${f ? "Kızım" : "Oğlum"}.`, `${n}? My ${f ? "daughter" : "son"}.`);
    if (me.parents?.includes(p.index)) return say(`${q} ${f ? "Annem" : "Babam"}.`, `${n}? My ${f ? "mother" : "father"}.`);
    if (me.parents && p.parents && (me.parents[0] === p.parents[0] || me.parents[1] === p.parents[1]))
      return say(`${q} Kardeşim.`, `${n}? My ${f ? "sister" : "brother"}.`);
    if (ageYears(p, day) < 13) return say(`${q} Küçüklerden biri.`, `${n}? One of the little ones.`);
    const trade = occupationOn(p, day);
    const word = tradeWord(trade);
    return say(`${q} ${word[0].toLocaleUpperCase("tr")}${word.slice(1)}.`, `${n}? ${/^[aeiou]/.test(trade) ? "An" : "A"} ${trade}.`);
  }
}

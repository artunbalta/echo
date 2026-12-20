import type { Occupation } from "@echo/planet";

// Local dialogue for short visits. Each detail opens its own follow-up.
// No prompt, inferred biography or user identity is sent to a service.
type Exchange = [string, string, string];
const work: Record<Occupation | "child", [Exchange, Exchange]> = {
  fisher: [
    [
      "I fish the shallows. Spent all morning mending a net.",
      "What tore it?",
      "An old nail under the pier. Second time this week.",
    ],
    [
      "Kıyıda balık tutarım. Bütün sabah ağ diktim.",
      "Ağ nasıl yırtıldı?",
      "İskelenin altında eski bir çivi var. Bu hafta ikinci oldu.",
    ],
  ],
  farmer: [
    [
      "I grow beans. The crows know my planting days.",
      "How do you keep them off?",
      "My old shirt on a stick buys me a day or two.",
    ],
    [
      "Fasulye yetiştiririm. Kargalar ne zaman ektiğimi ezberledi.",
      "Nasıl uzak tutuyorsun?",
      "Sopaya eski gömleğimi geçiriyorum. İki gün idare ediyor.",
    ],
  ],
  herder: [
    ["I mind the goats. One of them can open a latch.", "Which one?", "The little grey one. Watch her nose."],
    ["Keçilere bakarım. Biri sürgü açmayı öğrendi.", "Hangisi?", "Şu küçük boz olan. Burnuna dikkat et."],
  ],
  forester: [
    [
      "I tend the woods. You can hear a sick tree.",
      "What does it sound like?",
      "Knock on it. A hollow one sounds like a drum.",
    ],
    [
      "Ormana bakarım. Hasta ağacı sesinden tanırım.",
      "Nasıl bir ses?",
      "Gövdesine vur. İçi boşsa davul gibi öter.",
    ],
  ],
  miner: [
    [
      "I work underground. I still blink for a while when I come up.",
      "How do you find your way?",
      "Chalk on the wall. Always on the left going in.",
    ],
    [
      "Madende çalışırım. Çıkınca gözüm ışığa zor alışıyor.",
      "Yolu nasıl buluyorsun?",
      "Duvara tebeşirle işaret koyarım. Girerken hep sola.",
    ],
  ],
  stonecutter: [
    [
      "I cut stone. The trick is knowing where to stop.",
      "How can you tell?",
      "The pitch changes just before it splits.",
    ],
    [
      "Taş keserim. Asıl iş nerede duracağını bilmek.",
      "Nasıl anlıyorsun?",
      "Taş yarılmadan hemen önce sesi değişiyor.",
    ],
  ],
  smith: [
    [
      "I forge hinges. Most people only notice them when they squeak.",
      "Can I fix one?",
      "A drop of oil. Leave the hammer alone.",
    ],
    [
      "Menteşe döverim. Kimse gıcırdayana kadar fark etmiyor.",
      "Ben tamir edebilir miyim?",
      "Bir damla yağ yeter. Çekice hiç dokunma.",
    ],
  ],
  potter: [
    ["I make bowls. My best one came out crooked.", "Why keep it?", "Fits my palm better than any of the others."],
    ["Kâse yaparım. En sevdiğim eğri çıktı.", "Neden sakladın?", "Avucuma ötekilerden daha iyi oturuyor."],
  ],
  weaver: [
    [
      "I weave cloth. See that blue thread at the edge?",
      "Is it a mark?",
      "My way of signing it. Look at the hems around here.",
    ],
    ["Kumaş dokurum. Kenardaki mavi ipi gördün mü?", "Bir işaret mi?", "Benim imzam. Buradaki etek uçlarına bak."],
  ],
  carpenter: [
    [
      "I make doors. They all fit in summer.",
      "What happens in winter?",
      "Rain swells the wood. Then everybody wants me at once.",
    ],
    ["Kapı yaparım. Yazın hepsi tam oturur.", "Ya kışın?", "Yağmurda ahşap şişer. Herkes aynı gün beni arar."],
  ],
  healer: [
    [
      "I look after people when they’re ill. I walk a lot.",
      "Do you go to them?",
      "If they can’t make the climb, I can.",
    ],
    ["Hastalara bakarım. Çok yol yürürüm.", "Sen mi gidiyorsun?", "Onlar yokuşu çıkamıyorsa ben çıkarım."],
  ],
  teacher: [
    [
      "I teach the children. We drew the village from memory today.",
      "How did it turn out?",
      "Nobody drew the same road. Everyone drew the well.",
    ],
    [
      "Çocuklara ders veririm. Bugün ezberden köyü çizdik.",
      "Nasıl oldu?",
      "Kimse yolu aynı çizmedi. Herkes kuyuyu çizdi.",
    ],
  ],
  trader: [
    [
      "I trade a bit of everything. Except salt, this week.",
      "Why no salt?",
      "First person in bought the lot. Pickling season.",
    ],
    ["Her şeyden biraz satarım. Bu hafta tuz hariç.", "Neden tuz yok?", "İlk gelen hepsini aldı. Turşu zamanı."],
  ],
  carter: [
    [
      "I haul goods. I know every loose stone on the road.",
      "Which bit’s worst?",
      "The bend downhill. Hold on to your teeth.",
    ],
    [
      "Yük taşırım. Yoldaki her oynak taşı bilirim.",
      "En kötüsü neresi?",
      "Yokuşun altındaki viraj. Dişlerine sahip çık.",
    ],
  ],
  innkeeper: [
    [
      "I keep the inn. I can tell who’s coming by the knock.",
      "What does mine sound like?",
      "You’ll have to come by and knock first.",
    ],
    [
      "Hanı işletirim. Kimin geldiğini kapıyı çalışından anlarım.",
      "Benimkini bilir misin?",
      "Önce gelip kapıyı çalman gerek.",
    ],
  ],
  labourer: [
    [
      "I take whatever work’s going. Today it’s sacks of grain.",
      "Heavy going?",
      "The first one’s easy. Ask me after the last.",
    ],
    [
      "Ne iş çıkarsa yaparım. Bugün tahıl çuvalı taşıyorum.",
      "Zor mu?",
      "İlki kolay. Bir de sonuncudan sonra sor.",
    ],
  ],
  child: [
    [
      "We race sticks down the gutter after it rains.",
      "Who wins?",
      "The shortest stick. Long ones get stuck on the stones.",
    ],
    ["Yağmurdan sonra olukta çubuk yarıştırırız.", "Kim kazanıyor?", "En kısa çubuk. Uzunlar taşlara takılıyor."],
  ],
};

export function workStory(job: string, age: number, tr: boolean) {
  const entry = age < 13 ? work.child : Object.hasOwn(work, job) ? work[job as Occupation] : work.labourer;
  return entry[tr ? 1 : 0];
}

import type { Cost } from "./visit";
import type { Domain } from "./habits";
type Pair = [string, string];
export type Scene = { cost: Cost; topic?: Domain; line: string; options: Pair; replies: Pair };
type Script = [string, string, string, string, string];
type Turn = [Cost, Domain, Script, Script];
// Each pair is one resident. A slash in a follow-up separates the two
// possible openings, chosen from what actually happened in the first turn.
const stories: Turn[] = [
  [
    "quick",
    "animals",
    [
      "That pup won’t come near me. Hold your hand out?",
      "Come here, little one.",
      "I’ll give him space.",
      "He’s sniffing your sleeve.",
      "He’s watching us from the steps.",
    ],
    [
      "Yavru yanıma gelmiyor. Elini uzatır mısın?",
      "Gel bakalım ufaklık.",
      "Biraz mesafe bırakayım.",
      "Kolunu kokluyor.",
      "Basamaktan bizi izliyor.",
    ],
  ],
  [
    "comfort",
    "animals",
    [
      "He trusts you now./He’s edging closer. Could you spare some bread for him?",
      "He can have the crust.",
      "I’m saving it for supper.",
      "Look at that tail go.",
      "I’ll ask at the bakery.",
    ],
    [
      "Sana alıştı./Biraz yaklaştı. Ekmeğinden bir parça verir misin?",
      "Kabuğunu vereyim.",
      "Akşama saklıyorum.",
      "Kuyruğuna bak!",
      "Fırına sorarım.",
    ],
  ],
  [
    "delay",
    "study",
    [
      "There’s writing under the whitewash. Help me uncover it before the rain?",
      "I’ll take the lower half.",
      "I’m due at the dock.",
      "Careful. That’s a date.",
      "I’ll get a rubbing while I can.",
    ],
    [
      "Kirecin altında bir yazı var. Yağmurdan önce çıkaralım mı?",
      "Alt tarafı alayım.",
      "İskeleye yetişmeliyim.",
      "Yavaş. Bir tarih var.",
      "İzini kâğıda çıkarayım.",
    ],
  ],
  [
    "quick",
    "people",
    [
      "You found my father’s initials./I found my father’s initials. Will you read them to my mother?",
      "I’ll tell her now.",
      "She should hear it from you.",
      "She’ll know the year.",
      "I’ll bring her here.",
    ],
    [
      "Babamın harflerini buldun./Babamın harflerini buldum. Anneme okur musun?",
      "Şimdi söylerim.",
      "Senden duysun.",
      "Yılı hatırlar.",
      "Onu buraya getireyim.",
    ],
  ],
  [
    "comfort",
    "make",
    [
      "The storm took three roof tiles. Could I use your spare ones?",
      "Take all three.",
      "My roof leaks too.",
      "That covers the hole.",
      "We can use slate instead.",
    ],
    [
      "Fırtına üç kiremit uçurdu. Yedeklerini verir misin?",
      "Üçünü de al.",
      "Benim çatı da akıyor.",
      "Açık kapandı.",
      "Taş levha kullanırız.",
    ],
  ],
  [
    "delay",
    "make",
    [
      "Your tiles fit./The slate is holding. Stay to lash the ladder down?",
      "I’ll tie the far end.",
      "I need to get home.",
      "That should last the winter.",
      "I’ll lower it instead.",
    ],
    [
      "Kiremitler uydu./Taşlar tuttu. Merdiveni bağlamaya kalır mısın?",
      "Öbür ucu bağlarım.",
      "Eve dönmem gerek.",
      "Kışı çıkarır.",
      "Yere indireyim bari.",
    ],
  ],
  [
    "quick",
    "collect",
    [
      "The tide left blue glass on the sand. Pick out a piece for me?",
      "This one catches the light.",
      "I’ll leave it where it is.",
      "Just the colour I need.",
      "There’ll be more tomorrow.",
    ],
    [
      "Kumda mavi camlar var. Bana bir tane seçer misin?",
      "Bu ışıl ışıl.",
      "Yerinde bırakayım.",
      "Aradığım renk.",
      "Yarın yine çıkar.",
    ],
  ],
  [
    "comfort",
    "trade",
    [
      "Your glass is in the frame./I’ve used a shell instead. Can I trade you this little mirror for your scarf?",
      "Here’s my scarf.",
      "It’s too cold tonight.",
      "It suits me, doesn’t it?",
      "I’ll put the mirror back.",
    ],
    [
      "Camı çerçeveye koydum./Deniz kabuğu kullandım. Aynayı atkınla takas edelim mi?",
      "Al atkımı.",
      "Bu akşam çok soğuk.",
      "Yakıştı, değil mi?",
      "Aynayı geri koyayım.",
    ],
  ],
  [
    "delay",
    "roam",
    [
      "It’s a long way to the mill and my lantern broke. Walk with me?",
      "I know a shorter path.",
      "I’m staying in the village.",
      "Lead on.",
      "I’ll wait for the moon.",
    ],
    [
      "Değirmen uzak, fenerim kırıldı. Bana eşlik eder misin?",
      "Kestirme biliyorum.",
      "Köyde kalacağım.",
      "Önden buyur.",
      "Ayı beklerim.",
    ],
  ],
  [
    "quick",
    "study",
    [
      "We made good time./I found another lantern. Can you check this map before I head back?",
      "The ford is here.",
      "Maps aren’t my thing.",
      "I nearly took the wrong turn.",
      "I’ll follow the cart tracks.",
    ],
    [
      "Çabuk geldik./Bir fener buldum. Dönmeden haritaya bakar mısın?",
      "Geçit burada.",
      "Haritadan anlamam.",
      "Yanlış dönecektim.",
      "Tekerlek izlerini takip ederim.",
    ],
  ],
  [
    "quick",
    "play",
    [
      "My daughter’s too shy to play alone. Clap along for a bar?",
      "I’ll keep time.",
      "I’d rather listen.",
      "She’s found the beat.",
      "She’s starting quietly.",
    ],
    [
      "Kızım yalnız çalmaya utanıyor. Bir ölçü alkışlar mısın?",
      "Ritim tutayım.",
      "Dinlemeyi yeğlerim.",
      "Ritmi buldu.",
      "Yavaşça başlıyor.",
    ],
  ],
  [
    "delay",
    "people",
    [
      "Your clapping helped./She saw you listening. She wants to play the whole song. Will you stay?",
      "Right to the last note.",
      "Just the first verse.",
      "She’s taking a bow!",
      "I’ll tell her you liked it.",
    ],
    [
      "Alkışın iyi geldi./Seni dinlerken gördü. Şarkıyı bitirmek istiyor. Kalır mısın?",
      "Son notaya kadar.",
      "Sadece ilk kıta.",
      "Selam veriyor!",
      "Beğendiğini söylerim.",
    ],
  ],
  [
    "comfort",
    "help",
    [
      "My hands are blistered. Can I borrow your gloves?",
      "Try these.",
      "I need them for the oars.",
      "They’re a bit big. They’ll do.",
      "I’ll wrap my palms.",
    ],
    [
      "Ellerim su topladı. Eldivenlerini ödünç verir misin?",
      "Bunları dene.",
      "Kürek için lazım.",
      "Biraz büyük ama olur.",
      "Avuçlarımı sararım.",
    ],
  ],
  [
    "quick",
    "make",
    [
      "I’ll give them back dry./The cloth is slipping. Could you wind this last bit of rope?",
      "Pass me the end.",
      "The boat’s calling me.",
      "Now it won’t snag.",
      "I can use my elbow.",
    ],
    [
      "Kurutup vereceğim./Bez kayıyor. Şu son ipi sarar mısın?",
      "Ucunu uzat.",
      "Tekne bekliyor.",
      "Artık takılmaz.",
      "Dirseğimle sararım.",
    ],
  ],
  [
    "delay",
    "rest",
    [
      "I’m keeping watch by the fire. Sit with me until the bell?",
      "Move over a little.",
      "I’m going to bed.",
      "There’s room on the log.",
      "Sleep well, then.",
    ],
    [
      "Ateşin başında nöbetteyim. Çana kadar oturur musun?",
      "Biraz yana kay.",
      "Yatmaya gidiyorum.",
      "Kütükte yer var.",
      "İyi uykular.",
    ],
  ],
  [
    "comfort",
    "collect",
    [
      "Thanks for the company./The watch ended early. Have you got a dry stick to spare for the next fire?",
      "Take my last one.",
      "I need it to cook.",
      "It caught at once.",
      "I’ll check under the eaves.",
    ],
    [
      "İyi ki geldin./Nöbet erken bitti. Sonraki ateş için kuru dalın var mı?",
      "Son dalımı al.",
      "Yemek için lazım.",
      "Hemen tutuştu.",
      "Saçağın altına bakarım.",
    ],
  ],
  [
    "quick",
    "trade",
    [
      "I’ve lost count of the jars. Count the top shelf for me?",
      "Six, including the little one.",
      "I can’t see from here.",
      "Then the list is right.",
      "I’ll get the stool.",
    ],
    [
      "Kavanozları karıştırdım. Üst rafı sayar mısın?",
      "Küçükle altı.",
      "Buradan göremiyorum.",
      "Liste doğruymuş.",
      "Tabureyi getireyim.",
    ],
  ],
  [
    "delay",
    "help",
    [
      "You saved me a recount./The count came out right. Help me carry them to market before it opens?",
      "I’ll take the heavy crate.",
      "I’ve got my own stall to open.",
      "We’ll set them down by the well.",
      "I’ll make two trips.",
    ],
    [
      "Tekrar saymaktan kurtardın./Sayı tuttu. Pazar açılmadan taşımama yardım eder misin?",
      "Ağır sandığı alayım.",
      "Kendi tezgâhımı açacağım.",
      "Kuyuya bırakalım.",
      "İki sefer yaparım.",
    ],
  ],
];
export const storyLength = 6 + stories.length;
export function story(index: number, tr: boolean, helped: boolean, first: Scene[]): Scene {
  const slot = index % storyLength;
  if (slot < 6) return first[slot]!;
  const [cost, topic, en, turkish] = stories[slot - 6]!;
  const [line, a, b, yes, no] = tr ? turkish : en;
  const [start, other] = line.split("/");
  const suffix = other?.slice(other.indexOf(".") + 1) ?? "";
  return {
    cost,
    topic,
    line: other ? (helped ? start + suffix : other) : start,
    options: [a, b],
    replies: [yes, no],
  };
}

export function scenes(tr: boolean, helped: boolean): Scene[] {
  return tr
    ? [
        {
          cost: "quick",
          line: "İp koptu. Ağın şu ucunu tutar mısın? Bir düğüm atıp bırakacağım.",
          options: ["Uzat, tutayım.", "Ellerim dolu, kusura bakma."],
          replies: ["Tam orası. Şimdi çek. Oldu!", "Sorun değil. Şu kazığa bağlarım."],
        },
        {
          cost: "delay",
          line:
            (helped ? "Tuttuğun yer sağlam." : "Kazık tuttu.") +
            " Ama ağın arkası yırtılmış. Dikmek gün batımını bulur. Kalır mısın?",
          options: ["İğneyi ver, ben de dikeyim.", "Güneş batmadan yola çıkmalıyım."],
          replies: ["Öbür uçtan başla. Ortada buluşuruz.", "O zaman sahilden git. Patika erken kararıyor."],
        },
        {
          cost: "comfort",
          line: "Küçük kardeşim tekneden indi, titriyor. Paltonu biraz ödünç alabilir miyiz?",
          options: ["Al, ona sar.", "Ben de üşüyorum. Palto bende kalsın."],
          replies: ["Kolları uzun geldi. Bak, gülüyor şimdi.", "Anlıyorum. Onu rüzgârdan uzak tutayım."],
        },
        {
          cost: "quick",
          line:
            (helped ? "Paltonu katladım, şurada." : "Kardeşimi eve yolladım.") +
            " Şu sepeti kaldırırken kapıyı tutar mısın?",
          options: ["Geç, tutuyorum.", "Yetişmem gereken bir yer var."],
          replies: ["Sağ ol. Bu kapı hep üstüme kapanıyor.", "Peki. Altına bir taş sıkıştırırım."],
        },
        {
          cost: "delay",
          line: "Fırındaki son ekmekler daha çıkmadı. Ben un almaya giderken burada on dakika bekler misin?",
          options: ["Olur, fırına göz kulak olurum.", "On dakika bekleyemem."],
          replies: ["Kokusu değişince şu çanı çal.", "O zaman unu sabah alırım."],
        },
        {
          cost: "comfort",
          line:
            (helped ? "Çanı uzaktan duydum." : "İyi ki kalmışım, ekmekleri zor kurtardım.") +
            " Bir somun eksik. Kendi payından biraz ayırır mısın?",
          options: ["Yarısını al.", "Bugün hepsine ihtiyacım var."],
          replies: ["Kabuklu tarafını sana bıraktım.", "Seninkine dokunmam. Benimkini böleriz."],
        },
      ]
    : [
        {
          cost: "quick",
          line: "The rope snapped. Could you hold this end of the net while I tie a knot?",
          options: ["Pass it here.", "Sorry, my hands are full."],
          replies: ["Right there. Now pull. That’ll hold.", "I can loop it round that post."],
        },
        {
          cost: "delay",
          line:
            (helped ? "Your end held." : "The post held.") +
            " There’s a tear at the back, though. Mending it’ll take till sundown. Can you stay?",
          options: ["Give me a needle. I’ll stay.", "I need to leave before dark."],
          replies: [
            "Start at the other end. We’ll meet in the middle.",
            "Take the shore road, then. The path gets dark early.",
          ],
        },
        {
          cost: "comfort",
          line: "My little brother just got off the boat. He’s shivering. Could we borrow your coat?",
          options: ["Here. Wrap him up.", "I’m cold too. I’ll keep it."],
          replies: [
            "The sleeves go past his knees. Got him laughing, at least.",
            "I understand. I’ll get him out of the wind.",
          ],
        },
        {
          cost: "quick",
          line:
            (helped ? "I folded your coat. It’s over there." : "I sent my brother home.") +
            " Could you hold the gate while I lift this basket?",
          options: ["Go ahead. I’ve got it.", "I’m late. I have to go."],
          replies: ["Thanks. That gate always catches my heel.", "I’ll wedge a stone under it."],
        },
        {
          cost: "delay",
          line: "The last loaves are still in the oven. Could you watch them for ten minutes while I fetch flour?",
          options: ["Sure. I’ll watch the oven.", "I can’t spare ten minutes."],
          replies: ["Ring that bell when you smell the crust browning.", "I’ll get flour in the morning, then."],
        },
        {
          cost: "comfort",
          line:
            (helped ? "I heard the bell from the mill." : "Good thing I stayed. I nearly lost the whole batch.") +
            " We’re a loaf short. Could you spare some of yours?",
          options: ["Take half of mine.", "I need the whole loaf today."],
          replies: ["I left you the crusty end.", "Keep yours. I’ll split mine."],
        },
      ];
}

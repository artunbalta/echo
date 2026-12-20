import type { Lang } from "@/lib/lang";

// The cover and the seven spreads are fiction. Keep the words outside the artwork.
type Page = { id: string; line: Record<Lang, string>; alt: Record<Lang, string> };
export const BEATS = [
  {
    id: "cover",
    line: { en: "A country that does not exist", tr: "Var olmayan bir ülke" },
    alt: { en: "A sail crossing a moonlit sea.", tr: "Ay ışığı altında denizi geçen bir yelkenli." },
  },
  {
    id: "wake",
    line: {
      en: "You wake on a shore that is on no map. No one here knows you. Not even your echo.",
      tr: "Hiçbir haritada olmayan bir kıyıda uyanıyorsun. Burada kimse seni tanımıyor. Yankın bile.",
    },
    alt: { en: "A lone figure looking out to sea.", tr: "Denize bakan tek başına bir insan." },
  },
  {
    id: "gather",
    line: {
      en: "It asks you nothing. It watches what you gather, what you walk past, and how long you stand still.",
      tr: "Sana hiçbir şey sormuyor. Neleri topladığına, nelerin yanından geçip gittiğine, ne kadar durup beklediğine bakıyor.",
    },
    alt: { en: "One hand reaches for a branch heavy with berries.", tr: "Bir el, meyve dolu bir dala uzanıyor." },
  },
  {
    id: "manner",
    line: {
      en: "It learns your manner. The shape you make when nobody is asking.",
      tr: "Huyunu öğreniyor. Kimse bir şey sormadığında nasıl biri olduğunu.",
    },
    alt: {
      en: "A reflection turns away from the person standing at the water’s edge.",
      tr: "Kıyıda duran birinin sudaki yansıması başını çeviriyor.",
    },
  },
  {
    id: "crossing",
    line: {
      en: "Then others cross the water. How you meet a stranger tells it more than a season alone.",
      tr: "Sonra karşı kıyıdan başkaları geliyor. Bir yabancıyı nasıl karşıladığın ona yalnız geçirdiğin bir mevsimden fazlasını anlatıyor.",
    },
    alt: { en: "A passenger approaches the shore by sailboat.", tr: "Bir yolcu yelkenliyle kıyıya yaklaşıyor." },
  },
  {
    id: "speaks",
    line: {
      en: "One dusk it speaks before you do. The words are exactly the ones you had in mind.",
      tr: "Bir akşamüstü senden önce o konuşuyor. Söyledikleri tam da aklından geçenler.",
    },
    alt: { en: "Two faces in profile share the same breath.", tr: "Profilden iki yüz aynı nefesi paylaşıyor." },
  },
  {
    id: "goes",
    line: {
      en: "It goes where you cannot. It sits with people you have yet to meet, and it carries your name well.",
      tr: "Senin gidemediğin yerlere gidiyor. Henüz tanışmadığın insanlarla aynı sofraya oturuyor. Adını iyi taşıyor.",
    },
    alt: {
      en: "A path winds through a village towards a lighthouse.",
      tr: "Köyün içinden geçen yol deniz fenerine uzanıyor.",
    },
  },
  {
    id: "pier",
    line: {
      en: "It learns you, then it acts for you. The shore is small, and it is open now.",
      tr: "Seni tanıyor, sonra senin adına hareket ediyor. Kıyı küçük. Ve artık sana açık.",
    },
    alt: { en: "Two figures meet on a pier as the sun rises.", tr: "Güneş doğarken iki insan iskelede buluşuyor." },
  },
] satisfies Page[];

export type { Lang } from "../lang";
import type { Lang } from "../lang";
export type Pick = 0 | 1;
export type Picks = [Pick, Pick, Pick];

// Stable protocol order, including the optional delayed choice. Never use
// translated labels, rendered button positions or image URLs as features.
export const FERRY_STOPS = ["lemons", "cart", "rain", "hat", "ticket"] as const;

export interface Scene {
  title: string;
  body: string;
  options: [string, string];
  key: (typeof FERRY_STOPS)[number];
  time: string;
  result: [string, string];
}

// The invitation fixes the order, wording and answer mapping for both players.
// A change of meaning requires a new protocol version.
export function scenes(lang: Lang): Scene[] {
  const tr = lang === "tr";
  return [
    {
      key: "lemons",
      time: "17:20",
      title: tr ? "Yokuş aşağı" : "Downhill",
      body: tr
        ? "Pazarcının kasası devrildi. Limonlar yokuştan aşağı yuvarlanıyor. Vapura daha yirmi dakika var."
        : "A market seller drops a crate. Lemons roll downhill. Your ferry leaves in twenty minutes.",
      options: tr
        ? ["Toplamasına yardım ederim", "İskeleye inerim"]
        : ["Help gather the lemons", "Head down to the pier"],
      result: tr
        ? ["Kadın avucuna bir limon sıkıştırdı.", "Limonlardan biri senden önce iskeleye vardı."]
        : ["The seller presses a lemon into your palm.", "One lemon beats you to the pier."],
    },
    {
      key: "cart",
      time: "17:38",
      title: tr ? "Son düdük" : "The last whistle",
      body: tr
        ? "Vapur kalkmak üzere. Bir balıkçının el arabası taşların arasına sıkışmış. Durursan vapuru kaçırabilirsin."
        : "The ferry is about to leave. A fisherman's cart is stuck between the cobbles. If you stop, you might miss the boat.",
      options: tr
        ? ["Arabayı itmeye yardım ederim", "Vapura koşarım"]
        : ["Help push the cart", "Run for the ferry"],
      result: tr
        ? [
            "Teker kurtuldu. Tam o anda iskeleden bir ses yükseldi.",
            "İskeleye ilk sen vardın. Kaptan elini kaldırdı.",
          ]
        : [
            "The wheel comes free. A voice calls from the pier.",
            "You reach the pier first. The captain raises a hand.",
          ],
    },
    {
      key: "rain",
      time: "17:41",
      title: tr ? "Sağanak" : "Cloudburst",
      body: tr
        ? "Fırtına yüzünden sefer gecikti. Saçağın altında bir kişilik kuru yer var. Yanında sırılsıklam bir yolcu bekliyor."
        : "A squall delays the ferry. There's one dry spot under the awning. A drenched passenger waits next to you.",
      options: tr ? ["Yerimi veririm", "Olduğum yerde kalırım"] : ["Give up my spot", "Stay where I am"],
      result: tr
        ? ["Yolcu başıyla teşekkür etti. Omuzların sırılsıklam.", "Yağmur dinerken yolcu montunun suyunu sıktı."]
        : [
            "The passenger nods. Your shoulders are soaked.",
            "As the rain eases, the passenger wrings out a coat.",
          ],
    },
    {
      key: "hat",
      time: "18:16",
      title: tr ? "Karşı kıyı" : "Across the bay",
      body: tr
        ? "Vapur seni karşı kıyıya bıraktı. Yaşlı bir yolcunun şapkası denize uçtu. Kürekli bir sandal bağlı. Gidip gelmek on dakika."
        : "You're across the bay. An older passenger's hat blows into the sea. There's a rowboat tied up. It's ten minutes out and back.",
      options: tr ? ["Sandalla gidip alırım", "Yoluma devam ederim"] : ["Row out to get it", "Keep walking"],
      result: tr
        ? ["Şapkayı geri verdin. Kenarından hâlâ tuzlu su damlıyor.", "Rüzgâr şapkayı usulca gözden uzaklaştırdı."]
        : ["You hand back the hat. Salt water drips from its brim.", "The wind carries the hat out of sight."],
    },
  ];
}

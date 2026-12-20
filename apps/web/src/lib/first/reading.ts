import { type Voyage } from "./voyage";
import type { Lang } from "./story";

// The four bits, in order, are lemons / cart / rain / hat. These lines
// describe only events the player chose. No trait label or inferred motive.
const lines: [string, string][] = [
  [
    "You stopped with twenty minutes to spare. You stopped with two. You even went back out on the water.",
    "Yirmi dakika varken durdun. İki dakika kalınca da durdun. Hatta yeniden denize açıldın.",
  ],
  [
    "You risked missing the ferry and gave up the last dry spot. On the far shore, you let the hat go.",
    "Vapuru kaçırmayı göze aldın, son kuru yeri de verdin. Karşı kıyıda şapkayı rüzgâra bıraktın.",
  ],
  [
    "You kept your dry spot on the pier. On the other side, you got into a boat for a stranger’s hat.",
    "İskelede kuru yerini korudun. Karşı kıyıda bir yabancının şapkası için sandala bindin.",
  ],
  [
    "You stopped for the seller and the fisherman. At the pier, you kept your place out of the rain.",
    "Pazarcı ve balıkçı için durdun. İskelede yağmurdan korunduğun yeri kendine sakladın.",
  ],
  [
    "You ran past the cart when the ferry was leaving. Once you were across, you had ten minutes for a stranger.",
    "Vapur kalkarken el arabasının yanından koşarak geçtin. Karşıya varınca bir yabancıya on dakika ayırdın.",
  ],
  [
    "You made room for a stranger in the rain. You didn’t risk missing the ferry or spend ten minutes going after the hat.",
    "Yağmurda bir yabancıya yer açtın. Vapuru kaçırmayı göze almadın, şapka için de on dakika ayırmadın.",
  ],
  [
    "With two minutes left, you ran for the ferry. On the far shore, you gave ten minutes to a stranger.",
    "İki dakika kala vapura koştun. Karşı kıyıda bir yabancıya on dakika ayırdın.",
  ],
  [
    "You stopped for the lemons with twenty minutes to spare. With two minutes left, you ran for the boat.",
    "Yirmi dakika varken limonlar için durdun. İki dakika kala vapura koştun.",
  ],
  [
    "You passed the lemons with twenty minutes to spare. With just two left, you stopped to push a cart.",
    "Yirmi dakika varken limonların yanından geçtin. İki dakika kalınca el arabasını itmek için durdun.",
  ],
  [
    "You walked past the lemons and the hat. In between, you pushed the cart and gave up your shelter.",
    "Limonların ve şapkanın yanından geçtin. Arada el arabasını ittin ve kuru yerini verdin.",
  ],
  [
    "You found time to push a cart and row out for a hat. The one place you kept for yourself was under the awning.",
    "Saçağın altında kaldın. Hem el arabası hem de sandal için zaman ayırdın.",
  ],
  [
    "The only time you stopped to help was the moment it could have cost you the ferry.",
    "Yardım için durduğun tek an, vapuru kaçırabileceğin andı.",
  ],
  [
    "You hurried past both the seller and the fisherman. Then you gave up your shelter and went after the hat.",
    "Pazarcının ve balıkçının yanından geçtin. Sonra kuru yerini verdin ve şapkanın peşine düştün.",
  ],
  [
    "The only thing you gave away on this crossing was the last dry spot on the pier.",
    "Pazarcıyı, el arabasını ve sürüklenen şapkayı geride bıraktın. Yağmurda bekleyen yolcuya yer açtın.",
  ],
  [
    "You went straight to the ferry and kept your spot. Then you spent ten minutes rowing for someone else.",
    "Doğruca vapura gittin ve yerini korudun. Sonra başkası için on dakika kürek çektin.",
  ],
  [
    "You kept walking at the market and on the far shore. Even when the ferry was delayed, you held on to your dry spot.",
    "Pazarda da karşı kıyıda da yoluna devam ettin. Vapur gecikince kuru yerini korudun.",
  ],
];

export function crossingReading(v: Voyage, lang: Lang) {
  if (v.choices.length !== 4 || v.forecasts.length !== 3) return null;
  const route = v.choices.reduce<number>((n, b) => 2 * n + b, 0);
  const chances = v.forecasts.map((f, i) => (v.choices[i + 1] === 0 ? f.p : 10000 - f.p));
  const hits = v.forecasts.filter((f, i) => f.call === v.choices[i + 1]).length;
  // Lead with the most surprising actual answer. A perfect round instead
  // opens on the most confident successful guess.
  const focus = chances.indexOf(hits === 3 ? Math.max(...chances) : Math.min(...chances));
  // The first reply is evidence, never a prediction made in hindsight.
  const tr = lang === "tr";
  const outcomes = [
    tr ? "İpucu" : "Clue",
    ...v.forecasts.map((f, i) =>
      f.call === v.choices[i + 1] ? (tr ? "Doğru" : "Right") : tr ? "Yanlış" : "Miss",
    ),
  ];
  const summary = tr
    ? "Dört seçim yaptın. Echo ilkinden öğrendi, sonraki üçünü tahmin etti."
    : "You made four choices. Echo learned from the first and predicted the next three.";
  const score = tr ? "3 tahminden " + hits + " doğru." : hits + " of 3 predictions correct.";
  return { note: lines[route][tr ? 1 : 0], hits, focus, chance: chances[focus], summary, score, outcomes };
}

/**
 * What the things around somebody are called, for a person reading the network's picture. The kinds themselves are the
 * network's (`@echo/brain`, KINDS); English is their own name with the dashes taken out.
 */
import { KINDS } from "@echo/brain";

import type { Lang } from "@/lib/say";

const TR: Record<string, string> = {
  villager: "köylü", person: "insan", bird: "kuş", house: "ev", ruin: "yıkıntı", field: "tarla", bench: "bank", well: "kuyu", dock: "iskele", boat: "tekne", grave: "mezar", mine: "kendi yaptığın", water: "deniz",
  dog: "köpek", goat: "keçi", hen: "tavuk", land: "arsa", home: "kendi evin", furnishing: "eşya",
  "netted-gull": "ağa takılmış martı", "lost-pouch": "kayıp kese", "carved-mark": "kazınmış işaret", "dark-cleft": "karanlık yarık", "hungry-stranger": "aç yabancı", "raft-borrower": "salını isteyen", "tide-fisher": "kıyıdaki balıkçı",
  "seed-offer": "tohum veren", "overgrown-path": "ot bürümüş yol", "lone-traveler": "yalnız yolcu", "spilled-basket": "dökülmüş sepet", "stuck-cart": "saplanmış araba", "ball-game": "top oyunu", "stray-ball": "kaçan top",
  "well-custom": "kuyu âdeti", "well-queue": "kuyu sırası", "village-dance": "köy dansı", "loose-hen": "kaçan tavuk", "falling-stars": "kayan yıldızlar", "banging-door": "çarpan kapı", "hollow-stump": "kof kütük", "message-bottle": "şişedeki mektup",
  "still-pool": "durgun su", "lookout-rock": "gözcü kayası", "buried-box": "gömülü kutu", "fallen-elder": "düşmüş ihtiyar", "asch-boats": "tekne soruları", "looking-up": "yukarı bakanlar", teasing: "takılanlar", "imece-wall": "imece duvarı",
  "net-haul": "ağ çekenler", musician: "çalgıcı", "wrong-basket": "yanlış sepet", "tea-invite": "çay daveti", "tangled-net": "dolaşmış ağ", "bread-errand": "ekmek işi", "bread-mother": "ekmek yapan anne", "drunk-or-ill": "sarhoş ya da hasta", campfire: "kamp ateşi",
  "crying-alone": "yalnız ağlayan", dolphins: "yunuslar", "bench-sit": "bankta yer", "unfinished-tale": "yarım masal", knucklebones: "aşık oyunu", greeting: "selam", "rude-bump": "omuz atan", "narrow-way": "dar geçit", "ask-way": "yol soran", "heavy-jugs": "ağır testiler",
  "dark-lantern": "sönük fener", "lost-purse": "kayıp cüzdan", "open-gate": "açık kapı", litter: "çöp", "caught-lamb": "takılmış kuzu", woodpile: "odun yığını", "honey-stall": "bal tezgâhı",
  conifer: "çam", broadleaf: "ağaç", "buttress-tree": "dev ağaç", "vine-tangle": "sarmaşık", "fallen-log": "devrik gövde", bromeliad: "bromelya", "canopy-palm": "palmiye", acacia: "akasya", "dead-tree": "kuru ağaç", thicket: "çalılık", fern: "eğrelti", "berry-bush": "böğürtlen",
  "grass-tuft": "ot öbeği", "dead-shrub": "kuru çalı", cactus: "kaktüs", reeds: "sazlık", "moss-patch": "yosun", boulder: "kaya", scree: "taşlık", "lichen-rock": "likenli kaya", "snow-drift": "kar yığını", "dune-ripple": "kum dalgası", driftwood: "sürüklenmiş odun", shell: "deniz kabuğu",
  tidepool: "gelgit havuzu", "shore-rock": "kıyı kayası",
};
export const thing = (kind: string, lang: Lang): string => (lang === "tr" && TR[kind]) || kind.replace(/-/g, " ");

/** What the network is looking at most, kind by kind: two at most, and only where it is looking at anything in particular. */
export function looksAt(weighed: Float32Array, kinds: ArrayLike<number>, lang: Lang): string {
  const by = new Map<string, number>();
  weighed.forEach((v, i) => {
    const k = KINDS[kinds[i] - 1]?.kind;
    if (k) by.set(k, (by.get(k) ?? 0) + v);
  });
  return [...by].filter(([, v]) => v > 0.1).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${thing(k, lang)} ${lang === "tr" ? `%${Math.round(v * 100)}` : `${Math.round(v * 100)}%`}`).join(", ");
}

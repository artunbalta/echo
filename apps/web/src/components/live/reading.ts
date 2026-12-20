/**
 * What may be said of a report, in words (sections 8.2 and 2.4): the one place where numbers become sentences, so that
 * no page ever says more than was measured.
 *
 * "Knows" is said of a question only when the point beat people in general, the copycat and somebody else's point
 * there by more than luck (`Score.knows`). Anything less is said as less. And whose loss the point is measured
 * against is always named, because today "people in general" is a network taught by invented walkers.
 */
import { ASKED, type Asked, type Kept } from "@echo/brain";

import { sayIn, type Lang } from "@/lib/say";

/** Ten-second stretches before anything is claimed: five minutes of play. */
export const ENOUGH = 30;

export type Stage = "off" | "new" | "same" | "better" | "knows";
export interface Reading {
  stage: Stage;
  /** How much less surprised it is at the next second than it would be by anybody, as a share. */
  share: number;
  /** What it knows, by the rule. */
  knows: Asked[];
  seconds: number;
}

const share = (r: Kept, q: Asked): number => {
  const a = r.recent[q].all;
  return a.n && a.general > 0 ? 1 - a.me / a.general : 0;
};
export function read(r: Kept | null): Reading {
  if (!r || !r.ticks) return { stage: "off", share: 0, knows: [], seconds: 0 };
  const knows = ASKED.filter((q) => r.knows[q]), s = share(r, "body"), over = r.asked.body.overAll;
  const stage: Stage = knows.length ? "knows" : r.curve.me.length < ENOUGH ? "new" : over && over.general > 0 && s > 0 ? "better" : "same";
  return { stage, share: s, knows, seconds: r.seconds };
}

export const whole = (v: number, lang: Lang): string => (lang === "tr" ? `%${Math.round(v * 100)}` : `${Math.round(v * 100)}%`);

export const askedWords = (q: Asked, lang: Lang): string => {
  const t = sayIn(lang);
  return {
    body: t("Your next step", "Bir sonraki adımın"),
    eye: t("Where you look next", "Sonra nereye bakacağın"),
    act: t("What you do, and when", "Neyi ne zaman yapacağın"),
    goal: t("Where you are headed", "Nereye gittiğin"),
    people: t("How you are with people", "İnsanlarla nasıl olduğun"),
  }[q];
};
const known = (q: Asked, lang: Lang): string => {
  const t = sayIn(lang);
  return {
    body: t("how you walk", "nasıl yürüdüğünü"),
    eye: t("where you look", "nereye baktığını"),
    act: t("what you do", "neyi ne zaman yaptığını"),
    goal: t("where you head", "nereye gittiğini"),
    people: t("how you are with people", "insanlarla nasıl olduğunu"),
  }[q];
};
const list = (a: string[], lang: Lang): string => (a.length < 2 ? (a[0] ?? "") : `${a.slice(0, -1).join(", ")} ${lang === "tr" ? "ve" : "and"} ${a.at(-1)}`);

/** Two lines for the corner, one sentence for the top of the page; and under that sentence, what else is to be said. */
export interface Said {
  head: string;
  under: string;
  long: string;
  more?: string;
}
/**
 * Why nothing is being learned just now, which a report cannot say of itself: nobody has said yes, it was asked to
 * stop and what it learned is still here, this browser cannot run it, or it has only just begun and is on its way.
 */
export type Idle = "off" | "stopped" | "cannot" | "coming" | "waiting";
export function sayIdle(why: Idle, lang: Lang): Said {
  const t = sayIn(lang);
  switch (why) {
    case "off":
      return { head: t("Not learning", "Öğrenmiyor"), under: t("nothing is kept", "hiçbir şey tutulmuyor"), long: t("It is not learning. Nothing is kept.", "Öğrenmiyor. Hiçbir şey tutulmuyor."), more: t("It learns only if you let it.", "Yalnız sen izin verirsen öğrenir.") };
    case "stopped":
      return { head: t("Stopped", "Durdu"), under: t("what it learned is still here", "öğrendikleri duruyor"), long: t("It has stopped. What it learned of you is still in this browser.", "Durdu. Senden öğrendikleri bu tarayıcıda duruyor.") };
    case "cannot":
      return { head: t("It cannot learn here", "Burada öğrenemiyor"), under: t("the village is as it was", "köy olduğu gibi"), long: t("It cannot run in this browser, so it learns nothing here.", "Bu tarayıcıda çalışamıyor, o yüzden burada hiçbir şey öğrenmiyor.") };
    case "waiting":
      return { head: t("Waiting for the network", "Ağı bekliyor"), under: t("it learns as soon as it is here", "gelir gelmez öğrenir"), long: t("The network has not come yet. It learns as soon as it is here.", "Ağ henüz gelmedi. Gelir gelmez öğrenmeye başlar.") };
    case "coming":
      return { head: t("Waking up", "Uyanıyor"), under: t("walk about", "biraz dolaş"), long: t("It is waking up.", "Uyanıyor."), more: t("Walk about. It starts with your first step.", "Biraz dolaş. İlk adımınla başlar.") };
  }
}
export function say(r: Reading, lang: Lang): Said {
  const t = sayIn(lang), min = Math.floor(r.seconds / 60), time = min ? t(`${min} min of you`, `${min} dk sen`) : t("just begun", "yeni başladı");
  switch (r.stage) {
    case "off":
      return sayIdle("off", lang);
    case "new":
      return { head: t("Getting used to you", "Sana alışıyor"), under: time, long: t("It is getting used to you. Give it five minutes before believing a number.", "Sana alışıyor. Bir sayıya inanmadan önce ona beş dakika ver.") };
    case "same":
      return { head: t("Not better than for anybody", "Henüz herhangi birinden iyi değil"), under: time, long: t("So far it guesses you no better than it would anybody.", "Şimdilik seni, herhangi birini tahmin edeceğinden daha iyi tahmin etmiyor.") };
    case "better":
      return { head: t(`${whole(r.share, lang)} less surprised by you`, `Sana ${whole(r.share, lang)} daha az şaşırıyor`), under: t("than by people in general", "genel olarak insanlara göre"), long: t(`Your next second surprises it ${whole(r.share, lang)} less than it would if you were just anybody. It is not yet sure it is you and not a habit anyone could copy.`, `Bir sonraki saniyene, herhangi biri olsaydın şaşıracağından ${whole(r.share, lang)} daha az şaşırıyor. Bunun sen mi, yoksa herkeste olabilecek bir alışkanlık mı olduğundan henüz emin değil.`) };
    case "knows": {
      const what = list(r.knows.map((q) => known(q, lang)), lang);
      return { head: t(`Knows ${what}`, `${what[0].toLocaleUpperCase("tr")}${what.slice(1)} biliyor`), under: r.share > 0 ? t(`${whole(r.share, lang)} less surprised than by anybody`, `herkese göre ${whole(r.share, lang)} daha az şaşırıyor`) : time, long: t(`It knows ${what}: better than people in general, better than a copycat, better than somebody else's point, and by more than luck.`, `${what[0].toLocaleUpperCase("tr")}${what.slice(1)} biliyor: genel olarak insanlardan, kopyacıdan ve başkasının noktasından iyi; bu da şans değil.`) };
    }
  }
}
/** The same, as Forenod says it itself on the page about them (`/me`): no more than the corner of the village says. */
export function sayMyself(r: Reading, lang: Lang): { head: string; long: string } {
  const t = sayIn(lang);
  switch (r.stage) {
    case "off":
      return { head: t("I don’t know you yet.", "Seni daha tanımıyorum."), long: t("Walk about in the village, the way you really would. I learn you from that, and it shows here.", "Köyde biraz dolaş, gerçekte nasılsan öyle. Seni oradan öğrenirim, burada görünür.") };
    case "new":
      return { head: t("I’m getting used to you.", "Sana alışıyorum."), long: t("Give me five minutes of you before you believe a number.", "Bir sayıya inanmadan önce bana beş dakikanı ver.") };
    case "same":
      return { head: t("I can’t tell you from anybody yet.", "Seni henüz başkalarından ayıramıyorum."), long: t("I guess your next second no better than I would anybody’s.", "Bir sonraki saniyeni, herhangi birininkinden daha iyi tahmin etmiyorum.") };
    case "better":
      return { head: t(`You surprise me ${whole(r.share, lang)} less than anybody would.`, `Sana herhangi birinden ${whole(r.share, lang)} daha az şaşırıyorum.`), long: t("That is your next second. I’m not sure yet that it is you, and not a habit anyone could copy.", "Bir sonraki saniyen için böyle. Bunun sen mi, yoksa herkeste olabilecek bir alışkanlık mı olduğundan henüz emin değilim.") };
    case "knows": {
      const what = list(r.knows.map((q) => known(q, lang)), lang);
      return { head: t(`I know ${what}.`, `${what[0]!.toLocaleUpperCase("tr")}${what.slice(1)} biliyorum.`), long: t("Better than I know people in general, better than a copycat, better than somebody else’s point, and by more than luck.", "Genel olarak insanlardan, kopyacıdan ve başkasının noktasından daha iyi. Bu da şans değil.") };
    }
  }
}
/** Said as the body is handed over: how much of this person there is in what follows, and how to have it back. */
export function sayPlays(seconds: number, lang: Lang): string {
  const t = sayIn(lang), min = Math.floor(seconds / 60);
  const of =
    seconds >= ENOUGH * 10
      ? t(`It plays from ${min} minutes of you.`, `Senin ${min} dakikandan oynuyor.`)
      : min
        ? t(`It has ${min === 1 ? "one minute" : `${min} minutes`} of you. Do not expect yourself yet.`, `Elinde senden ${min} dakika var. Henüz kendini bekleme.`)
        : t("It has less than a minute of you. Do not expect yourself yet.", "Elinde senden bir dakika bile yok. Henüz kendini bekleme.");
  return `${of} ${t("Move, and you have it back.", "Hareket ettiğin an yine sen oynarsın.")}`;
}

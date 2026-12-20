"use client";

/**
 * "Which one is you?": whoever knows somebody is shown two echoes, and says which is theirs.
 *
 * ONE PAGE, TWO READERS. Opened plainly it is the maker's: it has two echoes walk the same forty seconds, the one as
 * this browser's point leans and the other as somebody invented does, and gives back a link. Opened with something
 * behind the # it is the friend's: two drawings from above that run together, one to press, and then what it was.
 *
 * WHAT THAT SHOWS IS NO MORE THAN A GAME: that a friend can tell a person's echo from an invented one's, which somebody
 * may do without knowing the person at all. So a friend who plays too can put their own echo in the invented one's
 * place, and send the two to somebody else who knows the first. Then it is two people that are told apart, the page says
 * beforehand that both are real, and such answers are counted for themselves.
 *
 * THE WHOLE TEST IS IN THE LINK (`lib/which/link.ts`). Nothing is asked of a server but the page and the network's file,
 * nothing is kept on the friend's device, and nothing in it is anybody's record: it is what two echoes did.
 *
 * NO SCORE (L8). A friend is told whether they were right, what the other one was and what luck alone would do. For
 * whoever asks several friends there is a line to send back, and a place here to put such lines together: the two kinds
 * apart, the half that is luck always said, and for two people never a share without its bound.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { landingConsent } from "@/game/world/measure";
import { openStore } from "@/lib/brain/store";
import { useLang, type Lang } from "@/lib/i18n";
import { OPEN_VILLAGE_PATH } from "@/lib/openVillage";
import { sayIn } from "@/lib/say";
import { LEAST_TICKS, NAME_MOST, lineOf, nameOf, POSES_HZ, tally, unpack, type Tally, type Which as Test } from "@/lib/which/link";

import { drawWalk, windowOf } from "./draw";
import type { FromWhich, ToWhich } from "./say";
import s from "./which.module.css";

/** At the end of the walk both stand still for so long, seconds, and begin again. */
const REST_S = 1.6;

const worker = () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module", name: "echo-which" });

/** Put where the next paste finds it; false where a browser will not. */
const copy = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

export default function Which() {
  const here = useLang();
  // undefined until this browser has been looked at, null when there is nothing behind the #
  const [test, setTest] = useState<Test | null | undefined>(undefined);
  const [broken, setBroken] = useState(false);
  const [asked, setAsked] = useState<Lang | null>(null);
  useEffect(() => {
    const read = () => {
      const text = location.hash.slice(1), t = text ? unpack(text) : null, lang = new URLSearchParams(location.search).get("lang");
      // the language the link was made in is for this page only: a choice is the reader's to make, and to keep
      setAsked(lang === "tr" || lang === "en" ? lang : null);
      setBroken(!!text && !t);
      setTest(t);
    };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);
  const lang = asked ?? here;
  if (test === undefined) return <main className={s.page} data-which="reading" />;
  return test ? <Friend key={location.hash} test={test} lang={lang} /> : <Maker lang={lang} broken={broken} />;
}

// ── the friend ──────────────────────────────────────────────────────────────────

function Friend({ test, lang }: { test: Test; lang: Lang }) {
  const t = sayIn(lang), { walks, name, real } = test;
  const [shown, setShown] = useState<Extract<FromWhich, { kind: "shown" }> | null>(null);
  const [pressed, setPressed] = useState<0 | 1 | null>(null);
  const [copied, setCopied] = useState<boolean | null>(null);
  const one = useRef<HTMLCanvasElement>(null), two = useRef<HTMLCanvasElement>(null);
  const win = useMemo(() => windowOf(walks), [walks]);
  const friend = useMemo(() => Math.floor(Math.random() * 65536), []);

  // the village it was walked in, built again beside the page; the walks do not wait for it
  useEffect(() => {
    const w = worker();
    w.onmessage = ({ data: m }: MessageEvent<FromWhich>) => {
      if (m.kind === "shown") setShown(m);
      w.terminate();
    };
    w.postMessage({ kind: "show", which: test } satisfies ToWhich);
    return () => w.terminate();
  }, [test]);

  // both at once, from one clock, round and round
  useEffect(() => {
    const long = (walks[0].x.length - 1) / POSES_HZ, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const began = performance.now(), go = (now: number) => {
      const at = still ? long : Math.min(long, ((now - began) / 1000) % (long + REST_S));
      [one, two].forEach((c, i) => drawWalk(c.current, walks[i]!, win, at, shown?.chart ?? null, shown?.people[i] ?? null));
      if (!still) frame = requestAnimationFrame(go);
    };
    frame = requestAnimationFrame(go);
    const again = () => still && go(0);
    addEventListener("resize", again);
    return () => (cancelAnimationFrame(frame), removeEventListener("resize", again));
  }, [walks, win, shown]);

  const right = pressed === test.mine, line = pressed === null ? "" : lineOf(right, test, friend);
  return (
    <main className={s.page} data-which={pressed === null ? "asking" : "answered"}>
      <div className={s.sheet}>
        <header className={s.head} aria-live="polite">
          {pressed === null ? (
            <>
              <h1>{name ? t(`One of these two walks like ${name}. Which one?`, `Bu ikisinden biri ${name} gibi yürüyor. Hangisi?`) : t("One of these two walks like the friend who sent you this. Which one?", "Bu ikisinden biri, sana bunu gönderen arkadaşın gibi yürüyor. Hangisi?")}</h1>
              <p className={s.quiet} data-which-kind={real ? "real" : "invented"}>
                {real
                  ? t("The echoes of two real people in one village, the same forty seconds, seen from above.", "Aynı köyde, aynı kırk saniyede iki gerçek kişinin yankısı, yukarıdan.")
                  : t("Two echoes in one village, the same forty seconds, seen from above.", "Aynı köyde, aynı kırk saniyede iki yankı, yukarıdan.")}
              </p>
            </>
          ) : (
            <>
              <h1 data-which-said={right ? "right" : "wrong"}>{right ? t("Right.", "Bildin.") : t("Not that one.", "O değildi.")}</h1>
              <p className={s.quiet}>
                {real
                  ? right
                    ? t("The other one is somebody real too.", "Öteki de gerçek biri.")
                    : t("That one is somebody real too.", "O da gerçek biri.")
                  : right
                    ? t("The other one is nobody real: it walks as somebody invented would.", "Öteki gerçek biri değil: uydurulmuş biri gibi yürüyor.")
                    : t("That one is nobody real: it walks as somebody invented would.", "O gerçek biri değil: uydurulmuş biri gibi yürüyor.")}{" "}
                {t("By luck one in two gets it.", "Şansla iki kişiden biri bilir.")}
              </p>
            </>
          )}
        </header>
        <div className={s.two}>
          {([one, two] as const).map((ref, i) => {
            const theirs = test.mine === i, whose = theirs ? name || t("your friend", "arkadaşın") : real ? t("somebody else", "başka biri") : t("somebody invented", "uydurulmuş biri");
            return (
              <button key={i} type="button" className={s.one} data-which-one={i} data-pressed={pressed === i || undefined} disabled={pressed !== null} onClick={() => setPressed(i as 0 | 1)}>
                <canvas ref={ref} role="img" aria-label={t(`Walk ${i + 1} of 2, from above.`, `2 yürüyüşten ${i + 1}., yukarıdan.`)} />
                <span>{pressed === null ? t("This one", "Bu") : whose}</span>
              </button>
            );
          })}
        </div>
        {pressed === null ? (
          <p className={s.legend}>
            {t(
              "The line is where each has been, a ring is where it stood, larger the longer. The grey is where it looks. The small dots live there.",
              "Çizgi geçtiği yol, halka durduğu yer, uzadıkça büyür. Gri baktığı taraf. Küçük noktalar orada yaşayanlar.",
            )}
          </p>
        ) : (
          <section className={s.after}>
            <a className={s.main} href={OPEN_VILLAGE_PATH} data-which-enter>
              {t("See who you are in it", "Orada sen kimsin, gör")}
            </a>
            <div className={s.back}>
              <p>{t("If your friend is counting, send this line back:", "Arkadaşın sayıyorsa bu satırı geri gönder:")}</p>
              <code data-which-line>{line}</code>
              <button type="button" onClick={() => void copy(line).then(setCopied)}>
                {copied ? t("Copied", "Kopyalandı") : t("Copy the line", "Satırı kopyala")}
              </button>
            </div>
            {real ? null : <Instead test={test} lang={lang} />}
            <p className={s.legend}>{t("Nothing was kept and nothing was sent: the two walks were in the link.", "Hiçbir şey saklanmadı, hiçbir şey gönderilmedi: iki yürüyüş bağlantının içindeydi.")}</p>
          </section>
        )}
      </div>
    </main>
  );
}

/** For a friend who plays too: their own echo where the invented one's was, and then it is two people that are told apart. */
function Instead({ test, lang }: { test: Test; lang: Lang }) {
  const t = sayIn(lang);
  const [ticks, setTicks] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const { link, making, failed, make } = useMaking(lang);
  useEffect(() => void learned().then(setTicks, () => setTicks(0)), []);
  const name = test.name || nameOf(typed), same = failed === "same";
  if (ticks === null) return null;
  if (ticks < LEAST_TICKS)
    return (
      <p className={s.legend} data-which-instead="early">
        {t("Play ten minutes there and open this link again: then your own echo can take the invented one's place.", "Orada on dakika oyna, sonra bu bağlantıyı yeniden aç: o zaman uydurulmuş olanın yerine kendi yankını koyabilirsin.")}
      </p>
    );
  if (link)
    return (
      <section className={s.made} data-which-instead="made">
        <Sendable link={link} lang={lang} label={t(`Send this to somebody else who knows ${name}. The other one is you now: the page says that it is somebody real, and not who.`, `Bunu ${name} adlı arkadaşını tanıyan başka birine gönder. Öteki artık sensin: sayfa gerçek biri olduğunu söyler, kim olduğunu söylemez.`)} />
      </section>
    );
  return (
    <form
      className={s.made}
      data-which-instead="ready"
      onSubmit={(e) => {
        e.preventDefault();
        if (!making && name) make({ kind: "instead", which: test, name });
      }}
    >
      <p>
        {t("You play too. With your own echo in the invented one's place, the question is about two real people. ", "Sen de oynuyorsun. Uydurulmuş olanın yerine senin yankın geçerse soru iki gerçek kişi arasında olur. ")}
        {name ? t(`It still asks for ${name}.`, `Sorulan yine ${name}.`) : null}
      </p>
      {test.name ? null : <label htmlFor="which-whose">{t("Who sent you this? Their first name, for whoever is asked next.", "Bunu sana kim gönderdi? Sıradaki kişiye sormak için, adı.")}</label>}
      <div className={s.row}>
        {test.name ? null : <input id="which-whose" data-which-whose value={typed} maxLength={NAME_MOST} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />}
        <button type="submit" data-which-put disabled={making || !name || same}>
          {making ? t("They are walking…", "Yürüyorlar…") : t("Put my echo in the invented one's place", "Uydurulmuş olanın yerine benim yankımı koy")}
        </button>
      </div>
      {same ? <p data-which-failed="same">{t("This one is about you already: the echo in it walks as yours does. A friend of yours who plays can do it.", "Bu zaten senin hakkında: içindeki yankı seninki gibi yürüyor. Bunu, oynayan bir arkadaşın yapabilir.")}</p> : failed ? <Failed why={failed} lang={lang} /> : null}
    </form>
  );
}

// ── what both make ──────────────────────────────────────────────────────────────

/** A test is made in the worker; the link that comes of it, or why none did. */
function useMaking(lang: Lang): { link: string; making: boolean; failed: string; make: (m: ToWhich) => void } {
  const [link, setLink] = useState(""), [making, setMaking] = useState(false), [failed, setFailed] = useState("");
  const at = useRef<Worker | null>(null);
  useEffect(() => () => at.current?.terminate(), []);
  const make = (m: ToWhich) => {
    setMaking(true), setFailed("");
    const w = (at.current = worker()), over = () => (setMaking(false), w.terminate());
    w.onmessage = ({ data }: MessageEvent<FromWhich>) => {
      if (data.kind === "made") setLink(`${location.origin}/which${lang === "tr" ? "?lang=tr" : ""}#${data.text}`);
      else if (data.kind === "failed") setFailed(data.why);
      over();
    };
    w.onerror = () => (setFailed("worker"), over());
    w.postMessage(m);
  };
  return { link, making, failed, make };
}

const Failed = ({ why, lang }: { why: string; lang: Lang }) => {
  const t = sayIn(lang);
  return <p data-which-failed={why}>{why === "nobody" ? t("There is nothing of you in this browser to walk by.", "Bu tarayıcıda senin gibi yürüyecek bir şey yok.") : t("It did not work here. Try again in a moment.", "Burada olmadı. Biraz sonra yeniden dene.")}</p>;
};

/** A link to send: what it is for, the link, and how long it came out. */
function Sendable({ link, label, lang, children }: { link: string; label: string; lang: Lang; children?: ReactNode }) {
  const t = sayIn(lang);
  const [copied, setCopied] = useState("");
  const field = useRef<HTMLInputElement>(null);
  return (
    <>
      <label htmlFor="which-link">{label}</label>
      <input id="which-link" ref={field} data-which-link readOnly value={link} onFocus={(e) => e.target.select()} />
      <div className={s.row}>
        <button type="button" data-main data-which-copy onClick={() => void copy(link).then((ok) => (ok ? setCopied(link) : field.current?.select()))}>
          {copied === link ? t("Copied", "Kopyalandı") : t("Copy the link", "Bağlantıyı kopyala")}
        </button>
        <a href={link} target="_blank" rel="noreferrer">
          {t("See it as they will", "Onun göreceği gibi gör")}
        </a>
        {children}
        <output data-which-length={link.length}>{t(`${link.length.toLocaleString("en")} characters long`, `${link.length.toLocaleString("tr-TR")} karakter`)}</output>
      </div>
    </>
  );
}

// ── whoever it is about ─────────────────────────────────────────────────────────

/** How much of them there is to walk by, in ticks; 0 where nobody has said yes. */
async function learned(): Promise<number> {
  // opening would make an empty record: somebody who has never said yes is left with nothing on this device
  const there = landingConsent() === "accepted" && typeof indexedDB !== "undefined" && (!indexedDB.databases || (await indexedDB.databases()).some((d) => d.name === "echo.brain"));
  const store = there ? await openStore() : null, point = await store?.point().catch(() => null);
  store?.close();
  return point?.ticks ?? 0;
}

function Maker({ lang, broken }: { lang: Lang; broken: boolean }) {
  const t = sayIn(lang);
  const [ticks, setTicks] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [sent, setSent] = useState("");
  const { link, making, failed, make: start } = useMaking(lang);

  useEffect(() => {
    const read = () => void learned().then(setTicks, () => setTicks(0));
    read();
    // the world may be open beside this, and go on learning
    addEventListener("focus", read);
    return () => removeEventListener("focus", read);
  }, []);
  const make = () => start({ kind: "make", name: nameOf(name) });

  const minutes = Math.floor((ticks ?? 0) / 600), left = Math.max(1, Math.ceil((LEAST_TICKS - (ticks ?? 0)) / 600)), enough = (ticks ?? 0) >= LEAST_TICKS;
  const count = useMemo(() => tally(sent), [sent]);
  const share = ({ right, of }: Tally) => t(`${right} of ${of} right. By luck it would be half.`, `${of} cevaptan ${right} tanesi doğru. Şansla yarısı olurdu.`);
  const enter = <a href={OPEN_VILLAGE_PATH}>{t("Enter the world", "Dünyaya gir")}</a>;
  return (
    <main className={s.page} data-which={ticks === null ? "reading" : link ? "made" : enough ? "ready" : "early"}>
      <div className={s.sheet}>
        <header className={s.head}>
          <h1>{t("Which one is you?", "Hangisi sensin?")}</h1>
          <p className={s.quiet}>{t("Your echo walks forty seconds in the village, and so does the echo of somebody invented. Can a friend tell yours from the invented one's?", "Yankın köyde kırk saniye yürür, uydurulmuş birinin yankısı da. Arkadaşın seninkini ötekinden ayırabilir mi?")}</p>
        </header>

        {broken ? <p data-which-broken>{t("That link is not whole. Ask for it again: it is long, and some messengers cut it.", "Bu bağlantı eksik. Yeniden iste: uzun, bazı uygulamalar kesiyor.")}</p> : null}

        {ticks === null ? null : !ticks ? (
          <p data-which-why>
            {t("It knows nothing of you in this browser yet. ", "Bu tarayıcıda seni henüz tanımıyor. ")}
            {enter}
            {t(", say yes, play for ten minutes, and come back.", ", evet de, on dakika oyna, sonra dön.")}
          </p>
        ) : !enough ? (
          <p data-which-why>
            {t(`It has seen ${minutes} ${minutes === 1 ? "minute" : "minutes"} of you and needs ten. Play ${left} more: `, `Seni ${minutes} dakika gördü, on gerekiyor. ${left} dakika daha oyna: `)}
            {enter}.
          </p>
        ) : link ? (
          <section className={s.made}>
            <Sendable link={link} lang={lang} label={t("Send this to a friend who knows you.", "Bunu seni tanıyan bir arkadaşına gönder.")}>
              <button type="button" onClick={make} disabled={making}>
                {making ? t("Walking…", "Yürüyorlar…") : t("Make another", "Bir tane daha")}
              </button>
            </Sendable>
            <p className={s.legend}>
              {t("The whole test is in the link, after the #, where no server sees it: the two walks, and the name you typed. None of your own record is in it.", "Testin tamamı bağlantının içinde, # işaretinden sonra; hiçbir sunucu görmez: iki yürüyüş ve yazdığın ad. Kendi kaydından hiçbir şey yok.")}
            </p>
            <p className={s.legend}>
              {t("A friend who plays too can put their own echo in the invented one's place, and ask somebody else about the two of you.", "Kendisi de oynayan bir arkadaşın, uydurulmuş olanın yerine kendi yankısını koyup ikinizi başka birine sorabilir.")}
            </p>
          </section>
        ) : (
          <form
            className={s.made}
            onSubmit={(e) => {
              e.preventDefault();
              if (!making) make();
            }}
          >
            <label htmlFor="which-name">{t("Your first name, if your friend should see it. It goes into the link and nowhere else.", "Arkadaşın görsün istersen adın. Bağlantıya girer, başka hiçbir yere gitmez.")}</label>
            <div className={s.row}>
              <input id="which-name" data-which-name value={name} maxLength={NAME_MOST} autoComplete="off" placeholder={t("a name, or nothing", "bir ad, ya da boş")} onChange={(e) => setName(e.target.value)} />
              <button type="submit" data-main data-which-make disabled={making}>
                {making ? t("They are walking…", "Yürüyorlar…") : t("Make the link", "Bağlantıyı yap")}
              </button>
            </div>
          </form>
        )}
        {failed ? <Failed why={failed} lang={lang} /> : null}

        <section className={s.count}>
          <label htmlFor="which-lines">{t("Asked several friends? Paste the lines they sent back.", "Birkaç arkadaşına mı sordun? Geri gönderdikleri satırları buraya yapıştır.")}</label>
          <textarea id="which-lines" data-which-lines rows={4} spellCheck={false} value={sent} placeholder="which: 1 of 1 right, seed 7f3a, answer 0c1e" onChange={(e) => setSent(e.target.value)} />
          {count.real.of ? (
            <p data-which-count-real={`${count.real.right}/${count.real.of}`}>
              {t("Two real people: ", "İki gerçek kişi: ")}
              {share(count.real)}{" "}
              {count.real.least > 0.5
                ? t(`That is more than luck: at least ${pc(count.real.least)}% would be right (95% sure, one-sided).`, `Bu şanstan fazla: en az %${pc(count.real.least)} doğru bilirdi (%95 güven, tek yönlü).`)
                : t(`That is not yet more than luck: all it shows is that at least ${pc(count.real.least)}% would be right (95% sure, one-sided).`, `Bu henüz şanstan fazla değil: gösterdiği yalnız en az %${pc(count.real.least)} doğru bilineceği (%95 güven, tek yönlü).`)}{" "}
              {t("It counts only with a link of its own for each friend: answers to one link are one test, seen again.", "Her arkadaşa ayrı bağlantı gittiyse sayılır: aynı bağlantıya gelen cevaplar, aynı testin yeniden görülmesidir.")}
            </p>
          ) : null}
          {count.invented.of ? (
            <p data-which-count={`${count.invented.right}/${count.invented.of}`}>
              {t("Against an invented one: ", "Uydurulmuş birine karşı: ")}
              {share(count.invented)}{" "}
              {t("That is a game: it tells a person's echo from an invented one's, and not two people from each other.", "Bu bir oyun: bir insanın yankısını uydurulmuş birininkinden ayırır, iki insanı birbirinden değil.")}
            </p>
          ) : null}
        </section>
      </div>
    </main>
  );
}
/** Never rounded up: a bound that is said higher than it is, is none. */
const pc = (v: number): number => Math.floor(v * 100);

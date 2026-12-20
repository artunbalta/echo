"use client";

/**
 * Ten friends, two days (C127; docs/paper/ANALYSIS-PLAN.md). The test that decides whether it may ever be said that the point
 * knows a person, made into a table somebody can sit down at: no files to carry about, no command to type.
 *
 * WHAT THE PLAN SAYS IS HELD TO HERE. Everybody begins as nobody, in the same two villages, twenty minutes on each of two days with
 * twelve hours between. Their echo is left out (`lib/ten/seat.ts`). A day under ten minutes does not count. There is nothing to
 * look at until ten have both days, because whoever has looked once can stop when they like what they see; and how often it was
 * counted is written into the result.
 *
 * Only on one's own computer, and at its other name, so that nobody's own play there is touched (`lib/ten/table.ts`).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { friendsFile } from "@echo/brain";

import { handOver } from "@/lib/brain/save";
import { choice, setLang, useLang, type Lang } from "@/lib/lang";
import { sayIn } from "@/lib/say";
import { Counting, type Counted } from "@/lib/ten/count";
import { ASKED_MINUTES, seat as seatNow, type Seat } from "@/lib/ten/seat";
import { LEAST_PEOPLE, VILLAGES, atTheTable, bringIn, buildsOf, complete, dropFriend, friends, getUp, handsOf, howNow, keepFriend, longEnough, looked, secondFrom, sitDown, soFar, walkOf, type Friend, type Hand, type Refused } from "@/lib/ten/table";
import s from "./ten.module.css";

const DAYS = [1, 2] as const;
/** Which five drawn orders the control uses: fixed before anything was counted. */
const ORDERS = [1, 2, 3, 4, 5];

const when = (at: number, lang: Lang): string => {
  const d = new Date(at), now = new Date(), day = new Date(at).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0), l = lang === "tr" ? "tr-TR" : "en-GB", t = sayIn(lang);
  const hour = d.toLocaleTimeString(l, { hour: "2-digit", minute: "2-digit" });
  return day <= 0 ? hour : day <= 86400_000 * 1.1 ? t(`tomorrow ${hour}`, `yarın ${hour}`) : `${d.toLocaleDateString(l, { weekday: "long" })} ${hour}`;
};
const refused = (why: Refused, lang: Lang): string =>
  ({
    "not a walk": ["That is not a walk saved from here.", "Bu, buradan kaydedilmiş bir yürüyüş değil."],
    "nothing in it": ["There is nothing in that file.", "Bu dosyada bir şey yok."],
    "too soon": ["Less than twelve hours after their first day.", "İlk günün üstünden on iki saat geçmemiş."],
    before: ["That day is older than their first.", "Bu gün, ilk günden daha eski."],
    twice: ["The same walk is at the table already.", "Aynı yürüyüş masada zaten var."],
    "no room": ["This browser has no room for it. Nothing is lost yet: make room on the disk, then keep it.", "Tarayıcıda yer yok. Henüz hiçbir şey kaybolmadı: diskte yer aç, sonra bu kadarını al."],
  })[why][lang === "tr" ? 1 : 0]!;

export default function Ten() {
  const lang = useLang(), t = sayIn(lang);
  const [place, setPlace] = useState<"here" | "next" | "nowhere" | null>(null);
  const [all, setAll] = useState<Friend[] | null>(null);
  const [sitting, setSitting] = useState<{ seat: Seat; minutes: number } | null>(null);
  const [asking, setAsking] = useState<{ friend: Friend; day: 1 | 2 } | null>(null);
  const [line, setLine] = useState("");
  const [name, setName] = useState("");
  const [sure, setSure] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [share, setShare] = useState<number | null>(null);
  const [counted, setCounted] = useState<{ names: string[]; c: Counted; looked: number; builds: number; hands: Record<Hand, number> } | null>(null);
  const [control, setControl] = useState<number[] | null>(null);
  const [real, setReal] = useState(false);
  const [promised, setPromised] = useState(true);
  const counting = useRef<Counting | null>(null);

  const read = useCallback(async () => setAll(await friends()), []);
  /** Whoever sat there has got up: their day is kept, if there is one. */
  const keepDay = useCallback(
    async (who: Seat): Promise<void> => {
      const made = await soFar(who.day), list = await friends();
      const r = made ? await bringIn(list, who.who, who.day, made.bytes, await howNow()) : "nothing in it";
      // they still sit there: whoever sat down next would have it erased
      if (typeof r === "string") return setSitting({ seat: who, minutes: made?.minutes ?? 0 }), setLine(refused(r, lang));
      await getUp();
      setSitting(null);
      setLine("");
      await read();
    },
    [lang, read],
  );
  useEffect(() => {
    const asked = new URLSearchParams(location.search), where = atTheTable(location.hostname), l = asked.get("lang");
    if (l === "tr" || l === "en") setLang(l);
    if (where === "next") {
      // the same computer by its other name, where nothing of the owner's own play is kept
      const u = new URL(location.href);
      u.hostname = "127.0.0.1";
      u.searchParams.set("lang", l ?? choice() ?? "en");
      location.replace(u);
      return;
    }
    setPlace(where);
    if (where !== "here") return;
    setNow(Date.now());
    const clock = setInterval(() => setNow(Date.now()), 30_000);
    void navigator.storage?.persisted?.().then(setPromised, () => {});
    void (async () => {
      const who = seatNow(), made = who ? await soFar(who.day) : null;
      if (who && made && made.minutes >= ASKED_MINUTES - 0.5) await keepDay(who);
      else if (who) setSitting({ seat: who, minutes: made?.minutes ?? 0 });
      await read();
    })();
    return () => clearInterval(clock);
    // once, when the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => counting.current?.end(), []);

  const add = async () => {
    const called = name.trim().slice(0, 24);
    if (!called) return;
    await keepFriend({ id: crypto.randomUUID().slice(0, 8), name: called, added: Date.now(), days: {} });
    setName("");
    await read();
  };
  const fromFile = async (f: Friend, day: 1 | 2, file: File | undefined) => {
    if (!file) return;
    const r = await bringIn(await friends(), f.id, day, new Uint8Array(await file.arrayBuffer()));
    setLine(typeof r === "string" ? `${f.name}: ${refused(r, lang)}` : "");
    await read();
  };
  const toFile = async (f: Friend, day: 1 | 2) => {
    const b = await walkOf(f.id, day);
    if (b) handOver(new Uint8Array(b), `${f.name}-${day}.walk`);
  };
  const count = async () => {
    const who = complete(all ?? []);
    counting.current?.end();
    const work = (counting.current = new Counting(who, () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module", name: "ten" }) as never, Math.min(6, (navigator.hardwareConcurrency || 4) - 2)));
    setCounted(null);
    setControl(null);
    setLine("");
    setShare(0);
    try {
      const c = await work.run(setShare);
      setCounted({ names: who.map((f) => f.name), c, looked: looked(), builds: buildsOf(who).length, hands: handsOf(who) });
    } catch (e) {
      setLine(String(e));
    }
    setShare(null);
  };
  const check = async () => {
    setShare(0);
    try {
      setControl(await counting.current!.handedRound(ORDERS, setShare));
    } catch (e) {
      setLine(String(e));
    }
    setShare(null);
  };
  const save = () => {
    if (!counted) return;
    const file = { ...friendsFile(counted.c, { who: real ? "people" : "not said", net: counted.c.net }), looked: counted.looked, builds: counted.builds, hands: counted.hands, ...(control ? { control } : {}) };
    handOver(new TextEncoder().encode(JSON.stringify(file, null, 1)) as Uint8Array<ArrayBuffer>, "human.json");
  };

  if (!place) return <main className={s.page} />;
  if (place === "nowhere")
    return (
      <main className={s.page}>
        <div className={s.sheet}>
          <h1>{t("This table stands on your own computer.", "Bu masa kendi bilgisayarında durur.")}</h1>
          <p className={s.lead}>{t("Open Forenod there and come to /ten.", "Forenod’u orada aç, /ten sayfasına gel.")}</p>
        </div>
      </main>
    );

  const ready = complete(all ?? []), left = Math.max(0, LEAST_PEOPLE - ready.length);
  return (
    <main className={s.page} data-ten>
      <div className={s.sheet}>
        <header>
          <a className={s.mark} href={`${location.origin.replace("127.0.0.1", "localhost")}/`}>
            Forenod
          </a>
          <h1>{t("Ten friends, two days.", "On arkadaş, iki gün.")}</h1>
          <p className={s.lead}>
            {t(
              "Everybody plays twenty minutes at this computer, and twenty more on another day, in another village. Then it says whose second day was whose. By luck it would be right one time in ten.",
              "Herkes bu bilgisayarda yirmi dakika oynar; başka bir gün, başka bir köyde yirmi dakika daha. Sonra hangi ikinci günün kime ait olduğunu söyler. Şansla onda bir tutar.",
            )}
          </p>
        </header>

        {sitting ? (
          <section className={s.sitting} data-ten-sitting>
            <p>
              <b>{sitting.seat.name}</b>, {t(`day ${sitting.seat.day}`, `${sitting.seat.day}. gün`)}: {t(`${sitting.minutes.toFixed(0)} minutes so far.`, `şimdiye kadar ${sitting.minutes.toFixed(0)} dakika.`)}
            </p>
            <div className={s.row}>
              <a className={s.main} href={`/parcel/${VILLAGES[sitting.seat.day]}`}>
                {t("Go on", "Sürdür")}
              </a>
              {sitting.minutes >= 0.1 ? <button onClick={() => void keepDay(sitting.seat)}>{t("Keep it as it is", "Bu kadarını al")}</button> : null}
              {/* asked twice, as erasing somebody is: these may be the only minutes there are of them */}
              <button onClick={() => (sure !== "sitting" && sitting.minutes >= 0.1 ? setSure("sitting") : void getUp().then(() => (setSure(null), setSitting(null), setLine(""))))}>{sure === "sitting" ? t("Yes, throw it away", "Evet, at") : t("Throw it away", "At")}</button>
            </div>
            {sitting.minutes < 10 ? <p className={s.quiet}>{t("Under ten minutes does not count.", "On dakikadan azı sayılmaz.")}</p> : null}
          </section>
        ) : null}

        {asking ? <Before friend={asking.friend} day={asking.day} others={handsOf((all ?? []).filter((f) => f.id !== asking.friend.id))} lang={lang} onNo={() => setAsking(null)} onYes={(hand) => void sitDown(asking.friend, asking.day, hand).then((to) => location.assign(to))} /> : null}

        <section aria-label={t("Who", "Kimler")}>
          <table className={s.table}>
            <thead>
              <tr>
                <th />
                <th>{t("Who", "Kim")}</th>
                <th>{t("Day one, Drurnscree", "Birinci gün, Drurnscree")}</th>
                <th>{t("Day two, Senstrand", "İkinci gün, Senstrand")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(all ?? []).map((f, i) => (
                <tr key={f.id} data-ten-friend={f.name}>
                  <td>{i + 1}</td>
                  <td>
                    <b>{f.name}</b>
                  </td>
                  {DAYS.map((day) => {
                    const d = f.days[day], from = day === 2 ? secondFrom(f) : 0, may = from !== null && now >= from;
                    return (
                      <td key={day} data-ten-day={day}>
                        {d ? (
                          <>
                            <span data-short={!longEnough(d) || undefined}>{t(`${d.minutes.toFixed(0)} minutes`, `${d.minutes.toFixed(0)} dakika`)}</span>
                            <button className={s.plain} onClick={() => void toFile(f, day)}>
                              {t("save the file", "dosyayı kaydet")}
                            </button>
                          </>
                        ) : day === 2 && !may ? (
                          <span className={s.quiet}>{from === null ? t("after the first", "birinciden sonra") : t(`from ${when(from, lang)}`, `${when(from, lang)} ve sonrası`)}</span>
                        ) : sitting ? null : (
                          <button onClick={() => (setAsking({ friend: f, day }), scrollTo({ top: 0, behavior: "smooth" }))}>{t("Sit down", "Otursun")}</button>
                        )}
                        {!d || !longEnough(d) ? (
                          <label className={s.plain}>
                            {t("from a file", "dosyadan")}
                            <input type="file" accept=".walk" hidden onChange={(e) => void fromFile(f, day, e.target.files?.[0])} />
                          </label>
                        ) : null}
                      </td>
                    );
                  })}
                  <td>
                    {sure === f.id ? (
                      <button className={s.plain} onClick={() => void dropFriend(f.id).then(() => (setSure(null), setCounted(null), read()))}>
                        {t("Erase both days", "İki günü de sil")}
                      </button>
                    ) : (
                      <button className={s.plain} onClick={() => setSure(f.id)}>
                        {t("erase", "sil")}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <form
            className={s.row}
            onSubmit={(e) => {
              e.preventDefault();
              void add();
            }}
          >
            <input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder={t("A name only you know", "Yalnız senin bildiğin bir ad")} aria-label={t("Name", "Ad")} />
            <button type="submit">{t("Add", "Ekle")}</button>
          </form>
          {line ? (
            <p role="status" className={s.line}>
              {line}
            </p>
          ) : null}
        </section>

        <section className={s.count}>
          {share !== null ? (
            <p className={s.big} role="status" data-ten-share>
              {t("Reading", "Okuyor")} {Math.round(share * 100)}%
            </p>
          ) : counted ? null : left ? (
            <p className={s.lead}>
              {t(`${ready.length} of ${LEAST_PEOPLE} have both days. Nothing is counted before that: whoever looks early can stop when they like what they see.`, `${LEAST_PEOPLE} kişiden ${ready.length} kişinin iki günü de var. Daha önce bakılmaz: erken bakan, gördüğünü beğenince durabilir.`)}
            </p>
          ) : (
            <button className={s.main} data-ten-count onClick={() => void count()}>
              {t("Say whose is whose", "Hangisi kimin, söyle")}
            </button>
          )}
          {counted ? <Result counted={counted} control={control} lang={lang} busy={share !== null} real={real} setReal={setReal} onCheck={() => void check()} onSave={save} /> : null}
        </section>

        <footer className={s.foot}>
          <p>
            {t(
              "Everything here stays in this browser. The same two villages and the same kind of device for everybody on both days, at least twelve hours apart. Their echo is left out of these two days. Until this is counted, teach the network with nobody’s walk.",
              "Buradaki her şey bu tarayıcıda kalır. İki gün de herkese aynı iki köy ve aynı tür cihaz, arada en az on iki saat. Yankıları bu iki gün işe karışmaz. Bu sayılmadan ağı kimsenin yürüyüşüyle eğitme.",
            )}
          </p>
          {promised ? null : (
            <p data-ten-unpromised>
              {t("This browser has not promised to keep it, and may clear it by itself one day. Save the file of each day as well.", "Tarayıcı bunları saklayacağına söz vermedi, bir gün kendiliğinden silebilir. Her günün dosyasını ayrıca kaydet.")}
            </p>
          )}
          <button className={s.plain} onClick={() => setLang(lang === "tr" ? "en" : "tr")}>
            {lang === "tr" ? "English" : "Türkçe"}
          </button>
        </footer>
      </div>
    </main>
  );
}

/** What whoever is about to play is told before they begin, and the yes that is theirs to give. */
function Before({ friend, day, others, lang, onNo, onYes }: { friend: Friend; day: 1 | 2; others: Record<Hand, number>; lang: Lang; onNo: () => void; onYes: (hand: Hand) => void }) {
  const t = sayIn(lang), was = friend.days[day === 1 ? 2 : 1]?.hand, theirs: Hand | null = others.mouse + others.pad === 0 ? null : others.mouse >= others.pad ? "mouse" : "pad";
  const [hand, setHand] = useState<Hand | null>(was ?? theirs);
  return (
    <section className={s.before} data-ten-before>
      <p className={s.quiet}>{t(`Turn the computer to ${friend.name}.`, `Bilgisayarı ${friend.name} için çevir.`)}</p>
      <h2>{t("Walk about as you like.", "Canının istediği gibi dolaş.")}</h2>
      <p>{t("Twenty minutes. There is nothing to win, and no wrong way to do it.", "Yirmi dakika. Kazanacak bir şey yok, yanlış bir yolu da yok.")}</p>
      <p>
        {t(
          "How you move is written down, to see whether a small network can tell people apart by how they play. Whoever asked you to sit here sees it, and nobody else. No name goes with it, and nothing you type. You can have it erased whenever you like, also after the second day.",
          "Nasıl hareket ettiğin yazılır: küçük bir ağ insanları oynayışlarından ayırt edebiliyor mu diye. Bunu seni buraya oturtan görür, başka kimse görmez. Yanında adın olmaz, yazdığın hiçbir şey de. İstediğin zaman sildirebilirsin, ikinci günden sonra bile.",
        )}
      </p>
      <div className={s.row} role="radiogroup" aria-label={t("With", "Neyle")}>
        {(["mouse", "pad"] as const).map((h) => (
          <button key={h} role="radio" aria-checked={hand === h} onClick={() => setHand(h)}>
            {h === "mouse" ? t("Mouse", "Fare") : t("Touchpad", "Dokunmatik yüzey")}
          </button>
        ))}
        {was && hand && hand !== was ? (
          <span className={s.quiet}>{t("The other day it was the other one. Use the same.", "Öteki gün öbürüydü. Aynısını kullan.")}</span>
        ) : !was && theirs && hand !== theirs ? (
          <span className={s.quiet}>{t("The others used the other one. Best if all ten use the same.", "Ötekiler öbürünü kullandı. En iyisi on kişinin de aynısını kullanması.")}</span>
        ) : null}
      </div>
      <div className={s.row}>
        <button className={s.main} disabled={!hand || (!!was && hand !== was)} onClick={() => hand && onYes(hand)}>
          {t("Fine, let me in", "Tamam, gireyim")}
        </button>
        <button onClick={onNo}>{t("No", "Hayır")}</button>
      </div>
    </section>
  );
}

function Result({ counted, control, lang, busy, real, setReal, onCheck, onSave }: { counted: { names: string[]; c: Counted; looked: number; builds: number; hands: Record<Hand, number> }; control: number[] | null; lang: Lang; busy: boolean; real: boolean; setReal: (on: boolean) => void; onCheck: () => void; onSave: () => void }) {
  const t = sayIn(lang), { names, c } = counted, n = c.people, bar3 = Math.ceil(n / 2), bar4 = Math.ceil(0.9 * n), leaks = !!control && control.filter((v) => v >= 3).length >= 2;
  const times = (p: number) => (p < 0.0001 ? t("less than once in ten thousand", "on binde birden az") : p >= 0.01 ? t(`${Math.round(100 * p)} times in 100`, `yüzde ${Math.round(100 * p)}`) : t(`${Math.round(10000 * p)} times in ten thousand`, `on binde ${Math.round(10000 * p)}`));
  return (
    <div className={s.result} data-ten-result={c.t3.right}>
      <p className={s.big}>{t(`${c.t3.right} of ${n}`, `${n} kişiden ${c.t3.right}`)}</p>
      <p className={s.lead}>
        {t(`second days went to the person whose they were. By luck it would be one; luck does this well ${times(c.t3.luck)}. The bar was ${bar3}.`, `kişinin ikinci günü doğru kişiye verildi. Şansla bir olurdu; şansın bu kadar tutma ihtimali ${times(c.t3.luck)}. Geçme sınırı ${bar3}.`)}{" "}
        <b>{c.t3.passes ? t("It passes.", "Geçti.") : t("It fails: the point does not know its person yet.", "Geçmedi: nokta henüz kişiyi bilmiyor.")}</b>
      </p>

      <div className={s.grid} style={{ gridTemplateColumns: `minmax(70px, auto) repeat(${n}, minmax(0, 34px))` }} role="img" aria-label={t("Each row a second day, each square a person’s point: the fuller, the less surprised.", "Her satır bir ikinci gün, her kare bir kişinin noktası: ne kadar dolu, o kadar az şaşırmış.")}>
        {c.rows.map((r, i) => {
          const low = Math.min(...r.bits), far = Math.max(...r.bits) - low || 1;
          return [
            <span key={`n${i}`} className={s.who}>
              {names[i]}
            </span>,
            ...r.bits.map((b, j) => (
              <i key={`${i}-${j}`} data-own={i === j || undefined}>
                <i style={{ width: `${Math.round(100 * (1 - 0.92 * Math.sqrt((b - low) / far)))}%` }} />
              </i>
            )),
          ];
        })}
      </div>
      <p className={s.note}>{t("A row is somebody’s second day, a square somebody’s first. The fuller it is, the less that point was surprised. The frame is where it should be fullest.", "Satır birinin ikinci günü, kare birinin ilk günü. Ne kadar doluysa o nokta o kadar az şaşırdı. Çerçeve, en dolu olması gereken yer.")}</p>

      <p>
        {t(`Where they changed what they were doing, their own point foretold it better than people in general for ${c.t4.up} of ${n}. The bar was ${bar4}: `, `Yaptıklarını değiştirdikleri anlarda ${n} kişiden ${c.t4.up} kişide kendi noktası insanlar genelinden iyi bildi. Sınır ${bar4}: `)}
        <b>{c.t4.passes ? t("it passes.", "geçti.") : t("it does not pass.", "geçmedi.")}</b>{" "}
        {t(`Better than the other people’s points: ${c.t4.others} of ${n}.`, `Ötekilerin noktalarından iyi: ${n} kişiden ${c.t4.others}.`)}
      </p>
      {control ? (
        <p>
          {t(`With the days handed round, so that nobody has their own, it was right ${control.join(", ")} times. `, `Günler karıştırılıp kimseye kendisininki verilmeyince doğru sayısı: ${control.join(", ")}. `)}
          <b>{leaks ? t("The test leaks: nothing above counts until the leak is found.", "Deney sızdırıyor: sızıntı bulunana kadar yukarıdakilerin hiçbiri sayılmaz.") : t("As it should be.", "Böyle olmalı.")}</b>
        </p>
      ) : null}
      {counted.builds > 1 ? <p className={s.quiet}>{t(`These days were played in ${counted.builds} builds of the village. If the build changed between some people and others, it may be that which tells them apart.`, `Bu günler köyün ${counted.builds} ayrı sürümünde oynandı. Sürüm kişiler arasında değiştiyse, onları ayıran şey bu olabilir.`)}</p> : null}
      {counted.hands.mouse && counted.hands.pad ? (
        <p className={s.quiet} data-ten-hands>
          {t(`${counted.hands.mouse} used a mouse and ${counted.hands.pad} a touchpad. Part of what tells them apart may be that.`, `${counted.hands.mouse} kişi fare, ${counted.hands.pad} kişi dokunmatik kullandı. Onları ayıran şeyin bir kısmı bu olabilir.`)}
        </p>
      ) : null}
      {counted.looked > 1 ? <p className={s.quiet}>{t(`Counted ${counted.looked} times. That is written into the file.`, `${counted.looked} kez sayıldı. Bu, dosyaya da yazılıyor.`)}</p> : null}

      <label className={s.check}>
        <input type="checkbox" checked={real} onChange={(e) => setReal(e.target.checked)} /> {t("Real people played all of these days.", "Bu günlerin hepsini gerçek kişiler oynadı.")}
      </label>
      <div className={s.row}>
        <button disabled={busy} onClick={onCheck}>
          {t("Control: hand the days round", "Kontrol: günleri karıştır")}
        </button>
        <button disabled={busy} onClick={onSave}>
          {t("Save the numbers", "Sayıları kaydet")}
        </button>
      </div>
      <p className={s.note}>{t("The file holds numbers and no names. Put it in docs/paper as human.json, and the paper fills its blanks from it.", "Dosyada yalnız sayılar var, ad yok. docs/paper klasörüne human.json adıyla koyunca makale boşluklarını ondan doldurur.")}</p>
    </div>
  );
}

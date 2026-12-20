"use client";

/**
 * One's own visit, seen again as it was recorded (C117): is this what I did?
 *
 * `/walk` reads the record this browser keeps (`lib/brain/store.ts`) and draws it: the path, where they stood and for
 * how long, what they looked at, what they did, and at any tenth of a second everything that was about them. It is how
 * whoever is learned from can check that it really sees, and that it writes down nothing else.
 *
 * IT READS AND DOES NOTHING ELSE. No network is run, nothing is asked of a server, nothing is written. The world may be
 * open in another tab; what it has played since is here up to twenty seconds later (`Read again`). Without a yes there
 * is nothing on it, whatever this browser may hold.
 *
 * THEIRS TO GIVE. The same record can be saved as a file by the hand of whoever walked it, a day at a time
 * (`lib/brain/save.ts`), and beside the two buttons stands what is in it and what is not. They say which day it is
 * because only they know: the first may have been played in another browser, or been forgotten since.
 *
 * `?lang=tr`, and `?session=<id>` for one visit.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ACTS, kindName, O, SIZE, HEAD, T, WEATHERS } from "@echo/brain";
import { thingName, verbsOf, type ThingKind } from "@echo/planet";

import { thing } from "@/components/live/things";
import { landingConsent } from "@/game/world/measure";
import type { SenseEvent } from "@/game/world/senseLayer";
import { GAMES } from "@/lib/brain/games";
import { tickAt, walkOf, worthALine, type Walk } from "@/lib/brain/replay";
import { dayFile, daysOf, handOver, type Day } from "@/lib/brain/save";
import { openStore, type KeptSession } from "@/lib/brain/store";
import { setLang, useLang, verbLabel, type Lang } from "@/lib/i18n";
import { OPEN_VILLAGE_PATH } from "@/lib/openVillage";
import { sayIn } from "@/lib/say";

import { drawAround, drawLength, drawMap, pathsOf, type Mark } from "./draw";
import s from "./replay.module.css";

/** More than this of one visit is not drawn at once, minutes: the last of it is. */
const MOST = 120;
const RATES = [1, 4, 16];

const clock = (t: number, tenths = false): string => {
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), q = t % 60;
  return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${(tenths ? q.toFixed(1) : String(Math.floor(q))).padStart(tenths ? 4 : 2, "0")}`;
};
/** As the village itself calls it in a prompt; in Turkish, and where it has no such name, as the live page's picture does. */
const named = (lang: Lang) => (kind: number): string => {
  const id = kindName(kind), name = thingName(id as ThingKind);
  return lang === "tr" || name === id ? thing(id, lang) : name;
};
const doing = (lang: Lang, kind: number, verb: number): string => {
  const v = verbsOf(kindName(kind) as ThingKind)[verb];
  return v ? verbLabel(lang, v.label) : "";
};

/** A thing that happened, in words. */
function told(lang: Lang, e: SenseEvent): string {
  const t = sayIn(lang), name = named(lang)(e.kind), act = doing(lang, e.kind, e.verb), who = e.echo ? t(" (your echo)", " (yankın)") : "";
  const secs = `${e.n.toFixed(1)} ${t("s", "sn")}`;
  switch (e.what) {
    case "begun": return `${act} · ${name}${who}`;
    case "done": return t(`finished: ${act}`, `bitti: ${act}`) + who;
    case "left": return t(`left: ${act}`, `yarıda bıraktı: ${act}`) + who;
    case "talk": return t(`a talk with a ${name}`, `konuşma: ${name}`);
    case "answer": return t(`answered after ${secs}`, `${secs} sonra cevap`);
    case "over": return e.n ? t("ended the talk", "konuşmayı bitirdi") : t("the other ended the talk", "konuşmayı öteki bitirdi");
    case "passed": return t(`passed a ${name} ${e.n.toFixed(1)} m away, without a word`, `${name}, ${e.n.toFixed(1)} m yanından sözsüz geçti`);
    case "sat": return t("sat down", "oturdu");
    case "rose": return t("got up", "kalktı");
    case "in": return t("went indoors", "içeri girdi");
    case "out": return t("came out", "dışarı çıktı");
    case "aboard": return t("into a boat", "tekneye bindi");
    case "ashore": return t("ashore", "karaya çıktı");
    case "echo": return t("your echo plays", "yankın oynuyor");
    case "mine": return t("your own hand again", "yine senin elin");
    case "hidden": return t("left the page", "sayfadan ayrıldı");
    case "back": return t("came back", "geri döndü");
    case "chose": return e.verb < 0 ? t("in a game: let it pass", "bir oyunda: geçti") : t(`in a game: ${act}`, `bir oyunda: ${act}`);
    case "line": return t("something was said to you", "sana bir söz söylendi");
    case "wrote": {
      const [begins, typing, stopped, letters, back] = e.pen ?? [0, 0, 0, e.n, 0];
      return t(`wrote ${letters} letters: began after ${begins.toFixed(1)} s, typed for ${typing.toFixed(1)} s, stopped for ${stopped.toFixed(1)} s, took back ${back}`, `${letters} harf yazdı: ${begins.toFixed(1)} sn sonra başladı, ${typing.toFixed(1)} sn yazdı, ${stopped.toFixed(1)} sn durdu, ${back} harf sildi`);
    }
  }
}

export default function Replay() {
  const lang = useLang(), t = sayIn(lang);
  const [sessions, setSessions] = useState<KeptSession[] | null>(null);
  // the answers given in the games (C134): kept beside the walks, in sessions of their own without a tick
  const [played, setPlayed] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [walk, setWalk] = useState<Walk | null>(null);
  const [events, setEvents] = useState<SenseEvent[]>([]);
  const [cut, setCut] = useState(false);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(4);
  const [near, setNear] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const map = useRef<HTMLCanvasElement>(null), around = useRef<HTMLCanvasElement>(null), length = useRef<HTMLCanvasElement>(null);

  const read = useCallback(async () => {
    // Opening would make an empty one: somebody who has never said yes is left with nothing on this device.
    const there = landingConsent() === "accepted" && typeof indexedDB !== "undefined" && (!indexedDB.databases || (await indexedDB.databases()).some((d) => d.name === "echo.brain"));
    const store = there ? await openStore() : null;
    const all = (await store?.sessions()) ?? [], list = all.filter((x) => x.ticks > 0).sort((a, b) => b.id - a.id);
    const games = store ? await Promise.all(all.filter((x) => x.cell === GAMES).map((x) => store.events(x.id))) : [];
    store?.close();
    setPlayed(games.flat().reduce((n, k) => n + k.list.filter((e) => e.what === "chose").length, 0));
    setSessions(list);
    const asked = Number(new URLSearchParams(location.search).get("session"));
    setChosen((had) => (list.some((x) => x.id === had) ? had : (list.find((x) => x.id === asked)?.id ?? list[0]?.id ?? null)));
  }, []);
  useEffect(() => {
    const asked = new URLSearchParams(location.search).get("lang");
    if (asked === "tr" || asked === "en") setLang(asked);
    void read();
  }, [read]);

  useEffect(() => {
    if (chosen === null) return setWalk(null);
    let live = true;
    void (async () => {
      const store = await openStore();
      const [minutes, kept] = store ? await Promise.all([store.minutes(chosen), store.events(chosen)]) : [[], []];
      store?.close();
      if (!live) return;
      const w = walkOf(minutes.slice(-MOST)), from = w.n ? w.t[0]! : 0;
      setCut(minutes.length > MOST);
      // for the script that holds the drawing against where the body really was (tests/e2e/brain.spec.ts)
      if (process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_ECHO_WORLD_HANDLE === "1") (window as unknown as { __replay?: Walk }).__replay = w;
      setWalk(w);
      setEvents(kept.flatMap((k) => k.list).filter((e) => e.t >= from - 1 && worthALine(e)).sort((a, b) => a.t - b.t));
      setI((at) => Math.min(at || w.n - 1, Math.max(0, w.n - 1)));
    })();
    return () => {
      live = false;
    };
  }, [chosen, sessions]);

  const paths = useMemo(() => (walk ? pathsOf(walk) : null), [walk]);
  const acts = useMemo<Mark[]>(() => (walk ? events.filter((e) => e.what === "begun" || e.what === "talk").map((e) => ({ i: tickAt(walk, e.t), words: e.what === "talk" ? sayIn(lang)("talk", "konuşma") : `${doing(lang, e.kind, e.verb)} · ${named(lang)(e.kind)}` })) : []), [walk, events, lang]);

  // the pictures, again whenever what they show or the room for them changes
  useEffect(() => {
    if (!walk || !paths) return;
    const all = () => {
      drawMap(map.current, walk, paths, i, near, acts, named(lang));
      drawAround(around.current, walk, i, named(lang));
      drawLength(length.current, walk, i, acts);
    };
    all();
    const o = new ResizeObserver(all);
    if (map.current) o.observe(map.current);
    return () => o.disconnect();
  }, [walk, paths, i, near, acts, lang]);

  // played again at its own pace, or quicker: a tick is a tenth of a second whatever the screen does
  useEffect(() => {
    if (!playing || !walk) return;
    let frame = 0, last = performance.now(), owed = 0;
    const go = (now: number) => {
      owed += ((now - last) / 100) * rate;
      last = now;
      const n = Math.floor(owed);
      owed -= n;
      if (n) setI((at) => Math.min(walk.n - 1, at + n));
      frame = requestAnimationFrame(go);
    };
    frame = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame);
  }, [playing, rate, walk]);
  useEffect(() => {
    if (walk && i >= walk.n - 1) setPlaying(false);
  }, [i, walk]);

  const days = useMemo(() => daysOf(sessions ?? []), [sessions]);
  const save = async (which: 1 | 2, day: Day) => {
    const store = await openStore(), name = `${which}-${day.date}.walk`;
    if (!store) return;
    try {
      handOver(await dayFile(store, day), name);
      setSaved(name);
    } finally {
      store.close();
    }
  };

  if (!sessions) return <main className={s.page} data-replay="reading" />;
  const now = walk?.n ? at(walk, i, lang) : [];
  return (
    <main className={s.page} data-replay={walk?.n ? "drawn" : sessions.length ? "reading" : "empty"} data-ticks={walk?.n} data-holes={walk?.holes.length} data-walked={walk?.walkedM.toFixed(1)}>
      <div className={s.sheet}>
        <header className={s.head}>
          <h1>{t("The walk it learned from", "Öğrendiği yürüyüş")}</h1>
          <p className={s.quiet}>{t("From this browser’s record. Sent nowhere.", "Bu tarayıcının kaydından. Hiçbir yere gitmez.")}</p>
          {played ? <p className={s.quiet} data-played={played}>{t(`And ${played === 1 ? "one answer" : `${played} answers`} from the games, kept the same way.`, `Oyunlardan ${played} cevap da aynı biçimde burada.`)}</p> : null}
        </header>
        {!sessions.length ? (
          <p>
            {played ? t("No walk is recorded here yet. ", "Burada henüz bir yürüyüş kaydı yok. ") : t("Nothing is recorded here yet. ", "Burada henüz kayıt yok. ")}
            <a href={OPEN_VILLAGE_PATH}>{t("Enter the world", "Dünyaya gir")}</a>
            {t(", say yes, walk about, and come back.", ", evet de, biraz dolaş, sonra buraya dön.")}
          </p>
        ) : (
          <>
            <div className={s.bar}>
              <select aria-label={t("Which visit", "Hangi ziyaret")} value={chosen ?? ""} onChange={(e) => (setPlaying(false), setI(0), setChosen(Number(e.target.value)))}>
                {sessions.map((x) => (
                  <option key={x.id} value={x.id}>
                    {new Date(x.at).toLocaleString(lang === "tr" ? "tr-TR" : "en-GB", { dateStyle: "medium", timeStyle: "short" })} · {clock(x.ticks / 10)}
                  </option>
                ))}
              </select>
              <button type="button" data-main onClick={() => (walk && i >= walk.n - 1 && setI(0), setPlaying(!playing))}>{playing ? t("Pause", "Durdur") : t("Play", "Oynat")}</button>
              {RATES.map((r) => (
                <button key={r} type="button" aria-pressed={rate === r} onClick={() => setRate(r)}>{r}×</button>
              ))}
              <button type="button" aria-pressed={near} onClick={() => setNear(!near)}>{t("Close up", "Yakından")}</button>
              <button type="button" onClick={() => void read()}>{t("Read again", "Yeniden oku")}</button>
              {walk?.n ? <output data-now>{clock(walk.t[i]!, true)} / {clock(walk.t[walk.n - 1]!)}</output> : null}
            </div>
            <div className={s.two}>
              <div className={s.walk}>
                <canvas ref={map} className={s.map} role="img" aria-label={t("The path from above.", "Yol, yukarıdan.")} />
                <div className={s.length}>
                  <canvas ref={length} role="img" aria-label={t("How fast, through the whole visit.", "Ziyaret boyunca hız.")} />
                  <input type="range" aria-label={t("When", "Ne zaman")} min={0} max={Math.max(0, (walk?.n ?? 1) - 1)} value={i} onChange={(e) => (setPlaying(false), setI(Number(e.target.value)))} />
                </div>
                {days.length ? (
                  <section className={s.save}>
                    <h2>{t("Save it as a file", "Dosya olarak kaydet")}</h2>
                    <p>
                      {t(
                        "In it, ten times a second: how you walked, stopped and looked, what you did, and when; and the timing of the lines you typed, if you let it learn that. Not in it: your name, a place on the planet, or a word you said. Nothing is sent. You give the file to whoever you want.",
                        "İçinde, saniyede on kez: nasıl yürüdüğün, durduğun, baktığın, ne yaptığın ve ne zaman; izin verdiysen yazdığın satırların zamanlaması da. İçinde yok: adın, gezegendeki bir yer, söylediğin bir söz. Hiçbir yere gönderilmez. Dosyayı istediğin kişiye sen verirsin.",
                      )}
                    </p>
                    <div>
                      {([[1, t("First day", "İlk gün"), days[0]!], [2, t("Second day", "İkinci gün"), days.at(-1)!]] as const).map(([which, words, day]) => (
                        <button key={which} type="button" data-save={which} onClick={() => void save(which, day)}>
                          {words}: {new Date(`${day.date}T12:00`).toLocaleDateString(lang === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "short" })}, {clock(day.ticks / 10)}
                        </button>
                      ))}
                      {saved ? <output data-saved>{t(`Saved: ${saved}`, `Kaydedildi: ${saved}`)}</output> : null}
                    </div>
                  </section>
                ) : null}
                {walk?.n ? (
                  <p className={s.legend} data-sum>
                    {t(
                      `${clock(walk.n / 10)}, ten times a second${walk.holes.length ? `, with ${walk.holes.length} gaps` : ", without a gap"}. ${Math.round(walk.walkedM)} m walked, ${clock(walk.stoodS)} standing, ${walk.looks.length} looks at ${new Set(walk.looks.map((l) => l.slot)).size} things.${walk.by[1] ? ` ${clock(walk.by[1] / 10)} of it your echo played.` : ""}${cut ? ` Only the last ${MOST} minutes are drawn.` : ""}`,
                      `${clock(walk.n / 10)}, saniyede on kez${walk.holes.length ? `, ${walk.holes.length} boşlukla` : ", boşluksuz"}. ${Math.round(walk.walkedM)} m yürüyüş, ${clock(walk.stoodS)} durma, ${new Set(walk.looks.map((l) => l.slot)).size} şeye ${walk.looks.length} bakış.${walk.by[1] ? ` Bunun ${clock(walk.by[1] / 10)} kadarını yankın oynadı.` : ""}${cut ? ` Yalnız son ${MOST} dakika çizili.` : ""}`,
                    )}{" "}
                    {t(
                      "Unbroken line: you. Broken: your echo. A ring is where you stood, the larger the longer; a thin line goes to what you looked at; a square is something you did. Up is the way you first faced: the record does not say where this was.",
                      "Kesiksiz çizgi sensin, kesik olan yankın. Halka durduğun yer, büyüdükçe uzun; ince çizgi baktığın şeye gider; kare yaptığın bir şey. Yukarısı ilk döndüğün yön: kayıt buranın neresi olduğunu bilmez.",
                    )}
                  </p>
                ) : null}
              </div>
              <div className={s.side}>
                <canvas ref={around} className={s.around} role="img" aria-label={t("What was about you at this instant.", "O anda çevrende olanlar.")} />
                <table className={s.facts}>
                  <tbody>
                    {now.map(([what, value]) => (
                      <tr key={what}>
                        <th scope="row">{what}</th>
                        <td>{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            {events.length && walk ? (
              <section className={s.what}>
                <h2>{t("What happened", "Olanlar")}</h2>
                <ol>
                  {events.map((e, k) => (
                    <li key={k}>
                      <button type="button" onClick={() => (setPlaying(false), setI(tickAt(walk, e.t)))}>
                        <time>{clock(e.t, true)}</time>
                        <span>{told(lang, e)}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}
          </>
        )}
      </div>
    </main>
  );
}

/** One tick, in words and numbers. */
function at(w: Walk, i: number, lang: Lang): [string, string][] {
  const t = sayIn(lang), r = w.row(i), name = named(lang), f = (v: number, d = 1) => v.toFixed(d), sn = t("s", "sn");
  const deg = (v: number) => `${Math.abs(Math.round((v * 180) / Math.PI))}° ${v > 0.02 ? t("right", "sağa") : v < -0.02 ? t("left", "sola") : ""}`.trim();
  const still = r[T.stillS]! >= r[T.goingS]!, act = ACTS[r[T.act]! - 1];
  const facts: [string, string][] = [
    [t("The body", "Beden"), still ? t(`standing for ${f(r[T.stillS]!)} s`, `${f(r[T.stillS]!)} sn'dir duruyor`) : t(`${f(r[T.speed]!)} m/s, going for ${f(r[T.goingS]!)} s`, `${f(r[T.speed]!)} m/sn, ${f(r[T.goingS]!)} sn'dir gidiyor`)],
    [t("The eye", "Göz"), t(`${deg(r[T.yawRel]!)} of the body, ${f((r[T.pitch]! * 180) / Math.PI, 0)}° down`, `bedenden ${deg(r[T.yawRel]!)}, ${f((r[T.pitch]! * 180) / Math.PI, 0)}° aşağı`)],
  ];
  const hand = [t("yours", "senin"), t("your echo's", "yankının"), t("nobody's", "kimsenin")][r[T.source]!]!;
  const weather = WEATHERS[r[T.weather]!] ?? "", hour = (((Math.atan2(r[T.hourSin]!, r[T.hourCos]!) / (2 * Math.PI)) * 24 + 24) % 24) | 0;
  const doings = act ? `${verbLabel(lang, verbsOf(kindName(act.kind) as ThingKind)[act.verb]?.label ?? act.id)} · ${name(act.kind)} ${Math.round(r[T.actK]! * 100)}%` : r[T.talking] ? (r[T.awaited] ? t("in a talk, a line waits for an answer", "konuşuyor, bir söz cevap bekliyor") : t("in a talk", "konuşuyor")) : "–";
  const offers: string[] = [];
  let looked = "–";
  for (let k = 0; k < r[T.n]!; k++) {
    const o = HEAD + k * SIZE, kind = r[o + O.kind]!;
    if (r[o + O.slot] === r[T.look] && r[T.look]) looked = t(`${name(kind)}, ${f(r[o + O.distM]!)} m, ${f(r[o + O.lookedS]!)} s in all`, `${name(kind)}, ${f(r[o + O.distM]!)} m, toplam ${f(r[o + O.lookedS]!)} sn`);
    const bits = r[o + O.verbs]!;
    if (bits) offers.push(`${name(kind)}: ${verbsOf(kindName(kind) as ThingKind).filter((_, v) => bits & (1 << v)).map((v) => verbLabel(lang, v.label)).join(", ")}`);
  }
  facts.push([t("Looking at", "Baktığın"), looked], [t("Within reach", "Elinin altında"), offers.join("; ") || "–"], [t("Doing", "Yaptığın"), doings]);
  facts.push([t("About you", "Çevrende"), t(`${r[T.n]} things, ${r[T.watchers]} who could see`, `${r[T.n]} şey, görebilecek ${r[T.watchers]} kişi`)], [t("Last key or touch", "Son tuş ya da dokunuş"), `${f(r[T.idleS]!)} ${sn}`]);
  facts.push([t("The village", "Köy"), `${hour}:00, ${t(weather, { clear: "açık", cloudy: "bulutlu", rain: "yağmur", storm: "fırtına", fog: "sis", snow: "kar" }[weather] ?? weather)}`], [t("Whose hand", "Kimin eli"), hand]);
  return facts;
}

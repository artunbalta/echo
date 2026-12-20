"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCrossing } from "./Crossing";
import { setLang, useLang } from "@/lib/lang";
import { scenes, type Picks, type Pick, type Lang } from "@/lib/first/story";
import { choose, compare, expired, intact, newVoyage, STORY_KEY, type Voyage } from "@/lib/first/voyage";
import { ERASED, loadFirst, persist, purgeFirst } from "@/lib/first/store";
import { hasFriend } from "@/lib/first/friend";
import { MEET_PATH, OPEN_VILLAGE_PATH } from "@/lib/openVillage";
import { step } from "@/lib/steps";
import { crossingReading } from "@/lib/first/reading";
import KeepParcel from "@/components/site/KeepParcel";
import { canDrawVillage } from "@/lib/canDraw";
import { holdParcel } from "@/lib/heldParcel";
import FerryInk from "./FerryInk";
import { Mark } from "./Objects";
import Reflection, { Room } from "./Reflection";
import ReturnTicket, { Slip } from "./ReturnTicket";
import { opensAt } from "@/lib/first/return";
import { useLive, OptIn, Sync } from "@/components/live/Sharing";
import { ferryReading } from "@/lib/live/readings";
import s from "./First.module.css";

const FriendPanel = dynamic(() => import("./FriendPanel"), {
  ssr: false,
  loading: () => <div className={s.loading}>ECHO</div>,
});
const PassRound = dynamic(() => import("./PassRound"), {
  ssr: false,
  loading: () => <div className={s.loading}>ECHO</div>,
});
type Panel = "pass" | "invite" | "save" | "saveOnly" | "clear" | "info" | "self" | "reflect" | "tomorrow" | null;

function Sheet({ close, title, children }: { close: () => void; title: string; children: ReactNode }) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = el.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={el}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="first-dialog"
      className={s.modal}
    >
      <button className={s.exit} onClick={close} aria-label="Close / Kapat">
        <Mark name="close" />
      </button>
      <h2 id="first-dialog">{title}</h2>
      {children}
    </dialog>
  );
}

function Self({ lang, save }: { lang: Lang; save: (p: Picks) => void }) {
  const tr = lang === "tr";
  const [p, set] = useState<Pick[]>([]);
  const qs = tr
    ? [
        "Acelen varken bir yabancı için durur musun?",
        "Kendi rahatından vazgeçip birine yer verir misin?",
        "Bir yabancının kaybı için on dakikanı verir misin?",
      ]
    : [
        "In a hurry, would you stop for a stranger?",
        "Would you give up a comfortable spot to someone?",
        "Would you spend ten minutes finding a stranger’s lost item?",
      ];
  return (
    <>
      <p>
        {tr
          ? "Hikâyeden önce üç niyetini yaz. ECHO bunları tahminlerinde kullanmayacak."
          : "Make three guesses about yourself before the story. ECHO won’t use them to predict you."}
      </p>
      {qs.map((q, i) => (
        <div key={i} className={s.self}>
          <span>{q}</span>
          {([0, 1] as const).map((x) => (
            <button
              key={x}
              aria-pressed={p[i] === x}
              onClick={() => {
                const next = p.slice();
                next[i] = x;
                set(next);
              }}
            >
              {x === 0 ? (tr ? "Evet" : "Yes") : tr ? "Hayır" : "No"}
            </button>
          ))}
        </div>
      ))}
      <button className={s.primary} disabled={!qs.every((_, i) => p[i] != null)} onClick={() => save(p as Picks)}>
        {tr ? "Tahminlerimi kilitle" : "Lock my guesses"} <Mark name="lock" />
      </button>
    </>
  );
}

type Field = {
  pair?: boolean;
  onReveal: (v: Voyage, friend?: Picks) => void;
  onChoice?: (v: Voyage) => void;
  sharing?: ReactNode;
  onExit: () => void;
  onMeet: () => void;
  onInvite: () => void;
};

export default function First({ field }: { field?: Field } = {}) {
  const router = useRouter();
  const ticket = useLive("ticket");
  const [missing, notify] = useState(false);
  const { round: arrival, friend: arrivalFriend, transfer } = useCrossing();
  const [guest, setGuest] = useState<{ id: string; picks: Picks }>();
  const [direct, setDirect] = useState(false);
  const [drawable, setDrawable] = useState(true);
  const preference = useLang();
  const lang = field ? "en" : preference,
    tr = lang === "tr";
  const story = scenes(lang);
  const sessionID = useRef("");
  const [v, setV] = useState<Voyage | null>(null);
  const [saved, setSaved] = useState(false),
    [answered, setAnswered] = useState(false);
  const [busy, setBusy] = useState(false),
    lock = useRef(false);
  const [sound, setSound] = useState(false),
    audio = useRef<HTMLAudioElement>(null);
  const [round, setRound] = useState(0);
  const [panel, setPanel] = useState<Panel>(null);
  const [error, setError] = useState<"expired" | "damaged" | "storage" | "secure" | null>(null);
  const [now, tick] = useState(0);
  const body = useRef<HTMLElement>(null);
  const invalidated = useRef(0);
  useEffect(() => {
    if (field) {
      // A playtest always starts empty, including on a device with a saved story or an invitation.
      setV(newVoyage());
      if (field.pair) setPanel("pass");
      tick(Date.now());
      return () => {
        invalidated.current++;
      };
    }
    let alive = true;
    // Arrival via a response must not create an unrelated session or reveal a prior score.
    async function hydrate() {
      const n = ++invalidated.current;
      // Play is a private crossing. A saved friend round belongs to its
      // own link, even when the same browser has both open.
      const play = location.hash === "#play";
      setDirect(play);
      if (play) {
        fresh();
        transfer(null);
        step("play");
        return;
      }
      const stored = await loadFirst();
      const loaded = arrival && stored.v?.id !== arrival.id ? { v: undefined, error: undefined } : stored;
      if (!alive || n !== invalidated.current) return;
      let active = loaded.v ?? newVoyage();
      let writeFailed = false;
      const ticketLink = location.hash === "#ticket";
      if (arrival && (location.hash === "#letters" || ticketLink)) {
        // A verified save takes priority if another tab updated this round.
        const candidate = loaded.v ?? arrival;
        if (!loaded.error && candidate.id === arrival.id && !expired(candidate) && (await intact(candidate))) {
          if (!alive || n !== invalidated.current) return;
          active = candidate;
          if (arrivalFriend) setGuest({ id: arrival.id, picks: arrivalFriend });
          if (!candidate.opened) {
            active = { ...candidate, opened: true };
            writeFailed = !!loaded.v && !persist(active, loaded.v);
            step("ferry_revealed");
          }
        }
        if (!alive || n !== invalidated.current) return;
        transfer(null);
        history.replaceState(history.state, "", location.pathname + location.search);
      }
      sessionID.current = loaded.v?.id ?? "";
      setV(active);
      setSaved(!!loaded.v && !writeFailed);
      setError(writeFailed ? "storage" : (loaded.error ?? null));
      tick(Date.now());
      setAnswered(!!loaded.v && hasFriend(active.id));
      if (active.choices.length === 0) step("play");
      setPanel(
        location.hash.startsWith("#reply")
          ? "invite"
          : location.hash === "#invite"
            ? loaded.v
              ? "invite"
              : "save"
            : null,
      );
      if (ticketLink) {
        if (active.opened) setPanel(loaded.v ? "tomorrow" : "saveOnly");
        else notify(true);
        history.replaceState(history.state, "", location.pathname + location.search);
      }
      if (location.hash === "#compare" && loaded.v?.opened) setPanel("invite");
    }
    const sync = (e: StorageEvent) => {
      if (location.hash === "#play") return;
      if (e.key === STORY_KEY || e.key === null) void hydrate();
      else if (e.key === "echo.first.friend." + sessionID.current) setAnswered(hasFriend(sessionID.current));
    };
    const fresh = () => {
      invalidated.current++;
      sessionID.current = "";
      ticket.detach();
      setGuest(undefined);
      setPanel(null);
      setV(newVoyage());
      setAnswered(false);
      setSaved(false);
      setError(null);
      tick(Date.now());
    };
    const focus = () => tick(Date.now());
    void hydrate();
    step("ferry_arrived");
    window.addEventListener("storage", sync);
    window.addEventListener("hashchange", hydrate);
    window.addEventListener(ERASED, fresh);
    window.addEventListener("focus", focus);
    const timer = window.setInterval(focus, 30000);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("storage", sync);
      window.removeEventListener("hashchange", hydrate);
      window.removeEventListener(ERASED, fresh);
      window.removeEventListener("focus", focus);
    };
  }, []);
  useEffect(() => {
    if (saved && v && expired(v, now || Date.now())) {
      purgeFirst();
      setError("expired");
    }
  }, [saved, now, v]);
  const i = v?.choices.length ?? 0,
    opened = !!v?.opened;
  const revealed = useRef(false);
  useEffect(() => {
    if (!field || !v?.opened || revealed.current) return;
    revealed.current = true;
    field.onReveal(v, guest?.id === v.id ? guest.picks : undefined);
  }, [field, v]);
  const here = story[Math.min(i, 3)]!;
  const info = v ? compare(v) : undefined;
  const local = v && guest?.id === v.id ? guest.picks : undefined;
  const reading = v && i === 4 ? crossingReading(v, lang) : null;
  const dayTwo = !!(v && saved && opened && now >= opensAt(v));
  useEffect(() => {
    if (!v || !saved || !v.opened || v.model !== 2 || field) return;
    ticket.start(
      ferryReading(v, "ticket", Math.min(604800, Math.max(0, Math.round((Date.now() - v.created) / 1000)))),
      v.id,
      true,
    );
  }, [saved, v?.id, opened]);
  const marked = !!(saved && v && answered);
  const title = tr ? "Son Vapur" : "The Last Ferry";
  useEffect(() => {
    if (i > 0) body.current?.focus({ preventScroll: true });
    body.current?.scrollTo(0, 0);
  }, [i, opened]);
  const update = (next: Voyage) => {
    if (saved && v && !persist(next, v)) {
      setError("storage");
      setSaved(false);
    }
    setV(next);
  };
  const close = () => {
    if (["#invite", "#compare"].includes(location.hash))
      history.replaceState(history.state, "", location.pathname + location.search);
    setPanel(null);
    if (v && saved) {
      setAnswered(hasFriend(v.id));
    }
  };
  async function resolve(pick?: Pick) {
    if (!v || busy || lock.current || panel || opened) return;
    if (expired(v)) {
      if (saved) purgeFirst();
      else reset();
      setError("expired");
      return;
    }
    lock.current = true;
    setBusy(true);
    const n = invalidated.current;
    try {
      if (pick !== undefined) {
        const next = await choose(v, pick);
        if (n !== invalidated.current) return;
        update(next);
        field?.onChoice?.(next);
        if (!field && i === 0) step("ferry_chose");
        // Asked for one scene early, so the parcel is there when the result is (C115).
        if (!field && i === 2) {
          void holdParcel();
          setDrawable(canDrawVillage());
          if (direct) router.prefetch(OPEN_VILLAGE_PATH);
        }
        if (!field && i === 3) step("ferry_finished");
      } else if (i === 4) {
        const ok = await intact(v);
        if (n !== invalidated.current) return;
        if (ok) {
          update({ ...v, opened: true });
          if (local) setPanel("pass");
          if (!field) step("ferry_revealed");
        } else setError("damaged");
      }
    } catch {
      setError("secure");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function allow() {
    if (!v || !persist(v)) {
      setError("storage");
      return;
    }
    sessionID.current = v.id;
    setSaved(true);
    setError(null);
    if (panel === "saveOnly" && v.opened && ticket.opted)
      ticket.start(ferryReading(v, "ticket", Math.max(0, Math.round((Date.now() - v.created) / 1000))), v.id);
    setPanel(panel === "save" ? "invite" : null);
  }
  const invite = () => {
    if (field?.pair) {
      setPanel("pass");
      return;
    }
    if (field) {
      setPanel(null);
      field.onInvite();
      return;
    }
    if (!saved) setError(null);
    setPanel(local && opened ? "pass" : saved ? "invite" : "save");
    step("ferry_duel");
  };
  const missed = v?.forecasts.findIndex((f, j) => f.call !== v.choices[j + 1]) ?? -1;
  const highlight = reading?.focus ?? Math.max(0, missed);
  const footerError =
    error === "expired"
      ? tr
        ? "Yedi günlük kaydın süresi doldu."
        : "Your seven-day save expired."
      : error === "damaged"
        ? tr
          ? "Kayıt doğrulanamadı. Lütfen yeniden başla."
          : "Could not verify this save. Please restart."
        : error === "secure"
          ? tr
            ? "Mühür için HTTPS veya localhost kullan."
            : "Open this over HTTPS or localhost to seal a guess."
          : error === "storage"
            ? tr
              ? "Kaydedemedim. Diğer sekmeyi veya tarayıcı izinlerini kontrol et."
              : "Could not save. Check other tabs and browser permissions."
            : null;
  const inviteText = field
    ? "Invite a friend"
    : local || marked
      ? opened
        ? tr
          ? "Sonuçları karşılaştır"
          : "Compare scores"
        : tr
          ? "Yanıt geldi"
          : "Reply received"
      : saved
        ? tr
          ? "Davet ve yanıt"
          : "Invite & reply"
        : tr
          ? "Arkadaşını davet et"
          : "Challenge a friend";
  function reset() {
    if (saved) purgeFirst();
    ticket.detach();
    notify(false);
    setGuest(undefined);
    setPanel(null);
    setV(newVoyage());
    setError(null);
    setSaved(false);
    setAnswered(false);
    tick(Date.now());
    if (!direct) history.replaceState(history.state, "", location.pathname + location.search);
  }

  const village = (
    <Link
      data-enter-village
      className={s.secondary}
      href={OPEN_VILLAGE_PATH}
      prefetch={false}
      // Going back to #play would start a new game, so Play leaves no page of its own behind.
      replace={direct}
      onClick={() => {
        transfer(v, local);
        step("walk_in");
      }}
    >
      {tr ? "Köye gir" : "Enter the village"} <Mark />
    </Link>
  );

  return (
    <div className={s.page} data-view={opened ? "reveal" : i === 4 ? (direct ? "result" : "sealed") : "scene"} lang={lang}>
      <audio
        ref={audio}
        preload="none"
        src="/first/tide.m4a"
        loop
        onPause={() => setSound(false)}
        onPlay={() => setSound(true)}
      />
      <header className={s.header}>
        {field ? (
          <span className={s.logo}>ECHO</span>
        ) : (
          <a href={tr ? "/echo/tr" : "/echo"} className={s.logo} aria-label="ECHO">
            ECHO
          </a>
        )}
        <div className={s.track} aria-label={tr ? "Hikâye ilerlemesi" : "Story progress"}>
          <span>{title}</span>
          {story.map((_, j) => (
            <b key={j} data-filled={j < i} data-live={j === i} />
          ))}
        </div>
        <nav>
          <button
            onClick={() => {
              const a = audio.current!;
              if (sound) a.pause();
              else void a.play().catch(() => setSound(false));
            }}
            aria-label={tr ? "Müzik" : "Music"}
            aria-pressed={sound}
          >
            <Mark name={sound ? "sound" : "mute"} />
          </button>
          {!field && <button onClick={() => setLang(tr ? "en" : "tr")}>{tr ? "EN" : "TR"}</button>}
        </nav>
      </header>
      <main ref={body} className={s.scroll} tabIndex={-1}>
        {missing && i === 0 && (
          <p className={s.warn} role="status">
            {tr
              ? "Bu tarayıcıda kayıtlı bilet yok. İlk oynadığın tarayıcıyı kullan."
              : "No saved ticket here. Open the link in the browser you used to play."}
          </p>
        )}
        <div className={s.stage}>
          {i < 4 ? (
            <section className={s.scene} key={i} data-story-scene={i}>
              <div className={s.art} aria-hidden="true">
                <div className={s.drawing}>
                  <FerryInk scene={i} />
                </div>
                {i > 0 && v && <p className={s.after}>{story[i - 1]!.result[v.choices[i - 1]!]}</p>}
              </div>
              <div className={s.prompt}>
                <div aria-live="polite" aria-atomic="true">
                  <div className={s.time}>
                    <b>{here.time}</b>
                    <span />
                    {tr ? "Karar" : "Choice"} 0{i + 1} / 04
                  </div>
                  <h1>{here.title}</h1>
                  {i > 0 && v && <span className="sr-only">{story[i - 1]!.result[v.choices[i - 1]!]}</span>}
                  <p className={s.body}>{here.body}</p>
                </div>
                <div className={s.choices}>
                  {(i % 2 ? ([1, 0] as const) : ([0, 1] as const)).map((p, pos) => (
                    <button key={p} disabled={!v || busy} data-choice={p} onClick={() => void resolve(p)}>
                      <span>{pos === 0 ? "A" : "B"}</span>
                      {here.options[p]}
                      <Mark />
                    </button>
                  ))}
                </div>
                <div className={s.sigil}>
                  {i === 0 ? (
                    <>
                      <Mark name="mail" />
                      {tr
                        ? "İlk seçimin ipucum. Sonraki üçü için tahmin yapacağım."
                        : "Your first choice is my clue. I’ll predict the next three."}
                    </>
                  ) : (
                    <button onClick={() => setPanel("info")}>
                      <Mark name="lock" />
                      {tr ? "Tahminimi yazdım." : "My guess is sealed."}{" "}
                      <code>{v?.forecasts[i - 1]?.hash.slice(0, 8)}</code>
                    </button>
                  )}
                </div>
                {!direct && i === 0 && v && (
                  <button
                    className={s.link}
                    data-self
                    disabled={!!v.self || busy}
                    onClick={() => setPanel("self")}
                  >
                    {v.self
                      ? tr
                        ? "Kendi tahminlerin kilitli"
                        : "Your guesses are locked"
                      : tr
                        ? "Ben de kendimi tahmin etmek istiyorum"
                        : "Predict my own choices first"}
                  </button>
                )}
              </div>
            </section>
          ) : direct && !opened ? (
            /* Play ends here, on a page that stays: the result, and under it the parcel and the email
               box (C115). The village is a press away and is not loaded until then. */
            <section className={s.result} data-result>
              <div className={s.drawing} aria-hidden="true">
                <FerryInk scene={4} />
              </div>
              <div>
                <h1 role="status">{reading?.score}</h1>
                <p className={s.note}>{reading?.note}</p>
                <KeepParcel tr={tr} />
                <div className={s.onward}>
                  {drawable && village}
                  <button className={s.link} data-see-guesses disabled={busy} onClick={() => void resolve()}>
                    {tr ? "Tahminleri gör" : "See the guesses"}
                  </button>
                  <button
                    className={s.link}
                    data-invite
                    disabled={busy}
                    onClick={() => void resolve().then(invite)}
                  >
                    {tr ? "Arkadaşın daha iyi bilir mi?" : "Can a friend beat Echo?"}
                  </button>
                </div>
                <p className={s.basis} data-score-basis>{reading?.summary}</p>
              </div>
            </section>
          ) : !opened ? (
            <section className={s.unseal}>
              <div className={s.drawing}>
                <FerryInk scene={4} />
              </div>
              <div className={s.time}>{tr ? "Yolculuğun sonu" : "End of the crossing"}</div>
              <h1>
                {local || marked
                  ? tr
                    ? "İki tahminci. Üç karar."
                    : "Two rivals. Three calls."
                  : tr
                    ? "Üç mühürlü zarf."
                    : "Three sealed letters."}
              </h1>
              <p className={s.body}>{story[3]!.result[v!.choices[3]!]}</p>
              <button className={s.primary} data-unseal onClick={() => void resolve()} disabled={busy}>
                {tr ? "Zarflarımı aç" : "Open my letters"} <Mark name="mail" />
              </button>
            </section>
          ) : v && info ? (
            <section className={s.score} data-reveal>
              <div className={s.verdict}>
                <div className={s.time}>
                  {title}
                  <span />
                  {tr ? "Sonuçlar" : "Results"}
                </div>
                <h1>{reading?.score}</h1>
                <p className={s.breakdown} data-score-basis>{reading?.summary}</p>
                <ol className={s.outcomes} aria-label={tr ? "Dört karar" : "Four choices"} data-score-choices>
                  {reading?.outcomes.map((label, index) => (
                    <li key={index}><span>{story[index]!.time}</span>{label}</li>
                  ))}
                </ol>
                {v.self && (
                  <p className={s.after}>
                    {tr ? "Kendi tahminlerin " + info.self + "/3" : "Your own guesses " + info.self + "/3"}
                  </p>
                )}
                <p className={s.observation} data-reading>
                  {reading?.note}
                </p>
                {!field && <KeepParcel tr={tr} once className={s.parcel} />}
                {reading && (
                  <button
                    type="button"
                    className={s.inspect}
                    data-key-call
                    onClick={() => {
                      setRound(highlight);
                      setPanel("reflect");
                      if (field) field.onMeet();
                      else step("ferry_met");
                    }}
                  >
                    {info.hits === 3
                      ? tr
                        ? "En güçlü tahminim"
                        : "My strongest call"
                      : tr
                        ? "Beni şaşırtan an"
                        : "Where I went wrong"}
                    <span>{story[highlight + 1]!.time}</span>
                    <Mark />
                  </button>
                )}
                <div className={s.row} data-crossing-actions>
                  <button className={s.primary} data-invite onClick={invite}>
                    {local || marked
                      ? tr
                        ? "Sonuçları karşılaştır"
                        : "Compare scores"
                      : field
                        ? inviteText
                        : tr
                          ? "Arkadaşın daha iyi bilir mi?"
                          : "Can a friend beat Echo?"}{" "}
                    <Mark />
                  </button>
                  {!field && !saved && !local && (
                    <button
                      className={s.link}
                      data-pass-direct
                      onClick={() => {
                        setPanel("pass");
                        step("ferry_duel");
                      }}
                    >
                      {tr ? "Bu telefonu paylaşarak oyna" : "Play on this phone together"}
                    </button>
                  )}
                  {!field && drawable && village}
                </div>
              </div>
              <div className={s.details}>
                <div className={s.recap}>
                  {tr ? "Üç tahmin" : "Three predictions"}
                  <span>{tr ? "Ayrıntılar için aç" : "Open any to replay"}</span>
                </div>
                <div className={s.receipts}>
                  {v.forecasts.map((f, j) => (
                    <button
                      key={j}
                      onClick={() => {
                        field?.onMeet();
                        setRound(j);
                        setPanel("reflect");
                      }}
                      data-receipt={j}
                    >
                      <span className={s.index}>0{j + 1}</span>
                      <div>
                        <b>{story[j + 1]!.title}</b>
                        <small>
                          {tr ? "Sen" : "You"} · {story[j + 1]!.options[info.actual[j]!]}
                        </small>
                        {info.actual[j] !== f.call && <small>Echo · {story[j + 1]!.options[f.call]}</small>}
                      </div>
                      <span data-hit={f.call === info.actual[j]}>
                        {f.call === info.actual[j] ? (tr ? "Bildi" : "Match") : tr ? "Yanıldı" : "Miss"}
                      </span>
                      <Mark />
                    </button>
                  ))}
                </div>
                <div className={s.tools}>
                  <button
                    data-reflect
                    className={s.link}
                    onClick={() => {
                      setRound(highlight);
                      setPanel("reflect");
                      if (field) field.onMeet();
                      else step("ferry_met");
                    }}
                  >
                    {tr ? "Yankınla tanış" : "Meet your Echo"}
                  </button>
                </div>
                {!field && (
                  <>
                    <Slip
                      lang={lang}
                      v={v}
                      saved={saved}
                      ready={dayTwo}
                      open={() => setPanel(saved ? "tomorrow" : "saveOnly")}
                    />
                    <Sync live={ticket} tr={tr} />
                  </>
                )}
                {!field && (
                  <a className={s.link} href={MEET_PATH}>
                    {tr ? "Yankınla 3B görüş" : "Meet face to face in 3D"}
                  </a>
                )}
              </div>
            </section>
          ) : null}
        </div>
        {footerError && (
          <p role="alert" className={s.warn}>
            {footerError}
          </p>
        )}
      </main>
      <footer className={s.footer}>
        {(!field || opened || !!field.sharing) && (
          <button onClick={() => setPanel("info")}>
            <Mark name="lock" />
            {field?.sharing
              ? "Live sharing"
              : saved
                ? tr
                  ? "7 günlük kayıt"
                  : "Saved for 7 days"
                : tr
                  ? "Bu sekmeye özel"
                  : "Private to this tab"}
          </button>
        )}
        {!direct && v && !opened && !field?.pair && (
          <button disabled={busy || !!local} onClick={invite} data-invite>
            <Mark name="group" />
            {local ? (tr ? "Tahminler hazır" : "Friend’s guesses ready") : inviteText}
          </button>
        )}
        {field && (
          <button className={s.exitTest} data-end-test onClick={field.onExit}>
            {opened ? "Finish playtest" : "End playtest"} <Mark />
          </button>
        )}
        {!field && !direct && (saved || i > 0 || v?.self) && (
          <button disabled={busy} data-reset onClick={() => setPanel("clear")}>
            {saved ? (tr ? "Sil" : "Erase") : tr ? "Baştan" : "Restart"}
          </button>
        )}
      </footer>
      {panel === "invite" && v && (
        <FriendPanel
          created={saved ? v.created : undefined}
          id={saved ? v.id : ""}
          lang={lang}
          actual={info?.actual}
          probabilities={info ? v.forecasts.map((f) => f.p / 10000) : undefined}
          echo={info?.echo}
          self={info ? v.self : undefined}
          onClose={close}
        />
      )}
      {panel === "pass" && v && (!field || field.pair) && (
        <PassRound
          lang={lang}
          voyage={v}
          picks={local}
          study={field?.pair}
          close={field?.pair && !opened ? field.onExit : close}
          finish={(picks: Picks) => {
            setGuest({ id: v.id, picks });
            if (field?.pair) field.onInvite();
          }}
          returnToPlayer={close}
        />
      )}
      {panel === "self" && v && (
        <Sheet close={close} title={tr ? "Kendini ne kadar tanıyorsun?" : "How well do you know yourself?"}>
          <Self
            lang={lang}
            save={(self) => {
              update({ ...v, self });
              close();
            }}
          />
        </Sheet>
      )}
      {(panel === "save" || panel === "saveOnly") && (
        <Sheet
          close={close}
          title={
            panel === "save"
              ? tr
                ? "Seni kim daha iyi tanıyor?"
                : "Who knows you better?"
              : tr
                ? "Yarın geri dön"
                : "Come back tomorrow"
          }
        >
          {panel === "saveOnly" && v && <Slip lang={lang} v={v} ready={false} saved />}
          {panel === "save" && !local && (
            <button className={s.pass} type="button" data-pass-now onClick={() => setPanel("pass")}>
              <b>{tr ? "Aynı telefonda oyna" : "Pass this phone"}</b>
              <small>{tr ? "Yan yanaysanız kayıt gerekmez." : "Play side by side. No save needed."}</small>
              <Mark />
            </button>
          )}
          {panel === "save" && (
            <h3 className={s.inviteHeading}>{tr ? "Bağlantıyla davet et" : "Send a private link"}</h3>
          )}
          <p>
            {panel === "save"
              ? tr
                ? "Arkadaşın aynı üç anı görecek. Davette seçimlerin yok. Tahminlerini sana geri yolladığında bu tarayıcıda aç."
                : "Your friend sees the same three moments without your choices. Open the reply in this browser."
              : tr
                ? "İlk günün seçimleriyle bir sonraki mektubu burada açabileceksin."
                : "Return here for a new letter based on your first day."}
          </p>
          <p>
            {tr
              ? "İzin verirsen bu tur, tahminler ve davet anahtarı bu tarayıcıda 7 gün tutulur. İstediğin an silebilirsin."
              : "With your permission this round, guesses and invitation key stay in this browser for 7 days. Erase them at any time."}
          </p>
          {panel === "saveOnly" && v?.model === 2 && <OptIn live={ticket} tr={tr} ticket />}
          {error === "storage" && <p role="alert">{footerError}</p>}
          <button className={s.primary} data-save onClick={allow}>
            {tr ? "Bu cihazda sakla ve devam et" : "Save here and continue"}
            <Mark />
          </button>
          <button className={s.link} onClick={close}>
            {panel === "save"
              ? tr
                ? "Davet etmeden oyna"
                : "Play without inviting a friend"
              : tr
                ? "Vazgeç"
                : "Cancel"}
          </button>
        </Sheet>
      )}
      {panel === "clear" && (
        <Sheet close={close} title={tr ? "Baştan başlansın mı?" : "Start again?"}>
          <p>
            {tr
              ? "Bu tur, zarflar ve varsa arkadaşının yanıtı silinir. Eski davetlerle gelen yanıtları açamazsın. Köydeki kayıtlarına dokunulmaz."
              : "This removes your round, letters and any friend reply. Old invitations will no longer work here. Your village stays intact."}
          </p>
          <button className={s.primary} data-confirm-erase onClick={reset}>
            {tr ? "Turu sil ve başla" : "Erase and restart"}
          </button>
          <button className={s.link} onClick={close}>
            {tr ? "Vazgeç" : "Cancel"}
          </button>
        </Sheet>
      )}
      {panel === "info" && (
        <Sheet close={close} title={tr ? "Zarfın içinde ne var?" : "What’s in the letter?"}>
          <p>
            {v && v.model !== 2
              ? tr
                ? "Bu eski tur, önceki kararlarına dayalı ilk modeli kullanıyor."
                : "This saved round uses the original rule, which counts recent choices more heavily."
              : tr
                ? "Bu ayrı bir kısa hikâye. İlk seçimin bir ipucu. ECHO geçmiş kararlarına ve her seçimin sana neye mal olacağına bakıyor. Üç tahmin seni ne kadar tanıdığını ölçmeye yetmez."
                : "This is a standalone short story. Your first choice is a clue. ECHO uses your earlier choices and the cost of each action to predict what you’ll do. Three guesses can’t establish how well it knows you."}
          </p>
          <p>
            {tr
              ? "Her tahmin seçeneklerden önce tarayıcında SHA-256 ile mühürlenir. Kısa kodu daha sonra karşılaştırabilirsin. Bu yerel bir tutarlılık kontrolü."
              : "Your browser seals each guess with SHA-256 before the options appear. Compare the short codes later as a local consistency check."}
          </p>
          <p>
            {field?.sharing
              ? "You chose live sharing. End the test for sharing controls. You can also delete the shared run from the privacy page on this browser."
              : field
                ? "This round stays in memory. Review the optional feedback before sharing it."
                : tr
                  ? "Kararların sunucuya veya köyüne gitmez. Hangi adımların açıldığı isimsiz sayılır ve senin için bir parsel ayrılır. Kaydetmezsen tur sekmeyi yenileyince kaybolur."
                  : "Decisions stay out of the server and your village. Steps are counted anonymously and a parcel is held for you. Reloading clears an unsaved round."}
          </p>
          {field?.sharing}
          <button className={s.primary} onClick={close}>
            {tr ? "Anladım" : "Got it"}
          </button>
        </Sheet>
      )}
      {panel === "reflect" && v && <Reflection v={v} lang={lang} start={round} close={close} invite={invite} />}
      {panel === "tomorrow" && v?.opened && (
        <Room lang={lang} close={close} title={tr ? "Dönüş bileti" : "The return ticket"}>
          <ReturnTicket
            v={v}
            ready={dayTwo}
            close={close}
            update={update}
            lang={lang}
            live={ticket}
            enter={() => transfer(v, local)}
          />
        </Room>
      )}
    </div>
  );
}

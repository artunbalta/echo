"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCrossing } from "./Crossing";
import { setLang, useLang } from "@/lib/lang";
import { scenes, type Picks, type Pick, type Lang } from "@/lib/first/story";
import {
  choose,
  compare,
  expired,
  intact,
  newVoyage,
  RETURN_DELAY,
  STORY_KEY,
  type Voyage,
} from "@/lib/first/voyage";
import { ERASED, loadFirst, persist, purgeFirst } from "@/lib/first/store";
import { hasFriend } from "@/lib/first/friend";
import { MEET_PATH, OPEN_VILLAGE_PATH } from "@/lib/openVillage";
import { step } from "@/lib/steps";
import { Mark } from "./Objects";
import Reflection, { Tomorrow } from "./Reflection";
import s from "./First.module.css";

const FriendPanel = dynamic(() => import("./FriendPanel"), {
  ssr: false,
  loading: () => <div className={s.loading}>ECHO</div>,
});
type Panel = "invite" | "save" | "saveOnly" | "clear" | "info" | "self" | "reflect" | "tomorrow" | null;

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
  onReveal: (v: Voyage) => void;
  onExit: () => void;
  onMeet: () => void;
  onInvite: () => void;
};

export default function First({ field }: { field?: Field } = {}) {
  const router = useRouter();
  const { round: arrival, transfer } = useCrossing();
  const [entering, setEntering] = useState(false);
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
      tick(Date.now());
      return () => {
        invalidated.current++;
      };
    }
    let alive = true;
    // Arrival via a response must not create an unrelated session or reveal a prior score.
    async function hydrate() {
      const n = ++invalidated.current;
      const loaded = await loadFirst();
      if (!alive || n !== invalidated.current) return;
      let active = loaded.v ?? newVoyage();
      let writeFailed = false;
      if (arrival && (location.hash === "#letters" || location.hash === "#play")) {
        // A verified save takes priority if another tab updated this round.
        const candidate = loaded.v ?? arrival;
        if (!loaded.error && candidate.id === arrival.id && !expired(candidate) && await intact(candidate)) {
          if (!alive || n !== invalidated.current) return;
          active = candidate;
          if (location.hash === "#letters" && !candidate.opened) {
            active = { ...candidate, opened: true };
            writeFailed = !!loaded.v && !persist(active, loaded.v);
            step("ferry_revealed");
          }
        }
        if (!alive || n !== invalidated.current) return;
        transfer(null);
        history.replaceState(history.state, "", location.pathname + location.search);
      }
      // Someone returning with a finished save can walk in immediately.
      if (!arrival && location.hash === "#play" && loaded.v?.opened) {
        setEntering(true);
        transfer(loaded.v);
        step("walk_in");
        router.replace(OPEN_VILLAGE_PATH);
      }
      sessionID.current = loaded.v?.id ?? "";
      setV(active);
      setSaved(!!loaded.v && !writeFailed);
      setError(writeFailed ? "storage" : loaded.error ?? null);
      tick(Date.now());
      setAnswered(!!loaded.v && hasFriend(active.id));
      setPanel(
        location.hash.startsWith("#reply")
          ? "invite"
          : location.hash === "#invite"
            ? loaded.v
              ? "invite"
              : "save"
            : null,
      );
      if (location.hash === "#compare" && loaded.v?.opened) setPanel("invite");
    }
    const sync = (e: StorageEvent) => {
      if (e.key === STORY_KEY || e.key === null) void hydrate();
      else if (e.key === "echo.first.friend." + sessionID.current) setAnswered(hasFriend(sessionID.current));
    };
    const fresh = () => {
      invalidated.current++;
      sessionID.current = "";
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
    field.onReveal(v);
  }, [field, v]);
  const here = story[Math.min(i, 3)]!;
  const info = v ? compare(v) : undefined;
  const dayTwo = !!(v && saved && opened && now - v.created >= RETURN_DELAY);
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
      if (opened && hasFriend(v.id)) step("ferry_compared");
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
        if (!field && i === 0) step("ferry_chose");
        if (!field && i === 3) {
          step("ferry_finished");
          if (location.hash === "#play" && await intact(next) && n === invalidated.current) {
            setEntering(true);
            transfer(next);
            step("walk_in");
            router.push(OPEN_VILLAGE_PATH);
          }
        }
      } else if (i === 4) {
        const ok = await intact(v);
        if (n !== invalidated.current) return;
        if (ok) {
          update({ ...v, opened: true });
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
    setPanel(panel === "save" ? "invite" : null);
  }
  const invite = () => {
    if (field) {
      setPanel(null);
      field.onInvite();
      return;
    }
    if (!saved) setError(null);
    setPanel(saved ? "invite" : "save");
    step("ferry_duel");
  };
  const missed = v?.forecasts.findIndex((f, j) => f.call !== v.choices[j + 1]) ?? -1;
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
    : marked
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
    setPanel(null);
    setV(newVoyage());
    setError(null);
    setSaved(false);
    setAnswered(false);
    tick(Date.now());
    history.replaceState(history.state, "", location.pathname + location.search);
  }

  return (
    <div className={s.page} data-view={opened ? "reveal" : i === 4 ? "sealed" : "scene"} lang={lang}>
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
          <a href={tr ? "/tr" : "/"} className={s.logo} aria-label="ECHO">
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
        <div className={s.stage}>
          {i < 4 ? (
            <section className={s.scene} key={i} data-story-scene={i}>
              <div aria-live="polite">
                <div className={s.time}>
                  <b>{here.time}</b>
                  <span />
                  {tr ? "Karar" : "Choice"} 0{i + 1} / 04
                </div>
                <h1>{here.title}</h1>
                {i > 0 && v && <p className={s.after}>{story[i - 1]!.result[v.choices[i - 1]!]}</p>}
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
                      ? "İlk kararından sonra ECHO sıradaki üçünü tahmin edecek."
                      : "Your first choice helps ECHO predict the next three."}
                  </>
                ) : (
                  <button onClick={() => setPanel("info")}>
                    <Mark name="lock" />
                    {tr ? "ECHO tahminini mühürledi" : "ECHO sealed a prediction"}{" "}
                    <code>{v?.forecasts[i - 1]?.hash.slice(0, 8)}</code>
                  </button>
                )}
              </div>
              {i === 0 && v && (
                <button className={s.link} data-self disabled={!!v.self || busy} onClick={() => setPanel("self")}>
                  {v.self
                    ? tr
                      ? "Kendi tahminlerin kilitli"
                      : "Your guesses are locked"
                    : tr
                      ? "Ben de kendimi tahmin etmek istiyorum"
                      : "Predict my own choices first"}
                </button>
              )}
            </section>
          ) : entering ? (
            <section className={s.unseal} role="status">
              <h1>{tr ? "Köye giriyorsun…" : "Entering the village…"}</h1>
              <p className={s.body}>{tr ? "Tahminlerini köyde Zarflarım’dan açabilirsin." : "Open My letters in the village to see your predictions."}</p>
            </section>
          ) : !opened ? (
            <section className={s.unseal}>
              <div className={s.time}>{tr ? "Yolculuğun sonu" : "End of the crossing"}</div>
              <h1>{tr ? "Üç mühürlü zarf." : "Three sealed letters."}</h1>
              <p className={s.body}>{story[3]!.result[v!.choices[3]!]}</p>
              <button className={s.primary} data-unseal onClick={() => void resolve()} disabled={busy}>
                {tr ? "Zarflarımı aç" : "Open my letters"} <Mark name="mail" />
              </button>
            </section>
          ) : v && info ? (
            <section className={s.score} data-reveal>
              <div className={s.time}>
                {tr ? "Son Vapur" : "The Last Ferry"} <span /> {tr ? "Sonuçlar" : "Results"}
              </div>
              <h1>
                {tr ? "ECHO seni" : "ECHO got"} <em>{tr ? "3’te " + info.hits : info.hits + " of 3"}</em>{" "}
                {tr ? "bildi." : "right."}
              </h1>
              <p className={s.after}>
                {v.self &&
                  (tr ? "Kendi tahminlerin " + info.self + "/3. " : "Your own guesses " + info.self + "/3. ")}
                {tr
                  ? "Üç an, bir hikâye. Her zarfı inceleyebilirsin."
                  : "Open a prediction to see what shaped it."}
              </p>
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
                      <small>{story[j + 1]!.options[info.actual[j]!]}</small>
                    </div>
                    <span data-hit={f.call === info.actual[j]}>
                      {f.call === info.actual[j] ? (tr ? "Bildi" : "Match") : tr ? "Yanıldı" : "Miss"}
                    </span>
                    <Mark />
                  </button>
                ))}
              </div>
              <div className={s.row} data-crossing-actions>
                {!field && (
                  <Link data-enter-village className={s.primary} href={OPEN_VILLAGE_PATH} prefetch={false} onClick={() => {
                    transfer(v);
                    step("walk_in");
                  }}>
                    {tr ? "Köye gir" : "Enter the village"} <Mark />
                  </Link>
                )}
                <button className={s.secondary} data-invite onClick={invite}>
                  <Mark name="group" />
                  {inviteText}
                </button>
                <button
                  data-reflect
                  className={field ? s.primary : s.link}
                  onClick={() => {
                    setRound(Math.max(0, missed));
                    setPanel("reflect");
                    if (field) field.onMeet();
                    else step("ferry_met");
                  }}
                >
                  {tr ? "Yankınla tanış" : "Meet your Echo"}
                  {field && <Mark />}
                </button>
              </div>
              {!field && (
                <div className={s.row}>
                  <a className={s.link} href={MEET_PATH}>
                    {tr ? "Yankınla 3B görüş" : "Meet face to face in 3D"}
                  </a>
                  <button className={s.link} data-return onClick={() => setPanel(saved ? "tomorrow" : "saveOnly")}>
                    {dayTwo
                      ? tr
                        ? "Yeni mektubun"
                        : "Your next letter"
                      : tr
                        ? "Yarınki mektup"
                        : "Tomorrow’s letter"}
                  </button>
                </div>
              )}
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
        {(!field || opened) && (
          <button onClick={() => setPanel("info")}>
            <Mark name="lock" />
            {saved ? (tr ? "7 günlük kayıt" : "Saved for 7 days") : tr ? "Bu sekmeye özel" : "Private to this tab"}
          </button>
        )}
        {!field && !opened && i === 0 && !v?.self && (
          <a data-try-echo href={MEET_PATH}>{tr ? "3B görüşme" : "Try in 3D"}</a>
        )}
        {v && !opened && (
          <button disabled={busy} onClick={invite} data-invite>
            <Mark name="group" />
            {inviteText}
          </button>
        )}
        {field && (
          <button className={s.exitTest} data-end-test onClick={field.onExit}>
            {opened ? "Finish playtest" : "End playtest"} <Mark />
          </button>
        )}
        {!field && (saved || i > 0 || v?.self) && (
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
          echo={info?.echo}
          self={info ? v.self : undefined}
          onClose={close}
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
          {error === "storage" && <p role="alert">{footerError}</p>}
          <button className={s.primary} data-save onClick={allow}>
            {tr ? "Bu cihazda sakla ve devam et" : "Save here and continue"}
            <Mark />
          </button>
          <button className={s.link} onClick={close}>
            {panel === "save" ? (tr ? "Davet etmeden oyna" : "Play without inviting a friend") : (tr ? "Vazgeç" : "Cancel")}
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
            {field
              ? "This round stays in memory. Review the optional feedback before sharing it."
              : tr
                ? "Kararların sunucuya veya köyüne gitmez. Yalnızca hangi adımların açıldığı isimsiz sayılır. Kaydetmezsen tur sekmeyi yenileyince kaybolur."
                : "Decisions stay out of the server and your village. Only anonymous step counts are sent. Reloading clears an unsaved round."}
          </p>
          <button className={s.primary} onClick={close}>
            {tr ? "Anladım" : "Got it"}
          </button>
        </Sheet>
      )}
      {panel === "reflect" && v && <Reflection v={v} lang={lang} start={round} close={close} invite={invite} />}
      {panel === "tomorrow" && v && <Tomorrow v={v} ready={dayTwo} close={close} update={update} lang={lang} />}
    </div>
  );
}

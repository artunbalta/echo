"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PlanetWorld } from "@/game/world/PlanetWorld";
import type { MomentsLayer } from "@/game/world/momentsLayer";
import type { PlayerLayer } from "@/game/world/playerLayer";
import type { ConsentState } from "@/game/world/measure";
import { selfPortrait } from "@/game/world/selfPortrait";
import { closePanel, openPanel } from "@/lib/panels";
import { useLang, type Lang } from "@/lib/lang";
import { anticipate, memories, prompts, reply, trace, tryWithout, type Practice } from "@/lib/knowable/encounter";
import { learnFrom, type Envelope } from "@/lib/knowable/envelopes";
import { momentWords, outcomeWords } from "@/lib/knowable/say";
import { ON } from "@/lib/knowable/calls";
import type { Sealed } from "@/lib/knowable/seal";
import type { Envelopes } from "./Envelopes";
import css from "./MeetYourEcho.module.css";

const close = () => closePanel("encounter");
const percent = (lang: Lang, p: number) => (lang === "tr" ? "%" + Math.round(100 * p) : Math.round(100 * p) + "%");
const pass = (lang: Lang) => (lang === "tr" ? "Yoluma devam ederim" : "Keep walking");

function explanation(row: Envelope, tr: boolean) {
  const { previous, earlier } = trace(row);
  switch (previous) {
    case "same":
      return tr
        ? `Bu olayla daha önce ${earlier} kez karşılaştığını biliyordum. O seçimlerinle birlikte diğer anları da hesaba kattım.`
        : `I had ${earlier} earlier encounter${earlier === 1 ? "" : "s"} like this one. I used those choices alongside the rest of your history.`;
    case "family":
      return tr
        ? `Bu olay yeniydi. Benzer ${earlier} durumda ne yaptığını hatırlıyordum. Burada da öyle davranacağını garanti edemem.`
        : `This was new. I had seen you in ${earlier} related situation${earlier === 1 ? "" : "s"}. You might see them very differently.`;
    case "other":
      return tr
        ? "Benzer bir anımız yoktu. Başka durumlarda bir şey yapmak için ne sıklıkla durduğuna baktım."
        : "We had no similar experience. I looked at how often you stopped to act in other situations.";
    case "none":
      return tr
        ? "O zaman henüz senden bir şey öğrenmemiştim. Genel bir tahminle başladım."
        : "I hadn’t learnt from any of your choices yet. I started with a general guess.";
  }
}

type Page = "hello" | "memory" | "why" | "warm" | "predict" | "result";
type Props = { memory?:import("@/lib/knowable/visit").Visit; visit?: {calls:number; correct:number}; world: PlanetWorld; env: Envelopes; consent: ConsentState };

export default function MeetYourEcho(props: Props) {
  // A revocation or an erasure while the portrait is open also drops any
  // transient predictions and explanations that used old history.
  return <Encounter key={props.consent + String(props.env.stopped)} {...props} />;
}

function Encounter({ world, env, consent, visit, memory }: Props) {
  const lang = useLang();
  const tr = lang === "tr";
  const choose = (turkish: string, english: string) => (tr ? turkish : english);
  const allowed = consent === "accepted" && !env.stopped;
  const history = memories(env.book, allowed);
  const count = history.length;
  const [page, setPage] = useState<Page>("hello");
  const [cursor, setCursor] = useState(0);
  const row = history[count - 1 - cursor];
  const [notes, setNotes] = useState<Practice[]>([]);
  const [guess, setGuess] = useState<Sealed | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<"portrait" | "eclipse" | "text">("portrait");
  const [changed, setChanged] = useState(false);
  const portrait = useRef<ReturnType<typeof selfPortrait>>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const script = useRef<HTMLDivElement>(null);
  const latest = useRef(0);
  const mode = !row && (page === "memory" || page === "why") ? "hello" : page;
  const title = choose("Yankınla tanış", "Meet your Echo");

  useLayoutEffect(() => {
    const el = dialog.current!;
    const canvas = world.handle.canvas;
    const frame = el.parentElement!;
    el.showModal();
    frame.dataset.echoPortrait = "";
    const ctx = world.context();
    const moments = ctx.layer<MomentsLayer>("moments");
    const player = ctx.layer<PlayerLayer>("player");
    moments?.pauseForPortrait(true);
    player?.setInputEnabled(false);
    try {
      portrait.current = selfPortrait(ctx, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch {
      // Even on a context or asset failure the private conversation works.
      portrait.current = null;
    }
    setView(!portrait.current ? "text" : portrait.current.distant ? "eclipse" : "portrait");
    const dismiss = world.showPortrait(portrait.current ?? { draw() {}, dispose() {} });
    const quiet = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        e.preventDefault();
        close();
      }
      // Let native Tab, button activation, and scrolling work. Never deliver
      // the same keypress to move/act/chat/lantern handlers under the dialog.
      e.stopPropagation();
    };
    const hide = () => {
      if (document.hidden) close();
    };
    window.addEventListener("keydown", quiet, true);
    window.addEventListener("blur", close);
    document.addEventListener("visibilitychange", hide);
    return () => {
      latest.current++;
      window.removeEventListener("keydown", quiet, true);
      window.removeEventListener("blur", close);
      document.removeEventListener("visibilitychange", hide);
      dismiss();
      moments?.pauseForPortrait(false);
      player?.setInputEnabled(true);
      portrait.current = null;
      delete frame.dataset.echoPortrait;
      el.close();
      if (canvas.isConnected) canvas.focus({ preventScroll: true });
    };
  }, [world]);

  useEffect(() => {
    portrait.current?.answer();
    script.current?.scrollTo(0, 0);
    script.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  }, [mode, cursor, guess]);

  const reset = () => {
    latest.current++;
    setPage("hello");
    setBusy(false);
    setError(false);
    setChanged(false);
    setNotes([]);
    setGuess(null);
  };

  const ask = async (past: Practice[]) => {
    const ticket = ++latest.current;
    setBusy(true);
    setError(false);
    try {
      const sealed = await anticipate(env.book, allowed, past, new Date().toISOString(),memory);
      if (latest.current !== ticket) return;
      setNotes(past);
      setGuess(sealed);
      setPage("predict");
    } catch {
      if (latest.current === ticket) setError(true);
    } finally {
      if (latest.current === ticket) setBusy(false);
    }
  };

  const rehearsal = () => {
    const i = mode === "result" ? notes.length - 1 : notes.length;
    const prompt = prompts[i]!;
    const answer = (assist: boolean) => {
      if (busy) return;
      const next = [...notes, reply(prompt, assist)];
      if (!guess) void ask(next);
      else {
        setNotes(next);
        setPage("result");
      }
    };
    const button = (assist: boolean) => (
      <button disabled={busy} data-response={assist ? "act" : "on"} onClick={() => answer(assist)}>
        {assist ? prompt[lang][1] : pass(lang)}
      </button>
    );
    if (mode !== "result" || !guess) {
      return (
        <>
          <p className={css.label}>
            {mode === "warm"
              ? choose("Prova · İlk soru", "Rehearsal · First question")
              : choose(
                  `Tahmin mühürlendi · ${i} / ${prompts.length - 1}`,
                  `Prediction sealed · ${i} / ${prompts.length - 1}`,
                )}
          </p>
          <h2 tabIndex={-1} className={css.prompt}>
            {prompt[lang][0]}
          </h2>
          <p>
            {mode === "warm"
              ? choose(
                  "Önce bir seçimini göreyim. Sonraki sahnede sen cevap vermeden tahminimi yazacağım.",
                  "Let me see one choice. In the next scene I’ll write my guess before you answer.",
                )
              : choose("Kararımı verdim. Şimdi sıra sende.", "My guess is in. Your turn.")}
          </p>
          <div className={css.options}>
            {button(true)}
            {button(false)}
          </div>
        </>
      );
    }
    const acted = notes[i]!.did;
    const hit = guess.call === acted;
    const confidence = percent(lang, guess.p);
    const describe = (v: string) => (v === ON ? pass(lang) : prompt[lang][1]);
    const done = notes.length >= prompts.length;
    return (
      <>
        <p className={css.label}>
          {choose("Prova", "Rehearsal")} · {i} / {prompts.length - 1}
        </p>
        <h2 tabIndex={-1}>
          {hit
            ? choose("Aynı şeyi düşündük.", "I thought so too.")
            : choose("Seni şaşırttım mı? Sen beni şaşırttın.", "You surprised me.")}
        </h2>
        <dl className={css.duet}>
          <dt>
            {choose("Tahminim", "My guess")} · {confidence}
          </dt>
          <dd>{describe(guess.call)}</dd>
          <dt>{choose("Seçimin", "Your choice")}</dt>
          <dd>{describe(acted)}</dd>
        </dl>
        <p>
          {choose("Bu turda kaç kez durduğuna", "I looked at how often you stopped in this rehearsal")}
          {memory ? choose(" ve varsa benzer köy seçimlerine baktım."," and checked your village memory for related choices.") : guess.looks.anywhere > i
            ? choose(
                " ve öğrenmeye açık köy anlarına baktım.",
                " and the opened village choices you kept for learning.",
              )
            : choose(" baktım. Şu an elimde sadece bu prova var.", ". So far, that’s all I have.")}
        </p>
        <div className={css.actions}>
          {!done && (
            <button data-next-scene disabled={busy} onClick={() => void ask(notes)}>
              {choose("Bir sahne daha", "Another scene")} →
            </button>
          )}
          {done && (
            <button data-end-rehearsal onClick={reset}>
              {choose("Sohbete dön", "Back to our conversation")}
            </button>
          )}
          {done && <button onClick={close}>{choose("Köye dön", "Return to the village")}</button>}
        </div>
      </>
    );
  };

  const recall = (e: Envelope) => {
    const event = momentWords(lang, e.kind, e.arm);
    const words = (value: string) => outcomeWords(lang, e.kind, value);
    const { match, passed, prior } = trace(e);
    const stamp = new Date(e.at).toLocaleDateString(tr ? "tr-TR" : "en-GB", { day: "numeric", month: "short" });
    const reason = mode === "why";
    const estimate = reason && tryWithout(env.book, allowed, e.ref);
    const move = (direction: number) => {
      setCursor((cursor + direction + count) % count);
      setChanged(false);
      setPage("memory");
    };
    return (
      <>
        <div className={css.line}>
          <p className={css.label}>
            {stamp} · {choose("Anı", "Memory")} {count - cursor} / {count}
          </p>
          {count > 1 && (
            <div className={css.turn}>
              <button aria-label={choose("Önceki anı", "Previous memory")} data-prev-memory onClick={() => move(1)}>
                ←
              </button>
              <button aria-label={choose("Sonraki anı", "Next memory")} onClick={() => move(-1)}>
                →
              </button>
            </div>
          )}
        </div>
        <h2 tabIndex={-1} className={css.prompt}>
          {event.name}
        </h2>
        {reason ? (
          <>
            <p>{explanation(e, tr)}</p>
            <dl className={css.duet}>
              <dt>{choose("Tahminim", "My guess")}</dt>
              <dd>{words(e.call)}</dd>
              <dt>{choose("Olasılık", "Probability")}</dt>
              <dd>{percent(lang, e.p)}</dd>
              {prior !== null && (
                <>
                  <dt>{choose("Geçmişin olmadan", "Without history")}</dt>
                  <dd>{percent(lang, prior)}</dd>
                </>
              )}
            </dl>
            {e.evidence?.pressure && (
              <p>
                {choose(
                  "O anda yetişmen gereken bir iş vardı. Kararının sebebini bilmiyorum.",
                  "You were on a deadline. I don’t know if it changed your mind.",
                )}
              </p>
            )}
            {estimate && (
              <details
                className={css.lab}
                onToggle={(e) => {
                  const panel = script.current;
                  if (e.currentTarget.open && panel) panel.scrollTo(0, panel.scrollHeight);
                }}
              >
                <summary>
                  {choose("Bu anı hesaba katınca ne değişiyor?", "How much does this memory change your guess?")}
                </summary>
                <p>
                  {choose(
                    "Aynı olay tekrarlansa bu sonuca vereceğim olasılık",
                    "If this happened again, my estimate for this outcome",
                  )}
                </p>
                <strong>{words(e.did!)}</strong>
                {[estimate.using, estimate.skipping].map((p, i) => (
                  <div
                    key={i}
                    data-counterfactual={i === 0 ? "using" : "skipping"}
                    aria-current={!!e.ignored === (i === 1)}
                  >
                    <span>{i === 0 ? choose("Anıyla", "With it") : choose("Anısız", "Without it")}</span>
                    <meter min={0} max={1} value={p} aria-hidden="true" />
                    <span>{percent(lang, p)}</span>
                  </div>
                ))}
                <p>
                  {choose(
                    "Sadece açtığın köy zarflarıyla yapılan bir prova. Mühürlü tahminin değişmez.",
                    "A rehearsal with just your opened village letters. The original prediction stays sealed.",
                  )}
                </p>
              </details>
            )}
          </>
        ) : (
          <>
            <p>
              {event.arm && event.arm + " · "}
              {match
                ? choose("Doğru tahmin ettim.", "I got this one right.")
                : choose("Bu sefer yanılmışım.", "I got this one wrong.")}
            </p>
            <dl className={css.duet}>
              <dt>{choose("Tahminim", "My guess")}</dt>
              <dd>{words(e.call)}</dd>
              <dt>{choose("Olan", "What happened")}</dt>
              <dd>{words(e.did!)}</dd>
            </dl>
            {passed && (
              <p>
                {choose(
                  "Bir eylem kaydedilmedi. O anı fark etmemiş de olabilirsin.",
                  "No action was recorded. You might have missed the moment.",
                )}
              </p>
            )}
          </>
        )}
        <div className={css.actions}>
          <button data-memory-why onClick={() => setPage(reason ? "memory" : "why")}>
            {reason
              ? choose("O anı göster", "Show that moment")
              : choose("Neden böyle düşündün?", "Why did you think that?")}
          </button>
          <button
            data-memory-learning={e.ignored ? "off" : "on"}
            onClick={() => {
              const use = Boolean(e.ignored);
              env.apply((b) => learnFrom(b, e.ref, use));
              setChanged(true);
            }}
          >
            {e.ignored
              ? choose("Bu andan öğren", "Learn from this")
              : choose("Bunu örnek alma", "Don’t learn from this")}
          </button>
        </div>
        {(e.ignored || changed) && (
          <p className={css.fine} role="status">
            {e.ignored
              ? choose(
                  "Buradaki sonraki tahminlerime katmayacağım. Geçmiş kaydı koruyorum.",
                  "I’ll leave this out of future guesses here. The original record stays.",
                )
              : choose("Burada bu andan tekrar öğreneceğim.", "I’ll learn from this moment again here.")}
          </p>
        )}
      </>
    );
  };

  const intro = () => {
    const wrong = history.reduce((last, e, i) => (!e.ignored && e.call !== e.did ? i : last), -1);
    return (
      <>
        <p className={css.label}>
          {count
            ? choose(`${count} açık zarf`, `${count} open ${count === 1 ? "letter" : "letters"}`)
            : choose("İki kişilik bir an", "A moment for two")}
        </p>
        <h2 tabIndex={-1}>
          {wrong >= 0
            ? choose("Bir yerde seni yanlış anladım.", "I got a guess wrong.")
            : view === "portrait"
              ? choose("Yüzümüz aynı. Ya kararlarımız?", "Same face. Same choices?")
              : choose("Aynı yoldayız. Ya kararlarımız?", "Same path. Same choices?")}
        </h2>
        <p>
          {memory&&wrong<0 ? choose("Bu cihazdaki köy hafızanı da kullanabilirim. Prova yanıtların burada kalır.","I can use your village memory on this device. Rehearsal answers stay out of that memory.") : wrong >= 0
            ? choose(
                "İstersen birlikte o ana dönelim. Bana nerede yanıldığımı gösterebilirsin.",
                "We could go back to that moment. You can tell me what to leave out next time.",
              )
            : count
              ? choose(
                  "Birlikte gördüğümüz anlardan birini sor. Ya da yeni bir sahnede kararını tahmin edeyim.",
                  "Ask me about a moment we shared. Or let me try to predict a new choice.",
                )
              : allowed
                ? choose(
                    "Henüz birlikte açtığımız bir zarf yok. Bana bir kararını göster. Bir sonrakini tahmin etmeyi deneyeyim.",
                    "We haven’t opened a letter together yet. Show me one choice. I’ll try to guess the next.",
                  )
                : choose(
                    "Geçmişine bakmadan da tanışabiliriz. Bana bir kararını göster. Bir sonrakini tahmin etmeyi deneyeyim.",
                    "We can meet without looking at your history. Show me one choice. I’ll try to guess the next.",
                  )}
        </p>
        <div className={css.actions}>
          {!!count && (
            <button
              data-recall
              onClick={() => {
                setCursor(wrong < 0 ? 0 : count - 1 - wrong);
                setPage("memory");
              }}
            >
              {wrong >= 0 ? choose("Hangi an?", "Which moment?") : choose("Bir anımızı anlat", "Tell me a memory")}
            </button>
          )}
          <button data-rehearse onClick={() => setPage("warm")}>
            {choose("Beni tahmin et", "Predict my choice")}
          </button>
          {visit && <button data-meet-notes onClick={() => openPanel("visit")}>
            {visit.calls ? choose("Köydeki tahminler", "Village replies") + " · " + visit.correct + "/" + visit.calls
              : choose("Benim yerime yanıtla", "Reply for me")}
          </button>}
          {allowed && env.ready > 0 && (
            <button data-meet-letters onClick={() => openPanel("guesses")}>
              {choose("Zarflarımı aç", "Open my letters")} ({env.ready})
            </button>
          )}
        </div>
        {/* the way on from the world is a game, never the old ferry's questions (C136) */}
        {!count && (
          <a href="/games" className={css.first}>
            {choose("Ya da bir oyun oyna", "Or play a game")}
          </a>
        )}
      </>
    );
  };

  return (
    <dialog
      ref={dialog}
      className={css.room}
      aria-label={title}
      data-encounter={mode}
      data-fallback={view === "text" || undefined}
      data-portrait={view}
      onCancel={close}
      onPointerMove={(e) => {
        if (e.pointerType === "mouse")
          portrait.current?.gaze((2 * e.clientX) / window.innerWidth - 1, 1 - (2 * e.clientY) / window.innerHeight);
      }}
    >
      <header>
        <span className={css.identity}>
          <svg viewBox="0 0 48 32" width="42" fill="none" stroke="currentColor" aria-hidden="true">
            <circle cx="16" cy="16" r="14" />
            <circle cx="32" cy="16" r="14" />
            <circle cx="16" cy="16" r="3" fill="currentColor" />
          </svg>
          {title}
        </span>
        <button data-encounter-close onClick={close}>
          <span>{choose("Köye dön", "Back to village")}</span> <span aria-hidden="true">×</span>
        </button>
      </header>
      <section ref={script} className={css.script}>
        <article key={mode + cursor}>
          {mode === "hello" ? intro() : row && (mode === "memory" || mode === "why") ? recall(row) : rehearsal()}
          {error && (
            <p role="alert">
              {choose(
                "Tahmin mühürlenemedi. Bu sahneyi yeniden dene.",
                "The prediction couldn’t be sealed. Please retry.",
              )}
            </p>
          )}
        </article>
      </section>
      <footer>
        {mode !== "hello" && (
          <button data-meet-back onClick={reset}>
            ← {choose("Başa dön", "Start over")}
          </button>
        )}
        <span>
          {mode === "memory" || mode === "why"
            ? choose("Açtığın köy zarflarından", "From your opened village letters")
            : choose("Prova yanıtları kaydedilmez", "Rehearsal answers aren’t saved")}
        </span>
      </footer>
    </dialog>
  );
}

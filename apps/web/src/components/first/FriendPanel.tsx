"use client";

import { MEET_PATH } from "@/lib/openVillage";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  clearFriend,
  comparison,
  FRIEND_DAYS,
  getInvite,
  letterProblem,
  readFragment,
  receiveFriend,
  replyId,
  savedReply,
} from "@/lib/first/friend";
import { drawScores, seatLabel, scoreLink, type PublicScore } from "@/lib/first/friendCard";
import { scenes, type Lang, type Picks } from "@/lib/first/story";
import { step } from "@/lib/steps";
import { FriendPredict } from "./FriendDuel";
import FerryInk from "./FerryInk";
import { Icon, problemText, ScoreLine, TransferLink } from "./FriendUI";
import s from "./Friend.module.css";

interface FriendProps {
  id: string;
  lang: Lang;
  created?: number;
  actual?: Picks;
  echo?: Picks;
  probabilities?: readonly number[];
  self?: Picks;
  onClose: () => void;
}

type Issue = { problem: ReturnType<typeof letterProblem>; hash?: string };

/** Render only in a saved first story. For an unknown /first#reply… pass id="" to offer recovery. */
export default function FriendPanel(props: FriendProps) {
  return <Letter key={props.id} {...props} />;
}

function removeReplyHash() {
  if (location.hash.startsWith("#reply"))
    history.replaceState(history.state, "", location.pathname + location.search);
}

function Letter({ id, lang, created, actual, echo, self, probabilities, onClose }: FriendProps) {
  const tr = lang === "tr",
    reveal = !!actual && !!echo;
  const dialog = useRef<HTMLDialogElement>(null);
  const version = useRef(0);
  // Keep the handoff inside the modal. The guest never sees a URL, the owner’s
  // open scores or the recovery controls. Like any shared device this relies on trust.
  const [pass, setPass] = useState<{ phase: "give" | "guest" | "return"; hash?: string } | null>(null);
  const [invite, setInvite] = useState("");
  const [pending, setPending] = useState(true);
  const [guesses, setGuesses] = useState<Picks | null>(null);
  const [sealed, setSealed] = useState(false);
  const [issue, setIssue] = useState<Issue | null>(null);
  const [paste, setPaste] = useState("");
  const [more, setMore] = useState(false);
  const [another, setAnother] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const close = () => {
    version.current++;
    removeReplyHash();
    onClose();
  };
  // Do not open or display a saved reply until all decisions are finished.
  const refresh = useCallback(
    async (hash = "", replace = false) => {
      const n = ++version.current;
      const active = () => n === version.current;
      setIssue(null);
      setPending(true);
      try {
        const incoming = hash || savedReply(id);
        let answered = false,
          picks = null;
        if (incoming) {
          picks = await receiveFriend(id, incoming, { reveal, replace });
          answered = true;
        }
        if (!active()) return;
        if (hash) removeReplyHash();
        const invitation = await getInvite(id, lang, active, created);
        if (!active()) return;
        setInvite(invitation);
        setSealed(answered);
        setGuesses(picks);
        setPaste("");
        setMore(false);
        setAnother(false);
        setConfirmClear(false);
        return true;
      } catch (error) {
        if (active()) setIssue({ problem: letterProblem(error), hash: hash || undefined });
      } finally {
        if (active()) setPending(false);
      }
    },
    [id, lang, created, reveal],
  );

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const load = () => void refresh(location.hash.startsWith("#reply") ? location.hash : "");
    const sync = (e: StorageEvent) => {
      if (e.key !== null && e.key !== "echo.first.friend." + id) return;
      // On wiping storage, don't immediately mint a replacement key from another tab.
      if (e.newValue === null) {
        version.current++;
        setSealed(false);
        setGuesses(null);
        setInvite("");
        setPending(false);
        setIssue({ problem: "lost" });
      } else void refresh();
    };
    load();
    window.addEventListener("hashchange", load);
    window.addEventListener("storage", sync);
    return () => {
      version.current++;
      window.removeEventListener("hashchange", load);
      window.removeEventListener("storage", sync);
      el.close();
    };
  }, [id, refresh]);

  const submit = () => {
    try {
      void refresh(readFragment(paste, "first", location.origin));
    } catch (error) {
      setIssue({ problem: letterProblem(error) });
    }
  };
  const showCompare = guesses && actual && echo;
  const pasteForm = (
    <form
      className={s.paste}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input
        required
        autoComplete="off"
        spellCheck={false}
        className={s.input}
        aria-label={tr ? "Yanıt bağlantısı" : "Reply link"}
        placeholder="…/first#reply…"
        maxLength={800}
        value={paste}
        data-reply-paste
        onChange={(e) => setPaste(e.target.value)}
      />
      <button type="submit" disabled={!paste.trim() || pending} className={s.primary}>
        {tr ? "Yanıtı al" : "Import reply"}
        <Icon />
      </button>
    </form>
  );
  const handoff = (phase: "give" | "guest" | "return", hash?: string) => {
    dialog.current?.scrollTo(0, 0);
    setPass({ phase, hash });
    setAnother(false);
    if (phase === "guest") step("duel_arrived");
  };
  const takeBack = async () => {
    setPass(null);
    if (pass?.hash && (await refresh(pass.hash)) && !reveal) onClose();
  };
  const inviteControls = (
    <>
      {invite && <TransferLink lang={lang} hash={invite} mode="invite" />}
      <div className={s.alternate}>
        {invite && (
          <button className={s.link} type="button" data-pass-phone onClick={() => handoff("give")}>
            {tr ? "Telefonu arkadaşıma ver" : "Pass my phone instead"}
          </button>
        )}
        <button
          type="button"
          className={s.link}
          data-reply-toggle
          aria-expanded={more}
          onClick={() => setMore(!more)}
        >
          {more ? (tr ? "Kapat" : "Close") : tr ? "Yanıt bağlantısını yapıştır" : "Paste a reply link"}{" "}
          <Icon name={more ? "close" : "arrow"} />
        </button>
      </div>
      {more && pasteForm}
    </>
  );

  return (
    <dialog
      aria-labelledby={pass?.phase === "guest" ? "predict-heading" : "friend-heading"}
      className={s.dialog}
      data-friend-panel
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        if (!pass) close();
      }}
    >
      <div className={s.inner}>
        <header className={s.header}>
          <span className={s.brand}>ECHO</span>
          <span className={s.section}>{tr ? "Son Vapur" : "The Last Ferry"}</span>
          {pass ? (
            pass.phase === "guest" && (
              <button
                type="button"
                className={s.link + " " + s.leave}
                data-pass-cancel
                onClick={() => handoff("return")}
              >
                {tr ? "Vazgeç" : "Cancel"}
              </button>
            )
          ) : (
            <button
              type="button"
              className={s.dismiss}
              aria-label={tr ? "Kapat" : "Close"}
              data-friend-close
              onClick={close}
            >
              <Icon name="close" />
            </button>
          )}
        </header>
        {pass?.phase === "guest" ? (
          <FriendPredict lang={lang} invite={invite} handBack={(hash) => handoff("return", hash)} />
        ) : pass ? (
          <section key={pass.phase} className={s.center} data-pass-curtain={pass.phase} aria-live="polite">
            {pass.phase === "give" ? (
              <>
                <p className={s.eyebrow}>{tr ? "Ekranın gizlendi" : "Your screen is hidden"}</p>
                <h2 className={s.title} id="friend-heading">
                  {tr ? "Cihazı arkadaşına ver." : "Pass it to your friend."}
                </h2>
                <p className={s.body}>
                  {tr
                    ? "Arkadaşın bu üç sahnede ne yapardı? Yerine geçip kararlarını tahmin et."
                    : "What would your friend do? Step into their shoes and predict three decisions."}
                </p>
                <button className={s.primary} type="button" data-pass-begin onClick={() => handoff("guest")}>
                  {tr ? "Tahmin etmeye başla" : "Start guessing"}
                  <Icon />
                </button>
                <button className={s.link} type="button" onClick={() => handoff("return")}>
                  {tr ? "Vazgeç" : "Cancel"}
                </button>
              </>
            ) : (
              <>
                <p className={s.eyebrow}>
                  {pass.hash
                    ? tr
                      ? "Tahminlerin mühürlendi"
                      : "Guesses sealed"
                    : tr
                      ? "Tahminler iptal edildi"
                      : "Guesses cancelled"}
                </p>
                <h2 className={s.title} id="friend-heading">
                  {tr ? "Cihazı geri ver." : "Hand it back."}
                </h2>
                <p className={s.body}>
                  {!pass.hash
                    ? tr
                      ? "Bu tahminler kaydedilmedi."
                      : "These guesses have been discarded."
                    : reveal
                      ? tr
                        ? "Şimdi oyuncu karşılaştırmayı açabilir."
                        : "The player can now open the comparison."
                      : tr
                        ? "Oyuncu turu bitirince tahminlerin açılacak."
                        : "Your guesses stay hidden until the player finishes."}
                </p>
                <button className={s.primary} type="button" data-pass-return onClick={() => void takeBack()}>
                  {tr ? "Cihazımı geri aldım" : "I have my device back"}
                  <Icon />
                </button>
              </>
            )}
          </section>
        ) : pending ? (
          <section className={s.center}>
            <h2 className={s.title} id="friend-heading">
              {tr ? "Mühür kontrol ediliyor…" : "Checking the seal…"}
            </h2>
          </section>
        ) : issue ? (
          <section className={s.center} data-friend-error={issue.problem}>
            <h2 className={s.title} id="friend-heading">
              {issue.problem === "occupied"
                ? tr
                  ? "İkinci bir mektup"
                  : "Another letter"
                : tr
                  ? "Bu mektup açılamadı."
                  : "This letter won’t open."}
            </h2>
            <p className={s.body} role="alert">
              {problemText(lang, issue.problem)}
            </p>
            {issue.problem === "occupied" && issue.hash ? (
              <div className={s.actions}>
                <button
                  type="button"
                  data-reply-replace
                  className={s.secondary}
                  onClick={() => void refresh(issue.hash, true)}
                >
                  {tr ? "Eskisini değiştir" : "Replace previous"}
                </button>
                <button
                  type="button"
                  className={s.primary}
                  onClick={() => {
                    removeReplyHash();
                    void refresh();
                  }}
                >
                  {tr ? "Eskisini tut" : "Keep previous"}
                </button>
              </div>
            ) : (
              <>
                {issue.hash && (issue.problem === "wrong" || issue.problem === "lost") && replyId(issue.hash) && (
                  <TransferLink mode="recover" hash={issue.hash} lang={lang} />
                )}
                {id && issue.problem === "invalid" && pasteForm}
                <div className={s.actions}>
                  {id && issue.hash && (
                    <button
                      type="button"
                      className={s.secondary}
                      data-invite-again
                      onClick={() => {
                        removeReplyHash();
                        void refresh();
                      }}
                    >
                      {tr ? "Kendi turuma dön" : "My invitation"}
                    </button>
                  )}
                  {id && !issue.hash && (issue.problem === "lost" || issue.problem === "invalid") && (
                    <button
                      className={s.secondary}
                      type="button"
                      onClick={() => {
                        if (!confirmClear) setConfirmClear(true);
                        else {
                          clearFriend(id);
                          void refresh();
                        }
                      }}
                    >
                      {confirmClear
                        ? tr
                          ? "Eski mektubu sil ve yenile"
                          : "Erase old letter and renew"
                        : tr
                          ? "Daveti yenile"
                          : "Renew invitation"}
                    </button>
                  )}
                  <button type="button" className={s.link} onClick={close}>
                    {tr ? "Kapat" : "Close"}
                  </button>
                </div>
              </>
            )}
          </section>
        ) : showCompare ? (
          <div className={s.scoreLayout}>
            <Result
              actual={actual}
              echo={echo}
              self={self}
              guesses={guesses}
              lang={lang}
              probabilities={probabilities}
              close={close}
            />
            <details className={s.nextFriend} onToggle={(e) => setAnother(e.currentTarget.open)}>
              <summary>{tr ? "Başka bir arkadaşınla dene" : "Try another friend"}</summary>
              <p className={s.note}>
                {tr
                  ? "Bu tur tek yanıt saklar. Yeni mektup geldiğinde hangisini tutacağını seçebilirsin."
                  : "There’s one reply per round. When a new letter arrives you can choose which one to keep."}
              </p>
              {another && inviteControls}
            </details>
          </div>
        ) : sealed ? (
          <section className={s.center} data-friend-waiting>
            <div className={s.scoreInk}>
              <FerryInk scene={4} />
            </div>
            <p className={s.eyebrow}>{tr ? "Yanıt geldi" : "Reply received"}</p>
            <h2 id="friend-heading" className={s.title}>
              {tr ? "Sıra sende." : "Now it’s your turn."}
            </h2>
            <p className={s.body}>
              {tr
                ? "Arkadaşının üç tahmini de mühürlü. Kendi kararlarını verdikten sonra mektubu açıp karşılaştırabilirsin."
                : "All three guesses are sealed. Finish your own decisions, then open the letter to compare."}
            </p>
            <button type="button" className={s.primary} data-friend-resume onClick={close}>
              {tr ? "Hikâyeye dön" : "Return to the story"}
              <Icon />
            </button>
          </section>
        ) : (
          <section className={s.center} data-friend-invite>
            <div className={s.scoreInk}>
              <FerryInk scene={4} />
            </div>
            <p className={s.eyebrow}>{tr ? "Arkadaşın ve Yankın" : "Your friend against Echo"}</p>
            <h2 id="friend-heading" className={s.title}>
              {tr ? "Seni kim daha iyi tanıyor?" : "Who knows you better?"}
            </h2>
            <p className={s.body}>
              {tr
                ? "Arkadaşın üç kararını tahmin etsin. Seçimlerin gizli kalacak. Sana gönderdiği yanıtı bu tarayıcıda aç."
                : "Send the invitation. Your friend gets three guesses and no hints. Open their reply in this browser to compare."}
            </p>
            {inviteControls}
            <p className={s.note}>
              {tr
                ? "Davet, elinde bağlantı olan herkese açık. Yanıt anahtarın bu tarayıcıda. Turun en fazla " +
                  FRIEND_DAYS +
                  " gün saklanır."
                : "Anyone with this invitation can reply. The key stays in this browser. Your round lasts up to " +
                  FRIEND_DAYS +
                  " days."}
            </p>
            <button type="button" className={s.secondary} data-try-echo onClick={close}>
              {reveal ? (tr ? "Sonuçlara dön" : "Back to results") : tr ? "Yankımı dene" : "Try my Echo"} <Icon />
            </button>
            {created && (
              <a className={s.link} href={MEET_PATH}>
                {tr ? "Yankınla 3B görüş" : "Meet face to face in 3D"}
              </a>
            )}
          </section>
        )}
      </div>
    </dialog>
  );
}

export type ScoreProps = {
  lang: Lang;
  actual: Picks;
  echo: Picks;
  self?: Picks;
  guesses: Picks;
  probabilities?: readonly number[];
  close: () => void;
  local?: boolean;
  study?: boolean;
};
const BEAT_MS = 4200;
export function Result({
  lang,
  actual,
  echo,
  self,
  guesses,
  probabilities,
  close,
  local = false,
  study = false,
}: ScoreProps) {
  const tr = lang === "tr";
  const { cards, winners } = comparison(actual, echo, guesses, self);
  const [card, setCard] = useState(false);
  const leading = cards[0].score >= cards[1].score ? guesses : echo;
  const split = guesses.map((pick, i) => pick !== echo[i]);
  const turning = split.findIndex((different, i) => different && actual[i] === leading[i]);
  const [index, select] = useState(turning >= 0 ? turning : 0);
  const [playing, play] = useState(false);
  const selected = useRef<HTMLElement>(null);
  const scenesForRound = scenes(lang).slice(1);
  const moment = scenesForRound[index];
  const p = probabilities?.[index];
  const choiceChance = p === undefined ? null : actual[index] === 0 ? p : 1 - p;
  const total = playing ? index + 1 : 3;
  const scores = cards.map(({ seat, hits }) => ({ seat, score: hits.slice(0, total).filter(Boolean).length }));
  const heading = tr
    ? { friend: "Arkadaşın kazandı.", echo: "Yankın kazandı.", self: "Sen kazandın." }
    : { friend: "Your friend wins.", echo: "Echo wins.", self: "You win." };
  const tie =
    winners.length === 3
      ? tr
        ? "Üçlü beraberlik."
        : "A three-way tie."
      : winners.includes("self")
        ? winners.includes("friend")
          ? tr
            ? "Arkadaşınla beraberesin."
            : "You and your friend tie."
          : tr
            ? "Yankınla beraberesin."
            : "You and Echo tie."
        : tr
          ? "Başa baş."
          : "It’s a tie.";
  const title = winners.length === 1 ? heading[winners[0]] : tie;
  useEffect(() => {
    const el = selected.current;
    el?.closest("[data-duel-scroll],dialog,main")?.scrollTo(0, 0);
    el?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  }, [card]);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (index < 2) select(index + 1);
      else play(false);
    }, BEAT_MS);
    const stop = () => {
      if (document.hidden) play(false);
    };
    document.addEventListener("visibilitychange", stop);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", stop);
    };
  }, [playing, index]);
  useEffect(() => {
    if (!local) step("ferry_compared");
  }, [local]);
  const winner = cards[0].hits[index]
    ? tr
      ? "Arkadaşın bildi."
      : "Your friend called it."
    : tr
      ? "Yankın bildi."
      : "Echo called it.";
  const outcome = split[index]
    ? winner
    : cards[0].hits[index]
      ? tr
        ? "İkisi de bildi."
        : "Both saw it coming."
      : tr
        ? "İkisi de yanıldı."
        : "They both missed it.";
  if (card)
    return (
      <div className={s.scoreLayout}>
        <Scorecard lang={lang} scores={scores} back={() => setCard(false)} />
      </div>
    );
  return (
    <section ref={selected} className={s.result} data-duel-result>
      <div className={s.resultTop}>
        <p className={s.eyebrow}>
          {playing
            ? (tr ? "Tekrar · " : "Replay · ") + (index + 1) + " / 3"
            : tr
              ? "Üç kararda doğru tahminler"
              : "Correct guesses in three decisions"}
        </p>
        <button
          type="button"
          data-duel-replay
          className={s.link}
          onClick={() => {
            if (!playing) select(0);
            play(!playing);
          }}
        >
          {playing ? (tr ? "Tekrarı bitir" : "End replay") : tr ? "Tekrar izle" : "Replay"}
        </button>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <h2 id="friend-heading" tabIndex={-1} className={s.title}>
          {playing ? moment.title : title}
        </h2>
        <ScoreLine scores={scores} lang={lang} total={total} />
      </div>
      <div className={s.moments} role="group" aria-label={tr ? "Karşılaştırılacak sahne" : "Moment to compare"}>
        {scenesForRound.map((scene, i) => (
          <button
            key={scene.key}
            type="button"
            data-result-row={i}
            aria-pressed={index === i}
            onClick={() => {
              select(i);
              play(false);
            }}
          >
            <time>{scene.time}</time>
            {scene.title}
            {index === i && playing && <span className={s.timer} style={{ animationDuration: BEAT_MS + "ms" }} />}
          </button>
        ))}
      </div>
      <div key={index} className={s.detail} data-duel-frame={index} aria-live="polite">
        <div className={s.recall}>
          <div className={s.recallInk}>
            <FerryInk scene={index + 1} />
          </div>
          <div>
            <p>{outcome}</p>
            <p>{moment.result[actual[index]]}</p>
          </div>
        </div>
        <dl>
          <div className={s.actual}>
            <dt>{tr ? "Kararın" : "You chose"}</dt>
            <dd>{moment.options[actual[index]]}</dd>
          </div>
          {cards.map(({ seat, picks, hits }) => (
            <div data-correct={hits[index]} key={seat}>
              <dt>{seat === "self" ? (tr ? "Tahminin" : "Your guess") : seatLabel(seat, lang)}</dt>
              <dd>{moment.options[picks[index]]}</dd>
              <svg
                role="img"
                aria-label={hits[index] ? (tr ? "Doğru" : "Correct") : tr ? "Yanlış" : "Missed"}
                width="18"
                height="18"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              >
                <path d={hits[index] ? "M4 10l4 4 8-9" : "m5 5 10 10m-10 0L15 5"} />
              </svg>
            </div>
          ))}
        </dl>
        {choiceChance !== null && (
          <p className={s.note} data-duel-chance>
            {tr
              ? "Sen seçmeden önce Yankının bu karara verdiği olasılık"
              : "Echo’s probability for your choice before you picked"}{" "}
            · {choiceChance.toLocaleString(tr ? "tr-TR" : "en-US", { style: "percent", maximumFractionDigits: 2 })}
          </p>
        )}
      </div>
      <div className={s.actions}>
        {!study && (
          <button
            className={s.primary}
            type="button"
            data-score-card
            onClick={() => {
              play(false);
              setCard(true);
            }}
          >
            <Icon name="share" />
            {tr ? "Puan kartını gör" : "Preview scorecard"}
          </button>
        )}
        <button className={s.link} type="button" onClick={close}>
          {tr ? "Hikâyeye dön" : "Back to story"}
          <Icon />
        </button>
      </div>
    </section>
  );
}

function Scorecard({ scores, lang, back }: { scores: PublicScore[]; lang: Lang; back: () => void }) {
  const tr = lang === "tr";
  const ref = useRef<HTMLCanvasElement>(null);
  const ink = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current?.closest("section");
    el?.closest("[data-duel-scroll],dialog,main")?.scrollTo(0, 0);
    el?.querySelector("h2")?.focus({ preventScroll: true });
  }, []);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState(false);
  const [href, setHref] = useState("");
  useEffect(() => {
    if (!ref.current) return;
    let active = true,
      url = "";
    const canvas = ref.current;
    const print = (picture?: HTMLImageElement) => {
      if (!active) return;
      try {
        drawScores(canvas, lang, scores, picture);
        canvas.toBlob((blob) => {
          if (!active) return;
          if (!blob) {
            setProblem(true);
            return;
          }
          url = URL.createObjectURL(blob);
          setHref(url);
          setFile(new File([blob], "echo.png", { type: "image/png" }));
        });
      } catch {
        // Some browsers block SVG in a downloadable canvas.
        if (picture) print();
        else setProblem(true);
      }
    };
    // Bake in one static plate, identical for every outcome. No remote request.
    const svg = ink.current?.querySelector("svg")?.cloneNode(true) as SVGSVGElement | undefined;
    if (svg) {
      svg.removeAttribute("style");
      svg.setAttribute("width", "1320");
      svg.setAttribute("height", "510");
      const picture = new Image();
      picture.onload = () => print(picture);
      picture.onerror = () => print();
      picture.src =
        "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    } else print();
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [lang, scores]);
  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: "ECHO" });
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError")) setProblem(true);
    }
  };
  return (
    <section className={s.preview} data-duel-preview>
      <span hidden ref={ink}>
        <FerryInk scene={4} />
      </span>
      <canvas
        data-score-preview
        ref={ref}
        aria-label={scores.map((x) => seatLabel(x.seat, lang, "other") + " " + x.score + "/3").join(", ")}
      />
      <div>
        <h2 id="friend-heading" tabIndex={-1} className={s.title}>
          {tr ? "Puan kartın" : "Your scorecard"}
        </h2>
        <p className={s.body}>
          {tr
            ? "Kart ve bağlantı yalnızca toplam puanları ve dili içerir. Tahminlerini hatırlayan bir arkadaş bazı kararlarını çıkarabilir."
            : "The card and link show only totals and language. Friends who remember their guesses may be able to infer some choices."}
        </p>
        <TransferLink mode="score" lang={lang} hash={scoreLink(scores, lang)} />
        <div className={s.actions}>
          {href && (
            <a data-download-card download="echo.png" href={href} className={s.secondary}>
              <Icon name="save" />
              {tr ? "Kartı indir" : "Save card"}
            </a>
          )}
          {file && navigator.canShare?.({ files: [file] }) && (
            <button className={s.secondary} type="button" onClick={() => void share()}>
              <Icon name="share" />
              {tr ? "Görseli paylaş" : "Share image"}
            </button>
          )}
        </div>
        {problem && (
          <p className={s.note} role="alert">
            {tr
              ? "Kart paylaşılamadı. Ekran görüntüsü alabilirsin."
              : "Couldn’t share the card. You can take a screenshot."}
          </p>
        )}
        <button type="button" className={s.link} onClick={back}>
          <Icon name="back" />
          {tr ? "Karşılaştırmaya dön" : "Back to comparison"}
        </button>
      </div>
    </section>
  );
}

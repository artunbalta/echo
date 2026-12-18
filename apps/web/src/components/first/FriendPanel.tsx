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
  type DuelSeat,
} from "@/lib/first/friend";
import { drawScores, seatLabel, type PublicScore } from "@/lib/first/friendCard";
import { scenes, type Lang, type Picks } from "@/lib/first/story";
import { step } from "@/lib/steps";
import { FriendPredict } from "./FriendDuel";
import { Icon, problemText, TransferLink } from "./FriendUI";
import s from "./Friend.module.css";

interface FriendProps {
  id: string;
  lang: Lang;
  created?: number;
  actual?: Picks;
  echo?: Picks;
  self?: Picks;
  onClose: () => void;
}

type Issue = { problem: ReturnType<typeof letterProblem>; hash?: string };

/** Render only in a saved first story. For an unknown /first#reply… pass id="" to offer recovery. */
export default function FriendPanel(props: FriendProps) {
  return <Letter key={props.id} {...props} />;
}

function removeReplyHash() {
  if (location.hash.startsWith("#reply")) history.replaceState(history.state, "", location.pathname + location.search);
}

function Letter({ id, lang, created, actual, echo, self, onClose }: FriendProps) {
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
    if (phase === "guest") step("duel_arrived");
  };
  const takeBack = async () => {
    setPass(null);
    if (pass?.hash && (await refresh(pass.hash)) && !reveal) onClose();
  };
  const inviteControls = (
    <>
      {invite && (
        <button className={s.secondary + " " + s.passHere} type="button" data-pass-phone onClick={() => handoff("give")}>
          {tr ? "Arkadaşım burada · Ekranı gizle" : "Friend here? Hide my screen"}
          <Icon />
        </button>
      )}
      {invite && <TransferLink lang={lang} hash={invite} mode="invite" />}
      <div className={s.manual}>
        <button type="button" className={s.link} data-reply-toggle aria-expanded={more} onClick={() => setMore(!more)}>
          {more ? (tr ? "Kapat" : "Close") : tr ? "Yanıt bağlantısını yapıştır" : "Paste a reply link"}{" "}
          <Icon name={more ? "close" : "arrow"} />
        </button>
        {more && pasteForm}
      </div>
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
              <button type="button" className={s.link + " " + s.leave} data-pass-cancel onClick={() => handoff("return")}>
                {tr ? "Vazgeç" : "Cancel"}
              </button>
            )
          ) : (
            <button type="button" className={s.dismiss} aria-label={tr ? "Kapat" : "Close"} data-friend-close onClick={close}>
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
                <button type="button" data-reply-replace className={s.secondary} onClick={() => void refresh(issue.hash, true)}>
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
            <Result actual={actual} echo={echo} self={self} guesses={guesses} lang={lang} close={close} />
            <details className={s.nextFriend}>
              <summary>{tr ? "Başka bir arkadaşınla dene" : "Try another friend"}</summary>
              <p className={s.note}>
                {tr
                  ? "Bu tur tek yanıt saklar. Yeni mektup geldiğinde hangisini tutacağını seçebilirsin."
                  : "There’s one reply per round. When a new letter arrives you can choose which one to keep."}
              </p>
              {inviteControls}
            </details>
          </div>
        ) : sealed ? (
          <section className={s.center} data-friend-waiting>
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
            <p className={s.eyebrow}>{tr ? "Arkadaşına meydan oku" : "Challenge a friend"}</p>
            <h2 id="friend-heading" className={s.title}>
              {tr ? "Seni kim daha iyi tanıyor?" : "Who knows you better?"}
            </h2>
            <p className={s.body}>
              {tr
                ? "Bir arkadaşına bu daveti gönder. Seçimlerini görmeden aynı üç sahnede seni tahmin edecek. Sana gönderdiği yanıtı bu tarayıcıda aç."
                : "Send a friend this invitation. They’ll predict your choices in three scenes without seeing what you picked. Open their reply in this browser."}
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
            <button type="button" className={s.primary} data-try-echo onClick={close}>
              {reveal ? (tr ? "Sonuçlara dön" : "Back to results") : tr ? "Yankımı dene" : "Try my Echo"} <Icon />
            </button>
            {created && <a className={s.link} href={MEET_PATH}>{tr ? "Yankınla 3B görüş" : "Meet face to face in 3D"}</a>}
          </section>
        )}
      </div>
    </dialog>
  );
}

type ScoreProps = { lang: Lang; actual: Picks; echo: Picks; self?: Picks; guesses: Picks; close: () => void };
function Result({ lang, actual, echo, self, guesses, close }: ScoreProps) {
  const tr = lang === "tr";
  const { cards, winners } = comparison(actual, echo, guesses, self);
  const [card, setCard] = useState(false);
  const titles: Record<DuelSeat, string> = tr
    ? { friend: "Arkadaşın önde.", echo: "Yankın önde.", self: "Kendini en iyi sen bildin." }
    : { friend: "Your friend takes it.", echo: "Your Echo takes it.", self: "You knew yourself best." };
  const title = winners.length === 1 ? titles[winners[0]] : tr ? "Berabere." : "A tie.";
  if (card)
    return <Scorecard lang={lang} scores={cards.map(({ seat, score }) => ({ seat, score }))} back={() => setCard(false)} />;
  return (
    <section aria-live="polite" className={s.result} data-duel-result>
      <p className={s.eyebrow}>{tr ? "Üç karar　·　Doğru tahminler" : "Three choices　·　Correct guesses"}</p>
      <h2 id="friend-heading" className={s.title}>
        {title}
      </h2>
      <div className={s.scores}>
        {cards.map(({ seat, score }) => (
          <div key={seat} data-score={seat} data-best={winners.includes(seat)}>
            <span>{seatLabel(seat, lang)}</span>
            <strong>
              {score}
              <small> / 3</small>
            </strong>
          </div>
        ))}
      </div>
      <div className={s.rounds}>
        {scenes(lang)
          .slice(1)
          .map((scene, i) => (
            <details key={scene.title} data-result-row={i}>
              <summary>
                <div className={s.storyName}>
                  <span>{scene.title}</span>
                  <strong>{scene.options[actual[i]]}</strong>
                </div>
                <div className={s.marks}>
                  {cards.map(({ seat, hits }) => (
                    <span key={seat} data-correct={hits[i]}>
                      <span>{seatLabel(seat, lang)}</span>
                      <svg
                        role="img"
                        aria-label={hits[i] ? (tr ? "Bildi" : "Correct") : tr ? "Bilemedi" : "Missed"}
                        width="18"
                        height="18"
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                      >
                        <path d={hits[i] ? "M4 10l4 4 8-9" : "m5 5 10 10m-10 0L15 5"} />
                      </svg>
                    </span>
                  ))}
                </div>
                <span className={s.plus} aria-hidden>
                  +
                </span>
              </summary>
              <div className={s.detail}>
                <p>{scene.body}</p>
                <dl>
                  {cards.map(({ seat, picks }) => (
                    <div key={seat}>
                      <dt>{seatLabel(seat, lang)}</dt>
                      <dd>{scene.options[picks[i]]}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </details>
          ))}
      </div>
      <p className={s.note}>
        {tr
          ? "Bu sonuç üç sahneye ait. Tahminleri görmek için bir sahneyi aç."
          : "Only three decisions went into this result. Open a scene to see each guess."}
      </p>
      <div className={s.actions}>
        <button className={s.primary} type="button" data-score-card onClick={() => setCard(true)}>
          <Icon name="share" />
          {tr ? "Puan kartını gör" : "Preview scorecard"}
        </button>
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
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState(false);
  const [href, setHref] = useState("");
  useEffect(() => {
    if (!ref.current) return;
    let active = true,
      url = "";
    drawScores(ref.current, lang, scores);
    ref.current.toBlob((blob) => {
      if (!active) return;
      if (!blob) {
        setProblem(true);
        return;
      }
      url = URL.createObjectURL(blob);
      setHref(url);
      setFile(new File([blob], "echo.png", { type: "image/png" }));
    });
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
    <section className={s.preview}>
      <canvas
        data-score-preview
        ref={ref}
        aria-label={scores.map((x) => seatLabel(x.seat, lang, "other") + " " + x.score + "/3").join(", ")}
      />
      <div>
        <h2 id="friend-heading" className={s.title}>
          {tr ? "Puan kartın" : "Your scorecard"}
        </h2>
        <p className={s.body}>
          {tr
            ? "Yalnızca puanlar yer alır. İsimler, kararlar ve davet bağlantısı gizli kalır."
            : "Just the scores. Names, individual choices and links stay private."}
        </p>
        <div className={s.actions}>
          {href && (
            <a data-download-card download="echo.png" href={href} className={s.primary}>
              <Icon name="save" />
              {tr ? "Kartı indir" : "Save card"}
            </a>
          )}
          {file && navigator.canShare?.({ files: [file] }) && (
            <button className={s.secondary} type="button" onClick={() => void share()}>
              <Icon name="share" />
              {tr ? "Paylaş" : "Share"}
            </button>
          )}
        </div>
        {problem && (
          <p className={s.note} role="alert">
            {tr ? "Kart paylaşılamadı. Ekran görüntüsü alabilirsin." : "Couldn’t share the card. You can take a screenshot."}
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

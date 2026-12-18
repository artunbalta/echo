"use client";

import { useEffect, useRef, useState } from "react";
import { step } from "@/lib/steps";
import { setLang, useLang } from "@/lib/lang";
import { scenes, type Pick, type Picks } from "@/lib/first/story";
import { checkInvite, letterProblem, readFragment, sealFriend } from "@/lib/first/friend";
import { Icon, problemText, TransferLink } from "./FriendUI";
import s from "./Friend.module.css";

type Invitation = Awaited<ReturnType<typeof checkInvite>>;

export default function FriendDuel() {
  const preference = useLang();
  const [invite, setInvite] = useState<Invitation | null>(null);
  const [pending, setPending] = useState(true);
  const [changed, setChanged] = useState(false);
  const [problem, setProblem] = useState<ReturnType<typeof letterProblem> | null>(null);
  const [pasted, setPasted] = useState("");
  const version = useRef(0);
  useEffect(() => {
    const load = async () => {
      const n = ++version.current;
      setPending(true);
      setInvite(null);
      setProblem(null);
      try {
        const result = await checkInvite(location.hash);
        if (n === version.current) {
          setInvite(result);
          step("duel_arrived");
        }
      } catch (e) {
        if (n === version.current) setProblem(letterProblem(e));
      } finally {
        if (n === version.current) setPending(false);
      }
    };
    void load();
    window.addEventListener("hashchange", load);
    return () => {
      version.current++;
      window.removeEventListener("hashchange", load);
    };
  }, []);
  let preferred = changed;
  if (invite && !changed) {
    try {
      preferred = !!localStorage.getItem("echo.lang");
    } catch {
      /* language from invitation */
    }
  }
  const lang = invite && !preferred ? invite.lang : preference;
  const tr = lang === "tr";
  const paste = async () => {
    try {
      const hash = readFragment(pasted, "duel", location.origin);
      await checkInvite(hash);
      window.location.replace("/duel" + hash);
    } catch (error) {
      setProblem(letterProblem(error));
    }
  };

  return (
    <main className={s.page} data-duel lang={lang}>
      <div className={s.inner}>
        <header className={s.header}>
          <a href="/" className={s.brand}>
            ECHO
          </a>
          <span className={s.section}>{tr ? "Son Vapur" : "The Last Ferry"}</span>
          <button
            type="button"
            className={s.lang}
            onClick={() => {
              setChanged(true);
              setLang(tr ? "en" : "tr");
            }}
          >
            {tr ? "English" : "Türkçe"}
          </button>
        </header>
        {invite ? (
          <FriendPredict key={invite.hash} lang={lang} invite={invite.hash} />
        ) : (
          <>
            <div className={s.center}>
              <h1 className={s.title}>
                {pending ? (tr ? "Davet açılıyor…" : "Opening the invitation…") : tr ? "Davetini aç" : "Open your invitation"}
              </h1>
              {!pending && (
                <>
                  <p className={s.body} role="alert">
                    {problem && (problem !== "invalid" || !!location.hash || !!pasted)
                      ? problemText(lang, problem)
                      : tr
                        ? "Üç kararını tahmin etmek için arkadaşının sana gönderdiği tam bağlantıyı yapıştır."
                        : "Paste the full link your friend sent to predict their three decisions."}
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void paste();
                    }}
                    className={s.paste}
                  >
                    <input
                      className={s.input}
                      data-invite-paste
                      aria-label={tr ? "Davet bağlantısı" : "Invitation link"}
                      placeholder="…/duel#invite…"
                      maxLength={800}
                      value={pasted}
                      onChange={(e) => setPasted(e.target.value)}
                      required
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <button className={s.primary} type="submit">
                      {tr ? "Aç" : "Open"}
                      <Icon />
                    </button>
                  </form>
                  <a href="/first" className={s.link}>
                    {tr ? "Kendi hikâyemi başlat" : "Start my own story"}
                  </a>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}

export function FriendPredict({
  invite,
  lang,
  handBack,
}: {
  invite: string;
  lang: "en" | "tr";
  handBack?: (hash: string) => void;
}) {
  const tr = lang === "tr";
  const story = scenes(lang).slice(1);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Pick[]>([]);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<ReturnType<typeof letterProblem> | null>(null);
  const [reply, setReply] = useState("");
  const focus = useRef<HTMLHeadingElement>(null);
  const lock = useRef(false);
  const scene = story[index];
  // The owner sees the same physical order in story positions 1, 2 and 3.
  const order: Picks[number][] = index % 2 === 0 ? [1, 0] : [0, 1];
  const review = !scene && !reply;
  const choose = (pick: Pick) => {
    if (!scene || lock.current) return;
    lock.current = true;
    const next = [...answers];
    next[index] = pick;
    setAnswers(next);
    setIndex(next.length === story.length ? story.length : index + 1);
  };
  const submit = async () => {
    if (sending || answers.length !== story.length) return;
    setSending(true);
    setProblem(null);
    try {
      const hash = await sealFriend(invite, answers as Picks);
      if (handBack) handBack(hash);
      else setReply(hash);
      step("duel_finished");
      setAnswers([]);
    } catch (e) {
      setProblem(letterProblem(e));
    } finally {
      setSending(false);
    }
  };
  useEffect(() => {
    lock.current = false;
    const title = focus.current;
    title?.focus({ preventScroll: true });
    title?.closest("main,dialog")?.scrollTo(0, 0);
  }, [index, reply]);
  useEffect(() => {
    if (!scene) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (e.key === "1" || e.key === "2") choose(order[e.key === "1" ? 0 : 1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <>
      <section
        className={s.center}
        key={reply ? "sealed" : index}
        data-duel-scene={scene ? index : review ? "review" : "sealed"}
      >
        {scene ? (
          <>
            <p className={s.eyebrow}>
              {scene.time}　{tr ? "Tahmin" : "Prediction"} 0{index + 1} / 03
            </p>
            <h1 ref={focus} id="predict-heading" tabIndex={-1} className={s.title}>
              {scene.title}
            </h1>
            <p className={s.body}>{scene.body}</p>
            <h2 className={s.ask}>{tr ? "Sence arkadaşın hangisini seçer?" : "Which would your friend choose?"}</h2>
            <div className={s.options}>
              {order.map((i, pos) => (
                <button
                  type="button"
                  key={scene.options[i]}
                  aria-pressed={answers[index] === i}
                  className={s.option}
                  data-predict={i}
                  onClick={() => choose(i as Pick)}
                >
                  <span>{pos + 1}</span>
                  {scene.options[i]}
                  <Icon />
                </button>
              ))}
            </div>
            <div className={s.footer}>
              {index > 0 && (
                <button type="button" className={s.link} onClick={() => setIndex(index - 1)}>
                  <Icon name="back" />
                  {tr ? "Geri" : "Back"}
                </button>
              )}
              <p className={s.note}>
                {tr
                  ? "Üçüncü tahminden sonra hepsini gözden geçirebilirsin."
                  : "You can review all three guesses before sealing."}
              </p>
            </div>
          </>
        ) : review ? (
          <>
            <p className={s.eyebrow}>{tr ? "Son Vapur　·　Üç tahmin" : "The Last Ferry　·　Three guesses"}</p>
            <h1 ref={focus} id="predict-heading" tabIndex={-1} className={s.title}>
              {tr ? "Son kararın mı?" : "Ready to seal?"}
            </h1>
            <p className={s.body}>
              {handBack
                ? tr
                  ? "Değiştireceğin tahmine dokun. Mühürlediğinde seçimlerin gizlenecek. Sonra cihazı geri ver."
                  : "Tap a guess to change it. Sealing hides your guesses so you can hand the device back."
                : tr
                  ? "Değiştirmek istediğin tahmine dokun. Mühürlediğinde yalnızca arkadaşının tarayıcısında açılabilen bir bağlantı alacaksın."
                  : "Tap any guess to change it. Sealing creates a reply link for your friend to open in the original browser."}
            </p>
            <div className={s.review}>
              {story.map((moment, i) => (
                <button key={moment.time} type="button" data-duel-edit={i} onClick={() => setIndex(i)} disabled={sending}>
                  <time>{moment.time}</time>
                  <span>
                    <strong>{moment.title}</strong>
                    {moment.options[answers[i]]}
                  </span>
                  <Icon />
                </button>
              ))}
            </div>
            {problem && (
              <p className={s.note} role="alert">
                {problemText(lang, problem)}
              </p>
            )}
            <button type="button" data-seal-letter className={s.primary} onClick={() => void submit()} disabled={sending}>
              {sending ? (tr ? "Mühürleniyor…" : "Sealing…") : tr ? "Mektubu mühürle" : "Seal my letter"}
              <Icon />
            </button>
          </>
        ) : (
          <>
            <p className={s.eyebrow}>{tr ? "Üç tahmin mühürlendi" : "Three guesses sealed"}</p>
            <h1 ref={focus} id="predict-heading" tabIndex={-1} className={s.title}>
              {tr ? "Şimdi geri gönder." : "Send it back."}
            </h1>
            <p className={s.body}>
              {tr
                ? "Yanıt bağlantını seni davet eden arkadaşına gönder. Turunu bitirdiğinde tahminlerini kendi yankısıyla karşılaştırıp sana puan kartını gönderebilir."
                : "Send this reply link to the friend who invited you. When they finish, they can compare your guesses with their Echo and share the scorecard with you."}
            </p>
            <TransferLink lang={lang} hash={reply} mode="reply" />
            <p className={s.note}>
              {tr
                ? "Göndermeden sayfayı kapatırsan tahminlerini yeniden yapman gerekir."
                : "Copy your link before leaving. Your guesses won’t be saved here."}
            </p>
            <a href="/first" className={s.link}>
              {tr ? "Şimdi ben oynayayım" : "Play my own story"}
              <Icon />
            </a>
          </>
        )}
      </section>
    </>
  );
}

"use client";

import LinkCode from "./LinkCode";
import { useState } from "react";
import { seatLabel, type PublicScore } from "@/lib/first/friendCard";
import type { Lang } from "@/lib/lang";
import { tagged } from "@/lib/ref";
import { letterProblem } from "@/lib/first/friend";
import s from "./Friend.module.css";

export function Icon({
  name = "arrow",
}: {
  name?: "arrow" | "copy" | "share" | "done" | "close" | "save" | "back";
}) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {name === "copy" ? (
        <>
          <rect x={8} y={8} width={12} height={13} rx={2} />
          <path d="M4 16V5a2 2 0 0 1 2-2h9" />
        </>
      ) : (
        <path
          d={
            {
              share: "M12 15V3m-4.5 4.5L12 3l4.5 4.5M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8",
              done: "m4 12 5 5L20 6",
              close: "M6 6l12 12M18 6 6 18",
              save: "M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4",
              back: "M20 12H4m7-7-7 7 7 7",
              arrow: "M4 12h16m-7-7 7 7-7 7",
            }[name]
          }
        />
      )}
    </svg>
  );
}

export function problemText(lang: Lang, problem: ReturnType<typeof letterProblem>) {
  const tr = lang === "tr";
  return {
    expired: tr
      ? "Bu bağlantının süresi dolmuş. Yeni bir davet gerekiyor."
      : "This link has expired. Please use a fresh invitation.",
    invalid: tr
      ? "Mühür okunamadı. Bağlantının tamamını kopyaladığından emin ol."
      : "We couldn’t read the seal. Make sure you copied the entire link.",
    lost: tr
      ? "Davetin anahtarı bu tarayıcıda yok. Yanıtı daveti oluşturduğun tarayıcıda aç."
      : "This browser doesn’t have the invitation key. Open the reply in the browser that made the invitation.",
    wrong: tr
      ? "Bu yanıt başka bir tura ait. Daveti gönderdiğin tarayıcıda o turu aç."
      : "This reply belongs to another round. Open it in the original browser and round.",
    storage: tr
      ? "Tarayıcı kayda izin vermiyor. Yerel depolamayı açıp tekrar dene."
      : "Storage is unavailable. Enable local storage and try again.",
    crypto: tr
      ? "Şifreleme için güncel bir tarayıcıda güvenli bir bağlantı (HTTPS) kullan."
      : "Use a current browser and a secure connection (HTTPS) to seal this letter.",
    occupied: tr
      ? "Bu turda bir mektup var. Yeni mektubu açarsan eskisi bu tarayıcıdan silinecek."
      : "This round already has a letter. Opening the new one will replace it in this browser.",
  }[problem];
}

/** No clipboard reads. The recipient can always select the full link by hand. */
export function TransferLink({
  lang,
  hash,
  mode,
}: {
  lang: Lang;
  hash: string;
  mode: "invite" | "reply" | "recover" | "score";
}) {
  const tr = lang === "tr";
  const invite = mode === "invite";
  const score = mode === "score";
  const [visible, setVisible] = useState(false);
  const [notice, setNotice] = useState<"copied" | "select" | null>(null);
  const url = invite || score ? tagged(window.location.origin + "/duel" + hash, "friend") : window.location.origin + "/echo/first" + hash;
  const text = score
    ? tr
      ? "Üç kararımı kim daha iyi tahmin etti? İşte sonuç."
      : "Who guessed more of my three choices? Here’s the score."
    : invite
      ? tr
        ? "Beni yankımdan daha iyi tanıyor musun? Üç kararımı tahmin et."
        : "Do you know me better than my Echo? Predict three of my decisions."
      : tr
        ? "Tahminlerim mühürlü. Davetini gönderdiğin tarayıcıda aç."
        : "My guesses are sealed. Open this in the browser you invited me from.";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setNotice("copied");
    } catch {
      setVisible(true);
      setNotice("select");
    }
  };
  const send = async () => {
    try {
      await navigator.share({ title: "ECHO", text, url });
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError")) setVisible(true);
    }
  };
  const label = score
    ? tr
      ? "Linki kopyala"
      : "Copy score link"
    : invite
      ? tr
        ? "Daveti kopyala"
        : "Copy invitation"
      : tr
        ? "Yanıtı kopyala"
        : "Copy reply";
  return (
    <div className={s.transfer} data-transfer={mode}>
      <div className={s.actions}>
        <button type="button" className={s.primary} data-letter-copy onClick={() => void copy()}>
          <Icon name={notice === "copied" ? "done" : "copy"} />
          {notice === "copied" ? (tr ? "Kopyalandı" : "Copied") : label}
        </button>
        {typeof navigator.share === "function" && mode !== "recover" && (
          <button type="button" className={s.secondary} data-letter-share onClick={() => void send()}>
            <Icon name="share" />
            {tr ? "Paylaş" : "Share"}
          </button>
        )}
        <button
          type="button"
          className={s.link}
          data-letter-toggle
          aria-expanded={visible}
          onClick={() => setVisible(!visible)}
        >
          {visible ? (tr ? "Bağlantıyı gizle" : "Hide link") : tr ? "Bağlantıyı göster" : "Show link"}
        </button>
      </div>
      {visible && (
        <input
          className={s.input}
          data-letter-url
          readOnly
          aria-label={label}
          value={url}
          onFocus={(e) => e.target.select()}
          onClick={(e) => e.currentTarget.select()}
          spellCheck={false}
          autoComplete="off"
        />
      )}
      <span role="status" className={s.note}>
        {notice === "copied"
          ? score
            ? tr
              ? "Yalnızca skor bağlantısı kopyalandı."
              : "Copied the score-only link."
            : mode === "recover"
              ? tr
                ? "Şimdi ilk tarayıcında aç."
                : "Now open it in the original browser."
              : tr
                ? "Mesaja yapıştırıp arkadaşına gönder."
                : "Paste it into a message to your friend."
          : notice === "select"
            ? tr
              ? "Bağlantıyı seçip kopyala."
              : "Select the link to copy it."
            : null}
      </span>
      <LinkCode url={url} tr={tr} />
    </div>
  );
}

export function ScoreLine({
  scores,
  lang,
  shared = false,
  total = 3,
}: {
  scores: PublicScore[];
  lang: Lang;
  shared?: boolean;
  total?: number;
}) {
  const high = Math.max(...scores.map(({ score }) => score));
  return (
    <div className={s.scores} data-seats={scores.length}>
      {scores.map(({ seat, score }) => {
        const label = shared
          ? (lang === "tr"
              ? { friend: "Arkadaş", echo: "Echo", self: "Oyuncu" }
              : { friend: "Friend", echo: "Echo", self: "Player" })[seat]
          : seatLabel(seat, lang);
        return (
          <div key={seat} data-score={seat} data-best={score === high}>
            <span>{label}</span>
            <strong>
              {score}
              <small> / {total}</small>
            </strong>
          </div>
        );
      })}
    </div>
  );
}

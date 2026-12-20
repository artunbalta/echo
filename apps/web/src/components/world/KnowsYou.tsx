"use client";

/**
 * The one step the world points at, on the way the landing draws: play, it knows you a little, connect your agent, keep
 * playing. After about thirty seconds of them, as the corner counts them, once: it knows you a little, connect your
 * agent. Once more when the corner stops saying it is getting used to them (five minutes): it knows you better now.
 *
 * It sits in the corner's own row, so it is hidden whenever the corner is (a panel open, the question not yet answered,
 * the echo playing) and never lies over the play; and it waits while another card is up (KnowsYou.module.css). Each can be put away, and stays away in this browser. The command
 * is the published one anybody runs; the other agents are one press away, in another tab, so the world stays open.
 */
import { useEffect, useRef, useState } from "react";
import type { LiveReport } from "@echo/brain";

import v from "@/components/live/live.module.css";
import { sayIn, type Lang } from "@/lib/say";
import s from "./KnowsYou.module.css";

/** The last step put away in this browser: 1 or 2. */
export const KNOWS_KEY = "forenod.knows";
/** Seconds of them, as the corner counts them (`Kept.seconds`), at which each step comes. */
export const KNOWS_AT = [30, 300] as const;
export const INSTALL = "npm i -g forenod && forenod init";

/** Which step to show now: none (0) before thirty seconds, and none that has been put away. */
export function knowsStep(seconds: number, away: number): 0 | 1 | 2 {
  const at = seconds >= KNOWS_AT[1] ? 2 : seconds >= KNOWS_AT[0] ? 1 : 0;
  return at > away ? at : 0;
}

export default function KnowsYou({ report, lang }: { report: LiveReport | null; lang: Lang }) {
  const t = sayIn(lang);
  // nothing until this browser has been read: never a flash of a card that was put away
  const [away, setAway] = useState(2);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    try {
      setAway(Number(localStorage.getItem(KNOWS_KEY)) || 0);
    } catch {
      setAway(0);
    }
    return () => clearTimeout(timer.current);
  }, []);
  const step = knowsStep(report?.seconds ?? 0, away);
  if (!step) return null;
  const put = () => {
    setAway(step);
    try {
      localStorage.setItem(KNOWS_KEY, String(step));
    } catch {
      // for this page only
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(INSTALL);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1600);
    } catch {
      // the words are there to be selected by hand
    }
  };
  return (
    <div className={`${v.live} ${s.row}`} data-dark>
      <aside className={`${s.card} hud-in`} data-knows-you={step} aria-label={t("Your agent", "Ajanın")}>
        <p className={s.says}>
          <b>{step === 1 ? t("It knows you a little.", "Seni biraz tanıyor.") : t("It knows you better now.", "Artık seni daha iyi tanıyor.")}</b>{" "}
          {t("Connect your agent.", "Ajanını bağla.")}
        </p>
        <div className={s.line}>
          <code>{INSTALL}</code>
          <button type="button" onClick={copy} onMouseDown={(e) => e.preventDefault()}>
            {copied ? t("Copied", "Kopyalandı") : t("Copy", "Kopyala")}
          </button>
        </div>
        <a className={s.more} href="/connect" target="_blank" rel="noopener">
          Codex, Cursor, Claude →
        </a>
        <button type="button" className={s.away} onClick={put} onMouseDown={(e) => e.preventDefault()} aria-label={t("Put away", "Kaldır")} title={t("Put away", "Kaldır")}>
          ×
        </button>
      </aside>
    </div>
  );
}

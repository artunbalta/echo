"use client";

/**
 * The one step the world points at, on the way the landing draws: play, it starts learning you, connect your agent, keep
 * playing. After about thirty seconds of them, as the corner counts them, once: it is learning you, connect your agent.
 * Once more after five minutes, but only when the corner may say more (`components/live/reading.ts`): that it is less
 * surprised by them than by people in general, or what it knows of them by the rule. Never by the clock alone: a card
 * that claimed more at five minutes could stand beside a corner saying it guesses them no better than anybody.
 *
 * It sits in the corner's own row, so it is hidden whenever the corner is (a panel open, the question not yet answered,
 * the echo playing) and never lies over the play; and it waits while another card is up (KnowsYou.module.css). Each can be put away, and stays away in this browser. The command
 * is the published one anybody runs; the other agents are one press away, in another tab, so the world stays open.
 */
import { useEffect, useRef, useState } from "react";
import type { LiveReport } from "@echo/brain";

import v from "@/components/live/live.module.css";
import { read, say, whole, type Reading, type Stage } from "@/components/live/reading";
import { sayIn, type Lang } from "@/lib/say";
import s from "./KnowsYou.module.css";

/** The last step put away in this browser: 1 or 2. */
export const KNOWS_KEY = "forenod.knows";
/** Seconds of them, as the corner counts them (`Kept.seconds`), at which each step may come. */
export const KNOWS_AT = [30, 300] as const;
export const INSTALL = "npm i -g forenod && forenod init";

/**
 * Which step to show now: none (0) before thirty seconds, and none that has been put away. The second needs five
 * minutes and a reading that says more than "getting used to you" or "no better than for anybody".
 */
export function knowsStep(seconds: number, away: number, stage: Stage = "off"): 0 | 1 | 2 {
  const more = stage === "better" || stage === "knows";
  const at = seconds >= KNOWS_AT[1] && more ? 2 : seconds >= KNOWS_AT[0] ? 1 : 0;
  return at > away ? at : 0;
}

/** What the card says first: only what the corner would say too. */
export function knowsLine(step: 1 | 2, r: Reading, lang: Lang): string {
  const t = sayIn(lang);
  if (step === 1) return t("It is learning you.", "Seni öğreniyor.");
  if (r.stage === "knows") return `${say(r, lang).head}.`;
  return t(
    `It is ${whole(r.share, lang)} less surprised by you than by people in general.`,
    `Sana, genel olarak insanlara göre ${whole(r.share, lang)} daha az şaşırıyor.`,
  );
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
  const reading = read(report);
  const step = knowsStep(report?.seconds ?? 0, away, reading.stage);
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
          <b>{knowsLine(step, reading, lang)}</b>{" "}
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

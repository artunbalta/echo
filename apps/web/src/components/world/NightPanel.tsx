"use client";

/**
 * A night in the world (DECISIONS C131): into the night's room with the ticket the door handed this page, the
 * time left at the top of the screen by the room's clock, "five minutes left", the line said aloud, and at the
 * end the night's own page again. Nothing else: no code to share, no echo, no keeping.
 *
 * To the host only: what guests told them, by number.
 */
import { useEffect, useRef, useState } from "react";

import { t, useLang } from "@/lib/i18n";
import { joinNight, leaveRoom, sayInRoom, useNightView, useRoomView } from "@/lib/villageRoom";

export interface NightProp {
  ticket: string;
  /** The guest's key, for the way back to their page; "host" for the host. */
  key: string;
  code: string;
  n: number;
  start: number;
  end: number;
}

/** Where a guest goes when the night is over for them. */
export const nightHome = (night: NightProp): string => (night.key === "host" ? "/night/host" : night.key ? `/night/${night.key}` : "/");

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export default function NightPanel({ cell, night }: { cell: string; night: NightProp }) {
  const lang = useLang();
  const room = useRoomView();
  const nv = useNightView();
  const [now, setNow] = useState(() => Date.now());
  const [saying, setSaying] = useState(false);
  const [line, setLine] = useState("");
  const sayRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void joinNight(cell, night.code, night.ticket);
    return () => leaveRoom();
  }, [cell, night.code, night.ticket]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  // Over for this page: its own page again, where the night's question is.
  const over = nv?.ended ?? (room.error === "night_over" || room.error === "night_removed" ? room.error : null);
  useEffect(() => {
    if (!over) return;
    const id = setTimeout(() => window.location.assign(nightHome(night)), 1500);
    return () => clearTimeout(id);
  }, [over, night]);

  // Enter to speak, as in any room.
  useEffect(() => {
    if (room.status !== "in") {
      setSaying(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || saying || e.defaultPrevented) return;
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable)) return;
      e.preventDefault();
      setSaying(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [room.status, saying]);
  useEffect(() => {
    if (saying) sayRef.current?.focus();
  }, [saying]);

  const serverNow = now + (nv?.offset ?? 0);
  const start = nv?.start || night.start;
  const end = nv?.end || night.end;
  const left = end - serverNow;
  const warned = (nv?.warned || (left > 0 && left <= 5 * 60_000)) && left > 0;
  const startsAt = new Date(start).toLocaleTimeString(lang === "tr" ? "tr-TR" : "en-GB", { hour: "2-digit", minute: "2-digit" });
  const status = nv?.replaced || room.error === "night_replaced" ? t(lang, "night.replaced") : room.status === "lost" ? t(lang, "night.lost") : null;

  return (
    <>
      <div data-night-clock={Math.max(0, Math.ceil(left / 1000))} className="pointer-events-none absolute left-1/2 top-3 z-[30] -translate-x-1/2 max-sm:top-[3.6rem]">
        <p className="hud-pop px-3 py-1 text-[13px] tabular-nums text-parchment">{serverNow < start ? t(lang, "night.starts", { time: startsAt }) : clock(left)}</p>
      </div>
      {warned || over || status ? (
        <p data-night-note className="hud-pop pointer-events-none absolute left-1/2 top-14 z-[30] -translate-x-1/2 px-4 py-1.5 text-[13px] text-parchment max-sm:top-[6rem]">
          {over ? t(lang, "night.over") : status ?? t(lang, "night.warn")}
        </p>
      ) : null}
      {night.key === "host" && nv?.told.length ? (
        <ul data-night-told className="hud-pop absolute right-4 top-[4.5rem] z-[30] px-3 py-2 text-[12px] text-parchment max-sm:top-[8rem]">
          {nv.told.slice(-6).map((m) => (
            <li key={`${m.from}-${m.about}-${m.at}`}>{t(lang, "night.toldHost", { from: m.from, about: m.about })}</li>
          ))}
        </ul>
      ) : null}
      {saying ? (
        <div className="absolute bottom-16 left-1/2 z-[46] w-[min(520px,92vw)] -translate-x-1/2 max-sm:bottom-28">
          <input
            ref={sayRef}
            data-night-say
            value={line}
            maxLength={240}
            placeholder={t(lang, "room.say")}
            onChange={(e) => setLine(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.stopPropagation();
                if (line.trim()) sayInRoom(line);
                setLine("");
                setSaying(false);
                sayRef.current?.blur();
              } else if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                setLine("");
                setSaying(false);
                sayRef.current?.blur();
              }
            }}
            onBlur={() => setSaying(false)}
            className="hud-pop w-full px-3 py-2.5 text-sm text-parchment placeholder:text-parchment/35 focus:outline-none"
          />
        </div>
      ) : null}
    </>
  );
}

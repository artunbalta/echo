"use client";

/**
 * In the village, for one of the ten (C127): how long they have played, and the way back to the table. It stands where
 * "let it play" stands for everybody else, since nobody's echo has a part in these two days. Where their minutes would not
 * count it says so while they play, and not at the table afterwards (`minutesNow`).
 */
import { useState, useSyncExternalStore } from "react";
import type { LiveReport } from "@echo/brain";

import { brain } from "@/lib/brain/client";
import { sayIn, type Lang } from "@/lib/say";
import { ASKED_MINUTES, VILLAGES, minutesNow, type Seat } from "@/lib/ten/seat";

const clock = (ticks: number) => `${Math.floor(ticks / 600)}:${String(Math.floor((ticks % 600) / 10)).padStart(2, "0")}`;
/** The worker writes down what it has before the page goes, ms. */
const WRITES_MS = 1500;
const LOOK = "inline-flex min-h-[40px] items-center gap-2 border px-3.5 text-[13px] font-medium tabular-nums tracking-tight";
const LOUD = "border-white bg-white text-black", STILL = "whitespace-nowrap border-white/25 bg-[#0c0c0c] text-white hover:border-white";

export default function Sitting({ seat, report, lang }: { seat: Seat; report: LiveReport | null; lang: Lang }) {
  const t = sayIn(lang), ticks = report?.ticks ?? 0, [going, setGoing] = useState(false);
  const state = useSyncExternalStore(brain.subscribe, () => brain.state, () => "asking" as const), keeps = useSyncExternalStore(brain.subscribe, () => brain.keeps, () => true);
  const how = minutesNow(seat.day, { state, keeps, ticks, path: location.pathname });
  const up = () => {
    setGoing(true);
    brain.rest();
    setTimeout(() => location.assign("/ten"), WRITES_MS);
  };
  if (how === "asked")
    return (
      <p role="status" data-ten-up={how} className={`${LOOK} ${LOUD}`}>
        {t("Nothing is written down before you have answered the question below.", "Aşağıdaki soruya cevap vermeden hiçbir şey yazılmaz.")}
      </p>
    );
  if (how === "elsewhere")
    return (
      <a href={`/parcel/${VILLAGES[seat.day]}`} data-ten-up={how} className={`${LOOK} ${LOUD}`}>
        {t("This is not the village of today, and does not count. Go there", "Bugünün köyü bu değil, burası sayılmaz. Oraya git")}
      </a>
    );
  return (
    <button type="button" data-ten-up={how} disabled={going} onMouseDown={(e) => e.preventDefault()} onClick={up} className={`${LOOK} ${how === "playing" ? STILL : LOUD}`}>
      {going
        ? t("Writing it down", "Yazılıyor")
        : how === "over"
          ? t(`That was twenty minutes, ${seat.name}. Back to the table`, `Yirmi dakika doldu, ${seat.name}. Masaya dön`)
          : how === "unkept"
            ? t("Nothing is being written down. Back to the table", "Hiçbir şey yazılmıyor. Masaya dön")
            : `${clock(ticks)} / ${ASKED_MINUTES}:00`}
    </button>
  );
}

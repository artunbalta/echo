"use client";

/** The corner: small, can be made quiet, opens the rest. It says how well the point guesses, never what to do. */
import type { LiveReport } from "@echo/brain";

import { sayIn, type Lang } from "@/lib/say";
import { read, say, type Said } from "./reading";
import Rose from "./Rose";
import s from "./live.module.css";

export default function LiveGauge({ report, lang, quiet = false, dark = false, playing = false, said, onOpen }: { report: LiveReport | null; lang: Lang; quiet?: boolean; dark?: boolean; /** The echo has the body. */ playing?: boolean; /** Said in place of the report, when it is not learning now (`sayIdle`). */ said?: Said; onOpen: () => void }) {
  const t = sayIn(lang), words = said ?? say(read(report), lang);
  return (
    <div className={s.live} data-dark={dark || undefined}>
      <button type="button" className={s.gauge} data-live-gauge data-quiet={quiet || undefined} onMouseDown={(e) => e.preventDefault()} onClick={onOpen} title={t("What it is learning", "Ne öğreniyor")}>
        <Rose due={said ? null : (report?.due ?? null)} />
        <span className={s.words}>
          <b>{playing ? t("Your echo is playing", "Yankın oynuyor") : words.head}</b>
          <span>{playing ? t("it learns nothing from itself", "kendinden bir şey öğrenmez") : words.under}</span>
        </span>
      </button>
    </div>
  );
}

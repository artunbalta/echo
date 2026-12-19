"use client";

import { useCrossing } from "@/components/first/Crossing";
import FerryInk from "@/components/first/FerryInk";
import { crossingReading } from "@/lib/first/reading";
import { useLang } from "@/lib/lang";

export default function VillageLoad({ error }: { error?: string }) {
  const tr = useLang() === "tr";
  const { round } = useCrossing();
  const reading = round && !round.opened && !error ? crossingReading(round, tr ? "tr" : "en") : null;
  return (
    <div data-village-loading className="absolute inset-0 z-[100] grid place-items-center bg-white text-black">
      <div className="w-[88vw] max-w-xl text-center" role={error ? "alert" : "status"}>
        {reading ? (
          <div data-landing-score>
            <div className="mx-auto mb-6 w-full max-w-[420px] [@media(max-height:480px)]:hidden">
              <FerryInk scene={4} />
            </div>
            <h1
              style={{ fontFamily: '"Times New Roman",serif' }}
              className="text-[clamp(34px,9vw,62px)] leading-tight tracking-[-.055em]"
            >
              {reading.score}
            </h1>
            <p data-score-basis className="mt-2 text-[14px] leading-snug">{reading.summary}</p>
            <p className="mx-auto mt-3 max-w-md text-balance text-[18px] leading-snug tracking-tight">
              {reading.note}
            </p>
          </div>
        ) : (
          <a href={tr ? "/tr" : "/"} className="text-4xl font-bold tracking-[-.075em]">
            ECHO
          </a>
        )}
        <p className="mt-5 text-[17px] tracking-tight">
          {error ?? (tr ? "Köy yükleniyor…" : "Loading the village…")}
        </p>
        {error && (
          <a href="/first#play" className="mt-6 inline-block bg-black px-6 py-3 text-white">
            {tr ? "Hikâyeyi oyna" : "Play the story"}
          </a>
        )}
      </div>
    </div>
  );
}

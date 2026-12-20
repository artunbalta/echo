"use client";

import { useLang } from "@/lib/lang";

export default function VillageLoad({ error }: { error?: string }) {
  const tr = useLang() === "tr";
  return (
    <div data-village-loading className="absolute inset-0 z-[100] grid place-items-center bg-white text-black">
      <div className="w-[88vw] max-w-xl text-center" role={error ? "alert" : "status"}>
        <a href={tr ? "/echo/tr" : "/echo"} className="text-4xl font-bold tracking-[-.075em]">
          ECHO
        </a>
        <p className="mt-5 text-[17px] tracking-tight">
          {error ?? (tr ? "Köy yükleniyor…" : "Loading the village…")}
        </p>
        {error && (
          <a href="/echo/first#play" className="mt-6 inline-block bg-black px-6 py-3 text-white">
            {tr ? "Hikâyeyi oyna" : "Play the story"}
          </a>
        )}
      </div>
    </div>
  );
}

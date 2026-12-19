"use client";

import { LetterLink, useCrossing } from "@/components/first/Crossing";
import { useEffect } from "react";
import { PrintHeader } from "@/components/site/PrintNav";
import Join from "@/app/_landing/Join";
import { useLang } from "@/lib/lang";
import { step } from "@/lib/steps";
import { PREVIEW_SECONDS } from "@/lib/preview";

export default function PreviewGate({ onMeet }: { onMeet: () => void }) {
  const { round } = useCrossing();
  const tr = useLang() === "tr";
  useEffect(() => step("gated"), []);
  return (
    <div data-preview-gate className="absolute inset-0 overflow-y-auto bg-white text-black">
      <PrintHeader/>
      <div className="mx-auto my-[6dvh] w-[88vw] max-w-[680px] pb-10">
        <p className="text-base tracking-tight">{tr ? PREVIEW_SECONDS + " saniyelik köy turu bitti." : "Your " + PREVIEW_SECONDS + "-second village visit has ended."}</p>
        <h1 className="mt-5 text-balance text-[clamp(42px,6vw,78px)] font-medium leading-[.99] tracking-[-.064em]">
          {tr ? "Köye dönmek ister misin?" : "Want to come back?"}
        </h1>
        <p className="mt-5 max-w-[46ch] text-lg leading-snug tracking-tight">
          {tr ? "Köyde yer açıldığında sana e-posta göndereceğiz." : "We’ll email you when a place opens in the village."}
        </p>
        <div className="mt-6">
          <Join tr={tr} />
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-2 border-t border-black/20 pt-3">
          <button data-try-echo type="button" className="py-3 underline underline-offset-4" onClick={onMeet}>
            {tr ? "Yankımı dene" : "Try my Echo"}
          </button>
          {round ? <LetterLink className="py-3 underline underline-offset-4" /> : <a href="/first#play" className="py-3 underline underline-offset-4">{tr ? "Hikâyeyi oyna" : "Play the story"}</a>}
        </div>
      </div>
    </div>
  );
}

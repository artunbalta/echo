"use client";

import { LetterLink, useCrossing } from "@/components/first/Crossing";
import { useEffect } from "react";
import { PrintHeader } from "@/components/site/PrintNav";
import WaitlistForm from "@/components/site/WaitlistForm";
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
        <h1 className="mt-5 text-balance text-[clamp(42px,6vw,78px)] font-medium leading-[.99] tracking-[-.064em]">{tr ? "Yankın ne yapardı?" : "What would your Echo do?"}</h1>
        <p className="mt-5 max-w-[46ch] text-lg leading-snug tracking-tight">{tr ? "Bir seçim yap. Yankın bir sonrakini tahmin etsin. Görüşmede süre sınırı yok." : "Make one choice and see if your Echo can predict the next. Take as long as you like."}</p>
        <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-2">
          <button data-try-echo type="button" className="bg-black px-6 py-3.5 text-base font-medium text-white hover:bg-neutral-800" onClick={onMeet}>{tr ? "Yankımı dene" : "Try my Echo"}</button>
          {round ? <LetterLink className="py-3 underline underline-offset-4" /> : <a href="/first#play" className="py-3 underline underline-offset-4">{tr ? "Hikâyeyi oyna" : "Play the story"}</a>}
        </div>
        <section className="mt-[7dvh] border-t border-black pt-6">
          <h2 className="text-[25px] font-medium leading-tight tracking-[-.04em]">{tr ? "Köyde daha uzun kalmak ister misin?" : "Want a longer visit?"}</h2>
          <p className="mt-2 tracking-tight">{tr ? "Köyde yer açılınca sana e-posta gönderelim." : "Join the waitlist and we’ll email you when a place opens up."}</p>
          <WaitlistForm where="gate" className="mt-6" />
        </section>
      </div>
    </div>
  );
}

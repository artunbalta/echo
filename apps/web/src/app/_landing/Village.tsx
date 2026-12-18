"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import SiteFooter from "@/components/site/SiteFooter";
import SiteHeader from "@/components/site/SiteHeader";
import WaitlistForm from "@/components/site/WaitlistForm";
import { useLang } from "@/lib/lang";
import { OPEN_VILLAGE_PATH } from "@/lib/openVillage";
import { PREVIEW_SECONDS } from "@/lib/preview";
import { step } from "@/lib/steps";
import { WRAP } from "./Section";
import Closing from "./Closing";
import Evidence from "./Evidence";
import Film from "./Film";
import TryOne from "./TryOne";
import CharacterSelect from "./CharacterSelect";

const HeroPlanet = dynamic(() => import("@/components/planet/HeroPlanet"), { ssr: false });
const SCROLLS = "html, body {height:auto;overflow:visible;background:#0b1212}";
const copy = {
  peek: (seconds: number) => `${seconds}-second village preview`,
};

export default function Village() {
  const lang = useLang(),
    tr = lang === "tr";
  const [visible, mount] = useState(false);
  const planet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") {
      mount(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          mount(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px" },
    );
    if (planet.current) io.observe(planet.current);
    return () => io.disconnect();
  }, []);

  return (
    <div className="relative bg-ink font-sans text-parchment antialiased">
      <style dangerouslySetInnerHTML={{ __html: SCROLLS }} />
      <SiteHeader over />
      <main>
        <section id="world" className="hero scroll-mt-14">
          <div ref={planet} className="hero-planet">
            <div className="hero-globe">{visible && <HeroPlanet />}</div>
            <p className="hero-hint">
              {tr ? "Bir köy seçmek için gezegene dokun." : "Touch the planet to choose a village."}
            </p>
          </div>
          <div className={WRAP + " hero-row"}>
            <div className="hero-words">
              <h2 className="hero-title font-display text-balance text-parchment">
                {tr ? "Köyde hayat devam ediyor." : "The village lives on."}
              </h2>
              <p className="mt-6 max-w-[34rem] text-[17px] leading-relaxed text-parchment/75 sm:text-lg">
                {tr
                  ? "Kıyıya in, köylülerle tanış, bir gün sonra geri dön. Köydeki yankın oradaki seçimlerinden öğrenir. Kısa hikâyen ayrı kalır."
                  : "Walk to the shore, meet the villagers, come back tomorrow. Your Echo here learns from choices in the village. The short story stays separate."}
              </p>
              <div id="waitlist" className="mt-8 scroll-mt-28">
                <WaitlistForm
                  where="landing"
                  after={
                    <a href="#character" className="text-link mt-4 inline-block text-[15px]">
                      {tr ? "Karakterini seç" : "Choose your character"}
                    </a>
                  }
                />
              </div>
              <Link
                href={OPEN_VILLAGE_PATH}
                data-walk-in
                onClick={() => step("walk_in")}
                className="text-link mt-7 inline-block text-[15px]"
              >
                {tr ? `Köye ${PREVIEW_SECONDS} saniye göz at` : copy.peek(PREVIEW_SECONDS)}
              </Link>
            </div>
          </div>
        </section>
        <Film />
        <TryOne />
        <Evidence />
        <CharacterSelect />
        <Closing />
      </main>
      <SiteFooter />
    </div>
  );
}

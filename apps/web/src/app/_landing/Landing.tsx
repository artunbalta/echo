"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { setLang } from "@/lib/lang";
import { useServedLang } from "@/lib/servedLang";
import { PrintFooter } from "@/components/site/PrintNav";
import { MEET_PATH } from "@/lib/openVillage";
import { ReturnEntry } from "@/components/first/ReturnEntry";
import Join from "./Join";
import Film from "./Film";
import TryOne from "./TryOne";
import LegendBook from "./LegendBook";
import { GlobeSection } from "./Village";
import { step } from "@/lib/steps";
import s from "./Landing.module.css";

const Arrow = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M2 12h19M13 4l8 8-8 8" stroke="currentColor" strokeWidth="1.7" />
  </svg>
);

// The gap between the two cuts is a third form. The pupils share a point of focus.
function Faces() {
  const mark = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = mark.current;
    if (!el || !matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    const eyes = el.querySelectorAll<SVGCircleElement>("[data-eye]");
    let frame = 0;
    function look({ clientX, clientY }: PointerEvent) {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = el!.getBoundingClientRect();
        if (!box.width) return;
        eyes.forEach((eye) => {
          const dx = ((clientX - box.left) / box.width) * 400 - eye.cx.baseVal.value;
          const dy = ((clientY - box.top) / box.height) * 400 - eye.cy.baseVal.value;
          const k = 8 / Math.max(50, Math.hypot(dx, dy));
          eye.setAttribute("transform", `translate(${dx * k},${dy * k})`);
        });
      });
    }
    function reset() {
      cancelAnimationFrame(frame);
      eyes.forEach((eye) => eye.removeAttribute("transform"));
    }
    window.addEventListener("pointermove", look);
    document.addEventListener("pointerleave", reset);
    return () => {
      reset();
      window.removeEventListener("pointermove", look);
      document.removeEventListener("pointerleave", reset);
    };
  }, []);
  const profile =
    "M140 7C57 33 0 107 0 200c0 91 59 170 151 194l-15-61c-3-13 1-19 13-19h19c11 0 18-9 18-21v-27l-26-5 26-9v-24h13c7 0 9-5 6-12l-35-70c0-55-9-99-30-139Z";
  return (
    <svg className={s.faces} ref={mark} viewBox="0 0 400 400" aria-hidden="true">
      <path d={profile} transform="translate(0 0) scale(.92 1)" />
      <path d={profile} transform="translate(400 0) scale(-.92 1)" />
      {[117, 283].map((x) => (
        <g key={x}>
          <circle cx={x} cy="158" r="23" fill="white" />
          <circle cx={x + (x < 200 ? 2 : -2)} cy="158" r="11.5" data-eye="" />
        </g>
      ))}
    </svg>
  );
}

const villageLinks = ["#character"];
export default function Landing() {
  const lang = useServedLang();
  const tr = lang === "tr";
  const info = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    setLang(lang);
    step("landing");
    // The character roster is on the village page. The waitlist is now here.
    const follow = () => {
      if (villageLinks.includes(location.hash)) {
        setLang(lang);
        location.replace("/village" + location.search + location.hash);
      }
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [lang]);
  const chooseLanguage = () => setLang(lang);
  return (
    <div data-paper lang={lang}>
      <div className={s.page}>
        <header className={s.header} id="waitlist">
          <span className={s.logo}>ECHO</span>
          <nav>
            <button onClick={() => info.current?.showModal()}>{tr ? "Nasıl oynanır?" : "How to play"}</button>
            <Link href="/bench" prefetch={false} onClick={chooseLanguage}>
              {tr ? "Araştırma" : "Research"}
            </Link>
            <Link href="/village" onClick={chooseLanguage} prefetch={false}>
              {tr ? "Köy" : "The village"}
            </Link>
          </nav>
          <Join tr={tr} />
        </header>
        <main className={s.main}>
          <div className={s.copy}>
            <h1>
              {tr ? (
                <>
                  Seni en iyi
                  <br />
                  kim tanıyor?
                </>
              ) : (
                <>
                  Who knows
                  <br />
                  you best?
                </>
              )}
            </h1>
            <p>
              {tr
                ? "Dört karar ver. Köye vardığında ECHO’nun tahminlerini bir arkadaşınınkilerle karşılaştır."
                : "Can a friend predict your next three choices better than ECHO?"}
            </p>
            <div className={s.actions}>
              <Link href="/first#play" data-first-play onClick={chooseLanguage} className={s.play}>
                {tr ? "Oyna" : "Play"} <Arrow />
              </Link>
              <Link href="/first#invite" data-first-invite onClick={chooseLanguage} className={s.friend}>
                {tr ? "Arkadaşını davet et" : "Invite a friend"}
              </Link>
            </div>
            <ReturnEntry lang={lang} />
            <div className={s.hint}>
              {tr ? "Yaklaşık 90 saniye. Üyelik gerekmez." : "Four choices, then the village. No account needed."}
            </div>
          </div>
          <Faces />
        </main>
        <footer className={s.footer}>
          <Link href="/playtest" prefetch={false}>
            {tr ? "Oyun testi" : "Join the playtest"} <span aria-hidden="true">↗</span>
          </Link>
          <nav>
            <a href="#film">{tr ? "Filmi izle" : "Watch the film"}</a>
            <Link href={MEET_PATH} prefetch={false} onClick={chooseLanguage}>
              {tr ? "Yankınla tanış" : "Meet your Echo"}
            </Link>
            <Link href="/audit" prefetch={false} onClick={chooseLanguage}>
              {tr ? "Modeli denetle" : "Model audit"}
            </Link>
            <Link href="/account" prefetch={false} onClick={chooseLanguage}>
              {tr ? "Verilerin" : "Your data"}
            </Link>
            <a href={tr ? "/" : "/tr"} hrefLang={tr ? "en" : "tr"} onClick={() => setLang(tr ? "en" : "tr")}>
              {tr ? "English" : "Türkçe"}
            </a>
          </nav>
        </footer>
        <dialog className={s.info} ref={info} aria-labelledby="how-title">
          <button className={s.close} onClick={() => info.current?.close()} aria-label={tr ? "Kapat" : "Close"}>
            ×
          </button>
          <h2 id="how-title">{tr ? "Son Vapur" : "The Last Ferry"}</h2>
          <p>
            {tr
              ? "İskeleye giderken dört karar vereceksin. İlkini gören ECHO, diğer üç kararın için ayrı ayrı tahmin yapar. Her tahmin sen seçmeden önce kilitlenir."
              : "You’re on your way to the last ferry. After your first decision, ECHO makes a prediction before each of the next three. You can open them all at the end."}
          </p>
          <p>
            {tr
              ? "İstersen başlamadan önce kendi tahminlerini de yaz. Bir arkadaşın aynı anlarda ne yapacağını tahmin edebilir."
              : "Play alone or ask a friend to guess what you’ll do. You can make your own predictions before you start."}
          </p>
          <p>
            {tr
              ? "Seçimlerin bu cihazda kalır. Üç karar kişiliğini ölçmeye yetmez."
              : "Your choices stay on this device. Three predictions can’t tell you who you are."}
          </p>
          <Link className={s.play} href="/first#play" onClick={chooseLanguage}>
            {tr ? "Oyna" : "Play"} <Arrow />
          </Link>
        </dialog>
      </div>
      <Film />
      <TryOne />
      <LegendBook />
      <section id="evidence" className={s.study}>
        <h2>{tr ? "ECHO seni nasıl tanıyor?" : "How does ECHO know?"}</h2>
        <div>
          <p>
            {tr
              ? "Her tahminin iki hâli var. Biri yalnızca o anı görüyor. Diğeri önceki seçimlerini de biliyor. Aradaki farkı ölçüyoruz."
              : "One prediction uses only the situation. A second takes your earlier choices into account. We measure what that history adds."}
          </p>
          <Link href="/bench" prefetch={false}>
            {tr ? "Araştırmayı oku" : "Read the research"} <Arrow />
          </Link>
        </div>
      </section>
      <GlobeSection />
      <PrintFooter lang={lang} />
    </div>
  );
}

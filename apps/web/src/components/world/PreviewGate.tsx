"use client";

import Link from "next/link";
import { LetterLink, useCrossing } from "@/components/first/Crossing";
import { useEffect } from "react";
import KeepParcel from "@/components/site/KeepParcel";
import site from "@/components/Site.module.css";
import { useLang } from "@/lib/lang";
import { OPEN_VILLAGE_PATH } from "@/lib/openVillage";
import { step } from "@/lib/steps";
import { PREVIEW_SECONDS } from "@/lib/preview";

/**
 * The site's own bar, as on every Forenod page. Where the world stood is still the site, so the way on from here is the
 * world or a game, never the old ferry's questions (C136).
 */
function Bar({ tr }: { tr: boolean }) {
  return (
    <header className={site.header}>
      <Link className={site.logo} href="/">
        Forenod
      </Link>
      <nav aria-label={tr ? "Ana menü" : "Main"}>
        <Link href={OPEN_VILLAGE_PATH} prefetch={false}>{tr ? "Dünya" : "World"}</Link>
        <Link href="/games" prefetch={false}>{tr ? "Oyunlar" : "Games"}</Link>
        <Link href="/pricing" prefetch={false}>{tr ? "Fiyat" : "Pricing"}</Link>
        <Link href="/signin" prefetch={false}>{tr ? "Giriş" : "Sign in"}</Link>
      </nav>
    </header>
  );
}

type Props = {
  /** Why the village is not what they are looking at: the look is over, it will not open here, or it is slow. */
  why: "ended" | "unavailable" | "loading";
  cell: string;
  /** Back into the village: to meet their echo after a look, to try again, or once it has loaded. */
  onEnter: () => void;
  /** The village has loaded behind a box somebody was already typing in. */
  ready?: boolean;
};

export default function PreviewGate({ why, cell, onEnter, ready }: Props) {
  const { round } = useCrossing();
  const tr = useLang() === "tr";
  useEffect(() => {
    if (why === "ended") step("gated");
  }, [why]);
  const link = "py-3 underline underline-offset-4";
  const title = {
    ended: tr ? "Köye dönmek ister misin?" : "Want to come back?",
    unavailable: tr ? "Köy bu tarayıcıda açılmadı." : "The village didn’t open in this browser.",
    loading: ready ? (tr ? "Köy hazır." : "The village is ready.") : tr ? "Köy yükleniyor…" : "The village is loading…",
  }[why];
  return (
    <div data-preview-gate={why} className="absolute inset-0 overflow-y-auto bg-white text-black">
      <Bar tr={tr} />
      <div className="mx-auto my-[4dvh] w-[88vw] max-w-[680px] pb-10">
        {why === "ended" && (
          <p className="mb-4 text-base tracking-tight">{tr ? PREVIEW_SECONDS + " saniyelik köy turu bitti." : "Your " + PREVIEW_SECONDS + "-second village visit has ended."}</p>
        )}
        <h1 role={why === "loading" ? "status" : undefined} className="text-balance text-[clamp(38px,5.4vw,70px)] font-medium leading-[.99] tracking-[-.064em]">
          {title}
        </h1>
        {why === "unavailable" && (
          <p className="mt-4 max-w-[40ch] text-lg leading-snug tracking-tight">
            {tr ? "Gezmek için bu sayfayı Safari veya Chrome’da aç." : "To walk around, open this page in Safari or Chrome."}
          </p>
        )}
        <div className="mt-7">
          <KeepParcel tr={tr} here={cell} walk={why === "ended"} />
        </div>
        {(why !== "loading" || ready) && (
        <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-2 border-t border-black/20 pt-4">
          {why === "ended" && (
            <button data-try-echo type="button" className={link} onClick={onEnter}>
              {tr ? "Yankımı dene" : "Try my Echo"}
            </button>
          )}
          {why === "unavailable" && (
            <button data-try-village type="button" className={link} onClick={onEnter}>
              {tr ? "Yeniden dene" : "Try again"}
            </button>
          )}
          {why === "loading" ? (
            <button data-enter-now type="button" className="bg-black px-5 py-3 text-white" onClick={onEnter}>
              {tr ? "Köye gir" : "Enter the village"}
            </button>
          ) : round ? (
            <LetterLink className={link} />
          ) : (
            <a data-gate-games href="/games" className={link}>{tr ? "Bir oyun oyna" : "Play a game"}</a>
          )}
        </div>
        )}
      </div>
    </div>
  );
}

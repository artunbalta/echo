"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { setLang, useLang, type Lang } from "@/lib/lang";
import { MEET_PATH } from "@/lib/openVillage";
import s from "./PrintNav.module.css";

type Options = { lang?: Lang };
export function PrintHeader({ lang }: Options = {}) {
  const current = useLang();
  const tr = (lang ?? current) === "tr";
  return <header className={s.header}>
    <Link className={s.logo} href={tr ? "/echo/tr" : "/echo"}>ECHO</Link>
    <nav aria-label={tr ? "Ana menü" : "Main navigation"}>
      <Link href="/echo/first#play" onClick={()=>setLang(tr ? "tr" : "en")}>{tr?"Oyna":"Play"}</Link>
      <Link href="/bench" prefetch={false}>{tr?"Araştırma":"Research"}</Link>
      <Link href="/village" prefetch={false}>{tr?"Köy":"The village"}</Link>
    </nav>
  </header>;
}
export function PrintFooter({lang, note, landing}: Options & {note?: ReactNode; landing?: boolean} = {}) {
  const current = useLang();
  const tr = (lang ?? current) === "tr";
  return <footer className={s.footer}>
    <nav aria-label={tr?"Diğer sayfalar":"More from ECHO"}>
      <Link href={tr?"/echo/tr":"/echo"}>ECHO</Link>
      <Link prefetch={false} href={MEET_PATH}>{tr?"Yankınla tanış":"Meet your Echo"}</Link>
      <Link href="/story" prefetch={false}>{tr?"Hikâye":"The story"}</Link>
      {landing ? <a href="#waitlist">{tr?"Bekleme listesi":"Waitlist"}</a> :
        <Link href="/playtest" prefetch={false}>{tr?"Oyun testi":"Playtest"}</Link>}
      <Link href="/audit" prefetch={false}>{tr?"Model denetimi":"Model audit"}</Link>
      <Link href="/account" prefetch={false}>{tr?"Verilerin":"Your data"}</Link>
    </nav>
    {note}
  </footer>;
}

export function PrintPage({ children, note, lang }: Options & {children:ReactNode;note?:ReactNode}) {
  return <div data-paper className={s.paper} lang={lang}>
    <PrintHeader lang={lang}/>
    <main>{children}</main>
    <PrintFooter note={note} lang={lang}/>
  </div>;
}

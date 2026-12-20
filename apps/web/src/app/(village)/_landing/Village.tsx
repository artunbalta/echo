"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { PrintPage } from "@/components/site/PrintNav";
import WaitlistForm from "@/components/site/WaitlistForm";
import { useLang } from "@/lib/lang";
import { MEET_PATH, OPEN_VILLAGE_PATH } from "@/lib/openVillage";
import { PREVIEW_SECONDS } from "@/lib/preview";
import { step } from "@/lib/steps";
import s from "./Village.module.css";

const HeroPlanet = dynamic(() => import("@/components/planet/HeroPlanet"), { ssr: false });
const CharacterSelect = dynamic(() => import("./CharacterSelect"), {ssr:false});
const copy = { peek:(seconds:number) => `Explore for ${seconds} seconds` };

export function GlobeSection({ full = false }: { full?: boolean }) {
  const tr = useLang()==="tr";
  const [visible, mount] = useState(full);
  const [unavailable, setUnavailable] = useState(false);
  const planet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (full) return;
    if (typeof IntersectionObserver === "undefined") { mount(true); return; }
    const io = new IntersectionObserver(entries=>{
      if (entries.some(e=>e.isIntersecting)){mount(true);io.disconnect()}
    },{rootMargin:"640px 0px"});
    if(planet.current) io.observe(planet.current);
    return ()=>io.disconnect();
  },[full]);
  const Title = full ? "h1" : "h2";
  return <section id="world" className={s.world} data-full={full}>
    <div className={s.intro}>
      <Title>{tr ? "Köyde bir gün." : "A day in the village."}</Title>
      <p>{tr ? "Kıyıya in, bir komşunla konuş ya da kendi yankınla yüz yüze gel. Deneme sırasında köyün saati durur." : "Walk down to the shore, talk to a neighbour or meet your Echo face to face. The clock stops while you try it."}</p>
      <div className={s.links}>
        <a href={MEET_PATH} data-village-echo className={s.primary}>{tr?"Yankınla tanış":"Meet your Echo"}</a>
        <a href={OPEN_VILLAGE_PATH} data-walk-in onClick={()=>step("walk_in")}>{tr?`Köyü ${PREVIEW_SECONDS} saniye gez`:copy.peek(PREVIEW_SECONDS)}</a>
      </div>
      <Link prefetch={false} className={s.access} href={full?"#waitlist":"/village#waitlist"}>{tr?"Tam erişim için sıraya gir":"Join the village waitlist"}</Link>
    </div>
    <div className={s.planet} ref={planet}>
      <div className={s.globe}>
        {visible && <HeroPlanet onUnavailable={setUnavailable} />}
        {visible && <img className={s.firstFrame} alt="" width="1080" height="1080" src="/assets/globe-90b49c3b661b.webp" />}
      </div>
      {!unavailable && <p>{tr?"Gezegende bir yere dokun.":"Pick a place on the globe."}</p>}
    </div>
  </section>
}

export default function Village() {
  const tr=useLang()==="tr";
  const [character, setCharacter] = useState(false);
  useEffect(()=>{
    function go() {
      const hash=location.hash;
      if(hash==="#character")setCharacter(true);
      if(["#film","#how","#story","#evidence"].includes(hash))location.replace((tr?"/echo/tr":"/echo")+hash);
    }
    go();window.addEventListener("hashchange",go);
    return ()=>window.removeEventListener("hashchange",go);
  },[tr]);
  return <PrintPage>
    <GlobeSection full/>
    <section id="waitlist" className={s.wait}>
      <div><h2>{tr?"Köye geri dön.":"Stay a little longer."}</h2>
        <p>{tr?"Tam erişim açıldığında sana haber verelim.":"We’ll email you when a place opens up for a full visit."}</p></div>
      <div><WaitlistForm where="landing"/>
        <a href="#character" className={s.access} onClick={()=>setCharacter(true)}>{tr?"Karakterini seç":"Choose your character"}</a></div>
    </section>
    <div className={s.characters} id="character">
      {character && <CharacterSelect />}
    </div>
  </PrintPage>
}

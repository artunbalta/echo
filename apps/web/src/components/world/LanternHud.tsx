"use client";

import { useEffect, useRef, useState } from "react";
import type { PlanetWorld } from "@/game/world/PlanetWorld";
import type { LanternLayer, Reading } from "@/game/world/lanternLayer";
import { REACH } from "@/game/world/lanternWalk";
import { useLang } from "@/lib/i18n";

const copy = {
  tr: {
    title: "Yarından bir mektup",
    listen: "Uzakta bir çan sesi",
    follow: "Kuyunun izini sür",
    again: "İzi yenile",
    well: "Kuyuya seslen",
    first: "Kâğıt hâlâ ıslak. Tarih yarın, yazı senin. “Kuyuya gel. Üç kez çalınca bana cevap ver.”",
    ring: "Şimdi vur",
    ready: "Halka parlayınca vur",
    miss: "Bir sonraki sesi bekle",
    carry: "“Yolu bulabilmem için feneri girişte bırak. Ya da geri dönemeyenler için suya indir.”",
    inland: "“Yolu bulabilmem için feneri girişte bırak. Ya da birini bekleyenler için bankın yanına koy.”",
    road: "Giriş",
    water: "İskele",
    bench: "Bank",
    leave: "Feneri bırak",
    home: "Adımların kesiliyor. Bir çift ayak sesi daha var. Bu kez arkana dönünce ışıklar sönmüyor.",
    tide: "Önce bir ışık, sonra yüzlercesi. Hiçbiri kıyıya dönmüyor. Cebindeki kâğıt artık kuru.",
    stay: "Bankta oturduğun yeri aydınlatıyorsun. Yanında bir kişilik yer hâlâ boş.",
  },
  en: {
    title: "A letter from tomorrow",
    listen: "A bell in the distance",
    follow: "Follow the lights to the well",
    again: "Trace the path",
    well: "Call into the well",
    first:
      "The paper is wet. Tomorrow’s date, in your handwriting. “Come to the well. Answer the bell three times.”",
    ring: "Strike now",
    ready: "Strike when the ring glows",
    miss: "Wait for the next bell",
    carry:
      "“Leave the lantern at the entrance so I can find my way. Or set it on the water for those who never made it back.”",
    inland:
      "“Leave the lantern at the entrance so I can find my way. Or leave it by the bench for those still waiting.”",
    road: "Entrance",
    water: "Pier",
    bench: "Bench",
    leave: "Leave the lantern",
    home: "You stop walking. A second pair of footsteps. This time the lights stay on when you look back.",
    tide: "First a single light, then hundreds. None turn for shore. The paper in your pocket is dry.",
    stay: "A pool of light on the bench where you sat. There’s room for one more.",
  },
};

export default function LanternHud({
  world,
  hidden,
  coarse,
}: {
  world: () => PlanetWorld | null;
  hidden: boolean;
  coarse: boolean;
}) {
  const [talk, setTalk] = useState(false);
  useEffect(() => {
    const changed = (e: Event) => setTalk(Boolean((e as CustomEvent).detail));
    window.addEventListener("echo:talking", changed);
    return () => window.removeEventListener("echo:talking", changed);
  }, []);
  hidden = hidden || talk;
  const lang = useLang(),
    text = copy[lang === "tr" ? "tr" : "en"];
  const host = useRef(world);
  host.current = world;
  const layer = useRef<LanternLayer | null>(null);
  const [r, set] = useState<Reading | null>(null);
  useEffect(() => {
    const update = () => {
      const w = host.current();
      const next = w?.phase === "ready" ? (w.context().layer<LanternLayer>("lantern") ?? null) : null;
      if (layer.current !== next) layer.current?.pause(true);
      layer.current = next;
      next?.pause(hidden);
      const read = hidden ? null : (next?.read() ?? null);
      set((old) => {
        if (!read || !old || old.chapter !== read.chapter || read.chapter === "answer") return read;
        if (
          read.chapter === "quiet" ||
          (old.seconds > 10 && read.chapter !== "carry" && read.chapter !== "follow")
        )
          return old;
        if (
          Math.floor(old.seconds) === Math.floor(read.seconds) &&
          Math.round(old.well) === Math.round(read.well) &&
          Math.round(old.road) === Math.round(read.road) &&
          Math.round(old.water) === Math.round(read.water)
        )
          return old;
        return read;
      });
    };
    const key = (e: KeyboardEvent) => {
      if (
        hidden ||
        e.defaultPrevented ||
        e.repeat ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.code !== "KeyF" ||
        (e.target instanceof HTMLElement && e.target.closest("input,textarea,select,[contenteditable=true]"))
      )
        return;
      layer.current?.listen();
      update();
    };
    update();
    const id = window.setInterval(update, 65);
    window.addEventListener("keydown", key);
    return () => {
      clearInterval(id);
      window.removeEventListener("keydown", key);
      layer.current?.pause(true);
    };
  }, [hidden]);
  if (hidden || !r) return null;
  const stage = r.chapter,
    quiet = stage === "quiet",
    close = r.well <= REACH,
    hold = stage === "carry",
    play = stage === "answer" && close;
  const ending = stage === "gate" || stage === "water";
  if (ending && r.seconds > 10) return null;
  const drop = hold && Math.min(r.road, r.water) <= REACH;
  const berth = r.coastal ? text.water : text.bench;
  const story =
    stage === "gate"
      ? text.home
      : stage === "water"
        ? r.coastal
          ? text.tide
          : text.stay
        : r.seconds >= 9
          ? null
          : stage === "follow"
            ? text.first
            : hold
              ? r.coastal
                ? text.carry
                : text.inland
              : null;
  const label = quiet
    ? text.listen
    : play
      ? r.open
        ? text.ring
        : r.missed
          ? text.miss
          : text.ready
      : drop
        ? text.leave + " · " + (r.water < r.road ? berth : text.road)
        : hold
          ? text.again
          : close
            ? text.well
            : text.follow + " · " + Math.ceil(r.well) + " m";
  return (
    <aside className={"lantern-hud" + (quiet ? " lantern-quiet" : "")} data-lantern={stage}>
      {story && (
        <div key={stage} className="lantern-letter" role="status">
          <small>{text.title}</small>
          {story}
        </div>
      )}
      {!ending && (
        <button
          type="button"
          data-lantern-play
          onClick={(e) => {
            e.currentTarget.blur();
            layer.current?.listen();
          }}
          className={play && r.open ? "listening" : ""}
        >
          {play ? (
            <>
              <span className="chime" style={{ transform: "scale(" + (0.57 + 0.74 * r.phase) + ")" }} /> {r.notes}
              /3
            </>
          ) : (
            <span className="chime" />
          )}
          <span>{label}</span>
          {!coarse && <kbd>F</kbd>}
        </button>
      )}
      {hold && !drop && (
        <div className="lantern-dest">
          {text.road} · {Math.ceil(r.road)} m{" "}
          <span>
            {berth} · {Math.ceil(r.water)} m
          </span>
        </div>
      )}
    </aside>
  );
}

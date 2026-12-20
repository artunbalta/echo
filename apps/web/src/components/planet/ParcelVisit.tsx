"use client";

/**
 * A parcel as a visitor meets it (DECISIONS C97): the village, or a short look at it and then
 * the waitlist.
 *
 * The server says which (`lib/previewPass.ts`); this holds the state that follows from it. When a look
 * ends the village is UNMOUNTED, not covered: a world left running under a form would go on drawing,
 * sounding and reading keys while someone types their name over it.
 *
 * A LOOK THAT CANNOT HAPPEN STILL ENDS AT THE EMAIL BOX (C115). Most people following a link from X are on
 * a phone, in the browser inside the app. There the village may not open at all, may take the page down, or
 * may take its time. So: no WebGL 2, a build that fails, a picture that is lost and does not come back, or
 * a page that died loading all go straight to the box; and a load longer than `SLOW_MS` puts it up while
 * the village goes on loading behind. It goes away by itself when the village is ready, unless it has been
 * touched, and then it waits to be told.
 */
import { useCallback, useEffect, useState } from "react";

import ParcelCanvas, { type ParcelCanvasProps } from "@/components/planet/ParcelCanvas";
import PreviewGate from "@/components/world/PreviewGate";
import VillageLoad from "@/components/world/VillageLoad";
import { canDrawVillage, diedLoading, markLoading } from "@/lib/canDraw";
import { heldParcel } from "@/lib/heldParcel";
import { step } from "@/lib/steps";

/** How long a load may take before the box comes up. A good phone is in well before this. */
const SLOW_MS = 6000;

type State =
  /** Before the browser has been asked. The server's page is this one. */
  | "asking"
  | "village"
  | "ended"
  | "unavailable";

export default function ParcelVisit({ look, ...parcel }: Omit<ParcelCanvasProps, "preview"> & { look: boolean }) {
  // A night's guest is invited, and is never given a look (C131): the server says so by handing `night`.
  return look && !parcel.night ? <Look {...parcel} /> : <ParcelCanvas {...parcel} preview={null} />;
}

function Look(parcel: Omit<ParcelCanvasProps, "preview">) {
  const [state, setState] = useState<State>("asking");
  const [ready, setReady] = useState(false);
  const [early, setEarly] = useState<"no" | "up" | "touched">("no");

  const unavailable = useCallback(() => {
    markLoading(false);
    setState("unavailable");
    step("village_failed");
  }, []);

  useEffect(() => {
    if (!canDrawVillage() || diedLoading()) unavailable();
    else setState("village");
  }, [unavailable]);

  const loading = state === "village" && !ready;
  useEffect(() => {
    if (!loading) return;
    markLoading(true);
    const over = () => markLoading(false);
    window.addEventListener("pagehide", over);
    const slow = setTimeout(() => {
      if (!heldParcel()?.kept) setEarly("up");
    }, SLOW_MS);
    return () => {
      over();
      clearTimeout(slow);
      window.removeEventListener("pagehide", over);
    };
  }, [loading]);

  function enter() {
    setEarly("no");
    setReady(false);
    setState("village");
  }

  if (state === "asking") return <VillageLoad />;
  if (state === "unavailable") return <PreviewGate why="unavailable" cell={parcel.cell} onEnter={enter} />;
  if (state === "ended")
    return (
      <PreviewGate
        why="ended"
        cell={parcel.cell}
        onEnter={() => {
          window.history.replaceState(window.history.state, "", "#meet-your-echo");
          enter();
        }}
      />
    );
  const up = early === "touched" || (early === "up" && !ready);
  return (
    <>
      <ParcelCanvas
        {...parcel}
        preview={{
          held: up,
          onEnd: () => setState("ended"),
          onReady: () => setReady(true),
          onFail: unavailable,
        }}
      />
      {up && (
        <div className="absolute inset-0 z-[110]" onFocusCapture={() => setEarly("touched")}>
          <PreviewGate why="loading" ready={ready} cell={parcel.cell} onEnter={() => setEarly("no")} />
        </div>
      )}
    </>
  );
}

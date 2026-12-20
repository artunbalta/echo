"use client";

/**
 * The village's page as the one who carries out what an agent asked for (DECISIONS C125): it listens to Forenod while it is
 * open, and sends their echo out, looks at it or brings it back (`lib/walk.ts`).
 *
 * ONLY WHERE IT IS SWITCHED ON, on their own settings page in Forenod. Everybody else's page asks once whether it is, is told
 * no, and asks again only when they come back to it.
 *
 * WHETHER THEY ARE HERE THEMSELVES is whether any page of the village in this browser was touched in the last twenty seconds:
 * somebody who turns to their agent to ask for this has only just left.
 */
import { useEffect, useRef } from "react";

import type { PlanetWorld } from "@/game/world/PlanetWorld";
import { yawFromHeading, type PlayerLayer } from "@/game/world/playerLayer";
import { Refused, ask } from "@/lib/api";
import { markThere } from "@/lib/atForenod";
import { holdsBrain } from "@/lib/brain/store";
import { ensureIdentity } from "@/lib/identity";
import { momentWords, outcomeWords } from "@/lib/knowable/say";
import { useLang, type Lang } from "@/lib/lang";
import { Courier, village, type Job, type Site } from "@/lib/walk";
import { seenOf, type Words } from "@/lib/walkWords";

import { recapWords } from "./Recap";

/** When somebody last did something in a page of the village, in this browser. */
const TOUCHED_KEY = "echo.village.touched";
const HERE_MS = 20_000;
const NOTE_EVERY_MS = 4000;
const ASK_EVERY_MS = 60_000;

const site: Site = {
  ask: () => ask<{ on: boolean; walk: Job | null }>("/walk"),
  say: async (id, what) => {
    try {
      await ask(`/walk/${id}`, what);
      return true;
    } catch (e) {
      if (e instanceof Refused && (e.status === 409 || e.status === 404)) return false;
      throw e;
    }
  },
};
const wordsIn = (lang: Lang): Words => ({ moment: (kind) => momentWords(lang, kind, null).name, way: (kind, call) => outcomeWords(lang, kind, call), line: (l) => recapWords(lang, l) });
const touchedAt = (): number => {
  try {
    return Number(localStorage.getItem(TOUCHED_KEY)) || 0;
  } catch {
    return 0;
  }
};

/** `standsIn`: whether they have let their echo take their place. `ready`: the village is on the screen, and is one to be sent out from. */
export function useWalk(ready: boolean, cell: string, world: () => PlanetWorld | null, standsIn: boolean): void {
  const lang = useLang();
  const now = useRef({ cell, world, lang });
  now.current = { cell, world, lang };
  const courier = useRef<Courier | null>(null);

  useEffect(() => {
    if (!ready) return;
    const v = village(
      () => now.current.cell,
      () => {
        const w = now.current.world(), ctx = w?.context(), p = ctx?.layer<PlayerLayer>("player"), name = w?.region.village?.settlement.name;
        if (!ctx || !p || !name || p.onRaft()) return null;
        const at = p.position(), [x, y] = ctx.frame.toLocalM(at.x, at.y);
        return { name, at: { x, y, yaw: yawFromHeading(p.mover().heading), speed: 0, activity: "stand" } };
      },
      () => Date.now() - touchedAt() < HERE_MS,
    );
    const c = (courier.current = new Courier(site, v, ({ log, recap }) => seenOf(wordsIn(now.current.lang), log, recap), () => ensureIdentity()));
    let news: EventSource | null = null;
    let asked = 0;
    let gone = false;
    const turn = () => {
      asked = Date.now();
      void c
        .turn()
        .catch(() => {})
        .then(() => {
          if (gone || !c.on) return void (news?.close(), (news = null));
          markThere();
          if (news && news.readyState !== EventSource.CLOSED) return;
          news = new EventSource("/v1/live");
          news.addEventListener("walk", turn);
          // Cut off and back again: whatever was said meanwhile was not heard.
          news.addEventListener("hello", turn);
        });
    };
    const back = () => {
      if (document.visibilityState === "visible" && Date.now() - asked > (c.on ? HERE_MS : ASK_EVERY_MS)) turn();
    };
    let noted = 0;
    const touch = () => {
      if (document.visibilityState !== "visible" || Date.now() - noted < NOTE_EVERY_MS) return;
      noted = Date.now();
      try {
        localStorage.setItem(TOUCHED_KEY, String(noted));
      } catch {
        // Then they are taken to be away, and their echo to go when it is sent.
      }
      v.touched();
    };
    turn();
    const touches = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"] as const;
    for (const k of touches) window.addEventListener(k, touch, { passive: true });
    document.addEventListener("visibilitychange", back);
    const letGo = holdsBrain(() => forget(c));
    return () => {
      gone = true;
      news?.close();
      for (const k of touches) window.removeEventListener(k, touch);
      document.removeEventListener("visibilitychange", back);
      letGo();
      courier.current = null;
    };
  }, [ready]);

  // A no to their echo taking their place is a no to what Forenod has of it as well.
  const let_ = useRef(standsIn);
  useEffect(() => {
    if (let_.current && !standsIn && courier.current) void forget(courier.current);
    let_.current = standsIn;
  }, [standsIn]);
}
/** An erasure does not wait longer than this for a server that is not there, ms. */
const FORGET_MS = 3000;
async function forget(c: Courier): Promise<void> {
  if (!c.on) return;
  const all = async () => {
    await c.forget().catch(() => {});
    await ask("/walks", undefined, "DELETE").catch(() => {});
  };
  await Promise.race([all(), new Promise<void>((ok) => setTimeout(ok, FORGET_MS))]);
}

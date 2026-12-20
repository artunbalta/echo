"use client";

/** Once a day, while the village is open and only with a yes of its own: how their echo plays, in sixty-four numbers (`lib/signature.ts`). */
import { useEffect } from "react";

import { ask } from "@/lib/api";
import { markThere } from "@/lib/atForenod";
import { brain } from "@/lib/brain/client";
import { lendSignature, type Door, type Hands } from "@/lib/signature";

/** Not while the world is still settling, and not again before there can be something new. */
const FIRST_MS = 60_000;
const EVERY_MS = 10 * 60_000;
/** A worker that says nothing for this long is ended. */
const MAKE_MS = 60_000;

const hands: Hands = {
  ask: () => ask<Door>("/shadow"),
  copy: () => brain.copy(),
  make: (text) =>
    new Promise((ok) => {
      const w = new Worker(new URL("../../lib/signature.worker.ts", import.meta.url), { type: "module", name: "echo-signature" });
      const done = (sig: number[] | null) => {
        clearTimeout(late);
        w.terminate();
        ok(sig);
      };
      const late = setTimeout(() => done(null), MAKE_MS);
      w.onmessage = (e: MessageEvent<number[] | null>) => done(e.data);
      w.onerror = () => done(null);
      w.postMessage(text);
    }),
  send: async (x) => {
    // before it goes and not after: an erasure that comes in between has to know of it
    markThere();
    await ask("/shadow", x);
  },
  now: () => Date.now(),
};

/** `ready`: the village is on the screen, somebody is learned from here, and it is their own visit. */
export function useSignature(ready: boolean): void {
  useEffect(() => {
    if (!ready) return;
    let gone = false;
    const look = async () => {
      const came = await lendSignature(hands).catch(() => "cannot" as const);
      if (!gone && came !== "off") timer = setTimeout(look, EVERY_MS);
    };
    let timer = setTimeout(look, FIRST_MS);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [ready]);
}

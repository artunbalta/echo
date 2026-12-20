/**
 * What the tests of a played body (DECISIONS C119) share: the points of invented people, learned in the village without
 * a screen, and the copies made of them. NOBODY REAL IS IN IT: somebody is a seed (`@echo/sim` `invent`).
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Live, compile, newTick, rng, type Compiled, type Probe } from "@echo/brain";
import { MOMENT_KINDS, WORLD_EPOCH, verbsOf } from "@echo/planet";
import { invent, openVillage } from "@echo/sim";
import { ROOM_VILLAGES, type CopySeal, type StandInBrief, type StandInLevel } from "@echo/shared";

import { shared } from "./mind.js";

export const CELL = ROOM_VILLAGES[0]!;
/** The network a page of this repository plays by: the file its one line names, whatever that calls itself. */
const web = (path: string): string => readFileSync(new URL(`../../web/${path}`, import.meta.url), "utf8");
export const NET = (JSON.parse(web(`public${/WEIGHTS = "([^"]+)"/.exec(web("src/lib/brain/weights.ts"))![1]!}`)) as { version: string }).version;
/** A world morning, and the day a village of these tests is on. */
export const MORNING = Date.parse(WORLD_EPOCH) + (12490 + 0.4) * 720_000;

export interface Learned {
  seed: number;
  live: Live;
  copy: Compiled;
  /** As a page hands it over: the text, and what the web app signs of it. */
  text: string;
  seal: CopySeal;
  /** How far they walked themselves. */
  metres: number;
}
export const sealOf = (text: string, net: string): CopySeal => ({ net, sha256: createHash("sha256").update(text).digest("hex") });

/** Somebody invented, who walked for so many minutes and was learned from as a page learns, and the copy of their point. */
export function learned(seed: number, minutes: number, net = NET): Learned {
  const live = new Live({ weights: shared(net)!.net, rand: rng(seed) });
  const v = openVillage({ cell: CELL, day: 12490, hour: 9, seed }), b = v.body({ ref: "body:me", seed: `${seed}` }), who = invent(seed).in(b, 0), row = newTick();
  const probes: Probe[] = [];
  let metres = 0, x = b.x, y = b.y;
  for (let n = 0; n < minutes * 600; n++) {
    v.tick();
    metres += Math.hypot(b.x - x, b.y - y);
    (x = b.x), (y = b.y);
    b.sense(row);
    live.step(row);
    who.tick(row);
    if (n % 25 === 0) probes.push({ sight: structuredClone(live.now.sight), chi: live.now.chi.slice() });
  }
  const copy = compile(live.point, live.net, probes.slice(-128)), text = JSON.stringify(copy);
  return { seed, live, copy, text, seal: sealOf(text, live.net.version), metres };
}

/** A brief where every kind of moment is called its first verb, at the level given. */
export function briefAt(may: StandInLevel, sub: string, exp = Date.now() + 3_600_000, more: Partial<StandInBrief> = {}): StandInBrief {
  const calls: StandInBrief["calls"] = {};
  for (const k of MOMENT_KINDS) calls[k] = { call: verbsOf(k)[0]?.id ?? "on", p: 0.8, may };
  return { sub, exp, calls, ...more };
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export function waitFor(pred: () => boolean, label: string, timeoutMs = 6000): Promise<void> {
  return new Promise((res, rej) => {
    const t0 = Date.now();
    (function loop() {
      if (pred()) return res();
      if (Date.now() - t0 > timeoutMs) return rej(new Error(`timeout waiting for ${label}`));
      setTimeout(loop, 15);
    })();
  });
}

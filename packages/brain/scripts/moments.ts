/**
 * The 256 moments every point is asked about for its signature (src/signature.ts): one each from 256 invented walkers, at a
 * tick drawn by lot once they had been walking for a minute. Made once and kept: a signature means nothing beside one that
 * was asked about other moments.
 *
 *   node --import tsx scripts/moments.ts <records> --out weights/moments.json
 */
import { readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { HZ, History, MOMENTS, PACKED, momentText, newEnc, newTick, rng, unpack } from "../src/index";

const arg = (k: string, d: string) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1]! : d; };
const from = process.argv[2]!, r = rng(20261220);
interface Entry { file: string; seed: number; day: number; split: string }
const all = JSON.parse(readFileSync(join(from, "index.json"), "utf8")), list: Entry[] = (all.records ?? all).filter((e: Entry) => e.split === "train");
const seeds = [...new Set(list.map((e) => e.seed))], taken: number[] = [];
while (taken.length < MOMENTS) taken.push(...seeds.splice(Math.floor(r() * seeds.length), 1));
const moments = taken.map((seed) => {
  const days = list.filter((e) => e.seed === seed), b = readFileSync(join(from, basename(days[Math.floor(r() * days.length)]!.file)));
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength), n = Math.floor(b.length / PACKED), at = 60 * HZ + Math.floor(r() * (n - 60 * HZ)), h = new History(), row = newTick(), e = newEnc();
  for (let i = Math.max(0, at - 120 * HZ); i <= at; i++) unpack(d, i * PACKED, row), h.push(row);
  h.encode(row, e);
  return momentText(e, row);
});
writeFileSync(arg("out", "weights/moments.json"), JSON.stringify({ from: `${MOMENTS} moments of as many invented walkers (seeds, not people). Nobody real.`, made: "2026-12-20", moments }));
console.log(`${moments.length} moments, ${(JSON.stringify(moments).length / 1024).toFixed(0)} KB`);

// Regression and negative control on the 28 *unchanged* exported scripts.
// A synthetic conversation schedule is independent of the hidden policy.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { startStudy, answerStudy } from "../src/lib/first/blindStudy";
import { villageForecast } from "../src/lib/knowable/villageNet";
import { emptyAreas, areas } from "../src/lib/knowable/villageContext";
import type { Visit } from "../src/lib/knowable/visit";
const old: typeof import("../src/lib/first/blindStudy") = await import(
  pathToFileURL(resolve(process.argv[2], "src/lib/first/blindStudy.ts")).href
);
const scripts = JSON.parse(readFileSync(process.argv[3], "utf8")) as { policy: string; echo: number[] }[];
assert.equal(scripts.length, 28);
let seed = 235837312;
const draw = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) + 0.5) / 4294967296;
const resident = () => "r" + Math.floor(draw() * 8);
const sessions = [startStudy(), old.startStudy()].map((s) => new Map([[1, s]]));
function get(prefix: number, k: number): ReturnType<typeof startStudy> {
  const map = sessions[k];
  if (!map.has(prefix)) {
    const prev = get(prefix >> 1, k);
    const branch = k ? old.answerStudy : answerStudy;
    map.set(prefix, branch(prev, prev.count, (prefix & 1) as 0 | 1));
  }
  return map.get(prefix)!;
}
const output = [];
for (const { policy, echo } of scripts) {
  const windows = [0, 0, 0, 0];
  for (const mask of echo) {
    let prefix = 1,
      b = 0,
      a = 0,
      speaker = "";
    const s: Visit = { initial: [], log: [], areas: emptyAreas(), actions: [] };
    for (let j = 0; j < 12; j++) {
      if (j % 2 === 0) {
        speaker = resident();
        for (let t = 0; t < 2; t++) {
          s.areas![areas[Math.floor(draw() * areas.length)]]++;
          s.actions!.push({ domain: "people", kind: "conversation", verb: "ask", resident: resident() });
        }
      }
      const question = get(prefix, 0).current!,
        f = question.forecast!;
      assert.equal(f.p, get(prefix, 1).current!.forecast!.p);
      const trial = villageForecast(s, f.trial!, f.cost, question.topic, speaker);
      const choice = ((mask >> j) & 1) as 0 | 1;
      prefix = prefix * 2 + choice;
      b += (f.p - (1 - choice)) ** 2;
      a += (trial.p[0] - (1 - choice)) ** 2;
      s.log.push({
        speaker,
        scene: j,
        choice,
        cost: f.cost,
        topic: question.topic,
        delegated: false,
        band: Math.floor(draw() * 3) as 0 | 1 | 2,
        forecast: { ...f, p: trial.p[0], trial },
      });
      if (j === 5 || j === 11) {
        const k = j === 5 ? 0 : 2;
        windows[k] += b / (j + 1) / echo.length;
        windows[k + 1] += a / (j + 1) / echo.length;
      }
    }
  }
  output.push({
    policy,
    n: echo.length,
    base6: windows[0],
    noise6: windows[1],
    base12: windows[2],
    noise12: windows[3],
  });
}
console.log(JSON.stringify(output, null, 2));

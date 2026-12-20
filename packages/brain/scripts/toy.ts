/** Records of the tests' somebodies, to try the pipeline on before there is a village: `toy.ts <out> <people> <minutes>`. */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PACKED, pack } from "../src/index";
import { somebody } from "../tests/helpers";
const [out, people, minutes] = [process.argv[2], +process.argv[3], +process.argv[4]];
mkdirSync(out, { recursive: true });
const records = [];
for (let p = 0; p < people; p++) for (const day of [0, 1]) {
  const n = minutes * 600, b = new ArrayBuffer(n * PACKED), d = new DataView(b);
  let i = 0;
  for (const r of somebody(1000 + p, n, day)) pack(r, d, i++ * PACKED);
  const file = `p${1000 + p}-d${day}.bin`;
  writeFileSync(join(out, file), new Uint8Array(b));
  records.push({ file, seed: 1000 + p, day, minutes, ticks: n, split: p < people * 0.75 ? "train" : "test" });
}
writeFileSync(join(out, "index.json"), JSON.stringify({ records }));

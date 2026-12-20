import test from "node:test";
import assert from "node:assert/strict";
import { compare, intact, choose, newVoyage } from "../src/lib/first/voyage";
import { crossingReading } from "../src/lib/first/reading";

test("all 16 crossings have distinct readings in each language and focus on a real sealed prediction", async () => {
  const notes = { en: new Set<string>(), tr: new Set<string>() };
  const seals = new Map<string, number>();
  for (let mask = 0; mask < 16; mask++) {
    let round = newVoyage();
    for (let shift = 3; shift >= 0; shift--) {
      assert.equal(crossingReading(round, "en"), null);
      const prefix = round.choices.join("");
      if (prefix) {
        const sealed = round.forecasts.at(-1)!.p;
        if (seals.has(prefix)) assert.equal(seals.get(prefix), sealed);
        seals.set(prefix, sealed);
      }
      round = await choose(round, (mask >> shift) & 1 ? 1 : 0);
    }
    assert.ok(await intact(round));
    const score = compare({ ...round, opened: true })!;
    for (const lang of ["en", "tr"] as const) {
      const read = crossingReading(round, lang)!;
      assert.ok(read.note.trim());
      notes[lang].add(read.note);
      assert.equal(read.hits, score.hits);
      assert.equal(read.outcomes.length, 4);
      assert.equal(read.outcomes[0], lang === "en" ? "Clue" : "İpucu");
      assert.equal(read.outcomes.filter((x) => x === (lang === "en" ? "Right" : "Doğru")).length, score.hits);
      assert.ok(read.summary.includes(lang === "en" ? "four choices" : "Dört seçim"));
      assert.ok(read.score.includes(String(score.hits)));
      const { focus } = read;
      const observed = round.forecasts.map((f, i) => (score.actual[i] === 0 ? f.p : 10000 - f.p));
      assert.equal(read.chance, observed[focus]);
      assert.equal(read.chance, score.hits === 3 ? Math.max(...observed) : Math.min(...observed));
      if (score.hits < 3) assert.notEqual(score.actual[focus], score.echo[focus]);
      assert.deepEqual(read, crossingReading({ ...round, opened: true, revisit: 1 }, lang));
    }
    assert.equal(round.opened, false);
  }
  assert.equal(notes.en.size, 16);
  assert.equal(notes.tr.size, 16);
  assert.equal(seals.size, 14);
});

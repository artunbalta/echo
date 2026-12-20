/** The twenty villages are there, each with people, things and a way to walk, on one day (C119). */
import test from "node:test";
import assert from "node:assert/strict";
import { CELLS, DRURNSCREE, openVillage } from "../src/index";

test("twenty settled cells, and somebody lives in every one of them", () => {
  assert.equal(CELLS.length, 20);
  assert.equal(new Set(CELLS).size, 20);
  assert.ok(CELLS.includes(DRURNSCREE));
  for (const cell of CELLS) {
    const v = openVillage({ cell, day: 12480, hour: 11, seed: 1 }), g = v.ground, out = v.villagers.filter((p) => p.out);
    assert.ok(v.villagers.length >= 4, `${cell}: ${v.villagers.length} people`);
    assert.ok(out.length >= 1, `${cell}: nobody is out at eleven`);
    assert.ok(v.things.some((t) => t.id === "house") && g.boxes.length >= 3, `${cell}: houses`);
    assert.ok(g.walkable(g.arrival.x, g.arrival.y) && !g.solid(g.arrival.x, g.arrival.y, 0.35), `${cell}: one arrives on one's feet`);
    // from where one arrives to the middle of the village there is a way
    const to = g.standBy(g.centre.x, g.centre.y, 8);
    assert.ok(to && g.way(g.arrival, to).length > 0, `${cell}: a way in`);
  }
});

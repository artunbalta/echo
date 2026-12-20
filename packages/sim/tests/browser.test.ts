/**
 * The village here is the village on the screen: the browser's own layers are mounted, without a renderer, on the same
 * cell and day, and asked the same questions (C119). What they answer differently is a defect in this package.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { scatterRef } from "@echo/planet";
import { fnv, newTick, rng } from "@echo/brain";
import { ARM_M, BODY_M, CAMERA, OTHER_M, SPEAK_M, TILE_M, VERBS, flip, openVillage, wrap } from "../src/index";
import { interactLayer } from "../../../apps/web/src/game/world/interactLayer";
import { FOLLOW_CAMERA } from "../../../apps/web/src/game/world/followCamera";
import { SPEAKING_M } from "../../../apps/web/src/game/world/villagersLayer";
import { CELL, DAY, clock, mountPage } from "./page";

const page = await mountPage(), { ctx, frame, village, layers, camera, me, at, scatter, people } = page;
test.after(page.leave);
const r = rng(fnv("browser")), about = (m: number) => (r() - 0.5) * 2 * m;

test("the numbers are the page's", () => {
  assert.equal(SPEAK_M, SPEAKING_M);
  assert.deepEqual([CAMERA.pitchMin, CAMERA.pitchMax, CAMERA.nearM, CAMERA.farM, CAMERA.radPerPx], [FOLLOW_CAMERA.pitchMin, FOLLOW_CAMERA.pitchMax, FOLLOW_CAMERA.minDistanceM, FOLLOW_CAMERA.maxDistanceM, FOLLOW_CAMERA.orbitRadPerPx]);
  assert.ok(ARM_M === 3 && BODY_M === 0.35 && OTHER_M === 0.3);
});

test("the same plan, the same people, the same trees, the same walls", () => {
  const v = openVillage({ cell: CELL, day: DAY }), g = v.ground;
  assert.deepEqual(g.plan, village.plan);
  assert.deepEqual(g.settlement.people.map((p) => p.id), village.settlement.people.map((p) => p.id));
  assert.deepEqual([g.arrival.x, flip(g.arrival.y)], [village.spawn.x, village.spawn.y]);
  const placed = scatter.placement()!.placed;
  assert.equal(g.props.n, placed.length);
  placed.forEach((p, i) => assert.ok(g.props.x[i] === p.x && g.props.y[i] === flip(p.y) && g.props.cls[i] === p.classId, `prop ${i}`));
  // where a body is stopped, and by what: near the village, and out among the trees
  let hit = 0;
  for (let k = 0; k < 40000; k++) {
    const far = k % 2 ? 70 : 600, x = g.centre.x + about(far), y = g.centre.y + about(far);
    const there = scatter.blockedTile(x / TILE_M, y / TILE_M, BODY_M) || page.walls(x, y, BODY_M);
    assert.equal(g.solid(x, y, BODY_M), there, `at ${x.toFixed(2)}, ${y.toFixed(2)}`);
    if (there) hit++;
    if (k < 8000) assert.equal(g.walkable(x, y) && !g.onDeck(x, y), frame.walkableTile(x / TILE_M, y / TILE_M) && !g.onDeck(x, y), "land");
  }
  assert.ok(hit > 500, `only ${hit} points were in anything`);
});

test("everybody is where the page draws them, at every hour and with somebody in their way", () => {
  const v = openVillage({ cell: CELL, day: DAY, hour: 6, seed: 3 }), b = v.body({ moments: false });
  let seen = 0, aside = 0;
  for (let k = 0; k < 420; k++) {
    // sixteen hours in two-minute strides, and somebody who stands in a new place each time: often in the way
    const out = v.villagers.filter((p) => p.out && !p.atSea), by = out.length && r() < 0.7 ? out[Math.floor(r() * out.length)] : null;
    const x = (by?.x ?? v.ground.centre.x) + about(0.9), y = (by?.y ?? v.ground.centre.y) + about(0.9);
    b.x = x, b.y = y, (b.mover = { ...b.mover, x: x / TILE_M, y: y / TILE_M });
    v.hour01 = 0.25 + (k / 420) * 0.68;
    // and then some moments there, for whoever goes round them
    for (let n = 0; n < 5; n++) {
      v.tick();
      (me.x = x / TILE_M), (me.y = y / TILE_M), (at.hour01 = v.hour01);
      people.update!(0.1, ctx);
      for (const p of v.villagers) {
        const is = people.whereIs(p.id), far = people.distanceTo(p.id);
        assert.equal(p.out, far !== null, `${p.id} at ${(v.hour01 * 24).toFixed(1)} h`);
        if (far !== null) assert.ok(Math.abs(far - Math.hypot(p.x - x, p.y - y)) < 1e-6);
        if (!is) continue;
        seen++;
        if (p.roundOf) aside++;
        const d = Math.hypot(is.x - p.x, flip(is.y) - p.y);
        assert.ok(d < 1e-6, `${p.id} is ${d.toFixed(3)} m off at ${(v.hour01 * 24).toFixed(2)} h`);
        assert.ok(Math.abs(wrap(is.heading + p.heading)) < 1e-6, `${p.id} faces another way`);
      }
      const near = people.nearest(), mine = b.someone();
      assert.equal(mine?.ref ?? null, near ? `villager:${near.id}` : null, "who could be spoken to");
      assert.equal(v.watchers(x, y), people.watchers(x, -y, 30), "who could see");
    }
  }
  assert.ok(seen > 10000 && aside > 100, `${seen} seen, ${aside} in somebody's way`);
});

test("the prompt is on the same thing, wherever one stands and looks", () => {
  const v = openVillage({ cell: CELL, day: DAY, hour: 11, seed: 5, weather: "clear" }), b = v.body();
  v.run(40);
  // what the village's animals and what has come to this one are, the page's layer is told; who is first, it says itself
  layers.set("animals", { name: "animals", nearest: (x: number, y: number, far: number) => {
    let best: object | null = null;
    for (const q of v.beasts) {
      const d = Math.hypot(q.x - x, flip(q.y) - y);
      if (q.out && ["dog", "goat", "hen"].includes(q.animal.kind) && d < far) (far = d), (best = { id: q.animal.id, kind: q.animal.kind, name: null, x: q.x, y: flip(q.y), distanceM: d });
    }
    return best;
  } } as never);
  layers.set("moments", { name: "moments", things: () => b.moments!.seen.filter((o) => o.ax === o.ax).map((o) => ({ ref: o.ref, kind: o.id, x: o.ax, y: flip(o.ay), sizeM: o.sizeM, owners: [], name: o.id })) } as never);
  const prompt = interactLayer({ clock });
  const g = v.ground, row = newTick(), look = () => {
    (me.x = b.x / TILE_M), (me.y = b.y / TILE_M), (at.hour01 = v.hour01);
    // the page's camera looks a little past the body, over its shoulder, down by its pitch: x east, z south
    camera.position.set(0, 0, 0);
    camera.lookAt(Math.cos(b.view) * Math.cos(b.pitch), -Math.sin(b.pitch), Math.sin(b.view) * Math.cos(b.pitch));
    camera.updateMatrixWorld();
    people.update!(0.1, ctx);
    prompt.update!(0.2, ctx);
  };
  const t0 = v.tick.bind(v);
  let same = 0, some = 0;
  const kinds = new Set<string>();
  return prompt.build(ctx, new AbortController().signal).then(() => {
    const places = [g.centre, g.arrival, ...v.things, ...(g.plan.dock ? [{ x: g.plan.dock.root.x, y: flip(g.plan.dock.root.y) }] : [])];
    for (let k = 0; k < 160; k++) {
      const p = places[k % places.length], on = g.standBy(p.x + about(5), p.y + about(5), 6);
      if (!on) continue;
      (b.x = on.x), (b.y = on.y), (b.mover = { ...b.mover, x: on.x / TILE_M, y: on.y / TILE_M, vx: 0, vy: 0 });
      for (let j = 0; j < 12; j++) {
        // a few steps, a turn of the head: what was on the prompt stays on it a little longer, there as here
        b.want({ x: about(1), y: about(1) });
        b.look(b.camHeading + about(0.8), 0.1 + r() * 0.4);
        t0();
        look();
        const it = prompt.nearest(), mine = b.near;
        // the sea is one thing here, and in the page's sense; its prompt names the spot
        assert.equal(mine?.ref ?? null, it?.kind === "water" ? "water" : it?.ref ?? null, `${k}/${j} at ${b.x.toFixed(2)}, ${b.y.toFixed(2)}`);
        same++;
        if (!it || !mine) continue;
        some++;
        kinds.add(mine.id);
        assert.ok(Math.abs(mine.distM - it.distanceM) < 0.006, `${mine.ref}: ${mine.distM} and ${it.distanceM}`);
        // and only its verbs are on offer in the row, in the registry's order
        b.sense(row);
        assert.deepEqual(VERBS[mine.kind].verbs.map((q) => q.id), it.verbs.map((q) => q.id));
      }
    }
    assert.ok(some > 400 && kinds.size > 8, `${some} prompts of ${same}, on ${[...kinds].join(", ")}`);
  });
});

test("the names of things are the world's names", () => {
  const g = openVillage({ cell: CELL, day: DAY }).ground, p = g.props.placed[7];
  assert.equal(g.propRef(7), scatterRef(p.classId, p.x, p.y));
});

/**
 * One tick, written twice (C117, C119): an invented person lives in the village here, the browser's own sense layer is
 * lent the same body in the browser's own village, and the two rows are laid side by side, number by number. A network
 * that has learned from one of them meets the other, and nobody would see it if they were not the same.
 *
 * What is lent and not asked: where the animals are and what has come by (the page's layers for those are the screen's),
 * and what the panels say (`Interact.tsx`: which verbs show, that an act was begun, whose turn it is in a talk). The sea and
 * the border the page finds by looking along thirty-two lines; here they are known, so those numbers are only near.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { G, HEAD, O, PACKED, SIZE, T, groupOf, kindName, newTick } from "@echo/brain";
import { TILE_M, VERBS, flip, inBox, invent, openVillage, wrap } from "../src/index";
import { CELL, DAY, clock, mountPage } from "./page";

const at = new URL("../../../apps/web/src/game/world/senseLayer.ts", import.meta.url);
const here = existsSync(at);

test("a tick of a body here is the tick the page would have written", { skip: here ? false : "the page has no sense layer in this tree" }, async () => {
  const page = await mountPage(), { ctx, layers, me, people } = page;
  const { Sense, senseLayer } = await import(at.href), { createDoings } = await import("../../../apps/web/src/lib/brain/doings");
  try {
    const off = new Map<string, { n: number; worst: number; where: string }>();
    let ticks = 0, seen = 0, sameLook = 0, looked = 0, offers = 0, talks = 0, acts = 0;
    const kinds = new Set<string>();
    for (const [seed, hour] of [[3, 9], [8, 13], [12, 17], [21, 11], [15, 10], [26, 15]]) {
      const v = openVillage({ cell: CELL, day: DAY, hour, seed, weather: "rain" }), b = v.body(), w = invent(seed).in(b, 1), row = newTick();
      // and somebody else near by. On a page the villagers step round its own player and nobody else's, and stop for who speaks
      // to them there; here they do it for every body in the village, so this one is kept from both
      const o = v.body({ ref: "person:o", ...v.ground.standBy(b.x + 6, b.y + 3, 8) }), ow = invent(seed + 100).in(o, 1), orow = newTick();
      o.begin = () => false;
      const village = v as unknown as { bodies: unknown[]; aside(p: unknown, bench: number, dt: number): void }, round = village.aside.bind(v);
      village.aside = (p, bench, dt) => { const all = village.bodies; village.bodies = [b]; round(p, bench, dt); village.bodies = all; };
      const now = { ms: 0 }, doings = createDoings(() => now.ms);
      const bytes = new DataView(new ArrayBuffer(PACKED)), sink = { closed: false, said() {}, open() {}, room: () => bytes, tick() {}, event() {}, rest() {}, forget() {} };
      const sense = new Sense({ chain: { armed: () => true, consent: () => "accepted", subscribe: () => () => {} }, sink, doings, now: () => now.ms });
      sense.attend();
      const theirs: Float32Array = sense.row;
      // the body is the one here; the page's player layer would say the same of it
      layers.set("player", {
        name: "player", position: () => me, seat: () => b.seatedOn(), mover: () => b.mover, view: () => ({ heading: b.view, pitch: b.pitch, boomM: b.zoom }),
        asked: () => { const { x, y, jump } = (b as unknown as { wish: { x: number; y: number; jump: boolean } }).wish, l = Math.hypot(x, y); return { dx: l > 0.1 ? x / l : 0, dy: l > 0.1 ? y / l : 0, jump, run: false, activity: null }; },
        sitting: () => b.seated && b.acting!.verb.holdS === 0, aboard: () => b.aboard !== null, holding: () => b.loaded, actSeconds: () => b.acting?.t ?? null, driven: () => false,
        deckAt: (x: number, y: number) => (v.ground.onDeck(x * TILE_M, y * TILE_M) ? 1 : -Infinity),
      } as never);
      layers.set("animals", { name: "animals", each: (f: (id: string, kind: string, x: number, y: number) => void) => v.beasts.forEach((q) => q.out && f(q.animal.id, q.animal.kind, q.x, flip(q.y))) } as never);
      layers.set("moments", { name: "moments", each: (f: (set: string, id: string, kind: string, x: number, y: number, sizeM: number) => void) => b.moments!.shown.forEach((q) => { const [set, ...id] = q.ref.split(":"); f(set, id.join(":"), kindName(q.kind), q.x, flip(q.y), q.sizeM); }) } as never);
      layers.set("others", { name: "others", each: (f: (id: string, x: number, y: number) => void) => f("o", o.x, flip(o.y)) } as never);
      layers.set("settlement", { name: "settlement", blockedTile: (x: number, y: number, m: number) => page.walls(x * TILE_M, y * TILE_M, m) } as never);
      layers.set("market", { name: "market", blockedTile: (x: number, y: number, m: number) => v.stallUp && inBox(v.ground.stall, x * TILE_M, y * TILE_M, m) } as never);
      layers.set("interact", { name: "interact", marks: () => new Map([...v.taken].map((ref) => [ref, { kind: "taken" }])) } as never);
      layers.set("weather", { name: "weather", weather: () => ({ kind: v.weather }) } as never);
      const layer = senseLayer({ sense, clock }), owed = new Map<number, number>();
      let was = { act: "", talk: "", awaited: false, line: 0 };
      // whoever was kept talking in the run before is not late in this one: a day goes by on the page between them
      people.hold(null);
      for (const h of [0, 0.5, 0.99]) (page.at.hour01 = h), people.update!(0.1, ctx);
      const told = () => {
        const a = b.acting, t = b.talk;
        if (a && `${a.ref}|${a.verb.id}` !== was.act) doings.begun({ ref: a.ref, kind: VERBS[a.kind].id }, a.verb, false);
        else if (!a && was.act) doings.ended(true);
        if (t && t.ref !== was.talk) doings.talkOpened({ id: t.ref.slice(t.ref.indexOf(":") + 1), room: t.ref.startsWith("person:") });
        else if (!t && was.talk) doings.talkClosed(false);
        if (t?.awaited && !was.awaited) doings.waiting(`line ${++was.line}`);
        else if (was.awaited && t && !t.awaited) doings.answering();
        was = { ...was, act: a ? `${a.ref}|${a.verb.id}` : "", talk: t?.ref ?? "", awaited: !!t?.awaited };
        // the prompt, and whoever T would speak to when it is not on somebody
        const n = a || t ? null : b.near, who = a || t || b.aboard || (n && /^(villager|person)$/.test(n.id)) ? null : b.someone();
        doings.offer(n && { ref: n.ref, kind: n.id, x: n.x, y: flip(n.y), sizeM: n.sizeM }, n?.verbs ?? []);
        doings.offerTalk(who && { id: who.ref.slice(who.ref.indexOf(":") + 1), room: who.ref.startsWith("person:") });
      };
      for (let n = 0; n < 1800; n++) {
        // whoever is spoken to stands still for it, as the page's panel has them do (`VillagerTalk.tsx`)
        people.hold(b.talk?.villager?.id ?? null);
        v.tick();
        (me.x = b.x / TILE_M), (me.y = b.y / TILE_M), (page.at.hour01 = v.hour01);
        people.update!(0.1, ctx);
        if (!n) await layer.build(ctx, new AbortController().signal), people.update!(0.1, ctx);
        told();
        sense.touched = (b as unknown as { touched: boolean }).touched;
        now.ms = n * 100;
        // a frame falls on every tick, so there is nothing to read between two of them
        b.sense(row);
        layer.beforeRender(ctx);
        ticks++;
        const say = (name: string, a: number, c: number, give: number) => {
          const d = Math.abs(/turn|yawRel|dYaw|bearing|screen/.test(name) ? wrap(a - c) : a - c), q = off.get(name) ?? { n: 0, worst: 0, where: "" };
          if (d > give) q.n++;
          if (d > q.worst) (q.worst = d), (q.where = `seed ${seed} tick ${n}: ${a.toFixed(3)} here, ${c.toFixed(3)} there`);
          off.set(name, q);
        };
        for (const name of ["speed", "turn", "run", "jump", "stillS", "goingS", "state", "act", "actK", "holding", "seated", "aboard", "indoors", "talking", "awaited", "stepF", "stepR", "yawRel", "pitch", "zoom", "dYaw", "dPitch", "inF", "inR", "idleS", "hourSin", "hourCos", "weather", "novelty", "watchers", "source", "begunKind", "begunVerb", "n"] as const)
          say(name, row[T[name]], theirs[T[name]], name === "idleS" || name === "stillS" || name === "goingS" ? 0.051 : 2e-3);
        for (let i = 0; i < 8; i++) say(`free ${i}`, row[T.free + i], theirs[T.free + i], 0);
        if (n > 40) for (const name of ["edgeM", "waterM"] as const) say(name, row[T[name]], theirs[T[name]], 3 + 0.2 * row[T[name]]);
        // what is in view: the same things in the same order, the sea apart, whose spot is only near; which moves the end of
        // the list too, so what stands there may come onto it some ticks sooner on one side (`seenS`)
        const things = (r: Float32Array) => Array.from({ length: r[T.n] }, (_, i) => HEAD + i * SIZE).filter((q) => groupOf(r[q + O.kind]) !== G.water);
        const mine = things(row), page2 = things(theirs);
        const lookAt = (r: Float32Array) => { for (let i = 0; i < r[T.n]; i++) if (r[HEAD + i * SIZE + O.slot] === r[T.look]) return r[HEAD + i * SIZE + O.distM]; return 0; };
        // The spot of the sea is only near, so whether the eye is on it is too; and of two things on one spot (the well and what is
        // done at it) the eye may be on either. How long a thing has been looked at runs on from there: what the two differ by
        // after such a tick is owed to it, and only what is not is a difference.
        const lookedKind = (r: Float32Array) => { for (let i = 0; i < r[T.n]; i++) if (r[HEAD + i * SIZE + O.slot] === r[T.look]) return groupOf(r[HEAD + i * SIZE + O.kind]); return -1; };
        const sea = lookedKind(row) === G.water || lookedKind(theirs) === G.water;
        const either = row[T.look] !== theirs[T.look] && Math.abs(lookAt(row) - lookAt(theirs)) < 0.01;
        if (sea || either) for (const p of mine) {
          const q = page2.find((z) => theirs[z + O.kind] === row[p + O.kind] && Math.abs(theirs[z + O.distM] - row[p + O.distM]) < 0.01 && Math.abs(wrap(theirs[z + O.bearing] - row[p + O.bearing])) < 0.01);
          if (q !== undefined) owed.set(row[p + O.slot], row[p + O.lookedS] - theirs[q + O.lookedS]);
        }
        for (let i = 0; i < Math.min(mine.length, page2.length, 22); i++) {
          const p = mine[i], q = page2[i];
          seen++;
          kinds.add(kindName(row[p + O.kind]));
          if (row[p + O.verbs]) offers++;
          for (const name of ["kind", "bearing", "screen", "distM", "closing", "faces", "seenS", "lookedS", "verbs", "met", "speed"] as const) say(`a thing's ${name}`, row[p + O[name]], theirs[q + O[name]] + (name === "lookedS" ? owed.get(row[p + O.slot]) ?? 0 : 0), name === "closing" ? 0.02 : name === "seenS" ? 1 : name === "lookedS" ? 0.051 : 2e-3);
        }
        if (row[T.look] && !sea) looked++, Math.abs(lookAt(row) - lookAt(theirs)) < 0.01 && sameLook++;
        if (row[T.begunVerb]) (VERBS[row[T.begunKind]].verbs[row[T.begunVerb] - 1].id === "talk" ? talks++ : acts++);
        o.sense(orow);
        w.tick(row);
        ow.tick(orow);
      }
    }
    const bad = [...off].filter(([, q]) => q.n > 0).sort((a, b2) => b2[1].n - a[1].n);
    console.log(`# ${ticks} ticks, ${seen} things of ${kinds.size} kinds, ${offers} on offer, ${acts} acts and ${talks} talks begun; looked at alike ${sameLook} of ${looked}`);
    for (const [name, q] of bad) console.log(`#   ${name}: ${q.n} off, worst ${q.worst.toFixed(3)} (${q.where})`);
    assert.ok(seen > 200000 && kinds.size > 20 && offers > 5000 && acts > 10 && talks > 1);
    // of the body, the eye, the hour, the ground and who is about: nothing
    assert.deepEqual(bad.filter(([n]) => !n.startsWith("a thing's")).map(([n]) => n), []);
    // of the things: two that count exactly the same may stand in either order, and the page remembers for a tick where a passer was
    for (const [name, q] of bad) assert.ok(q.n < seen / 1000, `${name}: ${q.n} of ${seen}`);
    assert.ok(sameLook > looked * 0.995);
  } finally {
    page.leave();
  }
});

/**
 * Nobody looks like anybody else (DECISIONS C132): what each villager wears, chosen from who they are, and
 * how a body's texture is read to dress it.
 *
 * Run:  node --import tsx --test apps/web/tests/dress.test.mts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

import { CHILD_TOPS, GREYS, HAIRS, HOODED, SKINS, distinctDresses, dressFor, dressSignature, dressVillage, type Kin } from "../src/game/world/dress";
import { distinctLooks, lookFor } from "../src/game/world/crowd";
import { CLUSTERS, REGION, REGIONS, ROLE, coverage, regionOfBone, rolesFor, type Group } from "../src/game/world/wardrobe";

const violet = (hex: number) => {
  const hsl = { h: 0, s: 0, l: 0 };
  new THREE.Color(hex).getHSL(hsl);
  return Math.abs(hsl.h - 0.75) < 0.06 && hsl.s >= 0.15;
};

async function villageOn(cell: string, day: number) {
  const { createRequire } = await import("node:module");
  const require_ = createRequire(import.meta.url);
  const SERVER_ONLY = require_.resolve("server-only");
  require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;
  const { planet } = await import("../src/lib/planet");
  const P = await import("@echo/planet");
  const { field, calibration, commons, world } = planet();
  const village = P.villageAt(world.seed, cell, field, calibration, world.radiusKm, { commons: commons.cells, day })!;
  return { P, village };
}

test("C132: in a village nobody alive looks like anybody else, and nobody wears the wrong age's body", async () => {
  // Drurnscree on the evening the twins were seen, and the bigger Senstrand.
  for (const [cell, day, least, kinds] of [["84dcee5ffffffff", 12588, 10, 5], ["843f6a1ffffffff", 12588, 30, 8], ["843f6a1ffffffff", 4960, 40, 9]] as const) {
    const { P, village } = await villageOn(cell, day);
    const people = village.settlement.people;
    const alive = (q: Kin) => {
      const p = q as (typeof people)[number];
      return p.birthDay <= day && p.deathDay > day;
    };
    const dresses = dressVillage(people, (q) => P.ageYears(q as never, day), (q) => P.occupationOn(q as never, day), alive);
    const living = people.filter(alive);
    assert.ok(living.length >= least, `only ${living.length} living in ${cell}`);
    const seen = new Map<string, string>();
    const bodies = new Set<number>();
    for (const p of living) {
      const d = dresses.get(p.id)!;
      const sig = dressSignature(d);
      assert.ok(!seen.has(sig), `${p.id} looks like ${seen.get(sig)}: ${sig}`);
      seen.set(sig, p.id);
      bodies.add(d.model);
      const age = P.ageYears(p, day);
      assert.ok(d.model !== 0 && d.model !== 4, `${p.id} wears body ${d.model}`);
      if (age < 13) assert.ok(HOODED.has(d.model), `a child of ${age.toFixed(0)} in body ${d.model}`);
      if (age >= 20) assert.ok(!HOODED.has(d.model), `a grown-up of ${age.toFixed(0)} in a child's body`);
      for (const c of [d.top, d.top2, d.bottom, d.shoes]) assert.ok(!violet(c), `${p.id} is dressed in violet`);
    }
    assert.ok(bodies.size >= kinds, `only ${bodies.size} bodies among ${living.length} in ${cell}`);
    // Brothers and sisters each wear their own top.
    const families = new Map<string, string[]>();
    for (const p of living) if (p.parents) {
      const d = dresses.get(p.id)!;
      families.set(p.parents.join("/"), [...(families.get(p.parents.join("/")) ?? []), `${d.model}:${d.top}`]);
    }
    for (const [k, tops] of families) assert.equal(new Set(tops).size, tops.length, `the children of ${k} share a top`);
  }
});

test("C132: the children of one game never look alike, whatever the moment", () => {
  for (let n = 0; n < 300; n++) {
    const looks = [0, 1, 2, 3].map((i) => lookFor(`moment:game-${n}:${i}`, "farmer", 7 + i * 2, i % 2 ? "f" : "m"));
    distinctLooks(looks);
    const tops = new Set(looks.map((l) => `${l.dress.model}:${l.dress.top}`));
    assert.equal(tops.size, looks.length, `game ${n}: two children in one top`);
    // The far crowd's colours follow the near bodies'.
    for (const l of looks) assert.equal(l.cloth.getHex(), new THREE.Color(l.dress.top).getHex());
  }
  // Without the pass, the same cast does share tops somewhere: the test is not vacuous.
  let clashes = 0;
  for (let n = 0; n < 300; n++) {
    const looks = [0, 1, 2, 3].map((i) => lookFor(`moment:game-${n}:${i}`, "farmer", 7 + i * 2, i % 2 ? "f" : "m"));
    if (new Set(looks.map((l) => `${l.dress.model}:${l.dress.top}`)).size < looks.length) clashes++;
  }
  assert.ok(clashes > 10, `only ${clashes} casts would have clashed`);
});

test("C132: a child has the parents' colouring, not a stranger's, and the old go grey", () => {
  const family: (Kin & { age: number })[] = [
    { id: "x/mother", sex: "f", birthDay: 0, parents: null, age: 40 },
    { id: "x/father", sex: "m", birthDay: 0, parents: null, age: 44 },
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ id: `x/child${i}`, sex: (i % 2 ? "f" : "m") as "f" | "m", birthDay: 0, parents: [0, 1] as const, age: 4 + i * 2 })),
  ];
  const dresses = dressVillage(family, (p) => (p as (typeof family)[number]).age, () => "farmer");
  const [mother, father] = [dresses.get("x/mother")!, dresses.get("x/father")!];
  const lo = Math.min(SKINS.indexOf(mother.skin as never), SKINS.indexOf(father.skin as never));
  const hi = Math.max(SKINS.indexOf(mother.skin as never), SKINS.indexOf(father.skin as never));
  for (const p of family.slice(2)) {
    const d = dresses.get(p.id)!;
    const s = SKINS.indexOf(d.skin as never);
    assert.ok(s >= lo - 1 && s <= hi + 1, `${p.id}'s skin ${s} is not between the parents' ${lo}…${hi}`);
    const h = HAIRS.indexOf(d.youngHair as never);
    const ph = [HAIRS.indexOf(mother.youngHair as never), HAIRS.indexOf(father.youngHair as never)];
    assert.ok(ph.some((x) => Math.abs(x - h) <= 1), `${p.id}'s hair is nobody's in the family`);
  }
  const old = dressFor({ id: "x/old", age: 82, sex: "m", occupation: "farmer" });
  assert.ok((GREYS as readonly number[]).includes(old.hair), "an old man's hair has not greyed");
  const kid = dressFor({ id: "x/kid", age: 8, sex: "m", occupation: "farmer" });
  assert.ok((CHILD_TOPS as readonly number[]).includes(kid.top));
});

test("C132: a crowd of a hundred children is never one child, even before the nobody-twice pass", () => {
  const looks = Array.from({ length: 100 }, (_, i) => dressFor({ id: `kid-${i}`, age: 6 + (i % 7), sex: i % 2 ? "f" : "m" }));
  for (const key of ["top", "bottom", "hair", "skin"] as const) {
    const kinds = new Set(looks.map((d) => d[key]));
    assert.ok(kinds.size >= 5, `only ${kinds.size} ${key}s among a hundred children`);
  }
  const bags = looks.filter((d) => d.bag).length;
  assert.ok(bags > 10 && bags < 60, `${bags} of 100 children carry a bag`);
  const before = new Set(looks.map(dressSignature)).size;
  distinctDresses(looks);
  assert.equal(new Set(looks.map(dressSignature)).size, 100);
  assert.ok(before > 60, `only ${before} distinct before the pass`);
});

// A body as the wardrobe reads it: colour groups, each with where (in which region) it is worn.
const group = (hex: number, where: Partial<Record<keyof typeof REGION, number>>): Group => {
  const c = new THREE.Color(hex); // linear
  const counts = new Array(REGIONS).fill(0);
  for (const [k, n] of Object.entries(where)) counts[REGION[k as keyof typeof REGION]] = n;
  return { mean: [c.r, c.g, c.b], counts };
};
const roleOf = (roles: Uint8Array, k: number, region: keyof typeof REGION) => roles[k * REGIONS + REGION[region]];

test("C132: a hoodie is the top, hood and shaded side included; the bag on it is not; jeans, shoes, hair and skin are what they are", () => {
  const groups = [
    group(0xe8c09c, { head: 260, face: 360, hand: 700, arm: 50 }), // skin
    group(0x91a680, { head: 120, torso: 600, arm: 1600, leg: 400 }), // the hoodie, lit
    group(0x5e715b, { head: 20, torso: 150, arm: 50 }), // the hoodie, shaded
    group(0x505451, { torso: 1400, arm: 440, leg: 180, foot: 20 }), // the bag
    group(0x1e1d19, { head: 1100, face: 270, torso: 170, arm: 150 }), // hair, and the bag's straps
    group(0xa5c0d4, { leg: 970 }), // jeans
    group(0xdddcd4, { arm: 150, leg: 250, foot: 820 }), // white trainers
  ];
  while (groups.length < CLUSTERS) groups.push(group(0x808080, {}));
  const hooded = rolesFor(groups, true);
  assert.equal(roleOf(hooded, 0, "face"), ROLE.skin);
  assert.equal(roleOf(hooded, 1, "torso"), ROLE.top);
  assert.equal(roleOf(hooded, 1, "head"), ROLE.top, "the hood is the hoodie's");
  assert.equal(roleOf(hooded, 1, "leg"), ROLE.top, "the hem over the hips is still the hoodie");
  assert.equal(roleOf(hooded, 2, "arm"), ROLE.top, "the shaded side is the same top");
  assert.equal(roleOf(hooded, 3, "torso"), ROLE.top2, "the bag is not the top");
  assert.equal(roleOf(hooded, 3, "foot"), ROLE.shoes, "whatever is on the feet is footwear");
  assert.equal(roleOf(hooded, 4, "head"), ROLE.hair);
  assert.equal(roleOf(hooded, 4, "face"), ROLE.hair, "brows are the hair's colour");
  assert.equal(roleOf(hooded, 4, "torso"), ROLE.top2);
  assert.equal(roleOf(hooded, 5, "leg"), ROLE.bottom);
  assert.equal(roleOf(hooded, 6, "foot"), ROLE.shoes);
  assert.equal(roleOf(hooded, 6, "face"), ROLE.keep, "the whites of the eyes are no shoe");
  // The same colours on a body without a hood: green on the head is a strand of hair, not a hood.
  assert.notEqual(roleOf(rolesFor(groups, false), 1, "head"), ROLE.top);
});

test("C132: brown cloth is not skin, and a bald head is", () => {
  const groups = [
    group(0xca7f63, { head: 380, face: 560, hand: 1360, arm: 30 }), // skin
    group(0x705137, { head: 80, face: 45, torso: 120, arm: 610, leg: 860, hand: 15 }), // a brown suit, skin-coloured
    group(0x927155, { head: 250, face: 145, torso: 40, arm: 270, hand: 80, leg: 1330 }), // trousers, and the scalp's shade
    group(0x8d807c, { head: 1330, face: 34, arm: 67 }), // grey hair
  ];
  while (groups.length < CLUSTERS) groups.push(group(0x808080, {}));
  const roles = rolesFor(groups);
  assert.equal(roleOf(roles, 0, "hand"), ROLE.skin);
  assert.equal(roleOf(roles, 1, "arm"), ROLE.bottom, "a suit's cloth is cloth");
  assert.notEqual(roleOf(roles, 2, "leg"), ROLE.skin);
  assert.equal(roleOf(roles, 2, "head"), ROLE.skin, "a skin-coloured bit of the head is scalp");
  assert.equal(roleOf(roles, 3, "head"), ROLE.hair);
});

test("C132: bones and texels are placed on the body", () => {
  assert.equal(regionOfBone("mixamorig:Head"), REGION.head);
  assert.equal(regionOfBone("mixamorig:Neck"), REGION.head);
  assert.equal(regionOfBone("mixamorig:LeftHandIndex2"), REGION.hand);
  assert.equal(regionOfBone("mixamorig:RightForeArm"), REGION.arm);
  assert.equal(regionOfBone("mixamorig:LeftShoulder"), REGION.arm);
  assert.equal(regionOfBone("mixamorig:Spine2"), REGION.torso);
  assert.equal(regionOfBone("mixamorig:Hips"), REGION.leg);
  assert.equal(regionOfBone("mixamorig:RightUpLeg"), REGION.leg);
  assert.equal(regionOfBone("mixamorig:LeftToeBase"), REGION.foot);
  // Two triangles: the left half of the texture is the torso's, a corner of the right is a hand's.
  const uv = [0, 0, 0.5, 0, 0, 1, 0.5, 0, 0.5, 1, 0, 1, 0.75, 0.75, 1, 0.75, 1, 1];
  const attr = { count: 9, getX: (i: number) => uv[i * 2]!, getY: (i: number) => uv[i * 2 + 1]! };
  const regions = new Float32Array([2, 2, 2, 2, 2, 2, 4, 4, 4]);
  const cover = coverage(16, attr, null, regions);
  const count = (r: number) => cover.reduce((a, x) => a + (x === r ? 1 : 0), 0);
  assert.equal(count(REGION.torso), 128, "the torso covers half");
  assert.ok(count(REGION.hand) > 4 && count(REGION.hand) < 32, `the hand covers ${count(REGION.hand)}`);
  assert.equal(count(-1) + count(REGION.torso) + count(REGION.hand), 256);
});

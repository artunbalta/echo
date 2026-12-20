/**
 * What is carried is in the hands (DECISIONS C132): the arms posed to hold it, the thing put where the hands
 * the body was drawn with are, and nothing carried put beside a body by a formula.
 *
 * Run:  node --import tsx --test apps/web/tests/carry.test.mts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";

import { holdBetween, onShoulder } from "../src/game/world/carry";
import { Crowd, lookFor, type Pose } from "../src/game/world/crowd";

const look = lookFor("carrier", "farmer", 35, "f");
const grip = new THREE.Matrix4(), right = new THREE.Vector3(), left = new THREE.Vector3();

/** The hands over one stride, walking towards +z (yaw 0), with `load`. */
function stride(load: Pose["load"], activity: Pose["activity"] = "walk") {
  const crowd = new Crowd(2, 1.6);
  const out: { right: THREE.Vector3; left: THREE.Vector3 }[] = [];
  for (let t = 0; t < 1.2; t += 1 / 30) {
    crowd.begin();
    crowd.pose({ x: 0, y: 0, z: 0, yaw: 0, activity, speed: activity === "walk" ? 1 : 0, time: t, phase0: 0, load }, look);
    crowd.hands(grip, right, left);
    out.push({ right: right.clone(), left: left.clone() });
    crowd.end();
  }
  return out;
}
const spread = (xs: number[]) => Math.max(...xs) - Math.min(...xs);

test("C132: a basket carried in front is between both hands, at the waist, in front, and the arms do not swing", () => {
  const thing = new THREE.Object3D();
  const free = stride(undefined);
  const held = stride("front");
  for (const { right: r, left: l } of held) {
    holdBetween(thing, r, l, 0.1, 0);
    const mid = r.clone().add(l).multiplyScalar(0.5);
    assert.ok(Math.abs(thing.position.distanceTo(mid) - 0.1) < 1e-9, "not hung from the hands");
    assert.ok(mid.z > 0.15, `the hands are not in front of the body: ${mid.z.toFixed(2)}`);
    assert.ok(mid.y > 0.7 && mid.y < 1.25, `the hands are not at the waist: ${mid.y.toFixed(2)}`);
    assert.ok(r.distanceTo(l) > 0.15 && r.distanceTo(l) < 0.55, `the hands are ${r.distanceTo(l).toFixed(2)} apart`);
  }
  // An empty hand swings with the stride; a hand under a basket stays with it.
  const swingFree = spread(free.map((h) => h.right.z));
  const swingHeld = spread(held.map((h) => h.right.z));
  assert.ok(swingFree > 0.15, `an empty hand swung only ${swingFree.toFixed(2)}`);
  assert.ok(swingHeld < swingFree / 4, `the carrying hand swings ${swingHeld.toFixed(2)}`);
  // Both hands move together, so the basket does not tilt out of them.
  assert.ok(spread(held.map((h) => h.right.y - h.left.y)) < 0.03);
});

test("C132: something held out to somebody is further forward and higher than a basket carried", () => {
  const front = stride("front", "stand").at(-1)!;
  const offer = stride("offer", "stand").at(-1)!;
  const mid = (h: { right: THREE.Vector3; left: THREE.Vector3 }) => h.right.clone().add(h.left).multiplyScalar(0.5);
  assert.ok(mid(offer).z > mid(front).z + 0.08, "held out no further than carried");
  assert.ok(mid(offer).y > mid(front).y, "held out no higher than carried");
});

test("C132: a sack on the shoulder is above the hand that holds it there, and that hand is up by the head", () => {
  const sack = new THREE.Object3D();
  for (const h of stride("shoulder")) {
    // Up by the head: an empty hand hangs at about 0.57 m on this body, one under a basket at 0.88 m.
    assert.ok(h.right.y > 1.1, `the hand holding the sack is at ${h.right.y.toFixed(2)}`);
    onShoulder(sack, h.right, 0, 1, 1);
    assert.ok(sack.position.y > h.right.y, "the sack is below the hand");
    assert.ok(sack.position.distanceTo(h.right) < 0.2, "the sack is not at the hand");
  }
  // The other hand is free to swing.
  assert.ok(spread(stride("shoulder").map((h) => h.left.z)) > 0.1);
});

test("C132: the moments put nothing carried beside a body by a formula", () => {
  const src = readFileSync(new URL("../src/game/world/momentsLayer.ts", import.meta.url), "utf8");
  assert.ok(!/place\((?:P\.fishBasket|P\.loaf|basket!),\s*along\(\{\s*x:\s*f\.x/.test(src), "a basket is put beside a walker");
  assert.ok(!/place\(P\.loaf/.test(src), "the loaf is put in the air");
  assert.ok(!/place\(P\.fishBasket/.test(src), "the fish basket is put in the air");
  assert.ok(/holdBetween\(f\.carry\.thing, palmA, palmB/.test(src), "what is carried is not put between the palms");
});

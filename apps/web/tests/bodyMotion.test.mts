import test from "node:test";
import assert from "node:assert/strict";
import { Bone, Object3D, Quaternion, Vector3 } from "three";
import { HangingLoad, phraseBeat, PoseFollow, speechBeat } from "../src/game/world/bodyMotion";
import { doorContact, reachPalm } from "../src/game/world/actionContact";
import { createMeasureChain } from "../src/game/world/measure";
import { type HouseFootprint } from "../src/game/world/settlementLayer";
import { buildCharacter } from "../src/game/three/character";
import { gestureCharacter } from "../src/game/three/gestures";

test("gestures come to rest and use a single leading hand", () => {
  for (let offset=0; offset<7;offset+=1.1) {
    let quiet=0, peak=0;
    for (let i=0; i<600; i++) {
      const l=speechBeat(i/60,offset,-1), r=speechBeat(i/60,offset,1);
      assert.equal(l*r,0);
      if (l+r===0) quiet++;
      peak=Math.max(peak,l+r);
    }
    assert.ok(quiet>100 && peak>0.92);
  }
});

test("hands ease independently of frame rate, planted feet and a new actor snap to target", () => {
  function animate(hz:number) {
    const hand = new Bone(), foot = new Bone(), end = new Quaternion().setFromAxisAngle(new Vector3(0,1,0),1.3);
    hand.name="LeftHand"; foot.name="LeftFoot";
    const follow = new PoseFollow([hand,foot]);
    follow.update(0,0,true,true);
    for(let i=0;i<hz/10;i++){
      hand.quaternion.copy(end);foot.quaternion.copy(end);
      follow.update(1/hz,0,true,false);
      assert.ok(foot.quaternion.angleTo(end)<1e-6);
    }
    const distance = hand.quaternion.angleTo(end);
    assert.ok(distance>0.1 && distance<0.5);
    hand.quaternion.identity();
    follow.update(1/hz,0,true,true);
    assert.equal(hand.quaternion.w,1);
    return distance;
  }
  assert.ok(Math.abs(animate(30)-animate(120))<1e-6);
});


test("the approach follows the door planks and the actual offset on each facade", () => {
  for (let i=0; i<32; i++) {
    const heading = i * Math.PI / 16;
    const house = {x:43,y:61,heading,house:{depthM:6,door:-1.13,floor:2}} as HouseFootprint;
    const point = doorContact(house);
    const dx = point.x-house.x, dy=point.y-house.y;
    assert.ok(Math.abs(dx*Math.cos(heading)+dy*Math.sin(heading)-3.112)<1e-6);
    assert.ok(Math.abs(dx*Math.sin(heading)-dy*Math.cos(heading)+1.13)<1e-6);
    assert.ok(Math.abs(Math.hypot(point.x-point.standX,point.y-point.standY)-0.51)<1e-6);
    assert.ok((point.x-point.standX)*Math.cos(heading)+(point.y-point.standY)*Math.sin(heading)<0);
  }
});

test("the wrist meets a reachable target and the arm cannot stretch through a wall", () => {
  for (const side of [-1,1]) {
    const root=new Bone(), upper=new Bone(), lower=new Bone(), wrist=new Bone();
    root.add(upper);upper.add(lower);lower.add(wrist);
    root.scale.setScalar(.01);
    upper.position.set(0,140,0);
    lower.position.y=28; wrist.position.y=23;
    root.updateMatrixWorld(true);
    const palm = () => wrist.localToWorld(new Vector3(0,6,0));
    const goal = new Vector3(side*.095,1.375,.48);
    reachPalm(upper,lower,wrist,goal,0,side,1);
    assert.ok(palm().distanceTo(goal)<.001);
    reachPalm(upper,lower,wrist,new Vector3(0,1.4,20),0,side,1);
    assert.ok(palm().distanceTo(upper.getWorldPosition(new Vector3())) <= .57001);
    assert.equal(lower.position.length(),28);
    assert.equal(wrist.position.length(),23);
  }
});

test("a preview cannot arm the collector or change stored consent", () => {
  const guest = createMeasureChain({preview:true});
  try {
    guest.accept();
    assert.equal(guest.consent(),"unset");
    assert.equal(guest.armed(),false);
  } finally {
    guest.dispose();
  }
});


test("all three audible knocks have a separate strike and recoil", () => {
  const actor = buildCharacter("visitor", true);
  let impacts = 0, contacts = 0, touching = false;
  for (let i = 0; i <= 120; i++) {
    const frame = gestureCharacter(actor, "knock", { t: i / 100, holdS: 1.2, ahead: .32, side: 0, up: .8 });
    const now = (frame.R?.[2] ?? 0) >= .295;
    if (now && !touching) contacts++;
    if (frame.released > impacts) {
      assert.equal(now, true);
      impacts = frame.released;
    }
    touching = now;
  }
  assert.equal(contacts, 3);
  assert.equal(impacts, 3);
  assert.equal(touching, false);
});

test("a swinging load stays on the hand, settles at rest and resets after a teleport", () => {
  for (const hz of [30, 60, 120]) {
    const load = new HangingLoad(), prop = new Object3D(), palm = new Vector3();
    const length = .265;
    let max = 0;
    for (let i = 0; i <= hz * 4; i++) {
      const t = i / hz;
      palm.set(.22 * Math.sin(4 * Math.min(2,t)), 1.1, Math.min(2,t) * .8);
      load.place(prop, palm, length, t * 1.35, t);
      const handle = new Vector3(0,length,0).applyQuaternion(prop.quaternion).add(prop.position);
      assert.ok(handle.distanceTo(palm) < 1e-9);
      const sway = Math.hypot(prop.position.x - palm.x, prop.position.z - palm.z);
      assert.ok(sway <= length * .291);
      max = Math.max(max, sway);
    }
    assert.ok(max > .02);
    assert.ok(Math.abs(prop.position.x - palm.x) < .002);
    palm.x += 6;
    load.place(prop, palm, length, 1.5, 4 + 1/hz);
    assert.equal(prop.position.x, palm.x);
    assert.equal(prop.position.z, palm.z);
  }
});

test("each phrase starts at rest and leaves pauses between asymmetric accents", () => {
  for (const phase of [0, .79, 1.2, 3.7, 8]) {
    let rest = 0, active = 0;
    for (let i = -30; i < 600; i++) {
      const l = phraseBeat(i/60, phase, -1), r = phraseBeat(i/60, phase, 1);
      assert.equal(l * r, 0);
      if (i <= 0) assert.equal(l + r, 0);
      if (l + r === 0) rest++;
      if (l + r > .55) active++;
    }
    assert.ok(rest > 80 && active > 90);
  }
});

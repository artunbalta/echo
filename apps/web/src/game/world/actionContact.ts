import { Bone, MathUtils, Quaternion, Vector3 } from "three";
import type { HouseFootprint } from "./settlementLayer";

// The registry point is the doorstep where neighbours stand. The visible
// panel is offset along the facade, and its outside face sits on the planks.
export function doorContact(f: HouseFootprint) {
  const c = Math.cos(f.heading), s = Math.sin(f.heading);
  const depth = f.house.depthM / 2 + 0.112;
  const x = f.x + c * depth + s * f.house.door;
  const y = f.y + s * depth - c * f.house.door;
  return { x, y, floor: f.house.floor, standX: x + c * 0.51, standY: y + s * 0.51 };
}

const shoulder = new Vector3(), wrist = new Vector3(), elbow = new Vector3(), goal = new Vector3();
const direction = new Vector3(), bend = new Vector3(), target = new Vector3();
const from = new Vector3(), to = new Vector3(), orientation = new Quaternion(), delta = new Quaternion();

function aim(bone: Bone, pivot: Vector3, end: Vector3, at: Vector3) {
  from.subVectors(end, pivot).normalize();
  to.subVectors(at, pivot).normalize();
  delta.setFromUnitVectors(from, to);
  bone.getWorldQuaternion(orientation);
  delta.multiply(orientation);
  bone.parent!.getWorldQuaternion(orientation);
  bone.quaternion.copy(orientation.invert()).multiply(delta);
}

/** Solve in world metres on the actual skin, with the elbow below and to
 * the outside of the line of reach. Use the palm, not the wrist, as the tip.
 * Targets beyond the reach of this particular skeleton never stretch it. */
export function reachPalm(upper: Bone, lower: Bone, hand: Bone, at: Vector3, yaw: number, side: number, weight: number) {
  if (weight <= 0) return;
  upper.getWorldPosition(shoulder);
  lower.getWorldPosition(elbow);
  hand.updateWorldMatrix(true, false);
  wrist.set(0, 6, 0).applyMatrix4(hand.matrixWorld);
  target.copy(wrist).lerp(at, Math.min(weight, 1));
  const a = shoulder.distanceTo(elbow), b = elbow.distanceTo(wrist);
  direction.subVectors(target, shoulder);
  const length = direction.length();
  if (Math.min(length, a, b) < 1e-5) return;
  direction.divideScalar(length);
  const d = MathUtils.clamp(length, Math.abs(a - b) + 0.0001, a + b - 0.0001);
  target.copy(shoulder).addScaledVector(direction, d);
  bend.set(Math.cos(yaw) * side * 0.38 - Math.sin(yaw) * 0.26, -1, -Math.sin(yaw) * side * 0.38 - Math.cos(yaw) * 0.26);
  bend.addScaledVector(direction, -bend.dot(direction));
  if (bend.lengthSq() < 1e-7) bend.set(1, 0, 0).cross(direction);
  bend.normalize();
  const forward = (a*a + d*d - b*b) / (2*d);
  goal.copy(shoulder).addScaledVector(direction, forward).addScaledVector(bend, Math.sqrt(Math.max(0, a*a - forward*forward)));
  // Blend the bend plane too. Otherwise an almost invisible reach snaps
  // the elbow on the first frame even when the palm hardly moves.
  goal.lerp(elbow, 1 - Math.min(1, weight));
  aim(upper, shoulder, elbow, goal);
  lower.getWorldPosition(elbow);
  hand.updateWorldMatrix(true, false);
  wrist.set(0, 6, 0).applyMatrix4(hand.matrixWorld);
  aim(lower, elbow, wrist, target);
}

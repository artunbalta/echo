import * as THREE from "three";
import type { LayerContext } from "./PlanetWorld";

const { clamp, smoothstep } = THREE.MathUtils;

/** The captured stance retreats 1.42 m per cycle at a walk and 2.88 m at
 * a sprint. The two clips have the same contact markers. Use travelled
 * distance, including partial analogue input, for both sound and pose. */
export function strideHz(speed: number, blend: number) {
  return speed / THREE.MathUtils.lerp(1.42, 2.88, blend);
}

export function approachAngle(from: number, to: number, dt: number) {
  const gap = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  const step = clamp(gap * (1 - Math.exp(-15 * dt)), -dt * 11, dt * 11);
  return { yaw: from + step, lead: clamp(gap - step, -0.72, 0.72) };
}

const parent = new THREE.Quaternion(),
  rotation = new THREE.Quaternion(),
  original = new THREE.Quaternion();
const origin = new THREE.Vector3(),
  along = new THREE.Vector3(),
  toward = new THREE.Vector3();
const knee = new THREE.Vector3(),
  pole = new THREE.Vector3();
function aim(node: THREE.Bone, end: THREE.Bone, target: THREE.Vector3) {
  node.getWorldPosition(origin);
  end.getWorldPosition(along).sub(origin).normalize();
  toward.subVectors(target, origin).normalize();
  rotation.setFromUnitVectors(along, toward);
  node.getWorldQuaternion(original);
  node.parent!.getWorldQuaternion(parent);
  node.quaternion.copy(parent.invert()).multiply(rotation).multiply(original);
}

/** Track the support foot in world space. Solve the thigh/shin triangle in
 * the captured knee plane and restore ankle pitch, preserving the toe roll. */
export class Footing {
  private planted = false;
  private pin = new THREE.Vector3();
  private ankle = new THREE.Vector3();
  private hip = new THREE.Vector3();
  private hinge = new THREE.Vector3();
  private axis = new THREE.Vector3();
  private goal = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private floor = 0;
  constructor(
    private thigh: THREE.Bone,
    private shin: THREE.Bone,
    private foot: THREE.Bone,
  ) {}
  release() {
    this.planted = false;
    this.floor = 0;
  }
  step(
    ctx: LayerContext,
    base: THREE.Vector3,
    phase: number,
    run: number,
    amount: number,
    turn: number,
    dt: number,
  ) {
    const { tileM } = ctx.frame;
    const ankle = this.foot.getWorldPosition(this.ankle);
    const stance = smoothstep(phase, 0.25, 0.33) * (1 - smoothstep(phase, 0.72 - run * 0.23, 0.82 - run * 0.24));
    const weight = 1 - amount + amount * stance;
    if (!this.planted || this.pin.distanceToSquared(ankle) > 0.16 || weight < 0.08 || Math.abs(turn) > 0.42) {
      this.pin.copy(ankle);
      this.planted = weight > 0.08;
    }
    const lift = ctx.frame.heightAtTile(ankle.x / tileM, ankle.z / tileM) - base.y;
    this.floor += (clamp(lift, -0.12, 0.14) - this.floor) * (1 - Math.exp(-dt * 24));
    this.goal.subVectors(this.pin, ankle);
    this.goal.y = 0;
    this.goal.clampLength(0, 0.086).multiplyScalar(weight * (1 - smoothstep(Math.abs(turn), 0.08, 0.42)));
    this.goal.y = this.floor * (0.45 + 0.55 * weight);
    if (this.goal.lengthSq() < 0.000002) return;
    this.goal.add(ankle);
    this.thigh.getWorldPosition(this.hip);
    this.shin.getWorldPosition(this.hinge);
    this.foot.getWorldQuaternion(this.q);
    const a = this.hip.distanceTo(this.hinge),
      b = this.hinge.distanceTo(ankle);
    const dist = clamp(
      this.axis.subVectors(this.goal, this.hip).length(),
      Math.abs(a - b) + 0.002,
      a + b - 0.0003,
    );
    this.axis.normalize();
    const x = (a * a - b * b + dist * dist) / (2 * dist);
    pole.subVectors(this.hinge, this.hip);
    pole.addScaledVector(this.axis, -pole.dot(this.axis)).normalize();
    knee
      .copy(this.hip)
      .addScaledVector(this.axis, x)
      .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - x * x)));
    aim(this.thigh, this.shin, knee);
    aim(this.shin, this.foot, this.goal);
    this.shin.getWorldQuaternion(parent);
    this.foot.quaternion.copy(parent.invert()).multiply(this.q);
  }
}

import { MathUtils, Quaternion, type Bone } from "three";

/** Small post-mixer filter. Position and foot locks always come from locomotion.
 * On a cut (streaming in, or a different person reusing the same skin), copy
 * the whole pose immediately. Otherwise the hands follow the shoulders. */
export class PoseFollow {
  private readonly joints: { bone: Bone; previous: Quaternion; rate: number; leg: boolean }[];
  private height = 0;
  private blendLegs = 0;
  private ready = false;

  constructor(bones: Bone[]) {
    this.joints = bones.map((bone) => {
      const leg = /Leg|Foot|Toe|Hips/.test(bone.name);
      const rate = leg ? 28 : /Hand|ForeArm/.test(bone.name) ? 15 : /Head|neck/.test(bone.name) ? 13 : 20;
      return { bone, previous: new Quaternion(), rate, leg };
    });
  }
  update(dt: number, drop: number, planted: boolean, reset: boolean, carrying = false) {
    const snap = !this.ready || reset;
    this.ready = true;
    // Cross-fade the legs only on the way into/out of a seated or action pose.
    // Continuous walking must preserve exact coordinates from the IK solver.
    this.blendLegs = planted ? Math.max(0, this.blendLegs - dt) : 0.13;
    for (const {bone, previous, rate, leg} of this.joints) {
      if (snap || (planted && leg && this.blendLegs === 0)) previous.copy(bone.quaternion);
      else {
        const response = carrying && !leg ? 36 : rate;
        previous.slerp(bone.quaternion, -Math.expm1(-response * dt));
        bone.quaternion.copy(previous);
      }
    }
    this.height = snap ? drop : MathUtils.lerp(this.height, drop, -Math.expm1(-21 * dt));
    return this.height;
  }
}

/** The speaker punctuates a phrase, then lets the hand fall. A listener
 * keeps their arms at rest. A full beat uses just one hand. */
export function speechBeat(time: number, phase: number, side: number) {
  const t = time * (0.49 + 0.068 * Math.cos(phase)) + phase;
  const focus = Math.sin(Math.floor(t) * 2.46 + phase) > 0.32 ? -1 : 1;
  if (side !== focus) return 0;
  const f = t - Math.floor(t);
  return MathUtils.smoothstep(f, 0.09, 0.36) * (1 - MathUtils.smoothstep(f, 0.43, 0.84));
}

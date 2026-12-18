import { MathUtils, Quaternion, Vector3, type Object3D, type Bone } from "three";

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

// Damped hanging load. The handle is a rigid local pivot. Move the weight
// relative to that pivot, then place the mesh so its grip never leaves the hand.
export class HangingLoad {
  private last = -Infinity;
  private pivot = new Vector3();
  private velocity = new Vector3();
  private offset = new Vector3();
  private previous = new Vector3();
  private step = new Vector3();
  private up = new Vector3(0, 1, 0);

  place(object: Object3D, palm: Vector3, drop: number, yaw: number, now: number) {
    const dt = now - this.last;
    if (dt <= 0 || dt > .12 || this.pivot.distanceToSquared(palm) > .16) {
      this.offset.set(0, -drop, 0);
      this.velocity.set(0, 0, 0);
      this.pivot.copy(palm);
    } else {
      // Advance the pivot continuously through long frames, resolving the
      // length constraint after each gravity step. Velocity is in world m/s.
      const n = Math.ceil(dt * 120), h = dt / n;
      this.step.subVectors(palm, this.pivot).divideScalar(n);
      for (let i = 0; i < n; i++) {
        this.previous.copy(this.offset);
        this.velocity.y -= 9.81 * h;
        this.offset.addScaledVector(this.velocity, h).sub(this.step);
        this.offset.y = Math.min(this.offset.y, -.3 * drop);
        this.offset.setLength(drop);
        // A hand steadies its load instead of letting it swing freely.
        const limit = .29 * drop, lateral = Math.hypot(this.offset.x, this.offset.z);
        if (lateral > limit) {
          this.offset.x *= limit/lateral;
          this.offset.z *= limit/lateral;
          this.offset.y = -Math.sqrt(drop * drop - limit * limit);
        }
        this.velocity.subVectors(this.offset, this.previous).multiplyScalar(Math.exp(-5.4*h)).add(this.step).divideScalar(h);
      }
      this.pivot.copy(palm);
    }
    this.last = now;
    object.position.copy(palm).add(this.offset);
    object.quaternion.setFromUnitVectors(this.up, this.previous.copy(this.offset).normalize().negate());
    object.rotateY(yaw);
  }
}

// A line starts a gesture clock. One hand leads. A quick lift, a small
// accent and a slower release share a beat, with the wrist trailing the elbow.
export function phraseBeat(seconds: number, phase: number, side: number) {
  if (seconds < 0) return 0;
  const time = seconds * (.72 + .085 * Math.sin(phase));
  const line = Math.floor(time);
  if ((Math.sin(phase * 2.3 + line * 2) > .26 ? -1 : 1) !== side) return 0;
  const f = time - line;
  const lift = MathUtils.smoothstep(f, .02, .27);
  const rest = 1 - MathUtils.smoothstep(f, .42, .87);
  const accent = .14 * MathUtils.smoothstep(f, .3, .44) * (1 - MathUtils.smoothstep(f, .44, .59));
  return (lift * rest - accent) * (.84 + .16 * Math.cos(phase + line * 4.1));
}

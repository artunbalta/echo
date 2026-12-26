import { phraseBeat, speechBeat } from "./bodyMotion";
import type { People } from "./people";
/**
 * A village's people, drawn as a crowd (DECISIONS C41, SOC-4.A's problem from the other end).
 *
 * Close residents use a bounded pool of animated skins (C111). The following
 * describes the far band and the instant fallback while a skin is loading.
 *
 * WHY NOT `buildCharacter` N TIMES. The player's rig is 23 meshes and 15,856 triangles, every one of
 * them casting, so one body is 46 draw calls of whole frame (C31) and an ordinary parcel spends 103
 * of C16's 120 before anyone lives on it. Forty villagers drawn that way would be eighteen hundred
 * calls. So the crowd is drawn BY PART: every head in the village is one InstancedMesh, every torso
 * another, every left-and-right thigh a third, and so on — nine meshes for everybody, whether the
 * village holds eight people or eighty, and only the torso and the head cast a shadow.
 *
 * THE SAME BODY AND THE SAME WALK. The proportions are character.ts's own, in its own units (scaled
 * by TILE_M exactly as the player's root is), and the legs are posed by its `gaitFootTarget` and
 * `solveLeg`, so a villager walks with the player's gait at a villager's pace. The limbs are rigid
 * low-poly segments where the player's are skinned: at the distance a crowd is seen from, that is the
 * only difference, and it is the one that makes forty of them affordable.
 *
 * WOMEN AND MEN, FOR NO EXTRA CALL. A village is half women (the society draws them so), and for a
 * while every one of them was drawn in trousers with a cropped head, so a village read as all men.
 * A woman here wears a dress and her hair long, and neither is a mesh of its own: the long hair is a
 * SECOND instance of the hair part, stretched down the back of the head, and the skirt is the pelvis
 * part, which is a short flared frustum for everyone and, for her, drawn long and wide to below the
 * knee. Same nine meshes, same draw calls; only instances and their matrices differ.
 *
 * COLOUR IS PER INSTANCE. Every part geometry carries a vertex colour that is a MULTIPLIER — white
 * for the part's own material, dark for the eyes — and the instance colour supplies the person's skin,
 * clothes or hair. So a face has eyes without an eye mesh, and nobody's clothes need a material.
 */

import * as THREE from "three";

import { gaitFootTarget, solveLeg } from "../three/character";
import { distinctDresses, dressFor, type Dress } from "./dress";

// ── the parts ───────────────────────────────────────────────────────────────────

export type PartName = "torso" | "head" | "hair" | "pelvis" | "thigh" | "shin" | "foot" | "upperArm" | "forearm";

/** How many of each part a body has, at most: hair is two for long hair (the cap, and what falls behind). */
const PER_BODY: Record<PartName, 1 | 2> = {
  torso: 1, head: 1, hair: 2, pelvis: 1, thigh: 2, shin: 2, foot: 2, upperArm: 2, forearm: 2,
};
/** Only the big masses cast: the shadow of a shin is a cost nobody would see paid. */
const CASTS: ReadonlySet<PartName> = new Set(["torso", "head"]);

function paint(g: THREE.BufferGeometry, shade: (p: THREE.Vector3) => number): THREE.BufferGeometry {
  const pos = g.getAttribute("position");
  const colours = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const k = shade(v);
    colours[i * 3] = colours[i * 3 + 1] = colours[i * 3 + 2] = k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return g;
}

const ellipsoid = (w: number, h: number, d: number, x = 0, y = 0, z = 0, seg = 8): THREE.BufferGeometry =>
  new THREE.SphereGeometry(0.5, seg, Math.max(4, seg - 2)).scale(w, h, d).translate(x, y, z);

/** A limb segment hanging from its joint: top at the origin, `len` long down -y. */
const segment = (len: number, rTop: number, rBottom: number): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(rTop, rBottom, len, 7, 1).translate(0, -len / 2, 0);

function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // A small merge for indexed primitives: concatenate, re-index. Avoids importing examples/jsm for
  // the one place in the game that would use it.
  const non = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const attrs = ["position", "normal", "color"] as const;
  const out = new THREE.BufferGeometry();
  for (const name of attrs) {
    const arrays = non.map((p) => p.getAttribute(name).array as Float32Array);
    const total = arrays.reduce((a, b) => a + b.length, 0);
    const data = new Float32Array(total);
    let at = 0;
    for (const a of arrays) {
      data.set(a, at);
      at += a.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(data, 3));
  }
  out.computeBoundingSphere();
  return out;
}

const WHITE = () => 1;

/** Every part's geometry, in character.ts's units and in the frame of the joint it hangs from. */
function partGeometry(name: PartName): THREE.BufferGeometry {
  switch (name) {
    case "torso":
      return paint(ellipsoid(0.35, 0.39, 0.235, 0, 0.16, 0), WHITE);
    case "head": {
      // The head hangs from the neck, with character.ts's ears, nose and eyes where it puts them. The
      // eyes are painted 0.12 so that the instance's skin colour, which multiplies, leaves them dark.
      const head = paint(ellipsoid(0.34, 0.355, 0.325, 0, 0.155, 0, 10), WHITE);
      const neck = paint(ellipsoid(0.1, 0.13, 0.105, 0, -0.025, 0, 6), WHITE);
      const ears = [-1, 1].map((s) => paint(ellipsoid(0.067, 0.095, 0.062, s * 0.166, 0.12, 0, 6), WHITE));
      const eyes = [-1, 1].map((s) => paint(ellipsoid(0.03, 0.04, 0.03, s * 0.061, 0.157, 0.152, 5), () => 0.12));
      const nose = paint(ellipsoid(0.049, 0.05, 0.07, 0, 0.112, 0.163, 6), WHITE);
      return merged([head, neck, ...ears, ...eyes, nose]).scale(.47,.54,.57);
    }
    case "hair":
      // A cap over the crown and the back of the head.
      return paint(ellipsoid(0.177, 0.112, 0.193, 0, 0.145, -0.011, 9), WHITE);
    case "pelvis":
      // A short flared frustum where the trousers meet the shirt — and, drawn long, a skirt.
      return paint(new THREE.CylinderGeometry(0.135, 0.16, 0.17, 9, 1).scale(1, 1, 0.72).translate(0, -0.025, 0), WHITE);
    case "thigh":
      return paint(segment(0.205, 0.072, 0.062), WHITE);
    case "shin":
      return paint(segment(0.205, 0.06, 0.05), WHITE);
    case "foot":
      return paint(ellipsoid(0.13, 0.09, 0.22, 0, -0.005, 0.045, 6), WHITE);
    case "upperArm":
      return merged([paint(segment(0.17, 0.056, 0.05), WHITE), paint(ellipsoid(0.145, 0.18, 0.15, 0, -0.036, 0, 6), WHITE)]);
    case "forearm":
      return merged([paint(segment(0.15, 0.048, 0.042), WHITE), paint(ellipsoid(0.09, 0.107, 0.065, 0, -0.168, 0, 6), WHITE)]);
  }
}

// ── who looks like what ─────────────────────────────────────────────────────────

export interface Look {
  age?:number;
  occupation?:string;
  variant?:number;
  /** Clothes, hair, skin, body and build (C132): `dress.ts`. */
  dress: Dress;
  skin: THREE.Color;
  cloth: THREE.Color;
  trousers: THREE.Color;
  hair: THREE.Color;
  /** Body scale, 1 for an adult of ordinary height. */
  scale: number;
  /** A forward stoop, radians, for the old. */
  stoop: number;
  /** Hair to the shoulders and below, behind. */
  longHair: boolean;
  /** A skirt to below the knee: the pelvis drawn long, in `cloth`. */
  skirt: boolean;
}

/**
 * What someone at work is working AT (DECISIONS C98). "Work" was one motion for the whole village: both
 * arms going back and forth in front of the body, whether the body was a smith's, a weaver's or a man
 * hauling a net. Each is its own now: a rope comes in hand over hand, a hammer rises and falls beside a
 * hand that holds the piece, a pick goes up over the shoulder and down, a stone is stooped for, lifted
 * and set. A body with no task keeps the old motion, so nothing is undrawn.
 */
export type Task = "haul" | "hammer" | "saw" | "pick" | "hoe" | "weed" | "knead" | "weave" | "mend" | "lay" | "draw" | "push" | "sweep" | "turn" | "grind" | "serve" | "wash";

/** One arm at a moment of a task: the shoulder forward (negative is up and out in front), the elbow, and how far it is held out from the side. */
type ArmPose = [arm: number, elbow: number, spread: number];
interface TaskPose {
  torso: number;
  head: number;
  twist: number;
  knee: number;
  L: ArmPose;
  R: ArmPose;
}

const smooth = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** The body at a task, `t` seconds in. Pure, so two people at one task differ only by where in it they are. */
export function taskPose(task: Task, t: number): TaskPose {
  const both = (arm: number, elbow: number, spread = 0.07): { L: ArmPose; R: ArmPose } => ({ L: [arm, elbow, spread], R: [arm, elbow, spread] });
  switch (task) {
    case "haul": {
      // Weight back, and the rope comes in a hand at a time.
      const s = Math.sin(t * 4.4);
      return { torso: -0.2 - 0.1 * Math.max(0, s), head: 0.1, twist: 0, knee: 0.25, R: [-1.0 - 0.4 * s, -0.55 + 0.45 * s, 0.05], L: [-1.0 + 0.4 * s, -0.55 - 0.45 * s, 0.05] };
    }
    case "hammer": {
      // One hand keeps the piece where it is; the other rises and comes down on it.
      const b = Math.max(0, Math.sin(t * 5.5)) ** 2;
      return { torso: 0.14, head: 0.22, twist: 0, knee: 0.05, R: [-1.0 - 0.9 * b, -1.0 + 0.3 * b, 0.05], L: [-0.95, -0.55, 0.1] };
    }
    case "saw": {
      const s = Math.sin(t * 6);
      return { torso: 0.3, head: 0.25, twist: 0.1, knee: 0.1, R: [-0.7 + 0.35 * s, -1.1 - 0.5 * s, 0.05], L: [-1.0, -0.4, 0.12] };
    }
    case "pick": {
      // Up over the shoulder slowly, and down fast.
      const u = (t * 0.75) % 1;
      const a = u < 0.5 ? smooth(u / 0.5) : 1 - smooth((u - 0.5) / 0.18);
      return { torso: 0.5 - 0.62 * a, head: 0.1, twist: 0, knee: 0.15 * (1 - a), ...both(-0.6 - 2.0 * a, -0.5 - 0.3 * a, 0.05) };
    }
    case "hoe": {
      const s = Math.sin(t * 3.4);
      return { torso: 0.38 + 0.1 * s, head: 0.2, twist: 0, knee: 0.12, ...both(-0.85 + 0.3 * s, -0.55 - 0.2 * s, 0.08) };
    }
    case "weed": {
      // Bent to the row: one hand takes a weed and throws it aside, the other on the knee.
      const s = Math.max(0, Math.sin(t * 4));
      return { torso: 0.1, head: 0.25, twist: 0.25 * s, knee: 0.1, R: [-1.0 + 0.5 * s, -0.3 - 0.9 * s, 0.05 + 0.5 * s], L: [-0.6, -0.9, 0.1] };
    }
    case "knead": {
      const s = Math.sin(t * 5);
      return { torso: 0.22 + 0.05 * Math.abs(s), head: 0.25, twist: 0, knee: 0.05, R: [-0.75 + 0.18 * s, -0.95 - 0.25 * s, 0.08], L: [-0.75 - 0.18 * s, -0.95 + 0.25 * s, 0.08] };
    }
    case "wash": {
      // Over the tub: one hand holds the cloth, the other rubs it; every so often it is wrung out between the two.
      const u = (t * 0.22) % 1, wring = smooth((u - 0.68) / 0.08) * (1 - smooth((u - 0.92) / 0.08)), s = Math.sin(t * 7) * (1 - wring), w = Math.sin(t * 5) * wring;
      return { torso: 0.2 - 0.12 * wring, head: 0.25, twist: 0.12 * w, knee: 0.12, R: [-0.72 + 0.16 * s - 0.3 * wring, -0.75 - 0.22 * s - 0.35 * wring, 0.02 - 0.08 * wring], L: [-0.78 - 0.3 * wring, -0.7 - 0.35 * wring, 0.02 - 0.08 * wring] };
    }
    case "weave": {
      // The shuttle from one hand to the other, across.
      const s = Math.sin(t * 3.2);
      return { torso: 0.15, head: 0.25, twist: 0, knee: 0, R: [-1.05, -1.1, 0.06 + 0.4 * Math.max(0, s)], L: [-1.05, -1.1, 0.06 + 0.4 * Math.max(0, -s)] };
    }
    case "mend": {
      // The net across the knees: the close, small work of a needle.
      const s = Math.sin(t * 7);
      const c = Math.cos(t * 7);
      return { torso: 0.3, head: 0.35, twist: 0, knee: 0.1, R: [-0.7 + 0.05 * s, -1.35 + 0.1 * c, 0.1], L: [-0.7 - 0.05 * s, -1.35 - 0.1 * c, 0.1] };
    }
    case "lay": {
      // Down for a stone, up with it, onto the course, and bedded with the palms.
      const u = (t * 0.4) % 1;
      const down = smooth(u / 0.12) * (1 - smooth((u - 0.2) / 0.12));
      const set = smooth((u - 0.45) / 0.12);
      const pat = u > 0.72 ? Math.max(0, Math.sin((u - 0.72) * 60)) * 0.12 : 0;
      const arm = -1.0 + 0.5 * down - 0.35 * set + pat;
      const elbow = -1.1 + 0.95 * down + 0.75 * set;
      return { torso: 0.15 + 0.65 * down + 0.1 * set, head: 0.2, twist: 0.3 * down, knee: 0.5 * down, ...both(arm, elbow, 0.1) };
    }
    case "draw": {
      // At the well: the rope down through the hands, one over the other.
      const s = Math.sin(t * 5);
      return { torso: 0.15 - 0.06 * Math.max(0, s), head: 0.25, twist: 0, knee: 0.08, R: [-1.55 + 0.4 * s, -0.8 - 0.4 * s, 0.04], L: [-1.55 - 0.4 * s, -0.8 + 0.4 * s, 0.04] };
    }
    case "push": {
      const h = Math.max(0, Math.sin(t * 5.5));
      return { torso: 0.45 + 0.06 * h, head: 0.05, twist: 0, knee: 0.3 + 0.08 * h, ...both(-1.35, -0.25, 0.08) };
    }
    case "sweep": {
      const s = Math.sin(t * 3);
      return { torso: 0.2, head: 0.25, twist: 0.45 * s, knee: 0.05, R: [-0.8 + 0.25 * s, -0.6, 0.1], L: [-1.0 + 0.25 * s, -0.9, -0.05] };
    }
    case "turn": {
      // Hands round the clay as it turns.
      const s = Math.sin(t * 2.5);
      return { torso: 0.32, head: 0.3, twist: 0, knee: 0.05, ...both(-0.8, -1.0 + 0.05 * s, 0.12 - 0.05 * s) };
    }
    case "grind": {
      const a = t * 6;
      return { torso: 0.28, head: 0.3, twist: 0, knee: 0.05, R: [-0.8 + 0.08 * Math.sin(a), -1.05 + 0.08 * Math.cos(a), 0.05], L: [-0.75, -0.9, 0.1] };
    }
    case "serve": {
      // Behind the stall: setting things straight, to one side and the other.
      const s = Math.sin(t * 1.6);
      return { torso: 0.1, head: 0.15, twist: 0.3 * s, knee: 0, R: [-0.9, -0.7, 0.1 + 0.35 * Math.max(0, s)], L: [-0.9, -0.7, 0.1 + 0.35 * Math.max(0, -s)] };
    }
  }
}

/** What each trade is doing when the schedule says it is at work (`@echo/planet` `schedule.ts`). */
export const TASK_OF_TRADE: Readonly<Record<string, Task>> = {
  fisher: "mend", labourer: "haul", farmer: "weed", herder: "sweep", forester: "saw", miner: "pick", stonecutter: "pick", smith: "hammer", potter: "turn",
  weaver: "weave", carpenter: "saw", healer: "grind", teacher: "serve", trader: "serve", carter: "haul", innkeeper: "serve",
};

/** The pose a body is in. Everything here is the crowd's own short list, never the player's input. */
export interface Pose {
  /** Optional reveal for the local walking companion. */
  echo?:number;
  /** three's world position of the feet. */
  x: number;
  y: number;
  z: number;
  /** Yaw, three's rotation.y: 0 faces +z. */
  yaw: number;
  /** `mourn` (C52): standing at a grave, head bowed, hands together in front. */
  activity: "walk" | "work" | "stoop" | "sit" | "stand" | "play" | "row" | "fish" | "mourn" | "sleep";
  /** Gait speed relative to the player's walk; 0 stands. */
  speed: number;
  /** Seconds, for the gait and the working arms. */
  time: number;
  /** Per-person offset so a crowd does not move in step. */
  phase0: number;
  portrait?:boolean;
  /** Talking now (C84), 0 … 1: the hands move with the words and the head nods. */
  talk?: number;
  /** Time since this spoken line began, independent of the walking clock. */
  phrase?: number;
  /** A turn of the head toward something, radians, beyond the body's facing (C84): the stranger, say. */
  lookYaw?: number;
  /** A wave (C84), 0 … 1: the right arm up and the hand going. */
  wave?: number;
  /** A lantern in the other hand (C84): that arm held out a little and steadier, and the hand's place kept for the light. */
  lantern?: boolean;
  /**
   * Occupied hands in the sign convention of the procedural rig: a load hanging from one hand or both, a staff,
   * a basket held in front in both hands (`front`), something held out in both (`offer`), a sack on the right
   * shoulder with the right hand up holding it (`shoulder`, C132).
   */
  load?: "both" | "left" | "right" | "staff" | "front" | "offer" | "shoulder";
  /** The head tipped back to look up, radians (C87: people stopped in the way, looking up at a roof). */
  lookUp?: number;
  /** What they are working at, while `activity` is "work" or "stoop" (C98). */
  task?: Task;
  /**
   * Sitting ON something: the top of it, metres above `y`. The hips are put on it whatever the body's
   * size (a child's feet hang). Unset, a sitter drops by {@link SIT_DROP}, as on nothing in particular.
   */
  seatM?: number;
}

/** How far the hips drop on a boat's thwart, and with no seat at all (down to the ground); the hip joint's height and half a thigh. Rig units. */
const SIT_DROP = 0.2;
const FLOOR_DROP = 0.37;
/** From the elbow down the forearm to the middle of the hand, rig units. */
export const HAND = 0.17;
const HIP = 0.455;
const THIGH = 0.072;

// ── the crowd ───────────────────────────────────────────────────────────────────

const PARTS: PartName[] = ["torso", "head", "hair", "pelvis", "thigh", "shin", "foot", "upperArm", "forearm"];

export class Crowd {
  private static readonly DOWN = new THREE.Vector3(0,-1,0);
  readonly meshes = new Map<PartName, THREE.InstancedMesh>();
  readonly group = new THREE.Group();
  private readonly material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private readonly capacity: number;
  private count = 0;
  private frames = 0;
  private readonly continuity = new WeakMap<Look,{ frame:number; born:number; detailed:number }>();
  private low = 0;
  private coverage = 1;
  private readonly cursor = new Map<PartName, number>();
  // Scratch, reused every frame: the hook this runs from may not allocate.
  private readonly m = new THREE.Matrix4();
  private readonly root = new THREE.Matrix4();
  private readonly body = new THREE.Matrix4();
  private readonly hips = new THREE.Matrix4();
  private readonly spine = new THREE.Matrix4();
  private readonly neck = new THREE.Matrix4();
  private readonly j1 = new THREE.Matrix4();
  private readonly j2 = new THREE.Matrix4();
  private readonly j3 = new THREE.Matrix4();
  private readonly t = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly v = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1);
  private readonly scaleV = new THREE.Vector3();
  private readonly at0 = new THREE.Vector3();
  private readonly k = new THREE.Matrix4();
  private readonly lie = new THREE.Quaternion();
  /** Where the last body placed holds its lantern, in the scene, or null if it carries none (C84). */
  private readonly handAt = new THREE.Vector3();
  private holding = false;
  /** The last body placed: its right forearm's frame, and where its two hands are, in the scene (C98). */
  private readonly gripM = new THREE.Matrix4();
  private readonly palmR = new THREE.Vector3();
  private readonly palmL = new THREE.Vector3();
  /** Lying on the back: the body's up turned to the way it faces, its face turned up (C54). */
  private static readonly LYING = new THREE.Quaternion()
    .setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
  /** Long hair: the cap, stretched to fall from the crown to below the nape and set back off the face. */
  private static readonly LONG_HAIR = new THREE.Matrix4().compose(new THREE.Vector3(0, -0.404, -0.06), new THREE.Quaternion(), new THREE.Vector3(1.05, 2.09, 1));
  /** A skirt: the pelvis frustum from the waist to below the knee, wide enough for a stride. */
  private static readonly SKIRT = new THREE.Matrix4().compose(new THREE.Vector3(0, -0.067, 0), new THREE.Quaternion(), new THREE.Vector3(1.18, 2.12, 1.35));
  private static readonly HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

  private joints=Array.from({length:8},()=>new THREE.Matrix4());
  private close:ReturnType<People["take"]>=null;

  constructor(capacity: number, private readonly unitM: number, private readonly people?: People | null) {
    this.capacity = Math.max(1, capacity);
    // The two rigs share a complementary screen-door mask during
    // promotion. Both stay opaque with normal depth writes.
    this.material.onBeforeCompile = shader => {
      shader.vertexShader = "attribute vec2 reveal; varying vec2 vReveal;\n" +
        shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vReveal = reveal;");
      shader.fragmentShader = "varying vec2 vReveal;\n" +
        shader.fragmentShader.replace("#include <color_fragment>", `
          #include <color_fragment>
          if(vReveal.x > 0. || vReveal.y < 1.) {
            float n = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
            if(n < vReveal.x || n >= vReveal.y) discard;
          }`);
    };
    for (const name of PARTS) {
      const mesh = new THREE.InstancedMesh(partGeometry(name), this.material, this.capacity * PER_BODY[name]);
      mesh.geometry.setAttribute("reveal",new THREE.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count*2),2).setUsage(THREE.DynamicDrawUsage));
      mesh.name = `villagers:${name}`;
      mesh.castShadow = CASTS.has(name);
      mesh.receiveShadow = true;
      // Instances move every frame; a bounding sphere computed once would cull a walking crowd.
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, new THREE.Color(1, 1, 1));
      this.meshes.set(name, mesh);
      this.group.add(mesh);
    }
  }

  /** Start a frame: every instance hidden until `pose` places it. */
  /** The picture has changed to another place: whoever is in it was there already, so nobody fades in. */
  cut(): void { this.frames = 0; }
  begin(): void {
    this.frames++;
    this.count = 0;
    for (const name of PARTS) this.cursor.set(name, 0);
  }

  private put(name: PartName, matrix: THREE.Matrix4, colour: THREE.Color): void {
    if(this.close && this.low >= this.coverage)return;
    const mesh = this.meshes.get(name)!;
    const i = this.cursor.get(name)!;
    mesh.geometry.getAttribute("reveal").setXY(i,this.low,this.coverage);
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, colour);
    this.cursor.set(name, i + 1);
  }

  private at(parent: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number, out: THREE.Matrix4): THREE.Matrix4 {
    this.e.set(rx, ry, rz, "YXZ");
    this.q.setFromEuler(this.e);
    this.t.compose(this.v.set(x, y, z), this.q, this.one);
    return out.multiplyMatrices(parent, this.t);
  }

  /** Place one body. The arithmetic of poseCharacter, applied to matrices instead of bones. */
  pose(p: Pose, look: Look): void {
    this.holding = false;
    if (this.count >= this.capacity) return;
    this.count++;
    this.close=this.people?.take(p,look)??null;
    let memory = this.continuity.get(look);
    if (!memory || memory.frame < this.frames - 1) {
      memory = { frame:this.frames, born:this.frames > 1 ? p.time : -Infinity, detailed:this.close ? -Infinity : Infinity };
      this.continuity.set(look, memory);
    }
    memory.frame = this.frames;
    this.coverage = p.portrait ? 1 : THREE.MathUtils.smoothstep(p.time-memory.born,0,.5);
    if(p.echo!==undefined)this.coverage=p.echo;
    this.low = 0;
    if (this.close) {
      if (memory.detailed === Infinity) memory.detailed = p.time;
      this.low = p.portrait ? 1 : this.coverage * THREE.MathUtils.smoothstep(p.time-memory.detailed,0,.32);
      this.close.reveal.value = this.low;
    } else memory.detailed = Infinity;
    const speed = p.activity === "walk" || p.activity === "play" ? p.speed : 0;
    const amount = Math.min(1, speed);
    const run = THREE.MathUtils.clamp((speed - 1) / 0.6, 0, 1);
    const phase = p.time * 9 + p.phase0;
    const work = Math.sin(p.time * Math.PI * 2 * 1.3 + p.phase0);
    const sitting = p.activity === "sit" || p.activity === "row";
    // Sitting with no seat named is sitting on the ground (C98): by a fire, on a step, on the sand.
    // It was a chair's pose either way, so those people sat on a chair nobody could see.
    const floor = p.activity === "sit" && p.seatM === undefined;
    // The task in hand (C98), for a body at work: its own motion in place of the one every worker shared.
    const job = (p.activity === "work" || p.activity === "stoop") && p.task ? taskPose(p.task, p.time + p.phase0) : null;

    // Root: feet on the ground, facing `yaw`, at the body's own scale. Asleep (C54), the feet are at
    // the foot of the bed and the body lies the way it faces, head toward the bed's head, face up.
    const sleeping = p.activity === "sleep";
    this.q.setFromAxisAngle(this.v.set(0, 1, 0), p.yaw);
    if (sleeping) this.q.multiply(this.lie.copy(Crowd.LYING));
    const s = this.unitM * look.scale;
    this.root.compose(this.at0.set(p.x, p.y, p.z), this.q, this.scaleV.set(s, s, s));

    // Still, nobody stands like a post (C84): the weight shifts from foot to foot, and the head goes
    // where the eyes do now and then, unless something is being looked at.
    const idle = !sleeping && speed === 0 && (p.activity === "stand" || p.activity === "sit" || p.activity === "work") ? 1 : 0;
    const talk = Math.min(1, Math.max(0, p.talk ?? 0));
    const wave = Math.min(1, Math.max(0, p.wave ?? 0));
    const accent = p.phrase === undefined ? 0 : talk *
      (phraseBeat(p.phrase, p.phase0, 1) - phraseBeat(p.phrase, p.phase0, -1));
    const bobY = sleeping
      ? Math.sin(p.time * 0.9 + p.phase0) * 0.004 // breathing
      : (speed > 0 ? Math.cos(phase * 2) * 0.009 * amount : Math.sin(p.time * 1.7 + p.phase0) * 0.002) - 0.035 * amount - 0.055 * run - (sitting ? (p.seatM !== undefined ? HIP - THIGH - p.seatM / s : floor ? FLOOR_DROP : SIT_DROP) : 0);
    const sway = p.activity === "stand" ? idle * Math.sin(p.time * 0.55 + p.phase0) * 0.028 : 0;
    // Knees bent for the work lower the body by as much as they lift the feet (C141): they bent, and it was the feet
    // that came up, a hand's breadth off the ground.
    let sunk = 0;
    if (speed === 0 && (p.activity === "stoop" || (p.activity === "work" && job))) {
      const leg = solveLeg(0, -0.397 - bobY), stoop = p.activity === "stoop" ? 1 : 0, bend = job?.knee ?? 0;
      const hip = leg.hip - 0.35 * stoop - 0.8 * bend, knee = leg.knee + 0.45 * stoop + 1.2 * bend;
      sunk = Math.max(0, 0.205 * (Math.cos(leg.hip) + Math.cos(leg.hip + leg.knee) - Math.cos(hip) - Math.cos(hip + knee)));
    }
    this.at(this.root, 0, bobY - sunk, 0, 0, 0, Math.sin(phase) * 0.022 * amount + sway, this.body);
    this.at(this.body, 0, 0.455, 0, 0, Math.sin(phase) * 0.055 * amount, 0, this.hips);
    if (look.skirt) this.put("pelvis", this.k.multiplyMatrices(this.hips, Crowd.SKIRT), look.cloth);
    else this.put("pelvis", this.hips, look.trousers);

    let torsoX = run * 0.12 + look.stoop;
    let headX = -run * 0.06;
    if (p.activity === "work" && job) torsoX += job.torso;
    if (p.activity === "stoop") torsoX += 0.5 + (job ? job.torso : work * 0.06);
    if (p.activity === "row") torsoX += 0.25 + Math.sin(p.time * 3) * 0.25;
    if (p.activity === "stoop" || job) headX = job ? job.head : 0.2;
    if (p.activity === "mourn") {
      headX = 0.42;
      torsoX += 0.05;
    }
    if (p.lookUp) {
      headX -= p.lookUp;
      torsoX -= p.lookUp * 0.15;
    }
    const loadSide = p.load === "left" ? -1 : p.load === "right" ? 1 : p.load === "shoulder" ? -0.6 : 0;
    // A weight held in front leans the body back over the hips; hanging from both hands, a little forward.
    torsoX += .041 * Math.abs(accent) + (p.load === "both" ? .033 : p.load === "front" ? -.05 : p.load === "offer" ? -.02 : 0);
    this.at(this.body, 0, 0.43, 0, torsoX,
      -Math.sin(phase) * .065 * amount + (job ? job.twist : -.095 * accent),
      loadSide * .053 - accent * .028, this.spine);
    this.put("torso", this.spine, look.cloth);
    headX += p.phrase === undefined ? talk * Math.sin(p.time * 5.2 + p.phase0) * .07 :
      .072 * Math.abs(accent) - .045 * talk * Math.sin(p.phrase * 5.7);
    const wander = p.lookYaw === undefined ? idle * Math.sin(p.time * 0.33 + p.phase0 * 1.7) * 0.32 : 0;
    const gaze = p.lookYaw ?? 0;
    // Keep looking ahead when someone passes behind, instead of flipping
    // the neck through 120 degrees as atan2 wraps around.
    const headYaw = THREE.MathUtils.clamp(gaze + wander, -1.04, 1.04)
      * (1 - THREE.MathUtils.smoothstep(Math.abs(gaze), 1.45, 2.62));
    this.at(this.spine, 0, 0.36, 0, headX, Math.sin(phase) * 0.025 * amount + headYaw, 0, this.neck);
    this.put("head", this.neck, look.skin);
    this.put("hair", this.neck, look.hair);
    if (look.longHair) this.put("hair", this.k.multiplyMatrices(this.neck, Crowd.LONG_HAIR), look.hair);

    // Legs: the player's gait and the player's solver, or folded under for sitting and rowing.
    for (const side of [-1, 1]) {
      let hip: number;
      let knee: number;
      let ankle: number;
      if (sleeping) {
        hip = 0;
        knee = 0.05;
        ankle = 0.3;
      } else if (floor) {
        // On the ground: knees up in front, the soles flat.
        hip = -1.95;
        knee = 2.25;
        ankle = -0.3;
      } else if (sitting) {
        hip = -1.45;
        knee = 1.5;
        ankle = 0;
      } else {
        const target = gaitFootTarget(phase + (side > 0 ? Math.PI : 0), speed, run);
        const leg = solveLeg(target.forward, -0.397 + target.lift - bobY);
        hip = leg.hip;
        knee = leg.knee;
        ankle = leg.ankle;
        if (p.activity === "stoop") {
          hip -= 0.35;
          knee += 0.45;
          ankle -= 0.1;
        }
        // A task that bends the knees: hauling, pushing, down for a stone.
        if (job) {
          hip -= job.knee * 0.8;
          knee += job.knee * 1.2;
          ankle -= job.knee * 0.3;
        }
      }
      this.at(this.hips, side * 0.087, 0, 0, hip, 0, 0, this.j1);
      this.put("thigh", this.j1, look.skirt ? look.cloth : look.trousers);
      this.at(this.j1, 0, -0.205, 0, knee, 0, 0, this.j2);
      if(this.close){this.joints[side+1].copy(this.j1);this.joints[side+2].copy(this.j2);}
      this.put("shin", this.j2, look.trousers);
      this.at(this.j2, 0, -0.205, 0, ankle, 0, 0, this.j3);
      this.put("foot", this.j3, look.trousers);
    }

    // Arms: the walking swing, or the work in hand.
    for (const side of [-1, 1]) {
      let arm = (side < 0 ? 1 : -1) * Math.sin(phase) * 0.4 * amount;
      let elbow = -0.18 - run * 0.8 - Math.max(0, side < 0 ? Math.cos(phase) : -Math.cos(phase)) * 0.2 * amount;
      // Let the upper arm hang slightly behind the ribcage. The wrists
      // should reach the side seams, not hover in front of the waist.
      const hang = idle * Math.sin(p.time * 1.33 + p.phase0 + side * 0.73);
      arm += idle * (0.065 + side * 0.029) + hang * 0.026;
      elbow += idle * (0.055 - side * 0.024) - hang * 0.03;
      let spread = 0.052 + 0.012 * hang;
      if (job) {
        [arm, elbow, spread] = side < 0 ? job.L : job.R;
      } else if (p.activity === "stoop") {
        arm = -0.95 + work * 0.25;
        elbow = -0.4;
      } else if (p.activity === "row") {
        arm = -1.1 + Math.sin(p.time * 3) * 0.45;
        elbow = -0.5 - Math.cos(p.time * 3) * 0.3;
      } else if (p.activity === "fish") {
        arm = -0.15 + Math.sin(p.time * 0.89 + p.phase0) * 0.07;
        elbow = -0.24;
      } else if (floor) {
        // Arms round the knees.
        arm = -0.95;
        elbow = -0.45;
      } else if (p.activity === "sit") {
        arm = -0.35;
        elbow = -0.9;
      } else if (p.activity === "mourn") {
        // Hands together in front, low.
        arm = -0.28;
        elbow = -0.75;
      } else if (sleeping) {
        arm = -0.05;
        elbow = -0.25;
      }
      // Free hand only. The forearm follows the shoulder, with a short
      // outward arc when making a point and a softer open gesture on replies.
      let sweep = 0;
      if (talk > 0 && !job && !sleeping && p.activity !== "stoop" && !p.load && !(p.lantern && side < 0)) {
        const t = p.phrase;
        const lead = talk * (t === undefined ? speechBeat(p.time, p.phase0, side) : phraseBeat(t, p.phase0, side));
        const beat = t === undefined ? lead : talk * phraseBeat(t - .077, p.phase0, side);
        const open = .5 + .5 * Math.sin((t ?? p.time) * 3.15 + p.phase0);
        arm = THREE.MathUtils.lerp(arm, -.32 - .18 * open, lead);
        elbow = THREE.MathUtils.lerp(elbow, -.99 - .41 * (1-open), beat);
        spread += (.09 + .21 * open) * lead;
        sweep = side * beat * (.41 * open - .27);
      }
      // A wave (C84): the right arm raised, the forearm going side to side.
      if (wave > 0 && side > 0) {
        arm = arm * (1 - wave) + wave * -1.48;
        elbow = elbow * (1 - wave) + wave * (-1.38 + Math.sin(p.time * 10) * 0.14);
        spread += wave * 0.51;
      }
      if (p.load === "both" || p.load === (side > 0 ? "right" : "left")) {
        // A load hangs under the shoulder. Constrain arm swing and keep
        // the vessel clear of the thigh as the supporting leg changes.
        arm = 0.043 + side * 0.081 * Math.sin(phase - 0.42) * amount;
        elbow = -0.16 - 0.03 * Math.sin(phase * 2) * amount;
        spread = 0.27;
      } else if (p.load === "staff" && side < 0) {
        arm = -0.19 - 0.15 * amount * Math.sin(phase);
        elbow = -1.19;
        spread = 0.16;
      } else if (p.load === "front" || p.load === "offer") {
        // Both hands under it (C132): the upper arms down and a little forward, the forearms out level, held
        // still but for the step; held out to somebody, the arms go further forward and straighter.
        const out = p.load === "offer";
        arm = (out ? -0.92 : -0.34) + 0.025 * Math.sin(phase * 2) * amount;
        elbow = out ? -0.62 : -1.28;
        spread = 0.03;
        sweep = -side * (out ? 0.2 : 0.14);
      } else if (p.load === "shoulder" && side > 0) {
        // A sack on the shoulder: the elbow up and out, the hand up beside the head holding it there.
        arm = -1.0;
        elbow = -2.2;
        spread = 0.8;
      }
      // A lantern (C84): carried out from the body, swinging less than an empty hand would.
      const lantern = p.lantern === true && side < 0 && !sitting;
      if (lantern) {
        arm = arm * 0.35 - 0.15;
        elbow = -0.3;
      }
      this.at(this.spine, side * 0.15, 0.275, 0, arm, sweep, side * (lantern ? 0.2 : spread), this.j1);
      this.put("upperArm", this.j1, look.cloth);
      this.at(this.j1, 0, -0.17, 0, elbow, 0, side > 0 ? wave * Math.sin(p.time * 10) * 0.28 : 0, this.j2);
      if(this.close){this.joints[side+5].copy(this.j1);this.joints[side+6].copy(this.j2);}
      this.put("forearm", this.j2, look.skin);
      (side > 0 ? this.palmR : this.palmL).set(0, -HAND, 0).applyMatrix4(this.j2);
      if (side > 0) this.gripM.copy(this.j2);
      if (lantern) {
        // It hangs from the hand by its handle.
        this.handAt.set(0, -0.3, 0.02).applyMatrix4(this.j2);
        this.holding = true;
      }
    }
    if(this.close){
      this.close.actor(p,look,this.hips,this.spine,this.neck,this.joints,this.unitM,sunk/0.41);
      this.close.palm("Left",this.palmR);
      this.close.palm("Right",this.palmL);
      if (job) {
        // The prop orientation follows the actual forearm after smoothing.
        this.close.direction("Left", this.v);
        this.q.setFromUnitVectors(Crowd.DOWN, this.v);
        this.gripM.makeRotationFromQuaternion(this.q).setPosition(this.palmR);
      }
      if(p.lantern&&!sitting)this.handAt.copy(this.palmL).y-=.15;
    }
  }

  /** End a frame: hide what was not placed, and tell the GPU what moved. */
  end(): void {
    for (const name of PARTS) {
      const mesh = this.meshes.get(name)!;
      const used = this.cursor.get(name)!;
      for (let i = used; i < this.capacity * PER_BODY[name]; i++) mesh.setMatrixAt(i, Crowd.HIDDEN);
      mesh.visible=used>0;
      if (used) mesh.geometry.getAttribute("reveal").needsUpdate = true;
      mesh.count = Math.max(used, 1);
      if (used === 0) mesh.setMatrixAt(0, Crowd.HIDDEN);
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** Where the body just placed holds its lantern (C84), into `out`; false if it carries none. */
  lanternAt(out: THREE.Vector3): boolean {
    if (this.holding) out.copy(this.handAt);
    return this.holding;
  }

  /**
   * The hands of the body just placed (C98), for whatever it works with: the right forearm's frame (the
   * hand is `HAND` down it, a tool lies in that frame), and both hands in the scene.
   */
  hands(grip: THREE.Matrix4, right: THREE.Vector3, left: THREE.Vector3): void {
    grip.copy(this.gripM);
    right.copy(this.palmR);
    left.copy(this.palmL);
  }

  /** How many bodies the last frame placed. */
  placed(): number {
    return this.count;
  }

  dispose(): void {
    for (const mesh of this.meshes.values()) mesh.geometry.dispose();
    this.material.dispose();
  }
}

// ── looks ───────────────────────────────────────────────────────────────────────

/** A small deterministic number from a string, in [0, 1). The same FNV the palette module uses. */
export function hashUnit(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return (h >>> 0) / 4294967296;
}

/**
 * How someone looks (C132): their clothes, hair, skin, body and build from `dress.ts`, which the skinned
 * bodies wear close up and the crowd's own parts wear far off, so a person is the same colours at both
 * distances. A village passes the dress it worked out for the whole family (`dressVillage`); anyone else is
 * dressed from their id alone.
 */
export function lookFor(id: string, occupation: string, age: number, sex: "f" | "m" = "m", dress?: Dress): Look {
  const female = sex === "f";
  const d = dress ?? dressFor({ id, age, sex, occupation });
  const skin = new THREE.Color(d.skin);
  const cloth = new THREE.Color(d.top);
  // Violet is the echo's (art bible §8): turn anything near it blue. The palettes keep clear of it already.
  const hsl = { h: 0, s: 0, l: 0 };
  cloth.getHSL(hsl);
  if (Math.abs(hsl.h - 0.75) <= 0.08 && hsl.s >= 0.12) cloth.setHSL(0.62, hsl.s, hsl.l);
  const trousers = new THREE.Color(d.bottom);
  const hair = new THREE.Color(d.hair);
  let scale = (female ? 0.91 : 0.95) + hashUnit(`${id}/height`) * 0.11;
  if (age < 13) scale *= 0.5 + age * 0.038;
  else if (age < 17) scale *= 0.92 + (age - 13) * 0.02;
  const stoop = age >= 68 ? 0.12 + (age - 68) * 0.006 : 0;
  return { age, occupation, variant: hashUnit(id + "/face"), dress: d, skin, cloth, trousers, hair, scale, stoop, longHair: female && age >= 3, skirt: female && age >= 3 };
}

/**
 * No two of these look alike (C132): `distinctDresses`, strict by default (a few people who go about together
 * each wear their own top), and the crowd's own far colours follow the change.
 */
export function distinctLooks(looks: readonly Look[], taken?: Set<string>, strict = true): void {
  distinctDresses(looks.map((l) => l.dress), taken, strict);
  for (const l of looks) {
    l.cloth.setHex(l.dress.top);
    l.trousers.setHex(l.dress.bottom);
  }
}

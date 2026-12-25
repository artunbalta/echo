import { reachPalm } from "./actionContact";
import { PoseFollow, phraseBeat } from "./bodyMotion";
import { approachAngle, Footing, strideHz } from "./footing";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { CharacterParts } from "../three/character";
import type { Look, Pose } from "./crowd";
import type { TerrainLayer } from "./terrainChunks";
import type { LayerContext } from "./PlanetWorld";
import { coarsePointer } from "../../lib/pointerKind";
import { HOODED, MODEL_NAMES, type Dress } from "./dress";
import { CLUSTERS, DRESS_FRAGMENT, DRESS_VERTEX, ROLE, ROLES, ROLE_VECS, regionsOf, wardrobeOf, type Wardrobe } from "./wardrobe";

const MODELS = MODEL_NAMES;

type Skin = THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
// These skins have wrists but no phalanges. Derive a relaxed curl and
// a closed grip from each skin's bind pose once per model. The two morph
// weights are per actor; the shared geometry stays immutable during play.
const strikingHand = new WeakMap<THREE.BufferGeometry, number[]>();
const contactPoint = new THREE.Vector3(), contactGoal = new THREE.Vector3();

function gripShapes(mesh: Skin) {
  const g = mesh.geometry;
  const { position, skinIndex, skinWeight } = g.attributes;
  if (g.morphAttributes.position?.length) return;
  const local = new THREE.Vector3(), original = new THREE.Vector3();
  const shapes = [];
  for (const side of ["Left", "Right"]) {
    const index = mesh.skeleton.bones.findIndex(b => b.name === side + "Hand");
    if (index < 0) return;
    const bind = mesh.skeleton.boneInverses[index].clone().multiply(mesh.bindMatrix);
    const inverseBind = bind.clone().invert();
    const sign = side === "Left" ? 1 : -1;
    let tip = 0;
    const fingers = [];
    for (let i = 0; i < position.count; i++) {
      for (let j = 0; j < 4; j++) {
        if (skinIndex.getComponent(i,j) !== index || skinWeight.getComponent(i,j) < 0.35) continue;
        local.fromBufferAttribute(position,i).applyMatrix4(bind);
        if (local.y > 4) { fingers.push(i); tip = Math.max(tip, local.y); }
        break;
      }
    }
    if (side === "Left") strikingHand.set(g, fingers);
    const shape = new THREE.BufferAttribute(new Float32Array(position.count * 3),3);
    const base = tip * .435;
    for (const i of fingers) {
      original.fromBufferAttribute(position,i);
      local.copy(original).applyMatrix4(bind);
      if (local.y <= base) continue;
      // Roll the distal half of the hand around a cylinder in palm space.
      // The two hands have opposite thumb axes.
      const radius = tip * .166;
      const angle = Math.min(3.2, (local.y - base) / radius);
      const depth = (sign * local.x - local.z) * Math.SQRT1_2;
      const r = THREE.MathUtils.clamp(radius - depth * .46, radius*.52, radius*1.44);
      const curl = r * (1 - Math.cos(angle)) * Math.SQRT1_2;
      const arc = r * Math.sin(angle);
      local.y = THREE.MathUtils.lerp(local.y, base + arc, THREE.MathUtils.smoothstep(angle,0,.65));
      local.x += sign * curl;
      local.z -= curl;
      local.applyMatrix4(inverseBind).sub(original);
      shape.setXYZ(i, local.x, local.y, local.z);
    }
    shapes.push(shape);
  }
  g.morphTargetsRelative = true;
  g.morphAttributes = { ...g.morphAttributes, position: shapes };
  mesh.updateMorphTargets();
}

/**
 * What this body wears, found once (C132, `wardrobe.ts`): the regions of its vertices go on the shared
 * geometry, the texture's colour groups and their parts come back. Null where it cannot be read, and the
 * body is then drawn as it came, as before.
 */
function dressable(gltf: GLTF, mesh: Skin, hood: boolean): Wardrobe | null {
  try {
    const image = mesh.material.map?.image as CanvasImageSource | undefined;
    if (!image || typeof document === "undefined") return null;
    const size = 256;
    const canvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(size, size) : Object.assign(document.createElement("canvas"), { width: size, height: size });
    const g = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
    if (!g) return null;
    g.drawImage(image, 0, 0, size, size);
    const pixels = g.getImageData(0, 0, size, size).data;
    gltf.scene.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    const position = mesh.geometry.attributes.position;
    const regions = regionsOf(mesh as never, (i, out) => {
      v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      out[0] = v.x; out[1] = v.y; out[2] = v.z;
    });
    mesh.geometry.setAttribute("region", new THREE.BufferAttribute(regions, 1));
    return wardrobeOf(pixels, size, mesh.geometry.attributes.uv, mesh.geometry.index, regions, hood);
  } catch (error) {
    console.warn("[people] could not read what this body wears", error);
    return null;
  }
}

function template(gltf: GLTF, dress = true, hood = false) {
  const mesh = gltf.scene.getObjectByName("char1") as Skin;
  if (!mesh?.isSkinnedMesh) throw new Error("missing human skin");
  gripShapes(mesh);
  const wardrobe = dress ? dressable(gltf, mesh, hood) : null;
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  const mat = mesh.material;
  mat.side = THREE.FrontSide;
  mat.normalScale.setScalar(0.82);
  return {
    ...gltf,
    wardrobe,
    dispose() {
      mesh.geometry.dispose();
      mat.dispose();
      mesh.skeleton.dispose();
      for (const t of new Set([mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap])) {
        t?.dispose();
        t?.image?.close?.();
      }
    },
  };
}
type Template = ReturnType<typeof template>;
const scratch = new THREE.Matrix4(),
  rotation = new THREE.Matrix4(),
  offset = new THREE.Vector3();
const joint = new THREE.Quaternion(),
  inverse = new THREE.Quaternion();
const euler = new THREE.Euler();
const down = new THREE.Vector3(0, -1, 0);

// The imported joints have their own local axes. ECHO expresses gestures in
// body coordinates. Conjugate through the neutral parent frame so all existing
// trades and both hands can drive each streamed skeleton.
class PersonMesh {
  readonly root: THREE.Object3D;
  private mesh: Skin;
  private mixer: THREE.AnimationMixer;
  private clips: THREE.AnimationAction[];
  private bones: Record<string, THREE.Bone> = {};
  private axes: Record<string, THREE.Quaternion> = {};
  private rest: Record<string, THREE.Quaternion> = {};
  // The mixer skips writes when two consecutive samples are identical. Keep
  // its last unmodified pose separate from the procedural pass (including idle).
  private sampled: { bone: THREE.Bone; q: THREE.Quaternion }[] = [];
  private sampledHip = new THREE.Vector3();
  private hip = new THREE.Vector3();
  private readonly follow: PoseFollow;
  phaseKey: number | undefined;
  private speed = 0;
  private last = 0;
  private phase = 0;
  private feet: Footing[] = [];
  private yaw: number | null = null;
  private load = 0;
  private dye = { value: new THREE.Color(1, 1, 1) };
  readonly reveal = { value: 1 };
  private warmth = { value: 0 };
  readonly shirt = this.dye.value;

  /** Dressed in the person's own colours (C132): this body's wardrobe was read. */
  private readonly dressed: boolean;
  private readonly parts = Array.from({ length: ROLES }, () => new THREE.Vector3(1, 1, 1));
  private wearing: Dress | null = null;

  constructor(
    model: Template,
    private index = 0,
  ) {
    this.root = clone(model.scene);
    this.mesh = this.root.getObjectByName("char1") as Skin;
    this.mesh.material = this.mesh.material.clone();
    const w = index === 0 ? null : model.wardrobe;
    this.dressed = !!w;
    const vectors = (from: Float32Array | undefined, n: number) =>
      Array.from({ length: n }, (_, i) => new THREE.Vector3(from?.[i * 3] ?? 99, from?.[i * 3 + 1] ?? 99, from?.[i * 3 + 2] ?? 99));
    const roles = Array.from({ length: ROLE_VECS }, (_, i) =>
      new THREE.Vector4(w?.roles[i * 4] ?? 0, w?.roles[i * 4 + 1] ?? 0, w?.roles[i * 4 + 2] ?? 0, w?.roles[i * 4 + 3] ?? 0));
    const dress = {
      uDressed: { value: w ? 1 : 0 },
      uCentre: { value: vectors(w?.centres, CLUSTERS) },
      uRef: { value: vectors(w?.refs, CLUSTERS) },
      uRole: { value: roles },
      uPart: { value: this.parts },
    };
    this.mesh.material.onBeforeCompile = (shader) => {
      shader.uniforms.uMain = { value: index === 0 ? 1 : 0 };
      shader.uniforms.uDye = this.dye;
      shader.uniforms.uWarm = this.warmth;
      shader.uniforms.uReveal = this.reveal;
      Object.assign(shader.uniforms, dress);
      shader.vertexShader = DRESS_VERTEX.head + shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n" + DRESS_VERTEX.body,
      );
      shader.fragmentShader =
        "uniform vec3 uDye; uniform float uWarm,uMain,uReveal,uDressed;\n" + DRESS_FRAGMENT.head +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            `
          if(uReveal < 1. && fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))) >= uReveal) discard;
          #include <map_fragment>
          if (uDressed > .5) {
            ${DRESS_FRAGMENT.body}
          } else {
            float accent=mix(smoothstep(.015,.105,diffuseColor.b-diffuseColor.r),
              smoothstep(.045,.21,diffuseColor.r-diffuseColor.g*3.2),uMain);
            diffuseColor.rgb*=mix(vec3(1.),uDye,accent);
          }
        `,
          )
          .replace(
            "#include <opaque_fragment>",
            `
          outgoingLight+=diffuseColor.rgb*(.11+.13*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.));
          outgoingLight+=uWarm*vec3(.84,.31,.064)*diffuseColor.rgb;
          #include <opaque_fragment>
        `,
          );
    };
    this.root.updateMatrixWorld(true);
    const b = this.bones;
    for (const bone of this.mesh.skeleton.bones) b[bone.name] = bone;
    this.follow = new PoseFollow(this.mesh.skeleton.bones);
    this.hip.copy(b.Hips.position);
    if (!index) this.feet = ["Left", "Right"].map((k) => new Footing(b[k + "UpLeg"], b[k + "Leg"], b[k + "Foot"]));
    for (const side of ["Left", "Right"]) {
      const a = b[side + "Arm"],
        f = b[side + "ForeArm"];
      const direction = f.position.clone().normalize().applyQuaternion(a.getWorldQuaternion(joint));
      const rest = direction.clone().lerp(down, 0.92).normalize();
      const change = new THREE.Quaternion().setFromUnitVectors(direction, rest);
      const parent = a.parent!.getWorldQuaternion(inverse);
      a.quaternion.copy(change.multiply(a.getWorldQuaternion(joint)).premultiply(parent.invert()));
      this.root.updateMatrixWorld(true);
      // The bind pose already bends the elbows out and forward. Establish
      // a neutral forearm once, before saving the rest pose. Gestures can
      // then specify elbow flexion without doubling that bend.
      const fore = b[side + "Hand"].position.clone().normalize().applyQuaternion(f.getWorldQuaternion(joint));
      const hang = new THREE.Vector3(side === "Left" ? 0.034 : -0.034, -1, 0.053).normalize();
      change.setFromUnitVectors(fore, hang);
      f.quaternion.copy(change.multiply(f.getWorldQuaternion(joint)).premultiply(a.getWorldQuaternion(inverse).invert()));
      this.root.updateMatrixWorld(true);
    }
    for (const bone of this.mesh.skeleton.bones) {
      this.rest[bone.name] = bone.quaternion.clone();
      this.axes[bone.name] = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
    }
    this.sampled = this.mesh.skeleton.bones.map((bone) => ({ bone, q: bone.quaternion.clone() }));
    this.sampledHip.copy(this.hip);
    this.mixer = new THREE.AnimationMixer(this.root);
    this.clips = ["walk", "run"].map((name) =>
      this.mixer.clipAction(THREE.AnimationClip.findByName(model.animations, name)).play(),
    );
  }

  private rotate(name: string, q: THREE.Quaternion) {
    const a = this.axes[name];
    this.bones[name].quaternion.copy(a).invert().multiply(q).multiply(a).multiply(this.rest[name]);
  }

  private walk(time: number, speed: number, phase = 0, cycle?: number) {
    const dt = Math.min(0.1, Math.max(0, time - this.last));
    this.last = time;
    this.speed += (speed - this.speed) * (1 - Math.exp(-dt * 11));
    const amount = Math.min(1, this.speed * 1.57),
      run = THREE.MathUtils.smoothstep(this.speed, 1.02, 2.28);
    this.phase = cycle ?? (this.phase + dt * strideHz(1.65 * this.speed, run)) % 1;
    for (let i = 0; i < 2; i++) {
      const action = this.clips[i];
      action.setEffectiveWeight(amount * (i ? run : 1 - run));
      action.time = ((this.phase + phase) % 1) * action.getClip().duration;
    }
    for (const { bone, q } of this.sampled) bone.quaternion.copy(q);
    this.bones.Hips.position.copy(this.sampledHip);
    this.mixer.update(0);
    for (const { bone, q } of this.sampled) q.copy(bone.quaternion);
    this.sampledHip.copy(this.bones.Hips.position);
    const hip = this.bones.Hips.position;
    hip.x = THREE.MathUtils.clamp(hip.x, this.hip.x - 3, this.hip.x + 3);
    hip.z = this.hip.z;
    // Keep breathing and glances alive at a standstill.
    this.bones.Spine.rotateX(0.015 * Math.sin(time * 1.79 + phase) * (1 - amount));
    this.bones.Head.rotateY(0.068 * Math.sin(time * 0.77 + phase) * (1 - amount));
    this.bones.RightForeArm.rotateX(-0.09 * (1 - amount));
    this.bones.LeftForeArm.rotateX(-0.09 * (1 - amount));
    this.warmth.value = 0;
  }

  player(
    r: CharacterParts,
    speed: number,
    act: boolean,
    air: boolean,
    contact: boolean,
    ground?: { ctx: LayerContext; cycle: number; dt: number; run: number },
  ) {
    this.root.position.copy(r.root.position);
    this.root.rotation.copy(r.root.rotation);
    const time = performance.now() * 0.001;
    const elapsed = time - this.last;
    const previousSpeed = this.speed;
    this.walk(time, act ? 0 : speed, 0, ground?.cycle);
    if (ground && !act && !air) {
      const { ctx, dt, run } = ground;
      const { yaw, lead } = approachAngle(this.yaw ?? r.root.rotation.y, r.root.rotation.y, dt);
      this.root.rotation.y = this.yaw = yaw;
      const moving = Math.min(1, this.speed * 1.57);
      this.load +=
        (THREE.MathUtils.clamp(((this.speed - previousSpeed) / Math.max(0.001, dt)) * 0.022, -0.095, 0.125) -
          this.load) *
        (1 - Math.exp(-dt * 11));
      // Eyes and shoulders turn ahead of the backpack. The torso takes
      // weight under braking and leans into a bend with speed.
      this.bones.Head.rotateY(lead * 0.55);
      this.bones.neck.rotateY(lead * 0.17);
      this.bones.Spine.rotateY(lead * 0.26);
      this.bones.Spine.rotateX(0.04 * run + this.load + (r.carry.visible ? 0.052 : 0));
      this.bones.Spine.rotateZ(
        -lead * (0.058 + 0.17 * run) * moving + 0.012 * Math.sin(time * 1.13) * (1 - moving),
      );
      this.bones.Head.rotateX(-this.load * 0.7);
      const rest = 1 - moving;
      const shift = rest * (0.56 * Math.sin(time * 0.96) + 0.44 * Math.sin(time * 0.42));
      const breath = Math.sin(time * 1.72) * rest;
      this.bones.Hips.position.x += shift * 3.1;
      this.bones.Spine02.rotateY(-shift * 0.092);
      this.bones.Spine02.rotateZ(shift * 0.039);
      this.bones.neck.rotateX(0.064 * rest + 0.022 * breath);
      this.bones.RightShoulder.rotateZ(-0.047 * rest + 0.023 * breath);
      this.bones.LeftShoulder.rotateZ(0.029 * rest - 0.019 * breath);
      this.bones.RightForeArm.rotateX(-0.072 * rest - 0.041 * shift);
      this.bones.LeftForeArm.rotateX(-0.036 * rest + 0.035 * shift);
      this.bones.RightHand.rotateZ(-0.076 * rest + 0.034 * breath);
      this.bones.LeftHand.rotateZ(0.061 * rest - 0.017 * breath);
      this.root.position.y -= 0.021 * moving - 0.009 * run + 0.016 * Math.abs(lead);
      for (let i = 0; i < 2; i++)
        this.feet[i].step(ctx, this.root.position, (this.phase + i * 0.5) % 1, run, moving, lead, dt);
    } else {
      this.yaw = null;
      this.load = 0;
      for (const foot of this.feet) foot.release();
    }
    if (act || air) {
      this.bones.Hips.position.copy(this.hip);
      this.rotate("Hips", r.hips.quaternion);
      this.rotate("Spine02", r.torso.quaternion);
      this.rotate("Head", r.head.quaternion);
      this.root.position.addScaledVector(
        offset.copy(r.body.position).applyQuaternion(r.root.quaternion),
        r.root.scale.y,
      );
      if (r.body.position.y < -0.13) this.root.position.y -= this.hip.y * 0.01 - 0.455 * r.root.scale.y - 0.095;
      for (const left of [false, true]) {
        const side = left ? "Left" : "Right";
        this.rotate(side + "UpLeg", (left ? r.legR : r.legL).quaternion);
        this.rotate(side + "Leg", (left ? r.kneeR : r.kneeL).quaternion);
        this.rotate(side + "Foot", (left ? r.footR : r.footL).quaternion);
      }
    }
    if (act || air || contact || r.carry.visible) {
      this.rotate("LeftArm", r.armR.quaternion);
      this.rotate("RightArm", r.armL.quaternion);
      this.rotate("LeftForeArm", r.elbowR.quaternion);
      this.rotate("RightForeArm", r.elbowL.quaternion);
    }
    const base = r.root.position.y;
    this.root.position.y = base + this.follow.update(
      elapsed, this.root.position.y - base, !act && !air, elapsed > 0.24 || elapsed < 0, contact || r.carry.visible,
    );
  }
  /** The person's own colours on this body (C132): one LINEAR colour per part, read by `DRESS_FRAGMENT`. */
  private wear(d: Dress) {
    if (this.wearing === d) return;
    this.wearing = d;
    const colours = dyesOf(d);
    for (let i = 0; i < ROLES; i++) this.parts[i]!.copy(colours[i]!);
  }
  grip(left: number, right: number, elapsed: number) {
    const weights = this.mesh.morphTargetInfluences;
    if (!weights) return;
    const blend = -Math.expm1(-19 * elapsed);
    weights[0] = THREE.MathUtils.lerp(weights[0],left,blend);
    weights[1] = THREE.MathUtils.lerp(weights[1],right,blend);
  }
  reach(side: "Left" | "Right", at: THREE.Vector3, weight: number) {
    reachPalm(this.bones[side+"Arm"], this.bones[side+"ForeArm"], this.bones[side+"Hand"], at,
      this.root.rotation.y, side === "Left" ? 1 : -1, weight);
  }
  /** Project the actual curled fingers onto the plane. Changing the elbow
   * also changes the hand angle, so refine the correction on the new pose. */
  knockContact(plane: THREE.Vector3, outward: THREE.Vector3, gap: number, weight: number) {
    const tips = strikingHand.get(this.mesh.geometry);
    if (!tips?.length || weight <= 0) return;
    // SkinnedMesh updates its inverse bind on updateMatrixWorld. Solve
    // against this frame even before the renderer has visited the actor.
    this.mesh.parent?.updateWorldMatrix(true, false);
    this.mesh.updateMatrixWorld(true);
    for (let pass = 0; pass < 3; pass++) {
      this.palm("Left", contactGoal);
      let nearest = Infinity;
      for (const index of tips) {
        this.mesh.getVertexPosition(index, contactPoint);
        contactPoint.applyMatrix4(this.mesh.matrixWorld).sub(plane);
        nearest = Math.min(nearest, contactPoint.dot(outward));
      }
      const correction = gap - nearest;
      if (Math.abs(correction) < .0007) break;
      contactGoal.addScaledVector(outward, THREE.MathUtils.clamp(correction, -.09, .09) * weight);
      this.reach("Left", contactGoal, 1);
      if (weight < 1) break;
    }
  }
  direction(side: "Left" | "Right", out: THREE.Vector3) {
    this.bones[side+"ForeArm"].getWorldPosition(offset);
    return this.palm(side, out).sub(offset).normalize();
  }
  palm(side: "Left" | "Right", out: THREE.Vector3) {
    const h = this.bones[side + "Hand"];
    h.updateWorldMatrix(true, false);
    return out.set(0, 6, 0).applyMatrix4(h.matrixWorld);
  }
  soles(points: THREE.Vector3[]) {
    this.bones.LeftFoot.getWorldPosition(points[0]);
    this.bones.RightFoot.getWorldPosition(points[1]);
  }
  warm(strength: number) {
    this.warmth.value = strength;
  }
  actor(
    p: Pose,
    look: Look,
    hip: THREE.Matrix4,
    spine: THREE.Matrix4,
    head: THREE.Matrix4,
    joints: THREE.Matrix4[],
    unit: number,
    /** How much of the leg's length its bent knees take off it: the hips come down by that, and the feet stay on the ground (C141). */
    sunk = 0,
  ) {
    this.root.position.set(p.x, p.y, p.z);
    const elapsed = p.time - this.last;
    const fresh = p.phase0 !== this.phaseKey || elapsed > 0.24 || elapsed < 0;
    this.phaseKey = p.phase0;
    if (fresh) {
      this.phase = 0;
      this.speed = p.speed;
      this.yaw = p.yaw;
    }
    this.yaw = approachAngle(this.yaw ?? p.yaw, p.yaw, fresh ? 0 : elapsed).yaw;
    this.root.rotation.set(0, this.yaw, 0);
    const scale = (look.scale * unit) / 1.6;
    const young = THREE.MathUtils.clamp((16 - (look.age ?? 35)) / 12, 0, 1);
    this.root.scale.set(scale * (1 + 0.07 * look.dress.build), scale, scale);
    this.bones.Head.scale.setScalar(1 + 0.19 * young);
    if (this.dressed) this.wear(look.dress);
    else {
      this.mesh.material.color.copy(look.cloth).lerp(WHITE, 0.73);
      this.shirt.copy(look.cloth).multiplyScalar(3).lerp(WHITE, 0.32);
    }
    const moving = p.activity === "walk" || p.activity === "play";
    const idle = moving ? .38 : .28;
    const beat = (side: number) => p.phrase === undefined || p.load || p.task ? 0 :
      (p.talk ?? 0) * phraseBeat(p.phrase - .115, p.phase0, side);
    const left = beat(1), right = p.lantern ? 0 : beat(-1);
    // Both hands: a load in each, or one thing held in both (C132). The procedural right is this body's Left.
    const twoHands = p.load === "both" || p.load === "front" || p.load === "offer";
    this.grip(
      p.task || twoHands || p.load === "right" || p.load === "shoulder" ? .83 : idle * (1 - left),
      p.task || p.lantern || twoHands || p.load === "left" || p.load === "staff" ? .83 : idle * (1 - right),
      fresh ? 1 : elapsed,
    );
    this.walk(p.time, moving ? p.speed : 0, p.phase0 / (Math.PI * 2));
    const put = (bone: string, parent: THREE.Matrix4, child: THREE.Matrix4) => {
      scratch.copy(parent).invert().multiply(child);
      this.rotate(bone, joint.setFromRotationMatrix(rotation.extractRotation(scratch)));
    };
    put("Head", spine, head);
    put("Spine02", hip, spine);
    if (p.portrait) {
      const t = p.time + p.phase0;
      const talk = p.talk ?? 0;
      this.bones.Head.rotateX(0.029 * Math.sin(t * 1.42) + 0.014 * talk * Math.sin(t * 6.2));
      this.bones.Head.rotateY(0.046 * Math.sin(t * 0.89) + 0.044 * talk * Math.sin(t * 2.31));
      this.bones.Spine02.rotateX(0.014 * Math.cos(t * 1.83));
    }
    if (!moving || p.lantern || p.wave || p.talk || p.load)
      for (let i = 0; i < 4; i++) {
        if (moving && i < 2) continue;
        if (moving && !p.talk && !p.wave && !twoHands) {
          if (i === 2 && !p.lantern && p.load !== "left" && p.load !== "staff") continue;
          if (i === 3 && p.load !== "right" && p.load !== "shoulder") continue;
        }
        const side = i % 2 ? "Left" : "Right";
        put(side + (i < 2 ? "UpLeg" : "Arm"), i < 2 ? hip : spine, joints[i * 2]);
        put(side + (i < 2 ? "Leg" : "ForeArm"), joints[i * 2], joints[i * 2 + 1]);
        if (i < 2 && p.activity === "sit") this.rotate(side + "Foot", joint.setFromEuler(euler.set(-0.12, 0, 0)));
      }
    if (!moving) {
      this.bones.Hips.position.copy(this.hip);
      if (sunk > 0) this.bones.Hips.position.y -= sunk * (this.hip.y - 9);
      if (p.activity === "stand" || (p.activity === "work" && !p.task)) {
        const t = p.time, phase = p.phase0;
        // Move the pelvis over the supporting leg, then counter-rotate
        // the shoulders. The loaded side changes on a slower rhythm.
        const weight = 0.65 * Math.sin(0.54*t + phase) + 0.35 * Math.sin(1.01*t + 2.4*phase);
        const breath = Math.sin(t * (1.5 + 0.17 * Math.cos(phase)) + phase);
        this.bones.Hips.position.x += 2.1 * weight;
        this.bones.Spine.rotateZ(-0.035 * weight);
        this.bones.Spine02.rotateY(0.058 * weight);
        this.bones.neck.rotateY(-0.03 * weight);
        this.bones.neck.rotateX(0.019 * breath);
        this.bones.LeftShoulder.rotateZ(0.021 * breath + 0.039 * weight);
        this.bones.RightShoulder.rotateZ(-0.018 * breath + 0.036 * weight);
        this.bones.LeftHand.rotateZ(0.08 + 0.024 * weight);
        this.bones.RightHand.rotateZ(-0.076 - 0.031 * weight);
      }
      if (p.activity === "sit" || p.activity === "row")
        this.root.position.y = hip.elements[13] - (this.hip.y * 0.01 - 0.089) * scale;
      if (p.activity === "sleep") {
        this.root.rotateX(Math.PI / 2);
        this.root.rotateZ(Math.PI);
      }
    }
    if (left || right) {
      this.bones.LeftShoulder.rotateY(-.09 * left);
      this.bones.RightShoulder.rotateY(.09 * right);
      this.bones.LeftForeArm.rotateY(.37 * left);
      this.bones.RightForeArm.rotateY(-.37 * right);
      this.bones.LeftHand.rotateX(.16 * left);
      this.bones.RightHand.rotateX(.16 * right);
    }
    this.root.position.y = p.y + this.follow.update(
      elapsed, this.root.position.y - p.y, moving, fresh, !!p.task || !!p.lantern || !!p.load,
    );
  }
  dispose() {
    this.root.removeFromParent();
    this.mixer.stopAllAction();
    this.mesh.skeleton.dispose();
    this.mesh.material.dispose();
  }
}
const WHITE = new THREE.Color(1, 1, 1);
/** A dress's parts as linear colours, by `ROLE`, worked out once per dress. */
const dyes = new WeakMap<Dress, THREE.Vector3[]>();
function dyesOf(d: Dress): THREE.Vector3[] {
  let out = dyes.get(d);
  if (out) return out;
  const c = new THREE.Color();
  const v = (hex: number) => {
    c.setHex(hex);
    return new THREE.Vector3(c.r, c.g, c.b);
  };
  out = [];
  out[ROLE.keep] = new THREE.Vector3(1, 1, 1);
  out[ROLE.skin] = v(d.skin);
  out[ROLE.hair] = v(d.hair);
  out[ROLE.top] = v(d.top);
  out[ROLE.top2] = v(d.bag || !HOODED.has(d.model) ? d.top2 : d.top);
  out[ROLE.bottom] = v(d.bottom);
  out[ROLE.shoes] = v(d.shoes);
  dyes.set(d, out);
  return out;
}

export class People {
  private pool: PersonMesh[][] = MODELS.map(() => []);
  private used = 0;
  private ranges: number[] = [];
  private readonly recent = new WeakMap<Look, number>();
  private frameNo = 0;
  private edge = 46 * 46;
  private cursor = MODELS.map(() => 0);
  private limit = coarsePointer() ? 4 : 9;
  private target = new THREE.Vector3();
  readonly player: PersonMesh;
  private paint;
  private models = new Map<number, Template>();
  private pending = new Set<number>();
  private disposed = false;
  private constructor(
    private ctx: LayerContext,
    hero: Template,
    private loader: GLTFLoader,
  ) {
    this.paint = ctx.layer<TerrainLayer>("terrain")?.paint?.uniforms;
    this.models.set(0, hero);
    this.player = new PersonMesh(hero);
    this.player.root.name = "traveller";
    ctx.scene.add(this.player.root);
  }
  static async load(ctx: LayerContext, signal: AbortSignal) {
    if (typeof document === "undefined") return null;
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    try {
      // A slow or broken asset server should never hold the controls hostage.
      const abort = new AbortController();
      const stop = () => abort.abort();
      if (signal.aborted) return null;
      const timer = setTimeout(stop, 6500);
      signal.addEventListener("abort", stop, { once: true });
      let bytes: ArrayBuffer;
      try {
        const response = await fetch("/world/game-hiker.glb", { signal: abort.signal });
        if (!response.ok) throw new Error("traveller " + response.status);
        bytes = await response.arrayBuffer();
      } finally {
        clearTimeout(timer);
        signal.removeEventListener("abort", stop);
      }
      const hero = template(await loader.parseAsync(bytes, "/world/"), false);
      if (signal.aborted) {
        hero.dispose();
        return null;
      }
      return new People(ctx, hero, loader);
    } catch (error) {
      console.warn("[people] using procedural rig", error);
      return null;
    }
  }
  // Only residents actually seen need their model. One request per
  // archetype. Leave the instanced rig available during a slow download.
  private request(i: number) {
    if (this.pending.has(i) || this.disposed) return;
    this.pending.add(i);
    void this.loader
      .loadAsync("/world/game-" + MODELS[i] + ".glb")
      .then((gltf) => template(gltf, true, HOODED.has(i)))
      .then((model) => {
        if (this.disposed) model.dispose();
        else this.models.set(i, model);
      })
      .catch((error) => console.warn("[people] could not load", MODELS[i], error));
  }
  contacts() {
    if (this.paint) this.player.soles(this.paint.uPrints.value);
  }
  begin() {
    if (this.paint) this.paint.uResidents.value = 0;
    for (const set of this.pool) for (const actor of set) actor.root.visible = false;
    // Every layer submits to this pool. Use the preceding frame's nearest
    // distances, so a far-away crowd submitted first cannot steal the cast
    // of a scene right in front of the traveller.
    this.frameNo++;
    this.ranges.sort((a, b) => a - b);
    this.edge =
      this.ranges.length <= this.limit ? 46 * 46 : (this.ranges[this.limit - 1] + this.ranges[this.limit]) * 0.5;
    this.ranges.length = 0;
    this.used = 0;
    this.cursor.fill(0);
  }
  take(p: Pose, look: Look) {
    const cam = this.ctx.camera;
    const range = this.target.set(p.x, p.y + 0.87, p.z).distanceToSquared(cam.position);
    if (!p.portrait && range > 46 * 46) return null;
    const i = p.echo === undefined ? look.dress.model : 0;
    // Warm a nearby character before the camera turns to face them.
    if (range < 16 * 16 && !this.models.has(i)) this.request(i);
    this.target.applyMatrix4(cam.matrixWorldInverse);
    if (p.echo===undefined && !p.portrait && (this.target.z > 1 || Math.abs(this.target.x) > 1.6 - this.target.z * cam.aspect * 0.58))
      return null;
    // Keep the last cast across small alternating changes in depth.
    const priority = this.recent.get(look) === this.frameNo - 1 ? range * .82 : range;
    this.ranges.push(priority);
    if (p.echo===undefined && !p.portrait) {
      const close = range < 10 * 10;
      if (this.used >= this.limit + (close ? 3 : 0) || (!close && priority > this.edge)) return null;
    }
    const model = this.models.get(i);
    if (!model) {
      this.request(i);
      return null;
    }
    const slot = this.cursor[i]++;
    if (this.paint && range < 18 * 18 && this.paint.uResidents.value < 9) {
      this.paint.uPrints.value[2 + this.paint.uResidents.value++].set(p.x, p.y, p.z);
    }
    this.used++;
    // Keep a person's pose history when another resident leaves the frame.
    const cast = this.pool[i];
    for (let k = slot + 1; cast[slot]?.phaseKey !== p.phase0 && k < cast.length; k++) {
      if (cast[k].phaseKey !== p.phase0) continue;
      const old = cast[slot];
      cast[slot] = cast[k];
      cast[k] = old;
    }
    const actor = cast[slot] ?? (cast[slot] = new PersonMesh(model, i));
    if (!actor.root.parent) this.ctx.scene.add(actor.root);
    actor.root.visible = true;
    this.recent.set(look, this.frameNo);
    return actor;
  }
  dispose() {
    this.disposed = true;
    this.player.dispose();
    for (const set of this.pool) for (const actor of set) actor.dispose();
    for (const m of this.models.values()) m.dispose();
    this.models.clear();
  }
}

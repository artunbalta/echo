/**
 * What the village's people work AT, and with (DECISIONS C98).
 *
 * Each trade has its own motion (`crowd.ts` `taskPose`), and a motion with nothing under it is still a
 * person pretending: the potter's hands went round no pot and the smith struck the air. This file is
 * the pot and the anvil: for each task the thing worked on, stood where that task's hands are (measured
 * from the pose, not guessed: the wheel's head is under the potter's palms, the log under the saw), and
 * the tool, held in the hand and moved by it.
 *
 * A few boxes and cylinders each, in the world's flat colours, made the first time someone near is at
 * that work and handed out again every frame (`begin`, `put` for each body at work, `end`). Nothing here
 * knows who anyone is; the villagers' layer says who is working at what, and where their hands are
 * (`Crowd.hands`).
 *
 * Sizes are metres for a grown body, in the body's own frame: +z is the way it faces. A kit is scaled
 * with the body it is given to.
 */
import * as THREE from "three";

import type { Task } from "./crowd";

export interface WorkThings {
  available(task: Task): boolean;
  /** Start a frame: nobody has anything yet. */
  begin(): void;
  /**
   * Give the body just posed its task's things. `feet` is where it stands in the scene, `yaw` the way
   * it faces (three's rotation.y; 0 faces +z), `scale` its size against a grown body, `time` its own
   * clock; `grip`, `right` and `left` are its hands (`Crowd.hands`).
   */
  put(task: Task, feet: { x: number; y: number; z: number }, yaw: number, scale: number, time: number, grip: THREE.Matrix4, right: THREE.Vector3, left: THREE.Vector3): void;
  /**
   * The thing worked on, where its owner left it and while they are away: the loom does not go to dinner
   * with the weaver. No tool (that went with the hand), nothing turning, no rope held.
   */
  rest(task: Task, feet: { x: number; y: number; z: number }, yaw: number, scale: number): void;
  /** End a frame: hide what nobody was given. */
  end(): void;
  dispose(): void;
}

interface Kit {
  /** What is worked on: stands on the ground before the body. */
  piece: THREE.Group | null;
  /** What is worked with: in the hand. */
  tool: THREE.Group | null;
  /** The part of the piece that goes round (the wheel's head and the pot on it). */
  turning: THREE.Object3D | null;
  /** The part of the piece that is only there while hands hold it (the rope to the load). */
  held: THREE.Object3D | null;
}

/** How many bodies at one task are given its things at once: the nearest handful is all anyone sees. */
const EACH = 4;

/** Tasks only a moment's own people do, with the moment's own props (the cart). */
const NOTHING: ReadonlySet<Task> = new Set<Task>(["hoe", "push"]);
/** Tasks whose things go with whoever does them: nothing of them stands about when the hands have gone (a bucket goes home with the water in it). */
const HAND_ONLY: ReadonlySet<Task> = new Set<Task>(["sweep", "draw"]);

export function workThings(scene: THREE.Scene): WorkThings {
  const group = new THREE.Group();
  group.name = "villagers:work";
  scene.add(group);
  const geometries: THREE.BufferGeometry[] = [];
  const lambert = (color: number, extra: Partial<THREE.MeshLambertMaterialParameters> = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
  const M = {
    wood: lambert(0x9a7444),
    dark: lambert(0x5b4128),
    bark: lambert(0x6e5236),
    stone: lambert(0x83868c),
    iron: lambert(0x4a4d55),
    steel: lambert(0xaab0b8),
    clay: lambert(0xb4643a),
    // A pot is open at the top, and seen into.
    pot: lambert(0xb4643a, { side: THREE.DoubleSide }),
    cloth: lambert(0x9b3d3d),
    sack: lambert(0xb39c6c),
    straw: lambert(0xc9a84c),
    green: lambert(0x5d8a3c),
    water: lambert(0x4f7f93),
    linen: lambert(0xe6dfcf),
    dough: lambert(0xe3cfa2),
    hot: lambert(0xff8a3a, { emissive: 0xc24a12 }),
  };
  const thread = new THREE.LineBasicMaterial({ color: 0xe2d8b8 });

  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (parent: THREE.Object3D, w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) => add(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z);
  const cyl = (parent: THREE.Object3D, top: number, bottom: number, h: number, material: THREE.Material, x: number, y: number, z: number, sides = 10) =>
    add(parent, new THREE.CylinderGeometry(top, bottom, h, sides), material, x, y, z);
  /** A rod along +z from the origin, `length` long: a handle, a blade's back. */
  const rod = (parent: THREE.Object3D, r: number, length: number, material: THREE.Material) => {
    const m = cyl(parent, r, r, length, material, 0, 0, length / 2, 6);
    m.rotation.x = Math.PI / 2;
    return m;
  };
  const lines = (parent: THREE.Object3D, points: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    geometries.push(g);
    parent.add(new THREE.LineSegments(g, thread));
  };

  const build = (task: Task): Kit => {
    const piece = new THREE.Group();
    const tool = new THREE.Group();
    tool.matrixAutoUpdate = false;
    let turning: THREE.Object3D | null = null;
    let held: THREE.Object3D | null = null;
    switch (task) {
      case "turn": {
        // A kick wheel: the heavy wheel at the foot, the head under the palms, the pot going round on it.
        cyl(piece, 0.07, 0.1, 0.6, M.dark, 0, 0.3, 0.53, 8);
        cyl(piece, 0.25, 0.25, 0.05, M.wood, 0, 0.08, 0.53, 14);
        turning = new THREE.Group();
        turning.position.set(0, 0.6, 0.53);
        cyl(turning, 0.21, 0.21, 0.04, M.wood, 0, 0.02, 0, 14);
        const profile = [new THREE.Vector2(0.1, 0), new THREE.Vector2(0.19, 0.07), new THREE.Vector2(0.2, 0.14), new THREE.Vector2(0.14, 0.22), new THREE.Vector2(0.12, 0.26)];
        add(turning, new THREE.LatheGeometry(profile, 10), M.pot, 0, 0.04, 0);
        piece.add(turning);
        break;
      }
      case "weave": {
        // An upright loom: the warp hanging from the top beam, the cloth made so far below the hands.
        for (const x of [-0.55, 0.55]) box(piece, 0.06, 1.55, 0.06, M.dark, x, 0.775, 0.66);
        box(piece, 1.16, 0.06, 0.06, M.dark, 0, 1.52, 0.66);
        box(piece, 1.16, 0.07, 0.07, M.wood, 0, 0.72, 0.66);
        box(piece, 0.98, 0.34, 0.012, M.cloth, 0, 0.92, 0.66);
        const warp: number[] = [];
        for (let i = 0; i < 17; i++) warp.push(-0.48 + i * 0.06, 1.09, 0.66, -0.48 + i * 0.06, 1.5, 0.66);
        lines(piece, warp);
        break;
      }
      case "hammer": {
        // An anvil on its block, the iron on it still bright; the hammer is the hand's.
        cyl(piece, 0.17, 0.2, 0.6, M.dark, 0, 0.3, 0.68, 8);
        box(piece, 0.34, 0.13, 0.14, M.iron, 0, 0.665, 0.68);
        box(piece, 0.16, 0.06, 0.1, M.iron, 0.24, 0.695, 0.68);
        box(piece, 0.3, 0.03, 0.04, M.hot, -0.1, 0.745, 0.66).rotation.y = 0.35;
        rod(tool, 0.014, 0.28, M.wood);
        box(tool, 0.05, 0.11, 0.05, M.iron, 0, 0, 0.28);
        break;
      }
      case "saw": {
        // A log across two trestles; the saw goes through it with the hand.
        // Far enough off that the saw's handle stays this side of it at the end of the push.
        for (const x of [-0.38, 0.38]) box(piece, 0.05, 0.6, 0.34, M.dark, x, 0.3, 0.72);
        cyl(piece, 0.09, 0.09, 1.1, M.bark, 0, 0.69, 0.72, 8).rotation.z = Math.PI / 2;
        box(tool, 0.006, 0.09, 0.46, M.steel, 0, -0.03, 0.27);
        box(tool, 0.03, 0.1, 0.06, M.wood, 0, 0, 0.02);
        break;
      }
      case "pick": {
        // The rock being broken, and what has come off it.
        const rock = add(piece, new THREE.DodecahedronGeometry(0.3), M.stone, 0, 0.2, 1.08);
        rock.scale.set(1, 0.75, 1);
        for (const [x, z, r] of [[-0.34, 0.86, 0.07], [0.3, 0.9, 0.05], [0.12, 0.74, 0.04]] as const) add(piece, new THREE.TetrahedronGeometry(r), M.stone, x, r * 0.5, z);
        const handle = rod(tool, 0.016, 0.5, M.wood);
        handle.position.z = 0.2;
        box(tool, 0.035, 0.4, 0.035, M.iron, 0, 0, 0.45);
        break;
      }
      case "mend": {
        // The net hung on its rack to dry, and mended where it hangs.
        for (const x of [-0.65, 0.65]) box(piece, 0.05, 1.35, 0.05, M.dark, x, 0.675, 0.6);
        box(piece, 1.35, 0.05, 0.05, M.dark, 0, 1.33, 0.6);
        const net: number[] = [];
        for (let i = 0; i < 12; i++) {
          // Diamonds: one strand down to the right, one down to the left, from each knot on the rail.
          const x = -0.6 + i * 0.1;
          net.push(x, 1.3, 0.6, Math.min(0.6, x + 0.95), Math.max(0.35, 1.3 - (Math.min(0.6, x + 0.95) - x)), 0.6);
          net.push(x + 0.1, 1.3, 0.6, Math.max(-0.6, x + 0.1 - 0.95), Math.max(0.35, 1.3 - (x + 0.1 - Math.max(-0.6, x + 0.1 - 0.95))), 0.6);
        }
        lines(piece, net);
        break;
      }
      case "haul": {
        // The load, and the rope from it to the hands.
        box(piece, 0.6, 0.34, 0.5, M.sack, 0, 0.17, 2.3);
        box(piece, 0.45, 0.26, 0.4, M.sack, 0.04, 0.47, 2.28).rotation.y = 0.3;
        // Two live spans, each with its own grip, meet at the load.
        held = new THREE.Group();
        for (let i = 0; i < 2; i++) cyl(held, .012, .012, 1, M.straw, 0, 0, 0, 6);
        piece.add(held);
        break;
      }
      case "sweep": {
        // A broom: its shaft is as long as from the upper hand to the ground (set each frame).
        rod(tool, 0.014, 1, M.wood).name = "shaft";
        box(tool, 0.3, 0.05, 0.12, M.straw, 0, 0, 1).name = "head";
        break;
      }
      case "grind": {
        // A mortar on a block, and the pestle in the hand.
        cyl(piece, 0.24, 0.27, 0.6, M.dark, 0.05, 0.3, 0.53, 8);
        cyl(piece, 0.12, 0.085, 0.13, M.stone, 0.26, 0.665, 0.53, 10);
        box(piece, 0.12, 0.03, 0.08, M.green, -0.12, 0.615, 0.5);
        const pestle = cyl(tool, 0.022, 0.03, 0.2, M.stone, 0, 0, 0.1, 6);
        pestle.rotation.x = Math.PI / 2;
        break;
      }
      case "serve": {
        // A table with what is on offer: the hands set it straight.
        box(piece, 1.3, 0.05, 0.5, M.wood, 0, 0.86, 0.68);
        for (const x of [-0.6, 0.6]) for (const z of [0.48, 0.88]) box(piece, 0.05, 0.84, 0.05, M.dark, x, 0.42, z);
        cyl(piece, 0.06, 0.07, 0.14, M.clay, -0.42, 0.955, 0.74, 8);
        box(piece, 0.2, 0.08, 0.12, M.straw, 0, 0.925, 0.78);
        cyl(piece, 0.05, 0.05, 0.3, M.cloth, 0.4, 0.935, 0.76, 8).rotation.z = Math.PI / 2;
        break;
      }
      case "draw": {
        // At the well: the rope from the hands over the ring and down, and the bucket stood by, waiting for it.
        cyl(piece, 0.14, 0.11, 0.24, M.dark, 0.46, 0.12, 0.3, 12);
        cyl(piece, 0.125, 0.125, 0.01, M.water, 0.46, 0.215, 0.3, 12);
        held = new THREE.Group();
        for (let i = 0; i < 2; i++) cyl(held, 0.012, 0.012, 1, M.straw, 0, 0, 0, 6);
        piece.add(held);
        break;
      }
      case "wash": {
        // A tub of water and a cloth in it, half over the side.
        cyl(piece, 0.33, 0.27, 0.3, M.wood, 0, 0.15, 0.62, 14);
        cyl(piece, 0.3, 0.3, 0.012, M.water, 0, 0.3, 0.62, 14);
        box(piece, 0.2, 0.05, 0.3, M.linen, 0.02, 0.31, 0.5).rotation.set(0.5, 0.2, 0);
        // The cloth in the two hands, stretched between them; and the basket they brought, which goes home with them.
        held = new THREE.Group();
        box(held, 1, 0.07, 0.05, M.linen, 0, 0, 0);
        cyl(held, 0.21, 0.16, 0.2, M.straw, 0.66, 0.1, 0.4, 9);
        box(held, 0.24, 0.08, 0.2, M.linen, 0.66, 0.22, 0.4).rotation.y = 0.5;
        piece.add(held);
        break;
      }
      case "knead": {
        // A board on trestles, and the dough on it under the hands.
        box(piece, 0.95, 0.045, 0.46, M.wood, 0, 0.75, 0.56);
        for (const x of [-0.38, 0.38]) box(piece, 0.05, 0.73, 0.36, M.dark, x, 0.365, 0.56);
        add(piece, new THREE.SphereGeometry(0.15, 9, 6), M.dough, 0, 0.785, 0.55).scale.set(1.5, 0.42, 0.8);
        cyl(piece, 0.07, 0.05, 0.09, M.clay, -0.36, 0.815, 0.66, 8);
        break;
      }
      case "lay": {
        // A low wall by the house with a course of it to do again, and the stones for it to one side.
        const stone = (x: number, y: number, z: number, w: number, k: number) => (box(piece, w, 0.19, 0.27, k % 3 === 0 ? M.iron : M.stone, x, y, z).rotation.y = ((k * 7) % 5) * 0.03 - 0.06);
        for (let row = 0; row < 3; row++) for (let i = 0; i < 5 - (row === 2 ? 2 : 0); i++) stone(-0.62 + i * 0.32 + (row % 2) * 0.12, 0.1 + row * 0.195, 0.66, 0.29, i + row * 5);
        for (const [x, z, k] of [[0.62, 0.16, 1], [0.86, 0.3, 2], [0.72, -0.12, 4]] as const) stone(x, 0.095, z, 0.25, k);
        break;
      }
      case "weed": {
        // The basket the weeds go into, at the side they are thrown to.
        cyl(piece, 0.2, 0.15, 0.2, M.straw, 0.62, 0.1, 0.25, 9);
        for (const [x, z] of [[0.58, 0.22], [0.67, 0.29]] as const) add(piece, new THREE.ConeGeometry(0.08, 0.16, 5), M.green, x, 0.24, z);
        break;
      }
      default:
        break;
    }
    const kit: Kit = { piece: piece.children.length ? piece : null, tool: tool.children.length ? tool : null, turning, held };
    if (kit.piece) group.add(kit.piece);
    if (kit.tool) group.add(kit.tool);
    return kit;
  };

  const kits = new Map<Task, Kit[]>();
  const used = new Map<Task, number>();
  const xA = new THREE.Vector3();
  const yA = new THREE.Vector3();
  const zA = new THREE.Vector3();
  const at = new THREE.Vector3();
  const to = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const UP = new THREE.Vector3(0, 1, 0);

  /** Put a tool at `at`, its length (+z) along `zA`, its flat (+x) as near `xA` as a right angle allows. */
  const lay = (tool: THREE.Group, scale: number) => {
    zA.normalize();
    yA.crossVectors(zA, xA).normalize();
    xA.crossVectors(yA, zA).normalize();
    basis.makeBasis(xA, yA, zA);
    basis.scale(to.set(scale, scale, scale));
    basis.setPosition(at);
    tool.matrix.copy(basis);
    tool.visible = true;
  };

  /** The next kit of a task this frame, its piece stood where the body is; null when the task has none left. */
  const take = (task: Task, feet: { x: number; y: number; z: number }, yaw: number, scale: number, inHand: boolean): Kit | null => {
    if (NOTHING.has(task) || (!inHand && HAND_ONLY.has(task))) return null;
    const n = used.get(task) ?? 0;
    if (n >= EACH) return null;
    let list = kits.get(task);
    if (!list) kits.set(task, (list = []));
    const kit = list[n] ?? (list[n] = build(task));
    used.set(task, n + 1);
    if (kit.piece) {
      kit.piece.position.set(feet.x, feet.y, feet.z);
      kit.piece.rotation.y = yaw;
      kit.piece.scale.setScalar(scale);
      kit.piece.visible = true;
    }
    if (kit.held) kit.held.visible = inHand;
    if (kit.tool) kit.tool.visible = false;
    return kit;
  };

  return {
    available: task => !NOTHING.has(task) && (used.get(task) ?? 0) < EACH,
    begin() {
      used.clear();
    },
    rest(task, feet, yaw, scale) {
      take(task, feet, yaw, scale, false);
    },
    put(task, feet, yaw, scale, time, grip, right, left) {
      const kit = take(task, feet, yaw, scale, true);
      if (!kit) return;
      if (task === "wash" && kit.held && kit.piece) {
        kit.piece.updateWorldMatrix(true, false);
        kit.piece.worldToLocal(at.copy(right));
        kit.piece.worldToLocal(to.copy(left)).sub(at);
        const cloth = kit.held.children[0];
        cloth.position.copy(at).addScaledVector(to, 0.5);
        cloth.scale.x = to.length();
        cloth.quaternion.setFromUnitVectors(xA.set(1, 0, 0), to.normalize());
      } else if ((task === "haul" || task === "draw") && kit.held && kit.piece) {
        kit.piece.updateWorldMatrix(true, false);
        for (let i = 0; i < 2; i++) {
          const span = kit.held.children[i];
          at.copy(i === 0 ? right : left);
          kit.piece.worldToLocal(at);
          if (task === "haul") to.set(0, .4, 2.05).sub(at);
          else to.set(0, 0.7, 1.45).sub(at);
          span.position.copy(at).addScaledVector(to, .5);
          span.scale.y = to.length();
          span.quaternion.setFromUnitVectors(UP, to.normalize());
        }
      }
      if (kit.turning) kit.turning.rotation.y = time * 6;
      if (!kit.tool) return;
      at.copy(right);
      grip.extractBasis(xA, yA, zA);
      switch (task) {
        case "hammer":
          // Across the palm, its head out past the knuckles: it comes down as the forearm does.
          zA.negate();
          break;
        case "pick":
          // On along the forearm, as a thing swung from the shoulders is held.
          zA.copy(yA).negate();
          break;
        case "saw":
          // Level, the way the body faces: the hand goes back and forth and the blade with it.
          zA.set(Math.sin(yaw), 0, Math.cos(yaw));
          xA.set(Math.cos(yaw), 0, -Math.sin(yaw));
          break;
        case "grind":
          zA.set(0, -1, 0);
          break;
        case "sweep": {
          // From the upper hand down to the ground ahead, to the side the lower hand has gone.
          const across = (right.x - feet.x) * Math.cos(yaw) - (right.z - feet.z) * Math.sin(yaw);
          const reach = 0.95 * scale;
          const side = (across - 0.23 * scale) * 1.6;
          to.set(feet.x + Math.sin(yaw) * reach + Math.cos(yaw) * side, feet.y + 0.03, feet.z + Math.cos(yaw) * reach - Math.sin(yaw) * side);
          zA.copy(to).sub(left);
          const length = zA.length() / scale + 0.15;
          zA.normalize();
          at.copy(left).addScaledVector(zA, -0.15 * scale);
          xA.crossVectors(UP, zA);
          kit.tool.getObjectByName("shaft")!.scale.y = length;
          kit.tool.getObjectByName("shaft")!.position.z = length / 2;
          kit.tool.getObjectByName("head")!.position.z = length;
          break;
        }
        default:
          break;
      }
      lay(kit.tool, scale);
    },
    end() {
      for (const [task, list] of kits) {
        const n = used.get(task) ?? 0;
        for (let i = n; i < list.length; i++) {
          if (list[i]!.piece) list[i]!.piece!.visible = false;
          if (list[i]!.tool) list[i]!.tool!.visible = false;
        }
      }
    },
    dispose() {
      group.removeFromParent();
      for (const g of geometries) g.dispose();
      for (const m of Object.values(M)) m.dispose();
      thread.dispose();
      kits.clear();
    },
  };
}

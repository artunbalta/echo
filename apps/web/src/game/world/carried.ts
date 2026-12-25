/**
 * What the village's people carry on their way (DECISIONS C141): the bucket to the well and home full, a basket of washing or
 * of what the field gave, wood on the shoulder. The day says who carries what and when (`@echo/planet` `Whereabouts.carry`);
 * the body is posed for it (`Pose.load`), and the thing is put in the hands it was drawn with, as every carried thing is (C132,
 * `carry.ts`). A few meshes, made the first time somebody near carries one, handed out again every frame.
 */
import * as THREE from "three";

import type { Load } from "@echo/planet";
import { HangingLoad } from "./bodyMotion";
import { holdBetween, onShoulder } from "./carry";
import type { Pose } from "./crowd";

/** How a body holds each. */
export const HOLD: Readonly<Record<Load, NonNullable<Pose["load"]>>> = { bucket: "right", basket: "front", wood: "shoulder" };

export interface Carried {
  begin(): void;
  /** `who` keeps a bucket's swing their own; `right` and `left` are the hands of the body just posed (`Crowd.hands`), `scale` its size against a grown body. */
  put(who: string, load: Load, right: THREE.Vector3, left: THREE.Vector3, yaw: number, scale: number, now: number): void;
  end(): void;
  dispose(): void;
}

export function carriedThings(scene: THREE.Scene): Carried {
  const group = new THREE.Group();
  group.name = "villagers:carried";
  scene.add(group);
  const geometries = new Set<THREE.BufferGeometry>(), lambert = (color: number) => new THREE.MeshLambertMaterial({ color, flatShading: true });
  const M = { stave: lambert(0x6a5a44), hoop: lambert(0x4e3a26), straw: lambert(0x8a6a3e), linen: lambert(0xe6dfcf), green: lambert(0x5d8a3c), bark: lambert(0x6e5236), cut: lambert(0xb99763) };
  const keep = <G extends THREE.BufferGeometry>(g: G): G => (geometries.add(g), g);
  const G = {
    bucket: keep(new THREE.CylinderGeometry(0.14, 0.11, 0.24, 14)), handle: keep(new THREE.TorusGeometry(0.135, 0.012, 6, 16, Math.PI)),
    basket: keep(new THREE.CylinderGeometry(0.21, 0.16, 0.2, 10)), heap: keep(new THREE.SphereGeometry(0.17, 8, 5)),
    stick: keep(new THREE.CylinderGeometry(0.045, 0.05, 1, 6)), band: keep(new THREE.TorusGeometry(0.115, 0.012, 5, 12)),
  };
  const mesh = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    parent.add(o);
    return o;
  };
  const build: Record<Load, () => THREE.Group> = {
    bucket: () => {
      const g = new THREE.Group();
      mesh(g, G.bucket, M.stave);
      mesh(g, G.handle, M.hoop, 0, 0.095, 0);
      return g;
    },
    basket: () => {
      const g = new THREE.Group();
      mesh(g, G.basket, M.straw);
      mesh(g, G.heap, M.linen, 0, 0.08, 0).scale.set(1, 0.42, 1);
      return g;
    },
    wood: () => {
      // A bundle, along the way they go, tied at both ends.
      const g = new THREE.Group();
      for (const [x, y, m] of [[-0.055, -0.03, M.bark], [0.055, -0.03, M.cut], [0, 0.055, M.bark], [0.09, 0.05, M.bark]] as const) mesh(g, G.stick, m, x, y, -0.18).rotation.x = Math.PI / 2;
      for (const z of [-0.48, 0.12]) mesh(g, G.band, M.hoop, 0.01, 0.005, z);
      return g;
    },
  };
  const made: Record<Load, THREE.Group[]> = { bucket: [], basket: [], wood: [] }, used: Record<Load, number> = { bucket: 0, basket: 0, wood: 0 };
  /** Whose bucket swings how: theirs, and forgotten once they have put it down. */
  const swing = new Map<string, HangingLoad>(), swung = new Set<string>();
  return {
    begin() {
      used.bucket = used.basket = used.wood = 0;
      swung.clear();
    },
    put(who, load, right, left, yaw, scale, now) {
      const n = used[load]++, o = made[load][n] ?? (made[load][n] = build[load]());
      if (!o.parent) group.add(o);
      o.scale.setScalar(scale);
      if (load === "bucket") {
        const s = swing.get(who) ?? new HangingLoad();
        swing.set(who, s);
        swung.add(who);
        s.place(o, right, 0.23 * scale, yaw, now);
        o.visible = true;
      } else if (load === "basket") holdBetween(o, right, left, 0.02 * scale, yaw);
      else {
        onShoulder(o, right, yaw, 1, scale);
        o.rotation.set(0.12, yaw, 0, "YXZ");
      }
    },
    end() {
      for (const k of ["bucket", "basket", "wood"] as const) for (let i = used[k]; i < made[k].length; i++) made[k][i]!.visible = false;
      for (const who of swing.keys()) if (!swung.has(who)) swing.delete(who);
    },
    dispose() {
      group.removeFromParent();
      for (const g of geometries) g.dispose();
      for (const m of Object.values(M)) m.dispose();
      swing.clear();
    },
  };
}

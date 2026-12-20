"use client";

/**
 * The village's people, side by side, in the bodies the village draws close up (DECISIONS C132).
 *
 * `/dev/people?who=kids` stands a row of people in front of the camera: `kids` (the three children of one
 * game and some of the village's), `adults`, `old`, `family` (two parents and their four), or `carry` (what
 * people hold: `&walk=1` sets them walking). Whether two people look alike, and whether a basket is in the
 * hands that carry it, cannot be told by reading numbers.
 *
 * Dev only: not linked from anywhere, no styling.
 */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

import { holdBetween, onShoulder } from "@/game/world/carry";
import { Crowd, distinctLooks, lookFor, type Look, type Pose } from "@/game/world/crowd";
import { dressVillage, type Kin } from "@/game/world/dress";
import { People } from "@/game/world/people";
import type { LayerContext } from "@/game/world/PlanetWorld";

type Row = { look: Look; pose?: Partial<Pose> }[];

function rowFor(who: string): Row {
  if (who === "adults")
    return (
      [
        ["a/1", "fisher", 34, "m"],
        ["a/2", "farmer", 41, "f"],
        ["a/3", "smith", 38, "m"],
        ["a/4", "weaver", 29, "f"],
        ["a/5", "trader", 45, "m"],
        ["a/6", "healer", 52, "f"],
        ["a/7", "farmer", 27, "m"],
        ["a/8", "potter", 36, "f"],
      ] as const
    ).map(([id, trade, age, sex]) => ({ look: lookFor(id, trade, age, sex) }));
  if (who === "old")
    return (
      [
        ["o/1", "fisher", 71, "m"],
        ["o/2", "weaver", 68, "f"],
        ["o/3", "farmer", 80, "m"],
        ["o/4", "farmer", 76, "f"],
        ["o/5", "smith", 64, "m"],
        ["o/6", "teacher", 15, "f"],
        ["o/7", "farmer", 16, "m"],
      ] as const
    ).map(([id, trade, age, sex]) => ({ look: lookFor(id, trade, age, sex) }));
  if (who === "family") {
    const people: (Kin & { age: number; trade: string })[] = [
      { id: "f/mother", sex: "f", birthDay: 0, parents: null, age: 38, trade: "weaver" },
      { id: "f/father", sex: "m", birthDay: 0, parents: null, age: 41, trade: "fisher" },
      { id: "f/a", sex: "f", birthDay: 0, parents: [0, 1], age: 12, trade: "farmer" },
      { id: "f/b", sex: "m", birthDay: 0, parents: [0, 1], age: 9, trade: "farmer" },
      { id: "f/c", sex: "m", birthDay: 0, parents: [0, 1], age: 7, trade: "farmer" },
      { id: "f/d", sex: "f", birthDay: 0, parents: [0, 1], age: 5, trade: "farmer" },
    ];
    const dresses = dressVillage(people, (p) => (p as (typeof people)[number]).age, (p) => (p as (typeof people)[number]).trade);
    return people.map((p) => ({ look: lookFor(p.id, p.trade, p.age, p.sex, dresses.get(p.id)) }));
  }
  if (who === "carry")
    return (
      [
        ["c/1", "fisher", 40, "f", "front"],
        ["c/2", "farmer", 35, "f", "offer"],
        ["c/3", "labourer", 44, "m", "shoulder"],
        ["c/4", "farmer", 30, "f", "right"],
        ["c/5", "potter", 50, "m", "both"],
      ] as const
    ).map(([id, trade, age, sex, load]) => ({ look: lookFor(id, trade, age, sex), pose: { load } }));
  // The three children of one ball game (as `momentsLayer` casts them), then some of the village's own.
  const game = [0, 1, 2].map((i) => lookFor(`moment:dev-game:${i}`, "farmer", 7 + i * 2, i === 1 ? "f" : "m"));
  distinctLooks(game);
  return [
    ...game.map((look) => ({ look })),
    ...(
      [
        ["k/tag", "fisher", 5, "f"],
        ["k/2", "farmer", 8, "m"],
        ["k/3", "farmer", 10, "m"],
        ["k/4", "fisher", 11, "f"],
        ["k/5", "farmer", 6, "m"],
      ] as const
    ).map(([id, trade, age, sex]) => ({ look: lookFor(id, trade, age, sex) })),
  ];
}

export default function PeoplePage() {
  const host = useRef<HTMLDivElement>(null);
  const [said, setSaid] = useState("loading…");

  useEffect(() => {
    if (!host.current) return;
    const q = new URLSearchParams(window.location.search);
    const who = q.get("who") ?? "kids";
    const walk = q.get("walk") === "1";
    const yaw = Number(q.get("yaw") ?? 0);
    const row = rowFor(who);
    const w = host.current.clientWidth;
    const h = host.current.clientHeight;
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.shadowMap.enabled = true;
    renderer.setClearColor(0xb9b0a4);
    host.current.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xfff4e6, 0x6b5a48, 1.6));
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.2);
    sun.position.set(4, 9, 6);
    sun.castShadow = true;
    scene.add(sun);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshLambertMaterial({ color: 0x9a7a5a }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    const span = 1.15;
    const half = ((row.length - 1) * span) / 2;
    const camera = new THREE.PerspectiveCamera(30, w / h, 0.1, 80);
    camera.position.set(0, 1.25, half * 2.1 + 1.6);
    camera.lookAt(0, 0.8, 0);
    camera.updateMatrixWorld();
    const ctx = { scene, camera, renderer, layer: () => undefined } as unknown as LayerContext;
    const abort = new AbortController();
    let people: People | null = null;
    let crowd: Crowd | null = null;
    let raf = 0;
    const grip = new THREE.Matrix4(), right = new THREE.Vector3(), left = new THREE.Vector3();
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.2, 12), new THREE.MeshLambertMaterial({ color: 0x8a6a3a }));
    const things = row.map(() => basket.clone());
    for (const t of things) scene.add(t);
    const t0 = performance.now();
    void People.load(ctx, abort.signal).then((p) => {
      if (abort.signal.aborted) return;
      people = p;
      if (people) people.player.root.visible = false;
      crowd = new Crowd(row.length, 1.6, people);
      scene.add(crowd.group);
      const frame = () => {
        const time = (performance.now() - t0) / 1000;
        people?.begin();
        crowd!.begin();
        row.forEach(({ look, pose }, i) => {
          crowd!.pose(
            { x: i * span - half, y: 0, z: 0, yaw, activity: walk ? "walk" : "stand", speed: walk ? 0.8 : 0, time, phase0: i * 1.3, ...pose },
            look,
          );
          const thing = things[i]!;
          thing.visible = false;
          crowd!.hands(grip, right, left);
          if (pose?.load === "front" || pose?.load === "offer") holdBetween(thing, right, left, pose.load === "front" ? 0.1 : 0.04, yaw);
          else if (pose?.load === "shoulder") onShoulder(thing, right, yaw, 1, look.scale);
          else if (pose?.load === "right" || pose?.load === "both") {
            thing.visible = true;
            thing.position.copy(right);
            thing.position.y -= 0.15;
          }
        });
        crowd!.end();
        renderer.render(scene, camera);
        const skinned = (people as unknown as { pool: { root: THREE.Object3D }[][] } | null)?.pool.flat().filter((a) => a.root.visible).length ?? 0;
        document.body.dataset.peopleReady = String(skinned >= Math.min(row.length, 9) && time > 2.5);
        (window as unknown as { __wardrobes?: unknown }).__wardrobes = (people as unknown as { models: Map<number, { wardrobe: unknown }> } | null)?.models;
        raf = requestAnimationFrame(frame);
      };
      frame();
      setSaid(`${who}: ${row.map(({ look }) => `${look.age}${look.longHair ? "f" : "m"} ${look.occupation}`).join(" · ")}`);
    });
    return () => {
      abort.abort();
      cancelAnimationFrame(raf);
      people?.dispose();
      crowd?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <main style={{ position: "fixed", inset: 0, background: "#b9b0a4", color: "#1c1714", font: "13px ui-monospace, monospace" }}>
      <p style={{ position: "absolute", left: 10, top: 6, margin: 0, zIndex: 1 }} data-people-said>
        {said}
      </p>
      <div ref={host} style={{ position: "absolute", inset: 0 }} />
    </main>
  );
}

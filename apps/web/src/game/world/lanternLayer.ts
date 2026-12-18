import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { LayerContext, WorldLayer } from "./PlanetWorld";
import type { PlayerLayer } from "./playerLayer";
import type { SettlementLayer } from "./settlementLayer";
import type { ScatterLayer } from "./scatterLayer";
import type { SoundLayer } from "./soundLayer";
import type { TerrainLayer } from "./terrainChunks";
import {
  distance,
  firstLetter,
  inTime,
  landmarks,
  phaseOf,
  playNote,
  REACH,
  traceLights,
  type LanternWalk,
  type Landmarks,
  type Point,
} from "./lanternWalk";

export interface Reading extends LanternWalk {
  seconds: number;
  coastal: boolean;
  well: number;
  road: number;
  water: number;
  open: boolean;
  phase: number;
}
export interface LanternLayer extends WorldLayer {
  listen(): void;
  read(): Reading | null;
  pause(on: boolean): void;
}

// One draw for the brass cage, another for the flame. Dimensions in metres
// relative to the loop, which sits in the traveller's hand.
function lamp() {
  const body = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [
    new THREE.TorusGeometry(0.068, 0.006, 6, 24).translate(0, -0.061, 0),
    new THREE.CylinderGeometry(0.041, 0.112, 0.055, 12).translate(0, -0.134, 0),
    new THREE.CylinderGeometry(0.11, 0.083, 0.041, 12).translate(0, -0.334, 0),
  ];
  for (let i = 0; i < 4; i++)
    parts.push(
      new THREE.CylinderGeometry(0.007, 0.007, 0.19, 5).translate(0.086, -0.24, 0).rotateY((i * Math.PI) / 2),
    );
  const cage = new THREE.Mesh(
    mergeGeometries(parts),
    new THREE.MeshStandardMaterial({ color: 0x985d24, roughness: 0.5, metalness: 0.39 }),
  );
  for (const p of parts) p.dispose();
  const light = new THREE.Mesh(
    new THREE.CylinderGeometry(0.076, 0.074, 0.165, 12),
    new THREE.MeshBasicMaterial({ color: 0xffce7d, toneMapped: false }),
  );
  light.position.y = -0.237;
  body.add(cage, light);
  body.visible = false;
  body.name = "well-lantern";
  return {
    body,
    dispose() {
      body.removeFromParent();
      for (const m of [cage, light]) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
}

function fireflies() {
  const geometry = new THREE.BufferGeometry();
  const points = new THREE.BufferAttribute(new Float32Array(1800 * 3), 3);
  const tones = new THREE.BufferAttribute(new Float32Array(1800 * 2), 2);
  geometry.setAttribute("position", points);
  geometry.setAttribute("spark", tones);
  geometry.setDrawRange(0, 0);
  const time = { value: 0 };
  const material = new THREE.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    uniforms: { time },
    vertexShader: `
      uniform float time;
      attribute vec2 spark;
      varying vec2 vLight;
      void main(){
        float age=time-spark.x;
        float released=step(1.5,spark.y);
        float tide=mod(spark.y,2.);
        vec3 p=position;
        float k=p.x*2.13+p.z*.71+spark.x*4.1;
        p.y+=.085*sin(time*2.3+k);
        float ascent=released*smoothstep(.0,7.,age);
        p.y+=ascent*(1.9+1.6*sin(k));
        p.x+=ascent*.57*sin(k*.89+time*.5);
        p.xz+=.12*vec2(sin(time+k),cos(time*.91+k));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((185.+240.*released)/max(1.,-mv.z),7.,64.);
        vLight=vec2(tide,smoothstep(0.,.2,age)*(.69+.31*sin(k+time*3.)));
      }`,
    fragmentShader: `
      varying vec2 vLight;
      void main(){
        float r=length(gl_PointCoord-.5);
        vec3 c=mix(vec3(1.,.62,.155),vec3(.25,.94,.99),vLight.x);
        float core=1.-smoothstep(.054,.135,r);
        gl_FragColor=vec4(mix(c,vec3(1.,1.,.9),.8*core),vLight.y*(core+.57*exp(-7.*r))*(1.-smoothstep(.34,.49,r)));
      }`,
  });
  const mesh = new THREE.Points(geometry, material);
  mesh.frustumCulled = false;
  mesh.name = "lantern-trail";
  let count = 0;
  return {
    mesh,
    time,
    clear() {
      count = 0;
    },
    add(x: number, y: number, z: number, blue: number, delay: number) {
      if (count >= points.count) return;
      points.setXYZ(count, x, y, z);
      tones.setXY(count++, time.value + delay, blue);
    },
    flush() {
      points.needsUpdate = tones.needsUpdate = true;
      geometry.setDrawRange(0, count);
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}

/** Optional fiction. No event enters the observation chain, pilot or envelope book. */
export function lanternLayer(): LanternLayer {
  let ctx: LayerContext | null = null,
    places: Landmarks | null = null;
  let motes: ReturnType<typeof fireflies> | null = null,
    flame: ReturnType<typeof lamp> | null = null;
  let walk = firstLetter(),
    now = 0,
    paused = true,
    ringing = false;
  const me = { x: 0, y: 0 };
  function trail() {
    if (!places || !ctx || !motes) return;
    const terrain = ctx.layer<TerrainLayer>("terrain")?.landscape;
    if (!terrain) return;
    const houses = ctx.layer<SettlementLayer>("settlement"),
      trees = ctx.layer<ScatterLayer>("scatter");
    const tile = ctx.frame.tileM;
    const ground = terrain.ground.surface;
    const free = (x: number, y: number) =>
      ground(x, -y) > 0.01 &&
      !houses?.blockedTile(x / tile, -y / tile, 0.43) &&
      !trees?.blockedTile(x / tile, -y / tile, 0.43);
    const lights = motes;
    lights.clear();
    const lead = (to: Point, blue: number) => {
      const path = traceLights(me, to, free);
      for (let i = 1; i < path.length; i++) {
        const p = path[i];
        lights.add(p.x, ground(p.x, -p.y) + 0.32, -p.y, blue, i * 0.042);
        lights.add(p.x + 0.2 * Math.cos(i), ground(p.x, -p.y) + 0.17, -p.y + 0.21 * Math.sin(i), blue, i * 0.042);
      }
      for (let i = 0; i < 27; i++)
        lights.add(
          to.x + Math.sin(i * 2.4),
          ground(to.x, -to.y) + 0.46 + i * 0.065,
          -to.y + Math.cos(i * 2.4),
          blue,
          i * 0.033,
        );
    };
    switch (walk.chapter) {
      case "follow":
      case "answer":
        lead(places.well, 0);
        break;
      case "carry":
        lead(places.gate, 0);
        lead(places.water, 1);
        break;
      case "gate":
      case "water": {
        const dock = ctx.region.village?.plan.dock;
        const sea = walk.chapter === "water" && dock;
        const base = sea ? dock.tip : places[walk.chapter];
        for (let i = 0; i < 180; i++) {
          const r = Math.sqrt(i + 1),
            a = i * 2.4;
          const x = base.x + Math.sin(a) * r + (sea ? r * Math.cos(dock.heading) : 0);
          const y = base.y + Math.cos(a) * r + (sea ? r * Math.sin(dock.heading) : 0);
          lights.add(
            x,
            Math.max(0, ground(x, -y)) + 0.17 + (sea ? 0.08 : Math.abs(Math.cos(i)) * 2.6),
            -y,
            2 + Number(walk.chapter === "water"),
            i * 0.024,
          );
        }
        break;
      }
    }
    lights.flush();
  }
  const note = (i: number) => ctx?.layer<SoundLayer>("sound")?.chime(i, 0.3 * Math.sin(2 * i));
  const pulse = () => ctx?.layer<TerrainLayer>("terrain")?.paint?.uniforms.uSignal.value.set(me.x, -me.y, 0, 1);
  return {
    name: "lantern",
    async build(world, signal) {
      const plan = world.region.village?.plan;
      if (!plan || signal.aborted) return;
      ctx = world;
      places = landmarks(plan);
      motes = fireflies();
      flame = lamp();
      ctx.scene.add(motes.mesh, flame.body);
    },
    pause(on) {
      paused = on;
    },
    update(dt, world) {
      if (!places || !flame || !motes) return;
      const player = world.layer<PlayerLayer>("player");
      if (!player) return;
      const p = player.position(),
        tile = world.frame.tileM;
      me.x = p.x * tile;
      me.y = -p.y * tile;
      if (!paused) now += dt;
      motes.time.value = now;
      const open = walk.chapter === "answer" && distance(me, places.well) <= REACH && inTime(walk, now);
      if (open && !ringing && !paused) {
        note(walk.notes);
        pulse();
      }
      ringing = open;
      const held = walk.chapter === "carry",
        placed = walk.chapter === "water" || walk.chapter === "gate";
      const light = flame.body;
      light.visible = held || placed;
      if (!light.visible) return;
      const human = player.people()?.player;
      if (held) {
        if (human) human.palm("Right", light.position);
        else world.frame.toScene(p.x, p.y, p.liftM + 0.86, light.position);
        human?.warm(0.25);
        light.rotation.z =
          0.125 * Math.sin(now * 5.2) * Math.min(1, Math.hypot(player.mover().vx, player.mover().vy));
      } else {
        const fixed = walk.chapter === "water" ? places.water : places.gate;
        const shore = world.region.village?.plan.dock;
        const loc = walk.chapter === "water" && shore ? shore.tip : fixed;
        const dock = walk.chapter === "water" && shore;
        const x = loc.x - (dock ? 0.34 * Math.cos(dock.heading) : 0);
        const y = loc.y - (dock ? 0.34 * Math.sin(dock.heading) : 0);
        const surface = Math.max(
          0,
          world.frame.heightAtTile(x / tile, -y / tile),
          player.deckAt?.(x / tile, -y / tile) ?? -Infinity,
        );
        light.position.set(x, surface + 0.355, -y);
        light.rotation.z = 0;
      }
      world.layer<TerrainLayer>("terrain")?.paint?.uniforms.uLamp.value.copy(light.position);
    },
    listen() {
      if (!places || paused || walk.chapter === "gate" || walk.chapter === "water") return;
      const next = playNote(walk, me, places, now);
      const changed = walk.chapter !== next.chapter;
      if (!next.missed) {
        pulse();
        note(next.chapter === "follow" ? 0 : 3);
      }
      const guide = changed || next === walk;
      walk = next;
      if (guide) trail();
    },
    read() {
      if (!places) return null;
      return {
        ...walk,
        seconds: now - walk.started,
        coastal: places.coastal,
        road: distance(me, places.gate),
        water: distance(me, places.water),
        well: distance(me, places.well),
        phase: phaseOf(walk, now),
        open: inTime(walk, now),
      };
    },
    dispose() {
      flame?.dispose();
      motes?.dispose();
      ctx = null;
      places = null;
      flame = null;
      motes = null;
    },
  };
}

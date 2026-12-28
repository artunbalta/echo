/**
 * Lives in the village (C145). One canvas, the village's own world, and as many windows onto it as are asked for: the big one
 * is drawn every frame through the world's own camera, the small ones by turns. For each window the village is set the way
 * that life stands at that moment (what has been built on the old foundations, who is there, what they are doing), drawn,
 * and set again for the next. Whoever has moved is in a second village, by the sea or away from it, built beside the first.
 */
import * as THREE from 'three';
import { WORLD_EPOCH, worldClock, worldDayIndex, type Collider } from '@echo/planet';
import { wallBoomLimit } from '@/game/world/cameraObstacles';
import { Crowd, distinctLooks, hashUnit, lookFor, type Look } from '@/game/world/crowd';
import { createRendererHandle, PlanetWorld, type LayerContext, type PlanetWorldOptions, type RendererHandle, type WorldLayer } from '@/game/world/PlanetWorld';
import type { BoomObstacleLimit } from '@/game/world/followCamera';
import { finishHouses } from '@/game/world/joinery';
import { parcelEnvironmentLayers } from '@/game/world/parcelWorld';
import type { People } from '@/game/world/people';
import type { PlayerLayer } from '@/game/world/playerLayer';
import type { SkyLayer } from '@/game/world/skyLayer';
import type { TouchControlHandle } from '@/game/world/touchInput';
import { additionForms, boatForm, Mesher, placement, sailForm, stallForm, type Addition } from '@/game/world/villageGeometry';
import { coarsePointer } from '@/lib/pointerKind';
import { weatherLayer } from '@/game/world/weatherLayer';
import { coat, dress, wear } from './coat';
import { dir, from, gap, Land, type Eye, type Site, type V } from './land';
import { stepSeat, TABLE, type Actor, type Build, type Shot } from './scenes';

export type Window = { el: HTMLElement; read: () => Shot | null; main?: boolean };
/** A friend whose age is known is drawn at that age; what is not known of them is left to their name. */
export type Friend = { name: string; sex?: 'f' | 'm'; age?: number };
export type Village = Omit<PlanetWorldOptions, 'cell' | 'handle' | 'dormant'>;
type Tail = Omit<Addition, 'key' | 'depthM' | 'widthM' | 'door' | 'skirtM'>;
/** What each kind of place is built like, out of what the planet's villages are built of. */
const FORMS: Record<string, Tail> = {
  ev0: { tone: 3, storeys: 1, style: { roof: 'thatch' } }, ev1: { tone: 3, storeys: 1, style: { walls: 'wattle', roof: 'tile' } }, ev2: { tone: 3, storeys: 2, style: { walls: 'wattle', roof: 'tile' } },
  is: { tone: 2, storeys: 2, style: { walls: 'timber', roof: 'slate' }, more: 'sign' }, yeni: { tone: 1, storeys: 2, style: { walls: 'wattle', roof: 'shingle' }, more: 'sign' }, kampus: { tone: 4, storeys: 2, style: { walls: 'stone', roof: 'slate' }, more: 'bell' },
  evtas: { tone: 2, storeys: 1, style: { walls: 'stone', roof: 'tile', pitch: 0.42 } }, evsiva: { tone: 1, storeys: 2, style: { walls: 'wattle', roof: 'slate', pitch: 0.7 } }, evahsap: { tone: 4, storeys: 1, style: { walls: 'timber', roof: 'shingle', pitch: 1.05 } }, evsaz: { tone: 3, storeys: 1, style: { walls: 'wattle', roof: 'thatch', pitch: 0.8 } },
  dukkan: { tone: 5, storeys: 1, style: { walls: 'timber', roof: 'tile' }, more: 'sign' }, kafe: { tone: 6, storeys: 1, style: { walls: 'wattle', roof: 'tile' } }, sahne: { tone: 0, storeys: 1, more: 'stage' }, salon: { tone: 7, storeys: 1, style: { walls: 'stone', roof: 'tile' }, more: 'sign' }, hastane: { tone: 9, storeys: 2, style: { walls: 'wattle', roof: 'slate' }, more: 'sign' },
};
/** A home with a table of its own in front of it. */
const HOMES = /^ev(?:tas|siva|ahsap|saz)$/;
const ORANGE = 0xe0713a, WOOD = [0.42, 0.27, 0.15] as const, LIGHT = [0.62, 0.43, 0.26] as const, clamp = (x: number) => Math.min(1, Math.max(0, x)), rise = (g: number) => 1 - (1 - clamp(g)) ** 3;
type Obstacles = WorldLayer & { colliders?(): { querySegment(a: readonly [number, number], b: readonly [number, number], r: number): Collider[] } | null };

/** A table with a bench on each side, in its own frame: +x is away from the house. */
function tableForm(shade: boolean) {
  const m = new Mesher(); m.box(0, 0.6, 0, 0.85, 0.06, 2, LIGHT); for (const z of [-0.8, 0.8]) m.box(0, 0.3, z, 0.6, 0.6, 0.08, WOOD); for (const x of [-0.95, 0.95]) { m.box(x, 0.25, 0, 0.4, 0.1, 2.1, LIGHT); for (const z of [-0.8, 0.8]) m.box(x, 0.1, z, 0.34, 0.22, 0.12, WOOD); }
  for (const [x, z, c] of [[-0.15, -0.5, [0.86, 0.83, 0.76]], [0.18, 0.45, [0.72, 0.28, 0.18]], [0.05, 0, [0.9, 0.78, 0.45]]] as const) m.box(x, 0.68, z, 0.12, 0.13, 0.12, c);
  if (shade) { for (const z of [-1.35, 1.35]) for (const x of [-1.3, 1.3]) m.box(x, 1.2, z, 0.09, 2.4, 0.09, WOOD); for (let i = 0; i < 6; i++) { const z = -1.5 + i * 0.5, c = i % 2 ? ([0.93, 0.88, 0.76] as const) : ([0.75, 0.3, 0.2] as const); m.quad([-1.5, 2.62, z], [-1.5, 2.62, z + 0.5], [1.55, 2.2, z + 0.5], [1.55, 2.2, z], c); m.quad([1.55, 2.2, z], [1.55, 2.2, z + 0.5], [-1.5, 2.62, z + 0.5], [-1.5, 2.62, z], c); } } return m.geometry();
}
function benchForm() { const m = new Mesher(); m.box(0, 0.25, 0, 0.42, 0.1, 2.1, LIGHT); for (const z of [-0.8, 0.8]) m.box(0, 0.1, z, 0.36, 0.22, 0.12, WOOD); return m.geometry(); }
/** What is packed, or not unpacked yet; and the one that is carried. */
function boxesForm() { const m = new Mesher(), CARD = [0.5, 0.25, 0.09] as const, TAPE = [0.7, 0.48, 0.2] as const; for (const [x, y, z, a, h, b] of [[0, 0.3, 0, 0.62, 0.6, 0.7], [0.05, 0.24, 0.78, 0.55, 0.48, 0.6], [-0.03, 0.8, 0.12, 0.46, 0.4, 0.5], [0.55, 0.19, 0.3, 0.4, 0.38, 0.44]] as const) { m.box(x, y, z, a, h, b, CARD); m.box(x, y + h / 2 + 0.006, z, a * 0.18, 0.012, b * 1.004, TAPE); m.box(x + a / 2 + 0.004, y + h * 0.28, z, 0.01, h * 0.44, b * 0.2, TAPE); } return m.geometry(); }
function bagForm() { const m = new Mesher(); m.box(0, 0.36, 0, 0.3, 0.62, 0.52, [0.36, 0.08, 0.04]); for (const z of [-0.16, 0.16]) m.box(0, 0.36, z, 0.32, 0.64, 0.05, [0.5, 0.27, 0.1]); m.box(0, 0.75, 0, 0.05, 0.05, 0.22, [0.12, 0.06, 0.03]); for (const z of [-0.12, 0.12]) m.box(0, 0.71, z, 0.05, 0.1, 0.04, [0.12, 0.06, 0.03]); return m.geometry(); }
/** What takes one away where there is no sea. */
function cartForm() { const m = new Mesher(); m.box(0, 0.95, 0, 2.5, 0.1, 1.35, LIGHT); for (const z of [-0.64, 0.64]) m.box(0, 1.2, z, 2.5, 0.42, 0.07, WOOD); m.box(-1.22, 1.2, 0, 0.07, 0.42, 1.3, WOOD); for (const z of [-0.45, 0.45]) m.box(1.95, 0.9, z, 1.7, 0.08, 0.08, WOOD); m.box(-0.5, 1.28, 0.1, 0.8, 0.56, 0.7, [0.55, 0.35, 0.2]); m.box(0.35, 1.2, -0.2, 0.55, 0.4, 0.5, [0.35, 0.42, 0.45]); for (const z of [-0.8, 0.8]) for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * Math.PI, b = a + Math.PI / 6, p = (t: number, r: number) => [Math.cos(t) * r - 0.1, 0.62 + Math.sin(t) * r, z] as const; for (const [s, q] of [[0.62, 0.5]] as const) { m.quad(p(a, s), p(b, s), p(b, q), p(a, q), WOOD); m.quad(p(a, q), p(b, q), p(b, s), p(a, s), WOOD); } if (i % 2 === 0) m.box(Math.cos(a) * 0.27 - 0.1, 0.62 + Math.sin(a) * 0.27, z, Math.abs(Math.cos(a)) * 0.5 + 0.05, Math.abs(Math.sin(a)) * 0.5 + 0.05, 0.05, WOOD); } return m.geometry(); }

/** The air of the village, in boxes of forty centimetres: which of them something built is in. */
function built(scene: THREE.Scene, land: Land): Land['solid'] {
  const m = scene.getObjectByName('settlement:built'); if (!(m instanceof THREE.Mesh)) return null; const full = new Set<number>(), S = 0.4, key = (x: number, y: number, h: number) => (Math.floor(x / S) + 512) * 1048576 + (Math.floor(y / S) + 512) * 1024 + Math.floor(h / S) + 64, p = m.geometry.getAttribute('position') as THREE.BufferAttribute, ix = m.geometry.index, n = ix ? ix.count : p.count, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); m.updateWorldMatrix(true, false);
  for (let i = 0; i < n; i += 3) {
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(m.matrixWorld)); const steps = Math.min(40, Math.max(1, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / 0.3)));
    for (let u = 0; u <= steps; u++) for (let v = 0; u + v <= steps; v++) { const s = u / steps, t = v / steps, x = a.x + (b.x - a.x) * s + (c.x - a.x) * t, h = a.y + (b.y - a.y) * s + (c.y - a.y) * t, z = a.z + (b.z - a.z) * s + (c.z - a.z) * t; if (h > land.height(x, -z) + 0.55) full.add(key(x, -z, h)); }
  }
  return (x, y, h) => full.has(key(x, y, h));
}

/** One of the two villages, and what the lives have added to it. */
class Place {
  readonly world: PlanetWorld; land!: Land; ready = false; private ctx!: LayerContext; private main!: Crowd; private small!: Crowd; private readonly group = new THREE.Group(); private readonly stood = new Map<string, THREE.Object3D>(); private wall!: THREE.MeshLambertMaterial; private readonly plain = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }); private readonly lamp = new THREE.MeshBasicMaterial({ vertexColors: true }); private lent: THREE.Object3D[] = []; private hidden: THREE.Object3D[] = [];
  /** The life this village is showing in the big window, or the one the next small windows are of. */
  shot: Shot | null = null; big = false; private seen = ''; /** The year over this village, where a day is shown and not only a life. */ private readonly year = coat(); private checked = -9;
  constructor(private readonly stage: Stage, world: PlanetWorld) { this.world = world; for (const l of this.layers()) world.addLayer(l); }
  get player() { return this.ctx.layer<PlayerLayer>('player')!; }
  private layers(): WorldLayer[] {
    // Everything the parcel has but a market in the middle of the green and a weather of its own: the sky is the life's.
    const all = parcelEnvironmentLayers({ clock: this.stage.clock, touch: this.stage.touch, game: true }).filter((l) => l.name !== 'weather' && l.name !== 'market'), i = all.findIndex((l) => l.name === 'player'); all.splice(i + 1, 0, this.layer()); if (this.stage.seasons) all.push(weatherLayer({ clock: this.stage.clock, given: () => { const a = this.shot?.air; return a ? { kind: a.kind === 'kar' ? 'snow' : a.fall > 0 ? 'rain' : a.fog > 0.3 ? 'fog' : a.cloud > 0.45 ? 'cloudy' : 'clear', cloud: a.cloud, fall: this.big ? a.fall * this.stage.fine : 0, wind: a.wind, fog: a.fog } : null; } })); return all;
  }
  /** Named as somebody's own house is (C59), so the grass and the walker know what stands here. */
  private layer(): WorldLayer & { blockedTile(x: number, y: number, r: number): boolean; clears(x: number, y: number): boolean; boom: BoomObstacleLimit } {
    return {
      name: 'home',
      build: async (ctx) => {
        this.ctx = ctx; const v = ctx.region.village; if (!v) throw Error('köy yok'); const F = ctx.frame, land = (this.land = new Land(v, (x, y) => F.heightAtTile(...F.fromLocalM(x, y)))), woods = ctx.layer<Obstacles>('scatter')?.colliders?.() ?? null, mine = (c: V) => land.free.some((s) => Land.within(s, c, 1));
        land.planted(woods && ((a, b) => woods.querySegment([a.x, a.y], [b.x, b.y], 0.4).some((c) => !mine(c))), built(ctx.scene, land)); this.group.name = 'lives'; ctx.scene.add(this.group);
        const none = new THREE.BufferGeometry(); none.setAttribute('position', new THREE.Float32BufferAttribute([], 3)); this.wall = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); finishHouses(ctx, { built: none, glow: none, footprints: [], triangles: 0 }, this.wall);
        const people = this.player.people(), lend = people && ({ take: (p: Parameters<People['take']>[0], l: Look) => { const a = people.take(p, l); if (a) this.lent.push(a.root); return a; } } as unknown as People); this.main = new Crowd(36, F.tileM, lend); this.small = new Crowd(12, F.tileM); this.group.add(this.main.group, this.small.group); if (people) people.player.shirt.setHex(ORANGE);
        const l = land.leave(), sea = land.sea, p = sea ? from({ ...l.out, facing: l.facing }, 0.6, 2.3) : from({ ...l.out, facing: l.facing }, 2.6, 0.2), boat = new THREE.Mesh(sea ? boatForm() : cartForm(), this.plain); if (sea) boat.add(new THREE.Mesh(sailForm(), this.plain)); boat.applyMatrix4(placement(F, p.x, p.y, l.facing, sea ? 0.12 : land.high(p))); boat.castShadow = true; this.group.add(boat); this.player.setInputEnabled(false); this.player.veil(true);
      },
      update: (_dt, ctx) => {
        const s = this.shot, cut = s ? s.id + s.cut + Number(this.big) : ''; if (cut !== this.seen) { this.seen = cut; this.main.cut(); } this.lent = []; this.main.begin(); if (!s) { this.main.end(); return; }
        const sky = ctx.layer<SkyLayer>('sky')!, bad = clamp((66 - s.mood) / 26); sky.setRate(0); sky.setTimeOfDay(s.hour); sky.setWeather(s.air ? { cloud: s.air.cloud, fog: s.air.fog } : { cloud: bad * 0.8, fog: bad * 0.12 }); this.set(s.build, s.air?.light);
        if (this.stage.seasons) { wear(this.year, s.air); if (this.stage.time - this.checked > 1.5) { this.checked = this.stage.time; dress(ctx.scene, this.year); } }
        if (!this.stage.playing || !this.big) { const me = s.cast.find((a) => a.who === 'me')?.at ?? s.eye.aim, [x, y] = ctx.frame.fromLocalM(me.x, me.y); this.player.setPosition(x, y); }
        if (this.big) { const a = this.stage.aspect; if (this.stage.playing) { if (Math.abs(ctx.camera.aspect - a) > 1e-3 || ctx.camera.fov !== 50) { ctx.camera.fov = 50; ctx.camera.aspect = a; ctx.camera.updateProjectionMatrix(); } } else this.look(ctx.camera, s, a); /* Who is near enough to be drawn in full is judged from where the picture is taken. */ this.cast(s, this.main, true); } this.main.end(); if (this.big) this.small.group.visible = false;
      },
      blockedTile: (x, y, r) => { const [mx, my] = this.ctx.frame.toLocalM(x, y), p = { x: mx, y: my }; return !!this.shot?.build.some((b) => b.g > 0.4 && (b.form === 'sahne' || b.form === 'kutular' || b.form === 'bavul' ? false : Land.within(b.site, p, r) || this.solid(b, p, r))); },
      clears: (x, y) => this.land.free.some((s) => Land.within(s, { x, y }, 0.8) || gap(from(s, s.depthM / 2 + TABLE, 0), { x, y }) < 2.3),
      // The eye behind them stays out of what a life has built, and from under the porches that were here before.
      boom: (a, d, wanted) => {
        const land = this.land, boxes = (this.shot?.build ?? []).filter((b) => b.g > 0.4 && !['sahne', 'kutular', 'bavul'].includes(b.form)).flatMap((b) => { const s = b.site, floor = land.high(s), box = (c: V, u: number, v: number, state: string, h: number) => ({ x: c.x, y: c.y, heading: s.facing, halfAlong: u, halfAcross: v, house: { state, floor: h } }), roofed = b.form === 'dukkan' ? 2.1 : 0; return [box(s, s.depthM / 2, s.widthM / 2, 'lived', floor), ...(roofed ? [box(from(s, s.depthM / 2 + roofed, 0), 1.5, 1.5, 'ruin', floor + 1.4)] : [])]; });
        let w = wallBoomLimit(a, d, wanted, boxes); const flat = Math.hypot(d[0], d[2]) || 1, sx = -d[2] / flat, sz = d[0] / flat; if (land.solid) for (let m = 0.6; m < w; m += 0.25) { const x = a[0] + d[0] * m, h = a[1] + d[1] * m, y = -(a[2] + d[2] * m); if ([-0.35, 0, 0.35].every((q) => land.solid!(x + sx * q, y - sz * q, h))) { w = Math.max(0.4, m - 0.35); break; } } return w;
      },
      dispose: () => { this.main?.dispose(); this.small?.dispose(); this.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); this.wall?.dispose(); this.plain.dispose(); this.lamp.dispose(); this.group.removeFromParent(); },
    };
  }
  /** A table or a stall is walked round. */
  private solid(b: Build, p: V, r: number) { const s = b.site, out = ['kafe', 'is', 'kampus', 'yeni'].includes(b.form) || HOMES.test(b.form) ? [TABLE, 1.2, 1.1] : b.form === 'dukkan' ? [2.1, 0.45, 1.3] : null; if (!out) return false; const c = from(s, s.depthM / 2 + out[0], 0), dx = p.x - c.x, dy = p.y - c.y, u = Math.cos(s.facing), q = Math.sin(s.facing); return Math.abs(dx * u + dy * q) < out[1] + r && Math.abs(-dx * q + dy * u) < out[2] + r; }
  private raise(b: Build) {
    if (b.form === 'kutular' || b.form === 'bavul') { const k = b.form + '/' + b.site.key, had = this.stood.get(k); if (had) return had; const g = new THREE.Group(), o = new THREE.Mesh(b.form === 'bavul' ? bagForm() : boxesForm(), this.plain); o.applyMatrix4(placement(this.ctx.frame, b.site.x, b.site.y, b.site.facing, this.land.high(b.site))); o.castShadow = o.receiveShadow = true; g.add(o); this.group.add(g); this.stood.set(k, g); return g; }
    const s = b.site, key = b.form + '/' + s.key, had = this.stood.get(key); if (had) return had; const F = this.ctx.frame, land = this.land, g = new THREE.Group(), hs = [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, c]) => { const p = from(s, (a * s.depthM) / 2, (c * s.widthM) / 2); return land.height(p.x, p.y); }), floor = Math.max(0, ...hs) + 0.12, form = FORMS[b.form] ?? FORMS.ev1;
    const { built, glow } = additionForms(land.plan.style, { ...form, key: s.key, depthM: s.depthM, widthM: s.widthM, door: s.door, skirtM: floor - Math.min(...hs) + 0.4 }), add = (geometry: THREE.BufferGeometry, material: THREE.Material, m: THREE.Matrix4) => { const o = new THREE.Mesh(geometry, material); o.applyMatrix4(m); o.castShadow = o.receiveShadow = true; g.add(o); return o; }, body = add(built, this.wall, placement(F, s.x, s.y, s.facing, floor)); body.name = 'wall'; const lit = add(glow, this.lamp, placement(F, s.x, s.y, s.facing, floor)); lit.name = 'isik'; lit.castShadow = lit.receiveShadow = false; lit.visible = false;
    const put = (geometry: THREE.BufferGeometry, along: number, across: number, turn = 0) => { const p = from(s, s.depthM / 2 + along, across); add(geometry, this.plain, placement(F, p.x, p.y, s.facing + turn, land.high(p))); };
    if (b.form === 'kafe' || (HOMES.test(b.form))) put(tableForm(true), TABLE, 0); else if (['is', 'yeni', 'kampus'].includes(b.form)) put(tableForm(false), TABLE, 0); else if (b.form === 'dukkan') put(stallForm(['bread', 'pot', 'cloth']), 2.1, 0); if (b.form.startsWith('ev')) put(benchForm(), 0.75, stepSeat(s)); this.group.add(g); this.stood.set(key, g); return g;
  }
  /** `light` is the hour of the sky where it is known: from dusk until midnight, and before the sun is up, there is a light in the windows. */
  private set(build: Build[], light?: number) { const lit = light !== undefined && (light > 0.735 && light < 0.93 || light > 0.215 && light < 0.262); for (const o of this.stood.values()) o.visible = false; for (const b of build) { if (b.g < 0.01) continue; const o = this.raise(b), k = rise(b.g); o.visible = true; o.children.forEach((c) => c.name === 'isik' ? void (c.visible = lit) : c.scale.set(c.name === 'wall' ? 0.96 + 0.04 * k : 0.5 + 0.5 * k, Math.max(0.01, k), c.name === 'wall' ? 0.96 + 0.04 * k : 0.5 + 0.5 * k)); } }
  private cast(s: Shot, crowd: Crowd, near: boolean) {
    const F = this.ctx.frame, T = this.stage.time, deck = this.player.deckAt; for (const a of s.cast) { if (this.stage.playing && this.big && near && a.who === 'me') continue; const [tx, ty] = F.fromLocalM(a.at.x, a.at.y), y = Math.max(0, F.heightAtTile(tx, ty), deck?.(tx, ty) ?? -Infinity) + (a.on ?? 0);
      crowd.pose({ x: tx * F.tileM, y, z: ty * F.tileM, yaw: a.to + Math.PI / 2, activity: a.act, speed: a.go ?? 0, time: T, phase0: hashUnit(a.who) * 6.28, talk: a.talk ?? 0, wave: a.wave ? clamp(a.wave) : 0, seatM: a.seat, task: a.task, load: a.load, ...(!near || a.who === 'me' ? { echo: 1 } : {}) }, this.stage.look(a.who, s.id)); }
  }
  /** The eye, for a window this wide. */
  look(cam: THREE.PerspectiveCamera, s: Shot, aspect: number) {
    const e = s.eye, w = dir(e.from, e.aim) - Math.PI / 2, x = e.from.x + Math.cos(w) * s.slide, y = e.from.y + Math.sin(w) * s.slide, L = this.land, A = L.high(e.aim) + e.high; cam.position.set(x, Math.max(L.high({ x, y }) + 0.6, L.high(e.from) + e.up), -y); cam.lookAt(e.aim.x, A, -e.aim.y); const d = cam.position.distanceTo(this.at.set(e.aim.x, A, -e.aim.y)); cam.fov = THREE.MathUtils.clamp((Math.atan(Math.max(e.half[1], e.half[0] / aspect) / d) * 360) / Math.PI, 18, 66); cam.aspect = aspect; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  private readonly at = new THREE.Vector3();
  /** What one stands on there: the ground, or the boards of the dock. */
  floor(p: V) { return Math.max(this.land.high(p), this.player.deckAt?.(...this.ctx.frame.fromLocalM(p.x, p.y)) ?? -Infinity); }
  /** Draw a small window: everybody of the big one steps out, and this life's people step in. */
  tile(s: Shot, cam: THREE.PerspectiveCamera, aspect: number, shade: boolean) { this.set(s.build, s.air?.light); this.small.group.visible = true; this.small.begin(); this.cast(s, this.small, false); this.small.end(); this.look(cam, s, aspect); this.world.seen(cam, shade); }
  /** Out of the way of the small windows, and back. */
  step(out: boolean) { if (out) { this.main.group.visible = false; this.hidden = this.lent.filter((o) => o.visible); for (const o of this.hidden) o.visible = false; } else { this.main.group.visible = true; this.small.group.visible = false; for (const o of this.hidden) o.visible = true; this.hidden = []; } }
}

export class Stage {
  readonly clock: { epochMs: number }; time = 0; aspect = 1.6; playing = false; private readonly handle: RendererHandle; private readonly places: [Place, Place | null]; private windows: Window[] = []; private all = true; private next = 0; private pace = 1 / 60; private wide = 0; private tall = 0; private readonly cam = new THREE.PerspectiveCamera(40, 1, 0.1, 6000); private readonly looks = new Map<string, Look>(); private gone = false; private owed = 0; private shownFirst = false;
  /** Once a frame, before anything is drawn. */
  tick?: (dt: number) => void; onFirst?: () => void; onFail?: (e: unknown) => void; /** There is nothing to show in the big window: what was in it is wiped, and never left standing for something else. */ onBlank?: () => void; /** Right after the big window: where a point of the village is in it, in the page's own pixels. */ onMain?: (put: (p: V, up: number) => { x: number; y: number; ahead: boolean }) => void;
  constructor(host: HTMLElement, options: Village, cells: readonly [string, string | null], private readonly friends: readonly (string | Friend)[], readonly touch?: TouchControlHandle, /** Days are shown here, with their season and their weather. */ readonly seasons = false) {
    // A morning of this world's today, so that everybody is up.
    const now = Date.now(), long = 720e3; this.clock = { epochMs: now - (worldDayIndex(worldClock(WORLD_EPOCH), now) + 0.36) * long }; this.handle = createRendererHandle(host, { keep: true }); this.handle.canvas.addEventListener('webglcontextlost', this.lost); const first = new PlanetWorld(host, { ...options, cell: cells[0], handle: this.handle }); this.places = [new Place(this, first), null];
    first.present = (dt) => this.draw(dt); first.start().then(() => { this.places[0].ready = true; if (!cells[1] || this.gone) return; const w = first.successor({ cell: cells[1] }), p = (this.places[1] = new Place(this, w)); return w.start().then(() => { p.ready = true; }); }).catch((e) => { if (!this.gone) this.onFail?.(e); });
  }
  /** The machine took the picture away: whoever asked says it in words instead. */
  private readonly lost = (e: Event) => { e.preventDefault(); if (!this.gone) this.onFail?.(e); };
  /** How much of the rain and the snow is drawn, by what the machine has time for. What is there is never fewer for it. */
  get fine() { return coarsePointer() ? 0.45 : this.pace < 0.02 ? 1 : this.pace < 0.03 ? 0.6 : 0.3; }
  get lands(): [Land, Land | null] { return [this.places[0].land, this.places[1]?.ready ? this.places[1].land : null]; }
  get ready() { return this.places[0].ready; }
  show(w: Window[]) { this.windows = w; this.all = true; }
  stir() { this.all = true; }
  look(who: string, id: string): Look {
    const own = who === 'me' || /^p\d/.test(who), key = own ? who : id + who; let l = this.looks.get(key); if (l) return l; const f = own ? this.friends[Number(who.slice(1))] : undefined, k = 'forenod/' + (own ? (typeof f === 'object' ? f.name : f ?? who) : key), age = typeof f === 'object' && f.age ? f.age : who[0] === 'c' ? 7 - 2 * Number(who[1]) : who === 'hoca' ? 56 : 27 + Math.floor(hashUnit(k) * 9), trade = ['teacher', 'potter', 'weaver', 'trader', 'carpenter'][Math.floor(hashUnit('is/' + k) * 5)];
    l = lookFor(who === 'me' ? 'you' : k, trade, age, (typeof f === 'object' ? f.sex : undefined) ?? (hashUnit(k) > 0.5 ? 'f' : 'm')); if (own) distinctLooks([l], new Set([...this.looks].filter(([x]) => x === 'me' || /^p\d/.test(x)).map(([, x]) => String(x.dress.top))), false); if (who === 'me') { l.dress = { ...l.dress, top: ORANGE }; l.cloth = new THREE.Color(ORANGE); } if (this.looks.size > 400) this.looks.clear(); this.looks.set(key, l); return l;
  }

  // ── their own body ────────────────────────────────────────────────────────────────────
  private on: Place | null = null; private route: V[] = []; private stuck = { at: { x: 0, y: 0 } as V, for: 0, side: 0 };
  /** From here on the big window is theirs: the body in it walks where they send it. */
  enter(land: 0 | 1, at: V, to: number) {
    const p = this.places[land]?.ready ? this.places[land]! : this.places[0]; if (this.on && this.on !== p) this.quiet(this.on); this.on = p; this.playing = true; const [x, y] = p.world.frame.fromLocalM(at.x, at.y), h = p.player.handOff(); p.player.adopt({ ...h, mover: { ...h.mover, x, y, vx: 0, vy: 0, heading: -to }, camera: { ...h.camera, yaw: Math.atan2(-Math.cos(to), Math.sin(to)), pitch: 0.3, anchor: null }, boating: false, raft: false, keys: undefined }); p.player.veil(false); p.player.setInputEnabled(true); this.go(null);
  }
  leave() { this.playing = false; if (this.on) this.quiet(this.on); this.on = null; this.route = []; }
  private quiet(p: Place) { p.player.drive(null); p.player.setInputEnabled(false); p.player.veil(true); }
  /** Where they stand, and the way they face. */
  body(): { at: V; to: number; land: 0 | 1 } | null { const p = this.on; if (!p) return null; const q = p.player.position(), [x, y] = p.world.frame.toLocalM(q.x, q.y); return { at: { x, y }, to: -p.player.mover().heading, land: p === this.places[1] ? 1 : 0 }; }
  /** Walk there by yourself, until they take a step of their own. */
  go(to: V | null) { const b = this.body(), p = this.on; this.route = []; if (!p) return; if (!to || !b) { p.player.drive(null); return; } this.route = p.land.way(b.at, to).slice(1); this.stuck = { at: b.at, for: 0, side: 0 }; }
  private steer(dt: number) {
    const p = this.on, b = this.body(); if (!p || !b || !this.route.length) return; while (this.route.length && gap(b.at, this.route[0]) < (this.route.length > 1 ? 0.7 : 0.35)) this.route.shift(); if (!this.route.length) { p.player.drive(null); return; }
    const s = this.stuck; s.for += dt; if (gap(b.at, s.at) > 0.5) { s.at = b.at; s.for = 0; s.side = 0; } else if (s.for > 0.7) { s.side = s.side > 0 ? -1.2 : 1.2; s.for = -0.5; } const a = dir(b.at, this.route[0]) + s.side; p.player.drive({ dx: Math.cos(a), dy: -Math.sin(a), run: true, jump: false, activity: null }, () => { this.route = []; });
  }

  // ── drawing ───────────────────────────────────────────────────────────────────────────
  private draw(dt: number) {
    const [a, b] = this.places, R = this.handle.renderer, canvas = this.handle.canvas, box = canvas.getBoundingClientRect(); this.time += dt; this.tick?.(dt); this.steer(dt); const hour = (((Date.now() - this.clock.epochMs) / 720e3) % 1 + 1) % 1; if (hour > 0.68) this.clock.epochMs -= (1.36 - hour) * 720e3;
    this.pace += (dt - this.pace) * 0.04; if (box.width < 5 || !a.ready) return; const k = box.width / (canvas.clientWidth || 1); if (canvas.width !== this.wide || canvas.height !== this.tall) { this.wide = canvas.width; this.tall = canvas.height; this.all = true; }
    const wipe = this.all; this.all = false; if (wipe) { R.setScissorTest(false); R.setClearColor(0x0c0c0c, 1); R.clear(); }
    const port = (el: HTMLElement): number | null => { const r = el.getBoundingClientRect(), c = (el.closest('.worldScroll') ?? el.parentElement!).getBoundingClientRect(), x0 = Math.max(r.left, c.left, box.left), x1 = Math.min(r.right, c.right, box.right), y0 = Math.max(r.top, c.top, box.top), y1 = Math.min(r.bottom, c.bottom, box.bottom); if (x1 - x0 < 4 || y1 - y0 < 4) return null; R.setViewport((r.left - box.left) / k, (box.bottom - r.bottom) / k, r.width / k, r.height / k); R.setScissor((x0 - box.left) / k, (box.bottom - y1) / k, (x1 - x0) / k, (y1 - y0) / k); R.setScissorTest(true); return r.width / r.height; };
    const main = this.windows.find((w) => w.main), shot = main?.read() ?? null, at = (this.playing ? this.on : shot && this.places[shot.land]?.ready ? this.places[shot.land] : a) ?? a; for (const p of [a, b]) if (p) p.big = p === at && !!shot; if (shot) at.shot = shot;
    if (main && shot) { const w = port(main.el); if (w) { this.aspect = w; if (at === b) { b.world.live(dt); } R.render(at.world.scene, at.world.camera); const c = at.world.camera, W = main.el.clientWidth, H = main.el.clientHeight, v = this.v; this.onMain?.((p, up) => { v.set(p.x, at.floor(p) + up, -p.y).project(c); return { x: (v.x + 1) * 0.5 * W, y: (1 - v.y) * 0.5 * H, ahead: v.z < 1 }; }); } }
    const wiped = (el: HTMLElement) => { if (port(el) === null) return; R.setClearColor(0x0c0c0c, 1); R.clear(); }; if (main && !shot) { wiped(main.el); this.onBlank?.(); }
    const small = this.windows.filter((w) => !w.main); if (small.length) {
      // As many as the machine has time for: a slow one paints them less often.
      const room = coarsePointer() ? 1 : this.pace < 0.0185 ? 5 : this.pace < 0.026 ? 3 : 1, due: { w: Window; s: Shot }[] = []; for (let i = 0; i < small.length && due.length < (wipe ? small.length : room); i++) { this.next = (this.next + 1) % small.length; const w = small[this.next], s = w.el.offsetParent && w.read(); if (s) due.push({ w, s }); else if (w.el.offsetParent) wiped(w.el); } this.owed += dt;
      for (const p of [a, b]) { if (!p?.ready) continue; const mine = due.filter((d) => (this.places[d.s.land]?.ready ? this.places[d.s.land] : a) === p); if (!mine.length) continue; if (p !== at) { p.shot = mine[0].s; if (p === b) { p.world.live(Math.min(0.1, this.owed)); this.owed = 0; } } p.step(true); mine.forEach((d, i) => { const w = port(d.w.el); if (w) p.tile(d.s, this.cam, w, p !== at && !i); }); p.step(false); }
    }
    R.setScissorTest(false); if (!this.shownFirst && main && shot) { this.shownFirst = true; this.onFirst?.(); }
  }
  private readonly v = new THREE.Vector3();
  dispose() { this.gone = true; this.places[1]?.world.dispose(); this.places[0].world.dispose(); this.handle.canvas.removeEventListener('webglcontextlost', this.lost); this.handle.renderer.forceContextLoss(); this.handle.dispose(); }
}

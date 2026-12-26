/**
 * Somebody's world, built from what they told (C142): an island for every city they lived in, a cabin for
 * everybody they named, and the places they go. Nothing is drawn that the diary did not say. It is made of
 * the village's own bodies (`Crowd`) and its own box-and-prism builder (`Mesher`), one still scene per plot.
 */
import * as THREE from 'three';
import { Crowd, lookFor, hashUnit, type Look } from '@/game/world/crowd';
import { Mesher } from '@/game/world/villageGeometry';
import { SCATTER_GEOMETRY } from '@/game/world/scatterGeometry';

export type Frame = {
  d: number; t: string; m: number; a: [string, string[], string][]; n: { kim: string; ne: string; yer?: string }[];
  o?: { k: string; a?: string; w?: string; l: string; y: string; fit: number; bad?: string; did: number } | null;
  h?: { l: string; y: string; did: number; open: number };
  /** What was asked after, and what came back. */
  q?: { l: string; y: string; a?: string; ok: number };
  /** What it expected of this entry, and how well it told what came from what did not. */
  g?: [[string, boolean][], number, number, number];
  w?: { c: string; p: [string, string, string, string][]; y: [string, string, number][] };
};
export type Film = {
  name: string; age: number; start: string; intro: string; done: boolean; frames: Frame[]; looks: Record<string, ['f' | 'm', number, string]>;
  know: { city: string; people: { name: string; role: string; city?: string }[]; places: { name: string; kind: string }[] };
  mood?: { with: number[]; without: number[]; all: [number, number] };
};
export type RGB = readonly [number, number, number];
export const rgb = (hex: number): RGB => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const WALL = [0xd9c9a8, 0xe3d6bd, 0xcdb48c, 0xb9c4b4, 0xd8b7a0].map(rgb), ROOF = [0x9d4631, 0x7d5a3f, 0x5f6b72, 0xa8603c, 0x6d4b3a].map(rgb);
const WOOD = rgb(0x7a5a3a), DARK = rgb(0x3a2c22), GLASS = rgb(0x5f8ea0), STONE = rgb(0x9c948a), WATER = rgb(0x4d9fc4), SOIL = rgb(0x8b7355), WHITE = rgb(0xf0ece2), GREEN = rgb(0x5d8a4e);

function gable(m: Mesher, w: number, d: number, h: number, rise: number, wall: RGB, roof: RGB) {
  m.box(0, h / 2, 0, w, h, d, wall);
  const x = w / 2 + 0.3, z = d / 2 + 0.3, e = h - 0.1, r = h + rise;
  m.quad([-x, e, z], [x, e, z], [x, r, 0], [-x, r, 0], roof); m.quad([-x, r, 0], [x, r, 0], [x, e, -z], [-x, e, -z], roof);
  for (const s of [1, -1]) { m.tri([(s * w) / 2, h, d / 2], [(s * w) / 2, h, -d / 2], [(s * w) / 2, r - 0.05, 0], wall); m.tri([(s * w) / 2, h, -d / 2], [(s * w) / 2, h, d / 2], [(s * w) / 2, r - 0.05, 0], wall); }
}
/** One building, standing on the origin, its door toward +z. */
export function build(kind: string, id: string): THREE.BufferGeometry {
  const m = new Mesher(), u = hashUnit(id), wall = WALL[Math.floor(u * WALL.length)], roof = ROOF[Math.floor(hashUnit(id + '/r') * ROOF.length)];
  if (kind === 'ev') { gable(m, 5.4, 4.4, 3, 2.1, wall, roof); m.box(0, 1, 2.22, 1.1, 2, 0.08, DARK); for (const x of [-1.8, 1.8]) m.box(x, 1.7, 2.22, 1, 1, 0.08, GLASS); m.box(1.6, 4.6, -0.8, 0.6, 1.6, 0.6, STONE); }
  else if (kind === 'is') { m.box(0, 4.2, 0, 5.6, 8.4, 5, rgb(0xb8bcc0)); m.box(0, 8.5, 0, 6, 0.3, 5.4, STONE); for (let y = 0; y < 4; y++) for (const x of [-1.8, 0, 1.8]) m.box(x, 1.9 + y * 1.9, 2.52, 1.2, 1.1, 0.06, GLASS); m.box(0, 0.8, 2.54, 1.3, 1.6, 0.08, DARK); }
  else if (kind === 'kafe') {
    m.box(0, 1.6, -0.6, 5, 3.2, 3.6, wall); m.box(0, 3.3, -0.6, 5.4, 0.3, 4, WOOD); m.box(0, 1.3, 1.22, 3.6, 1.7, 0.06, GLASS);
    for (let i = 0; i < 6; i++) m.quad([-2.6 + i * 0.87, 2.7, 1.2], [-2.6 + i * 0.87, 2.1, 2.8], [-1.73 + i * 0.87, 2.1, 2.8], [-1.73 + i * 0.87, 2.7, 1.2], i % 2 ? WHITE : roof);
    for (const x of [-1.6, 1.6]) { m.box(x, 0.8, 3.4, 1, 0.08, 1, WOOD); m.box(x, 0.4, 3.4, 0.1, 0.8, 0.1, DARK); }
  } else if (kind === 'havuz') { m.box(0, 0.15, 0, 7.4, 0.3, 5, rgb(0xd9d2c2)); m.box(0, 0.33, 0, 6, 0.06, 3.6, WATER); for (const z of [-0.6, 0.6]) m.box(0, 0.38, z, 6, 0.02, 0.06, WHITE); m.box(-3.4, 1.2, -1.8, 0.8, 2.1, 1.2, wall); }
  else if (kind === 'salon') { m.box(0, 1.8, 0, 6, 3.6, 4.6, rgb(0xa99a88)); m.box(0, 3.75, 0, 6.3, 0.3, 4.9, DARK); m.box(0, 1.3, 2.32, 4.6, 1.5, 0.06, GLASS); m.box(0, 3, 2.36, 2, 0.12, 0.12, WHITE); for (const x of [-1, 1]) m.box(x, 3, 2.36, 0.3, 0.8, 0.2, WHITE); }
  else if (kind === 'saha') { m.box(0, 0.08, 0, 8.4, 0.16, 5.6, GREEN); for (const x of [-4, 0, 4]) m.box(x, 0.18, 0, 0.1, 0.03, 5.2, WHITE); for (const x of [-4, 4]) { m.box(x, 0.8, -1, 0.1, 1.5, 0.1, WHITE); m.box(x, 0.8, 1, 0.1, 1.5, 0.1, WHITE); m.box(x, 1.55, 0, 0.1, 0.1, 2.1, WHITE); } }
  else if (kind === 'sahne') { m.box(0, 0.4, 0, 6, 0.8, 3.6, WOOD); for (const x of [-2.8, 2.8]) m.box(x, 2.4, -1.4, 0.2, 4, 0.2, DARK); m.box(0, 4.3, -1.4, 6, 0.3, 0.3, DARK); m.box(0, 2.4, -1.5, 5.4, 3.2, 0.06, rgb(0x54384a)); }
  else if (kind === 'hastane') { m.box(0, 3, 0, 7, 6, 4.4, WHITE); m.box(0, 4.6, 2.24, 0.5, 1.7, 0.08, rgb(0xb5443a)); m.box(0, 4.6, 2.24, 1.7, 0.5, 0.08, rgb(0xb5443a)); for (const x of [-2.4, 2.4]) for (const y of [1.6, 3.6]) m.box(x, y, 2.24, 1.2, 1, 0.06, GLASS); m.box(0, 0.9, 2.26, 1.4, 1.8, 0.06, DARK); }
  else if (kind === 'park') { m.box(0, 0.05, 0, 8, 0.1, 6, rgb(0x6f9a58)); m.box(1.6, 0.12, 0.6, 3, 0.06, 2, WATER); m.box(-2, 0.45, 1.6, 1.8, 0.1, 0.6, WOOD); m.box(-2, 0.25, 1.6, 1.4, 0.4, 0.1, DARK); }
  else if (kind === 'iskele') { m.box(0, 0.35, 3, 1.8, 0.2, 9, WOOD); for (const z of [0, 3, 6]) for (const x of [-0.8, 0.8]) m.box(x, -0.3, z, 0.2, 1.6, 0.2, DARK); }
  else if (kind === 'oda') { gable(m, 2.9, 2.5, 1.8, 1.25, wall, roof); m.box(0, 0.65, 1.27, 0.7, 1.3, 0.06, DARK); m.box(0.95, 1.05, 1.27, 0.5, 0.5, 0.06, GLASS); }
  else if (kind === 'fidan') { m.box(0, 0.7, 0, 0.22, 1.4, 0.22, WOOD); m.box(0, 1.9, 0, 1.3, 1.3, 1.3, GREEN); m.box(0, 2.7, 0, 0.8, 0.7, 0.8, rgb(0x7ba566)); }
  else if (kind === 'kedi') { m.box(0, 0.35, 0, 0.32, 0.32, 0.7, rgb(0xc98a4a)); m.box(0, 0.62, 0.4, 0.34, 0.3, 0.3, rgb(0xc98a4a)); m.box(0, 0.7, -0.42, 0.09, 0.6, 0.09, rgb(0xa86f38)); for (const x of [-0.1, 0.1]) { m.box(x, 0.1, 0.22, 0.09, 0.22, 0.09, WHITE); m.box(x, 0.1, -0.22, 0.09, 0.22, 0.09, WHITE); m.box(x, 0.82, 0.4, 0.08, 0.12, 0.06, DARK); } }
  else m.box(0, 0.04, 0, 5, 0.08, 4, SOIL);
  return m.geometry();
}

/** Nineteen plots, home in the middle. A free one is a small wood; it gives way when a place comes and grows back when it closes. */
const PLOTS = [[0, 0], ...[10.4, 18, 20.8].flatMap((r, k) => Array.from({ length: 6 }, (_, i) => { const a = (i + (k === 1 ? 0.5 : 0)) * (Math.PI / 3); return [Math.cos(a) * r, Math.sin(a) * r]; }))] as [number, number][];
/** The side of the island each kind of place would rather be on. */
const SIDE: Record<string, [number, number]> = { ev: [0, 0], is: [12, -14], kafe: [7, 8], park: [-12, -12], havuz: [16, 12], salon: [-14, 8], saha: [-6, 20], sahne: [6, 18], hastane: [-4, -20], yer: [-16, 0], iskele: [0, 0] };
const RIM = 29.5, BIG = 36, PIER: [number, number] = [33.5, 5];
type Built = { mesh: THREE.Mesh; at: THREE.Vector3; want: number; now: number; kind: string; name: string; city: string; sort: 'place' | 'cabin' | 'mark'; plot?: number; label?: HTMLElement; since: number };
type Body = { name: string; look: Look; at: THREE.Vector3; to: THREE.Vector3; home: THREE.Vector3; yaw: number; shown: number; want: number; role: string; label: HTMLElement; busy: number; wave: number; cat?: THREE.Mesh };
const ease = (x: number) => 1 - (1 - x) ** 3;

export class LifeWorld {
  private readonly scene = new THREE.Scene(); private readonly camera = new THREE.PerspectiveCamera(26, 1, 1, 900); private readonly renderer: THREE.WebGLRenderer;
  private readonly crowd: Crowd; private readonly material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private readonly built = new Map<string, Built>(); private readonly bodies = new Map<string, Body>(); private readonly isles = new Map<string, THREE.Vector3>(); private readonly labels: HTMLDivElement;
  private readonly grass = new THREE.MeshLambertMaterial({ color: 0x7ba05a, flatShading: true }); private readonly leaves: THREE.MeshLambertMaterial[] = []; private readonly sea = new THREE.MeshLambertMaterial({ color: 0x3f82ad });
  private readonly sun = new THREE.DirectionalLight(0xfff0d8, 2.2); private readonly sky = new THREE.HemisphereLight(0xe8f1f5, 0x8a7a60, 1.5);
  private readonly look = new THREE.Vector3(); private readonly goal = new THREE.Vector3(); private angle = 0.7; private tilt = 0.62; private zoom = 1; private raf = 0; private time = 0; private last = performance.now(); private pace = 1;
  private city = ''; private mood = 3.5; private moodTo = 3.5; private day = 0; private stops: { at: THREE.Vector3; who: string[] }[] = []; private stopAt = 0; private stopFor = 1; private readonly ring: THREE.Mesh; private drag: { x: number; y: number } | null = null; private readonly off: (() => void)[] = []; private readonly still: boolean;
  onFirst?: () => void;

  constructor(private readonly host: HTMLElement, private readonly film: Film) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); this.renderer.setPixelRatio(Math.min(2, devicePixelRatio)); this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.append(this.renderer.domElement); this.labels = document.createElement('div'); this.labels.className = 'lifeLabels'; host.append(this.labels);
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.scene.background = new THREE.Color(0xbfd6de); this.scene.fog = new THREE.Fog(0xbfd6de, 190, 420); this.scene.add(this.sky, this.sun, this.sun.target);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); Object.assign(this.sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 10, far: 200 }); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.06;
    const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), this.sea); water.rotation.x = -Math.PI / 2; water.position.y = -0.9; water.receiveShadow = true; this.scene.add(water);
    this.crowd = new Crowd(64, 2.9); this.scene.add(this.crowd.group);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.35, 40), new THREE.MeshBasicMaterial({ color: 0x000000 })); this.ring.rotation.x = -Math.PI / 2; this.scene.add(this.ring);
    this.layIslands(); this.body(film.name, 'ben', film.know.city); const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); };
    const ro = new ResizeObserver(size); ro.observe(host); size(); this.off.push(() => ro.disconnect());
    const on = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => { this.renderer.domElement.addEventListener(k, f, o); };
    on('pointerdown', (e) => { this.drag = { x: e.clientX, y: e.clientY }; (e.target as HTMLElement).setPointerCapture(e.pointerId); });
    on('pointermove', (e) => { if (!this.drag) return; this.angle -= (e.clientX - this.drag.x) * 0.006; this.tilt = Math.min(1.2, Math.max(0.25, this.tilt + (e.clientY - this.drag.y) * 0.004)); this.drag = { x: e.clientX, y: e.clientY }; });
    on('pointerup', () => (this.drag = null)); on('pointercancel', () => (this.drag = null)); on('wheel', (e) => { e.preventDefault(); this.zoom = Math.min(2.4, Math.max(0.45, this.zoom * Math.exp(e.deltaY * 0.001))); }, { passive: false });
    this.raf = requestAnimationFrame(this.frame);
  }
  private layIslands() {
    const lived: string[] = [], away: string[] = [];
    const add = (l: string[], c?: string) => { if (c && !lived.includes(c) && !l.includes(c)) l.push(c); };
    add(lived, this.film.know.city); for (const f of this.film.frames) if (f.w) add(lived, f.w.c);
    for (const p of this.film.know.people) add(away, p.city); for (const f of this.film.frames) for (const p of f.w?.p ?? []) add(away, p[3]);
    lived.forEach((c, i) => this.island(c, new THREE.Vector3(i * 116, 0, i % 2 ? -36 : 0), BIG));
    away.filter((c) => !lived.includes(c)).forEach((c, i) => this.island(c, new THREE.Vector3(26 + i * 50, 0, i % 2 ? 74 : -84), 11));
  }
  private island(city: string, at: THREE.Vector3, r: number) {
    this.isles.set(city, at);
    const n = 44, edge = (k: number) => r * (0.94 + 0.1 * hashUnit(city + k)), top = new Mesher(), sand = rgb(0xdcc59a), wet = rgb(0xb99d70), pts = Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2, e = edge(k); return [Math.cos(a) * e, Math.sin(a) * e] as const; });
    const low = new Mesher();
    const tone = (k: string) => { const v = 0.93 + 0.1 * hashUnit(city + k); return [v, v, v] as const; }, RINGS = [0, 0.3, 0.55, 0.78, 1];
    pts.forEach(([x, z], k) => {
      const [x2, z2] = pts[(k + 1) % n];
      for (let q = 0; q < 4; q++) { const [a, b] = [RINGS[q], RINGS[q + 1]]; if (a) top.tri([x * a, 0, z * a], [x2 * a, 0, z2 * a], [x2 * b, 0, z2 * b], tone(`${k}/${q}`)); top.tri([x * a, 0, z * a], [x2 * b, 0, z2 * b], [x * b, 0, z * b], tone(`${k}/${q}/b`)); }
      low.quad([x, 0, z], [x2, 0, z2], [x2 * 1.05, -0.75, z2 * 1.05], [x * 1.05, -0.75, z * 1.05], sand); low.quad([x * 1.05, -0.75, z * 1.05], [x2 * 1.05, -0.75, z2 * 1.05], [x2 * 1.09, -1.4, z2 * 1.09], [x * 1.09, -1.4, z * 1.09], wet);
    });
    // The path that runs past every door.
    const big = r > 20, way = big ? RIM - 4.1 : 0; if (big) for (let k = 0; k < 60; k++) { const [a, b] = [(k / 60) * Math.PI * 2, ((k + 1) / 60) * Math.PI * 2], at = (t: number, q: number) => [Math.cos(t) * q, 0.05, Math.sin(t) * q] as const; low.quad(at(a, way - 0.9), at(b, way - 0.9), at(b, way + 0.9), at(a, way + 0.9), rgb(0xcbb58c)); }
    const g = new THREE.Mesh(top.geometry(), this.grass), s = new THREE.Mesh(low.geometry(), this.material); g.position.copy(at); s.position.copy(at); g.receiveShadow = s.receiveShadow = true; this.scene.add(g, s);
    const wood: { x: number; z: number; k: number; plot: number }[] = [], u = (k: string) => hashUnit(city + '/' + k);
    if (big) {
      PLOTS.forEach(([x, z], p) => { for (let i = 0; i < 3; i++) { const a = u(`${p}a`) * 6 + i * 2.1, d = 1.7 + 1.1 * u(`${p}d${i}`); wood.push({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, k: 0.48 + 0.26 * u(`${p}k${i}`), plot: p }); } });
      for (let i = 0; i < 46; i++) { const a = ((i + 0.7 * u('r' + i)) / 46) * Math.PI * 2, d = 32.6 + 1.5 * u('e' + i); if (Math.cos(a) > 0.8 && Math.abs(Math.sin(a) * d - PIER[1]) < 6) continue; wood.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, k: 0.44 + 0.34 * u((i * 37) % 101 + 's'), plot: -1 }); }
    } else for (let i = 0; i < 7; i++) { const a = u('a' + i) * 6.283, d = r * (0.72 + 0.16 * u('b' + i)); wood.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, k: 0.5 + 0.3 * u('c' + i), plot: -1 }); }
    for (const kind of ['broadleaf', 'conifer'] as const) {
      const spots = wood.filter((_, i) => (hashUnit(`${(i * 7919) % 997}:${city}:${(i * 31) % 13}`) > 0.42) === (kind === 'broadleaf')), mat = new THREE.MeshLambertMaterial({ vertexColors: true }); if (kind === 'broadleaf') this.leaves.push(mat); else mat.color.setRGB(1.25, 1.3, 1.15);
      const mesh = new THREE.InstancedMesh(SCATTER_GEOMETRY[kind](), mat, spots.length); mesh.castShadow = true; mesh.frustumCulled = false; this.scene.add(mesh); this.woods.push({ city, mesh, at, spots, grown: big ? PLOTS.map(() => 1) : [] }); this.plant(this.woods[this.woods.length - 1]);
    }
    if (r > 20) this.put('iskele/' + city, 'iskele', '', city, 'mark');
    const tag = document.createElement('div'); tag.className = 'cityTag'; tag.textContent = city; this.labels.append(tag); this.tags.push({ el: tag, at: at.clone().add(new THREE.Vector3(0, 0.5, r + 3)) });
  }
  private readonly woods: { city: string; mesh: THREE.InstancedMesh; at: THREE.Vector3; spots: { x: number; z: number; k: number; plot: number }[]; grown: number[] }[] = [];
  private plant(w: LifeWorld['woods'][number]) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), y = new THREE.Vector3(0, 1, 0);
    w.spots.forEach((t, i) => { const k = t.k * Math.max(0.001, t.plot < 0 ? 1 : w.grown[t.plot]); w.mesh.setMatrixAt(i, m.compose(new THREE.Vector3(w.at.x + t.x, 0, w.at.z + t.z), q.setFromAxisAngle(y, t.x * 7), new THREE.Vector3(k, k, k))); }); w.mesh.instanceMatrix.needsUpdate = true;
  }
  /** Woods stand on the plots nobody uses. */
  private regrow(dt: number, jump = false) {
    for (const w of this.woods) { if (!w.grown.length) continue; const used = new Set([...this.built.values()].filter((b) => b.city === w.city && b.plot !== undefined && (b.want > 0 || b.now > 0.3)).map((b) => b.plot!)); used.add(0); let moved = false; w.grown.forEach((g, p) => { const to = used.has(p) ? 0 : 1, next = jump || Math.abs(to - g) < 0.004 ? to : g + (to - g) * (1 - Math.exp(-dt * (to ? 1.2 : 6))); if (next !== g) { w.grown[p] = next; moved = true; } }); if (moved) this.plant(w); }
  }
  private readonly tags: { el: HTMLElement; at: THREE.Vector3 }[] = [];
  private put(key: string, kind: string, name: string, city: string, sort: Built['sort'], spot?: THREE.Vector3) {
    const had = this.built.get(key); if (had) { if (had.want !== 1) had.since = this.time; had.want = 1; return had; }
    const isle = this.isles.get(city); if (!isle) return;
    let at = spot, plot: number | undefined;
    if (kind === 'iskele') at = new THREE.Vector3(isle.x + PIER[0], 0, isle.z + PIER[1]);
    if (!at) {
      const used = new Set([...this.built.values()].filter((b) => b.city === city && b.want > 0).map((b) => b.plot)), [sx, sz] = SIDE[kind] ?? SIDE.yer;
      plot = PLOTS.map((_, p) => p).filter((p) => !used.has(p) && (p > 0 || kind === 'ev')).sort((a, b) => Math.hypot(PLOTS[a][0] - sx, PLOTS[a][1] - sz) - Math.hypot(PLOTS[b][0] - sx, PLOTS[b][1] - sz))[0]; if (plot === undefined) return;
      at = new THREE.Vector3(isle.x + PLOTS[plot][0], 0, isle.z + PLOTS[plot][1]);
    }
    const mesh = new THREE.Mesh(build(kind, key), this.material); mesh.position.copy(at); mesh.castShadow = mesh.receiveShadow = true;
    mesh.rotation.y = kind === 'iskele' ? Math.PI / 2 : plot === 0 ? 0.5 : Math.atan2(isle.x - at.x, isle.z - at.z); mesh.scale.setScalar(0.001); this.scene.add(mesh);
    const b: Built = { mesh, at, plot, want: 1, now: 0, kind, name, city, sort, since: this.time };
    if (name && sort === 'place') { b.label = document.createElement('div'); b.label.className = 'placeTag'; b.label.textContent = name; this.labels.append(b.label); }
    this.built.set(key, b); return b;
  }
  private cabinSpot(name: string, city: string) {
    const isle = this.isles.get(city); if (!isle) return null; const small = isle && this.film.know.city !== city && !this.film.frames.some((f) => f.w?.c === city), r = small ? 5 : RIM, n = small ? 6 : 20;
    const taken = [...this.built.values()].filter((b) => b.sort === 'cabin' && b.city === city && b.want > 0); let k = Math.floor(hashUnit(name) * n);
    for (let i = 0; i < n; i++, k = (k + 7) % n) { const a = ((k + 0.5) / n) * Math.PI * 2, p = new THREE.Vector3(isle.x + Math.cos(a) * r, 0, isle.z + Math.sin(a) * r); if (!small && p.x > isle.x && Math.abs(p.z - isle.z - PIER[1]) < 6) continue; if (!taken.some((b) => b.at.distanceTo(p) < 2)) return p; }
    return new THREE.Vector3(isle.x, 0, isle.z + r);
  }
  private body(name: string, role: string, city: string) {
    let b = this.bodies.get(name); if (b) return b;
    const [sex, age] = this.film.looks[name] ?? [hashUnit(name) > 0.5 ? 'f' : 'm', 28], isle = this.isles.get(city) ?? new THREE.Vector3(), label = document.createElement('div'); label.className = role === 'ben' ? 'personTag me' : 'personTag'; label.textContent = name; this.labels.append(label);
    const trade = ['teacher', 'potter', 'weaver', 'carpenter', 'trader'][Math.floor(hashUnit('job' + name) * 5)];
    b = { name, look: lookFor('life/' + name, trade, role === 'bebek' || role === 'yegen' ? 3 : age, sex), at: isle.clone().add(new THREE.Vector3(PIER[0], 0, PIER[1])), to: isle.clone(), home: isle.clone(), yaw: 0, shown: 0, want: 1, role, label, busy: 0, wave: 0 };
    if (role === 'kedi') { b.cat = new THREE.Mesh(build('kedi', name), this.material); b.cat.scale.setScalar(1.5); b.cat.castShadow = true; this.scene.add(b.cat); }
    this.bodies.set(name, b); return b;
  }
  /** The world as it was known after visit `i`; `seconds` is how long that visit is on the screen. */
  show(i: number, seconds: number, jump: boolean) {
    const f = this.film.frames[i]; if (!f) return; let w: NonNullable<Frame['w']> | undefined; for (let k = i; k >= 0 && !w; k--) w = this.film.frames[k].w;
    if (!w) return; this.pace = seconds; this.day = f.d; this.moodTo = f.m;
    const moved = this.city && this.city !== w.c; this.city = w.c; const isle = this.isles.get(w.c)!; this.goal.copy(isle);
    const keep = new Set<string>();
    for (const [name, kind, shut] of w.y) { const key = 'y/' + name; if (shut) continue; const old = this.built.get(key), b = this.put(key, SIDE[kind] ? kind : 'yer', name, old?.city ?? w.c, 'place'); if (b) keep.add(key); }
    const hospital = f.n.some((n) => n.ne === 'hastalandi') || (this.built.get('hastane')?.want === 1 && !f.n.some((n) => n.ne === 'iyilesti' || n.ne === 'oldu') && this.day - this.sickDay < 70 && this.day >= this.sickDay);
    if (hospital) { if (f.n.some((n) => n.ne === 'hastalandi')) this.sickDay = f.d; this.put('hastane', 'hastane', 'Hastane', w.c, 'place'); keep.add('hastane'); }
    for (const [a] of f.a) { const k = a === 'halisaha' ? 'saha' : a === 'konser' ? 'sahne' : ''; if (k) this.put(k + '/' + w.c, k, k === 'saha' ? 'Halı saha' : 'Sahne', w.c, 'place'); }
    for (const [key, b] of this.built) if (b.sort === 'place' && !keep.has(key) && !/^(saha|sahne)\//.test(key)) { if (b.want) b.since = this.time; b.want = 0; }
    const here = new Set<string>([this.film.name]);
    for (const [name, role, state, city] of w.p) {
      const live = state === 'var' || state === 'uzakta', where = role === 'bebek' || role === 'kedi' || role === 'es' ? w.c : this.isles.has(city) ? city : w.c, fresh = !this.bodies.has(name), b = this.body(name, role, where); b.role = role; here.add(name);
      if (state === 'öldü') { const c = this.built.get('o/' + name); if (c) { if (c.want) this.put('f/' + name, 'fidan', '', c.city, 'mark', c.at.clone()); c.want = 0; } b.want = 0; continue; }
      if (!live) { for (const [k, c] of this.built) if (k.startsWith('o/' + name)) c.want = 0; b.to.set(isle.x + PIER[0] + 5, 0, isle.z + PIER[1]); b.want = 0; continue; }
      const key = 'o/' + name; let c = this.built.get(key);
      if (role !== 'bebek' && role !== 'kedi' && role !== 'es' && role !== 'sevgili' && (!c || c.city !== where)) { if (c) { this.scene.remove(c.mesh); c.mesh.geometry.dispose(); this.built.delete(key); } const p = this.cabinSpot(name, where); if (p) c = this.put(key, 'oda', '', where, 'cabin', p); } else if (c && (role === 'es' || role === 'sevgili')) c.want = 0; else if (c) c.want = 1;
      const myHome = [...this.built.values()].find((x) => x.kind === 'ev' && x.want && x.city === where), base = c?.want ? c.at : myHome?.at ?? this.isles.get(where)!, mid = this.isles.get(where)!, d = base.distanceTo(mid) || 1, u = hashUnit(name + 'x') - 0.5;
      if (c?.want) b.home.copy(base).lerp(mid, (this.isBig(where) ? 4.1 : 2.6) / d); else b.home.set(base.x + 3.4 + u * 3, 0, base.z + 3.2 + hashUnit(name + 'z') * 1.5);
      if (fresh || b.want === 0) { b.at.set(mid.x + (this.isBig(where) ? PIER[0] : 8), 0, mid.z + (this.isBig(where) ? PIER[1] : 0)); b.wave = 2.2; } b.want = 1; if (!b.busy) b.to.copy(b.home); if (jump) { b.at.copy(b.home); b.shown = 1; }
    }
    for (const [name, b] of this.bodies) if (!here.has(name)) { b.want = 0; if (jump) b.shown = 0; for (const [k, c] of this.built) if (k === 'o/' + name || k === 'f/' + name) c.want = 0; }
    const me = this.bodies.get(this.film.name)!, spot = (kind: string, named = '') => { const all = [...this.built.values()].filter((b) => b.city === w!.c && b.want && b.sort !== 'cabin'); return all.find((b) => named && b.name === named) ?? all.find((b) => b.kind === kind); };
    const KIND: Record<string, string> = { bulusma: 'kafe', icki: 'kafe', yuzme: 'havuz', salon: 'salon', kosu: 'park', yuruyus: 'park', bisiklet: 'park', halisaha: 'saha', konser: 'sahne', gezi: 'iskele', gec: 'is' };
    this.stops = f.a.map(([a, who, place]) => { const s = a === 'aile' ? this.built.get('o/' + who[0]) : spot(KIND[a] ?? 'ev', place) ?? spot('ev'); return s ? { at: this.front(s), who: a === 'telefon' ? [] : who } : null; }).filter((s) => !!s);
    const home = spot('ev'); if (!this.stops.length && home) this.stops = [{ at: this.front(home), who: [] }];
    for (const b of this.bodies.values()) b.busy = 0; this.stopAt = 0; this.stopFor = seconds / Math.max(1, this.stops.length); this.go();
    if (jump || moved) { if (this.stops[0]) me.at.copy(this.stops[0].at); me.shown = 1; } if (jump) { this.look.copy(this.goal); for (const b of this.built.values()) b.now = b.want; this.mood = this.moodTo; this.regrow(0, true); }
  }
  private isBig(city: string) { return this.woods.some((w) => w.city === city && w.grown.length > 0); }
  /** Where one stands at a door. */
  private front(b: Built) { const yaw = b.mesh.rotation.y, d = b.sort === 'cabin' ? 3.4 : b.kind === 'iskele' ? 0 : 4.5; return new THREE.Vector3(b.at.x + Math.sin(yaw) * d, 0, b.at.z + Math.cos(yaw) * d); }
  private sickDay = -99;
  private go() {
    const s = this.stops[this.stopAt]; if (!s) return; const me = this.bodies.get(this.film.name)!; me.to.copy(s.at);
    for (const b of this.bodies.values()) if (b.busy) { b.busy = 0; b.to.copy(b.home); }
    s.who.forEach((n, i) => { const b = [...this.bodies.values()].find((x) => x.name === n || x.name.startsWith(n + ' ')); if (!b || !b.want) return; b.busy = 1; const a = 0.6 + i * 1.5; b.to.set(s.at.x + Math.cos(a) * 1.9, 0, s.at.z + Math.sin(a) * 1.9); });
  }
  private readonly v = new THREE.Vector3(); private started = false; private stopClock = 0;
  private readonly frame = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.time += dt;
    this.stopClock += dt; if (this.stopClock > this.stopFor && this.stopAt < this.stops.length - 1) { this.stopClock = 0; this.stopAt++; this.go(); } if (this.stopAt === 0 && this.stopClock > this.stopFor) this.stopClock = this.stopFor;
    const year = (this.day / 365.25) % 1, winter = Math.max(0, Math.cos((year - 0.04) * 2 * Math.PI)), fall = Math.max(0, 1 - Math.abs(year - 0.82) * 7), k = 1 - Math.exp(-dt * 2.5);
    this.grass.color.lerp(new THREE.Color(0x7ba05a).lerp(new THREE.Color(0xa98f4e), fall * 0.7).lerp(new THREE.Color(0xdfe7e6), winter * 0.66), k); for (const m of this.leaves) m.color.lerp(new THREE.Color(1.6, 1.7, 1.25).lerp(new THREE.Color(2.6, 1.15, 0.4), fall).lerp(new THREE.Color(0xd4dde0), winter * 0.75), k);
    this.mood += (this.moodTo - this.mood) * (1 - Math.exp(-dt * 0.9)); const glow = Math.min(1, Math.max(0, (this.mood - 1.6) / 2.6)); (this.scene.background as THREE.Color).lerp(new THREE.Color(0x7f8d96).lerp(new THREE.Color(0xc6dde2), glow), k); (this.scene.fog as THREE.Fog).color.copy(this.scene.background as THREE.Color); this.sun.intensity = 0.7 + 1.8 * glow; this.sky.intensity = 1.05 + 0.5 * glow; this.sea.color.lerp(new THREE.Color(0x3b5f76).lerp(new THREE.Color(0x4a94bd), glow), k);
    for (const b of this.built.values()) { b.now += (b.want - b.now) * (1 - Math.exp(-dt * (b.want ? 5 : 4))); const e = ease(b.now); b.mesh.visible = b.now > 0.02; b.mesh.scale.set(0.6 + 0.4 * e, Math.max(0.001, e), 0.6 + 0.4 * e); if (b.sort === 'cabin') b.mesh.scale.multiplyScalar(1.12); }
    this.regrow(dt); this.crowd.begin(); const speedUp = Math.max(1, 4 / Math.max(0.15, this.pace));
    for (const b of this.bodies.values()) {
      b.shown += (b.want - b.shown) * (1 - Math.exp(-dt * 3)); this.v.subVectors(b.to, b.at); this.v.y = 0; const d = this.v.length(), pace = Math.min(60, Math.max(5.5, (d / Math.max(0.2, this.stopFor)) * 1.6)) * (d > 0.05 ? 1 : 0), step = Math.min(d, pace * dt); const walking = d > 0.12;
      if (walking) { b.at.addScaledVector(this.v.normalize(), step); const want = Math.atan2(this.v.x, this.v.z); b.yaw += Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)) * (1 - Math.exp(-dt * 10)); } else if (!b.busy && b.name !== this.film.name) { const c = this.isles.get(this.city)!, want = Math.atan2(c.x - b.at.x, c.z - b.at.z); b.yaw += Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)) * dt * 2; }
      b.wave = Math.max(0, b.wave - dt); if (b.shown < 0.06) { if (b.cat) b.cat.visible = false; continue; }
      if (b.cat) { b.cat.visible = true; b.cat.position.copy(b.at); b.cat.rotation.y = b.yaw + Math.PI; continue; }
      this.crowd.pose({ x: b.at.x, y: 0, z: b.at.z, yaw: b.yaw, activity: walking ? 'walk' : 'stand', speed: walking ? Math.min(1.5, 0.8 * Math.min(1.6, speedUp)) : 0, time: this.time, phase0: hashUnit(b.name) * 6, talk: b.busy && !walking ? 1 : 0, wave: b.wave > 0 && !walking ? 1 : 0, echo: Math.min(1, b.shown * 1.1) }, b.look);
    }
    this.crowd.end(); const me = this.bodies.get(this.film.name)!; this.ring.position.set(me.at.x, 0.06, me.at.z);
    this.slide.lerp(this.slideTo, 1 - Math.exp(-dt * 3)); const h = this.host.clientHeight, wide = this.camera.aspect, far = (wide < 0.8 ? 225 : 148) * this.zoom; this.look.lerp(this.goal, 1 - Math.exp(-dt * 1.6)); if (!this.still && !this.drag) this.angle += dt * 0.018;
    this.camera.position.set(this.look.x + Math.sin(this.angle) * Math.cos(this.tilt) * far, Math.sin(this.tilt) * far, this.look.z + Math.cos(this.angle) * Math.cos(this.tilt) * far); this.camera.lookAt(this.look.x, 1.5, this.look.z); this.camera.updateMatrixWorld(); this.camera.setViewOffset(this.host.clientWidth, h, -this.slide.x, -this.slide.y, this.host.clientWidth, h);
    this.sun.target.position.copy(this.look); this.sun.position.set(this.look.x + 40, 70, this.look.z + 26); this.renderer.render(this.scene, this.camera); this.paintLabels(); if (!this.started) { this.started = true; this.onFirst?.(); }
    this.raf = requestAnimationFrame(this.frame);
  };
  private readonly slide = new THREE.Vector2(); private readonly slideTo = new THREE.Vector2();
  /** How far the panels push the island off the middle, in pixels. */
  shift(x: number, y: number, now = false) { this.slideTo.set(x, y); if (now) this.slide.copy(this.slideTo); }
  private paintLabels() {
    const w = this.host.clientWidth, h = this.host.clientHeight, used: [number, number, number][] = [];
    const place = (el: HTMLElement, p: THREE.Vector3, up: number, on: boolean) => { if (!on) { el.style.opacity = '0'; return; } this.v.copy(p); this.v.y += up; this.v.project(this.camera); const x = Math.round((this.v.x + 1) * 0.5 * w), y = Math.round((1 - this.v.y) * 0.5 * h), half = 4 + (el.textContent!.length * 7) / 2; const free = this.v.z < 1 && x > 0 && x < w && y > 0 && y < h && !used.some(([a, b, c]) => Math.abs(a - x) < c + half && Math.abs(b - y) < 17); el.style.opacity = free ? '1' : '0'; if (free) { used.push([x, y, half]); el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; } };
    const me = this.bodies.get(this.film.name)!; place(me.label, me.at, 5.4, true); const all = [...this.bodies.values()].filter((b) => b !== me);
    for (const b of all.filter((x) => x.busy || x.wave > 0)) place(b.label, b.at, b.role === 'bebek' ? 3 : 5.2, b.shown > 0.3);
    for (const b of this.built.values()) if (b.label) place(b.label, b.at, { is: 9.6, hastane: 7.2, ev: 6, sahne: 5.4, kafe: 4.4, salon: 4.8 }[b.kind] ?? 2.2, b.now > 0.5 && b.want > 0);
    for (const t of this.tags) place(t.el, t.at, 0, true); for (const b of all.filter((x) => !x.busy && !(x.wave > 0))) place(b.label, b.at, b.role === 'kedi' ? 2.4 : b.role === 'bebek' ? 3 : 5.2, b.shown > 0.5);
  }
  dispose() { cancelAnimationFrame(this.raf); for (const f of this.off) f(); this.crowd.dispose(); this.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); } }); this.renderer.dispose(); this.renderer.domElement.remove(); this.labels.remove(); }
}

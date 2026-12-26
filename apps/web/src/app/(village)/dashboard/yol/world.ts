/**
 * The crossroads, walked (C143). A small island in the middle where nobody has chosen yet, a road out of it to each of
 * four others, and eighty of the lives the page just lived: all of them the one who asks, a year at a time. Whoever loses
 * their work is back at the crossroads. Somebody beside them, a child in front of them, are theirs that year.
 */
import * as THREE from 'three';
import { Crowd, lookFor, hashUnit, type Look } from '@/game/world/crowd';
import { Mesher } from '@/game/world/villageGeometry';
import { SCATTER_GEOMETRY } from '@/game/world/scatterGeometry';
import type { Lives } from '../crossroads';
import { build, rgb } from '../life/world';

export const SHOWN = 80;
/** In the order of `PLACES`: a job, a master's, a doctorate, their own thing, and out of work at the crossroads. */
const FAR = 45, R = 17, MID = 13.5, WAY = 2.6, AT = [[1, -1], [-1, 1], [-1, -1], [1, 1], [0, 0]].map(([x, z]) => new THREE.Vector3(x * FAR * 0.74, 0, z * FAR * 0.62));
const STONE = rgb(0xb9b0a2), PALE = rgb(0xe9e2d2), BRICK = rgb(0xa8553c), SLATE = rgb(0x59646c), GLASS = rgb(0x5f8ea0), WOOD = rgb(0x7a5a3a), DARK = rgb(0x3a2c22), SAND = rgb(0xdcc59a), WET = rgb(0xb99d70), PATH = rgb(0xcbb58c);

function campus() {
  const m = new Mesher(); for (let i = 0; i < 3; i++) m.box(0, 0.15 + i * 0.3, 4.4 - i * 0.5, 9.4 - i * 0.5, 0.3, 1.2, STONE);
  m.box(0, 3.4, 0, 9, 5, 6, PALE); for (let i = 0; i < 6; i++) m.box(-3.75 + i * 1.5, 2.9, 3.5, 0.5, 4, 0.5, PALE); m.box(0, 5.1, 3.4, 9.2, 0.5, 1.2, STONE);
  m.tri([-4.8, 5.4, 3.9], [4.8, 5.4, 3.9], [0, 7.6, 3.9], PALE); m.quad([-4.9, 5.3, 4], [0, 7.7, 4], [0, 7.7, -3.2], [-4.9, 5.3, -3.2], SLATE); m.quad([0, 7.7, 4], [4.9, 5.3, 4], [4.9, 5.3, -3.2], [0, 7.7, -3.2], SLATE); m.tri([4.8, 5.4, -3.1], [-4.8, 5.4, -3.1], [0, 7.6, -3.1], PALE);
  m.box(0, 2.2, 3.04, 1.5, 3, 0.1, DARK); return m.geometry();
}
function lab() { const m = new Mesher(); m.box(0, 2, 0, 6.4, 4, 4, BRICK); m.box(0, 4.15, 0, 6.8, 0.3, 4.4, STONE); for (const y of [1.2, 3]) for (let i = 0; i < 4; i++) m.box(-2.3 + i * 1.53, y, 2.03, 1.05, 1, 0.08, GLASS); m.box(2.2, 5.2, -0.8, 0.5, 2.1, 0.5, STONE); m.box(1.3, 4.8, -0.8, 0.5, 1.4, 0.5, STONE); return m.geometry(); }
function hall() { const m = new Mesher(); m.box(0, 1.9, 0, 8, 3.8, 5, BRICK); m.quad([-4.3, 3.7, 2.8], [4.3, 3.7, 2.8], [4.3, 5.6, -2.8], [-4.3, 5.6, -2.8], SLATE); m.tri([4.02, 3.7, 2.6], [4.02, 3.7, -2.5], [4.02, 5.5, -2.5], BRICK); m.tri([-4.02, 3.7, -2.5], [-4.02, 3.7, 2.6], [-4.02, 5.5, -2.5], BRICK); m.box(0, 1.7, 2.53, 6.4, 2.2, 0.08, GLASS); for (let i = 0; i < 4; i++) m.box(-3.2 + i * 2.13, 1.7, 2.6, 0.18, 2.4, 0.12, PALE); return m.geometry(); }
function sign() { const m = new Mesher(); m.box(0, 2.6, 0, 0.34, 5.2, 0.34, WOOD); [[1, -1], [-1, 1], [-1, -1], [1, 1]].forEach(([x, z], i) => { const y = 4.7 - i * 0.55; for (let k = 0; k < 6; k++) m.box(x * (0.35 + k * 0.3), y, z * (0.3 + k * 0.25), 0.5, 0.42, 0.5, PALE); }); m.box(0, 0.12, 0, 2.4, 0.24, 2.4, STONE); return m.geometry(); }
const STANDS: [number, () => THREE.BufferGeometry, number, number, number][] = [ // which island, what, x, z, scale
  [2, campus, -3, -6, 1], [2, lab, 8, 2.5, 0.85], [1, hall, 2, -8, 1], [1, () => build('oda', 'okul'), -10, 2, 1.3],
  [0, () => build('is', 'a'), -7, -7, 1.05], [0, () => build('is', 'b'), 1, -10, 1.35], [0, () => build('is', 'c'), 8.5, -5.5, 0.9],
  [3, () => build('oda', 'atolye'), -9, -4.5, 1.6], [3, () => build('kafe', 'dukkan'), 0, -9.5, 0.95], [3, () => build('ev', 'garaj'), 9, -4, 0.8], [4, sign, 0, 0, 1],
];

type Body = { at: THREE.Vector3; way: THREE.Vector3[]; yaw: number; place: number; pair: number; kids: number; look: Look; mate: Look; child: Look; step: number; turn: number };
export class RoadsWorld {
  private who = 'Sen'; private back = 1; private backTo = 1;
  private readonly scene = new THREE.Scene(); private readonly camera = new THREE.PerspectiveCamera(24, 1, 1, 900); private readonly renderer: THREE.WebGLRenderer; private readonly crowd: Crowd; private readonly mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private readonly spots: THREE.Vector3[][]; private bodies: Body[] = []; private lives: Lives | null = null; private h = 0; private pace = 1.6; private chosen = -1; private readonly ring: THREE.Mesh; private readonly labels: HTMLDivElement; private readonly tags: HTMLDivElement[] = []; private readonly mine: HTMLDivElement;
  private angle = 0; private tilt = 0.74; private zoom = 1; private time = 0; private last = performance.now(); private raf = 0; private drag: { x: number; y: number; far: number } | null = null; private readonly off: (() => void)[] = []; private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches; private started = false;
  private readonly slide = new THREE.Vector2(); private readonly slideTo = new THREE.Vector2(); private readonly v = new THREE.Vector3(); private rest: Look[] = [];
  onPick?: (i: number) => void; onFirst?: () => void;

  constructor(private readonly host: HTMLElement, names: string[]) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); this.renderer.setPixelRatio(Math.min(2, devicePixelRatio)); this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; host.append(this.renderer.domElement);
    this.labels = document.createElement('div'); this.labels.className = 'lifeLabels'; host.append(this.labels); this.scene.background = new THREE.Color(0xc2d9df); this.scene.fog = new THREE.Fog(0xc2d9df, 230, 520);
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.3); sun.position.set(50, 80, 34); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 10, far: 220 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.07; this.scene.add(sun, new THREE.HemisphereLight(0xe8f1f5, 0x8a7a60, 1.5));
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshLambertMaterial({ color: 0x4590b8 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -0.9; sea.receiveShadow = true; this.scene.add(sea);
    this.land(); for (const [i, make, x, z, k] of STANDS) { const b = new THREE.Mesh(make(), this.mat); b.position.set(AT[i].x + x, 0, AT[i].z + z); b.scale.setScalar(k); if (i < 4) b.rotation.y = Math.atan2(-x * 0.5, 9 - z) * 0.6; b.castShadow = b.receiveShadow = true; this.scene.add(b); }
    this.spots = AT.map((c, i) => this.places(c, i)); this.woods(); this.crowd = new Crowd(SHOWN * 3, 2.5); this.scene.add(this.crowd.group);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.35, 40), new THREE.MeshBasicMaterial({ color: 0x111111 })); this.ring.rotation.x = -Math.PI / 2; this.ring.visible = false; this.scene.add(this.ring);
    names.forEach((n) => { const t = document.createElement('div'); t.className = 'roadTag'; t.dataset.name = n; t.textContent = n; this.labels.append(t); this.tags.push(t); }); this.mine = document.createElement('div'); this.mine.className = 'personTag me'; this.labels.append(this.mine);
    const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }, ro = new ResizeObserver(size); ro.observe(host); size(); this.off.push(() => ro.disconnect());
    const on = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => this.renderer.domElement.addEventListener(k, f, o);
    on('pointerdown', (e) => { this.drag = { x: e.clientX, y: e.clientY, far: 0 }; (e.target as HTMLElement).setPointerCapture(e.pointerId); });
    on('pointermove', (e) => { if (!this.drag) return; const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y; this.drag = { x: e.clientX, y: e.clientY, far: this.drag.far + Math.abs(dx) + Math.abs(dy) }; this.angle -= dx * 0.005; this.tilt = Math.min(1.3, Math.max(0.3, this.tilt + dy * 0.004)); });
    on('pointerup', (e) => { if (this.drag && this.drag.far < 6) this.pickAt(e.offsetX, e.offsetY); this.drag = null; }); on('pointercancel', () => (this.drag = null)); on('wheel', (e) => { e.preventDefault(); this.zoom = Math.min(2, Math.max(0.35, this.zoom * Math.exp(e.deltaY * 0.001))); }, { passive: false });
    this.raf = requestAnimationFrame(this.frame);
  }
  private land() {
    const top = new Mesher(), low = new Mesher();
    AT.forEach((c, i) => { const r = i === 4 ? MID : R, n = 40, pts = Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2, e = r * (0.96 + 0.09 * hashUnit(i + 'k' + k)); return [c.x + Math.cos(a) * e, c.z + Math.sin(a) * e] as const; });
      pts.forEach(([x, z], k) => { const [x2, z2] = pts[(k + 1) % n], out = (p: number, q: number, s: number) => [c.x + (p - c.x) * s, c.z + (q - c.z) * s] as const; for (let q = 0; q < 3; q++) { const [a, b] = [q / 3, (q + 1) / 3], v = 0.93 + 0.1 * hashUnit(i + '/' + k + '/' + q), t = [v, v, v] as const, [ax, az] = out(x, z, a), [bx, bz] = out(x2, z2, a), [cx, cz] = out(x2, z2, b), [dx, dz] = out(x, z, b); top.tri([ax, 0, az], [bx, 0, bz], [cx, 0, cz], t); top.tri([ax, 0, az], [cx, 0, cz], [dx, 0, dz], t); }
        const [e, f] = [out(x, z, 1.07), out(x2, z2, 1.07)], [g, h] = [out(x, z, 1.12), out(x2, z2, 1.12)]; low.quad([x, 0, z], [x2, 0, z2], [f[0], -0.75, f[1]], [e[0], -0.75, e[1]], SAND); low.quad([e[0], -0.75, e[1]], [f[0], -0.75, f[1]], [h[0], -1.4, h[1]], [g[0], -1.4, g[1]], WET); }); });
    for (const c of AT.slice(0, 4)) { const d = c.clone().normalize(), s = new THREE.Vector3(-d.z, 0, d.x), a = 3, b = c.length() - 3, n = 14, p = (t: number, w: number, y: number) => { const q = d.clone().multiplyScalar(a + (b - a) * t).addScaledVector(s, w); return [q.x, y, q.z] as const; };
      for (let k = 0; k < n; k++) { const [t, u] = [k / n, (k + 1) / n], v = 0.96 + 0.07 * hashUnit(c.x + 'y' + k), col = [PATH[0] * v, PATH[1] * v, PATH[2] * v] as const; low.quad(p(t, WAY, 0.06), p(u, WAY, 0.06), p(u, -WAY, 0.06), p(t, -WAY, 0.06), col); for (const w of [1, -1]) { const q = [p(t, w * WAY, 0.06), p(u, w * WAY, 0.06), p(u, w * (WAY + 0.9), -1.2), p(t, w * (WAY + 0.9), -1.2)]; if (w > 0) low.quad(q[3], q[2], q[1], q[0], SAND); else low.quad(q[0], q[1], q[2], q[3], SAND); } } }
    const g = new THREE.Mesh(top.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, color: 0x7fa35d, flatShading: true })), s = new THREE.Mesh(low.geometry(), this.mat); (s.material as THREE.Material).side = THREE.DoubleSide; g.receiveShadow = s.receiveShadow = true; this.scene.add(g, s);
  }
  private readonly solid = (i: number, x: number, z: number, room: number) => STANDS.some(([k, , bx, bz, s]) => k === i && Math.abs(x - bx) < (i === 4 ? 1.6 : 5.2 * s) + room && Math.abs(z - bz) < (i === 4 ? 1.6 : 4.2 * s) + room);
  /** Room for everybody on every island: apart from one another, off the houses, front of the island first. */
  private places(c: THREE.Vector3, i: number) {
    const r = (i === 4 ? MID : R) - 1.6, out: THREE.Vector3[] = [], tries = Array.from({ length: 2600 }, (_, k) => { const a = hashUnit(i + 'a' + k) * Math.PI * 2, d = Math.sqrt(hashUnit(k + 'd' + i)) * r; return [Math.cos(a) * d, Math.sin(a) * d]; });
    for (const gap of [2.5, 2.1, 1.7, 1.3]) for (const [x, z] of tries) { if (out.length >= SHOWN) return out; if (!this.solid(i, x, z, 0.5) && !out.some((p) => Math.hypot(p.x - c.x - x, p.z - c.z - z) < gap)) out.push(new THREE.Vector3(c.x + x, 0, c.z + z)); }
    while (out.length < SHOWN) out.push(c.clone().add(new THREE.Vector3(Math.cos(out.length) * 5, 0, 8))); return out;
  }
  private woods() {
    for (const kind of ['broadleaf', 'conifer'] as const) {
      const at: [number, number, number][] = []; AT.slice(0, 4).forEach((c, i) => { for (let k = 0; k < 13; k++) { const a = ((k + hashUnit(kind + i + k)) / 13) * Math.PI * 2, x = Math.cos(a) * (R - 1.1), z = Math.sin(a) * (R - 1.1), back = Math.atan2(-c.z, -c.x), gap = Math.abs(Math.atan2(Math.sin(a - back), Math.cos(a - back))); if (gap > 0.4 && z < 5 && !this.solid(i, x, z, 0)) at.push([c.x + x, c.z + z, 0.42 + 0.34 * hashUnit(k + kind + i)]); } });
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true }); mat.color.setRGB(1.5, 1.6, 1.2); const mesh = new THREE.InstancedMesh(SCATTER_GEOMETRY[kind](), mat, at.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), y = new THREE.Vector3(0, 1, 0);
      at.forEach(([x, z, k], i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(y, x * 7), new THREE.Vector3(k, k, k)))); mesh.castShadow = true; mesh.frustumCulled = false; this.scene.add(mesh);
    }
  }
  /** Eighty of the lives of one road, standing at the crossroads before the first year. */
  load(l: Lives, id: string) { this.who = id;
    this.lives = l; this.h = -1; const warm = new THREE.Color(0xd8703f), trades = ['teacher', 'potter', 'weaver', 'carpenter', 'trader'];
    this.bodies = Array.from({ length: SHOWN }, (_, i) => { const sex = i % 2 ? 'f' : 'm', look = { ...lookFor(`yol/${id}/${sex}`, 'trader', 27, sex), cloth: warm }, u = hashUnit('yol' + i); return { at: this.spots[4][i].clone(), way: [], yaw: u * 6.28, place: 4, pair: 0, kids: 0, look, mate: lookFor('es' + i, trades[Math.floor(u * 5)], 29, u > 0.5 ? 'f' : 'm'), child: lookFor('c' + i, 'trader', 5, u > 0.6 ? 'f' : 'm'), step: u * 5, turn: 0 }; });
  }
  /** Everybody goes to where that year finds them; `seconds` is how long the year lasts on the screen. */
  year(h: number, seconds: number, jump = false) {
    const l = this.lives; if (!l) return; this.pace = seconds; this.h = h;
    this.bodies.forEach((b, i) => {
      const c = i * l.years + Math.max(0, h), place = h < 0 ? 4 : l.place[c]; b.pair = h < 0 ? l.pair[i * l.years] : l.pair[c]; b.kids = h < 0 ? 0 : Math.min(1, l.kids[c]); const goal = this.spots[place][i];
      if (jump) { b.at.copy(goal); b.way = []; b.place = place; b.step = hashUnit('s' + i + h) * 5; return; }
      if (place === b.place) return; const door = (k: number, w: number) => { const d = AT[k].clone().normalize(), s = new THREE.Vector3(-d.z, 0, d.x), off = (hashUnit(i + 'w') - 0.5) * 2 * (WAY - 0.8); return d.multiplyScalar(w).addScaledVector(s, off); }, way: THREE.Vector3[] = [];
      if (b.place !== 4) way.push(door(b.place, AT[b.place].length() - 12), door(b.place, 8)); if (place !== 4) way.push(door(place, 8), door(place, AT[place].length() - 12)); way.push(goal.clone()); b.way = way; b.place = place;
    });
    const n = l.n, share = (k: number) => { let s = 0; for (let i = 0; i < n; i++) if (l.place[i * l.years + Math.max(0, h)] === k) s++; return s / n; };
    this.tags.forEach((t, k) => { const s = h < 0 ? -1 : share(k); t.innerHTML = ''; t.append(t.dataset.name!); if (s >= 0) { const b = document.createElement('b'); b.textContent = '%' + Math.round(s * 100); t.append(b); } t.classList.toggle('none', s >= 0 && s < 0.005); });
  }
  pick(i: number) { this.chosen = i; }
  private pickAt(x: number, y: number) { const w = this.host.clientWidth, h = this.host.clientHeight; let best = -1, near = 26; this.bodies.forEach((b, i) => { this.v.copy(b.at).setY(1.4).project(this.camera); const d = Math.hypot((this.v.x + 1) * 0.5 * w - x, (1 - this.v.y) * 0.5 * h - y); if (d < near) { near = d; best = i; } }); if (best >= 0) this.onPick?.(best); }
  /** Where the world sits beside the panels, and how far back one stands to see all of it. */
  shift(x: number, y: number, back = 1, now = false) { this.slideTo.set(x, y); this.backTo = back; if (now) { this.slide.copy(this.slideTo); this.back = back; } }
  private readonly frame = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.time += dt; this.crowd.begin();
    this.bodies.forEach((b, i) => {
      b.step -= dt; const idle = !b.way.length; if (idle && b.step < 0) { b.step = 3 + hashUnit(i + 't' + Math.round(this.time)) * 6; const g = this.spots[b.place][i], a = hashUnit(i + 'r' + Math.round(this.time)) * 6.28; b.way = [new THREE.Vector3(g.x + Math.cos(a) * 0.7, 0, g.z + Math.sin(a) * 0.7)]; b.turn = 0; }
      const goal = b.way[0]; let moving = false, fast = 1; if (goal) { this.v.subVectors(goal, b.at); this.v.y = 0; const d = this.v.length(), travel = b.way.length > 1 || d > 2.2, speed = travel ? Math.min(46, Math.max(9, 95 / Math.max(0.6, this.pace))) : 1.5; fast = travel ? 1.5 : 0.7; if (d < Math.max(0.12, speed * dt)) { b.at.copy(goal); b.way.shift(); } else { moving = true; b.at.addScaledVector(this.v.normalize(), speed * dt); const w = Math.atan2(this.v.x, this.v.z); b.yaw += Math.atan2(Math.sin(w - b.yaw), Math.cos(w - b.yaw)) * (1 - Math.exp(-dt * 10)); } }
      const u = hashUnit('p' + i), sin = Math.sin(b.yaw), cos = Math.cos(b.yaw), pose = { y: 0, yaw: b.yaw, activity: moving ? 'walk' : 'stand', speed: moving ? fast : 0, time: this.time, phase0: u * 6, talk: moving ? 0 : b.pair || u > 0.6 ? 0.8 : 0 } as const;
      this.crowd.pose({ ...pose, x: b.at.x, z: b.at.z }, b.look); if (b.pair) this.crowd.pose({ ...pose, x: b.at.x + cos * 1.15, z: b.at.z - sin * 1.15, yaw: b.yaw - (moving ? 0 : 0.5), phase0: u * 6 + 2 }, b.mate); if (b.kids) this.crowd.pose({ ...pose, x: b.at.x + cos * 0.55 + sin * 1, z: b.at.z - sin * 0.55 + cos * 1, phase0: u * 6 + 4, talk: 0 }, b.child);
    });
    this.crowd.end(); const me = this.bodies[this.chosen]; this.ring.visible = !!me; if (me) this.ring.position.set(me.at.x, 0.09, me.at.z);
    this.slide.lerp(this.slideTo, 1 - Math.exp(-dt * 3)); this.back += (this.backTo - this.back) * (1 - Math.exp(-dt * 3)); const w = this.host.clientWidth, h = this.host.clientHeight, narrow = this.camera.aspect < 0.8, far = (narrow ? 330 : Math.max(205, 330 / Math.max(1, this.camera.aspect))) * this.zoom * this.back, sway = this.still || this.drag ? 0 : Math.sin(this.time * 0.12) * 0.05, a = this.angle + sway;
    const fog = this.scene.fog as THREE.Fog; fog.near = far * 1.12; fog.far = far * 2.5; this.camera.position.set(Math.sin(a) * Math.cos(this.tilt) * far, Math.sin(this.tilt) * far, Math.cos(a) * Math.cos(this.tilt) * far); this.camera.lookAt(0, 0, 0); this.camera.setViewOffset(w, h, -this.slide.x, -this.slide.y, w, h); this.camera.updateMatrixWorld(); this.renderer.render(this.scene, this.camera);
    const put = (el: HTMLElement, p: THREE.Vector3, y: number, on: boolean) => { this.v.copy(p).setY(y).project(this.camera); el.style.opacity = on ? '1' : '0'; el.style.transform = `translate(${Math.round((this.v.x + 1) * 0.5 * w)}px, ${Math.round((1 - this.v.y) * 0.5 * h)}px) translate(-50%, -50%)`; };
    this.tags.forEach((t, k) => put(t, this.v.copy(AT[k]).add(new THREE.Vector3(0, 0, (k === 4 ? MID : R) + 2.6)).clone(), 0, !t.classList.contains('none') || k < 4)); if (me) { put(this.mine, me.at, 4.6, true); this.mine.textContent = this.who; } else this.mine.style.opacity = '0';
    if (!this.started) { this.started = true; this.onFirst?.(); } this.raf = requestAnimationFrame(this.frame);
  };
  dispose() { cancelAnimationFrame(this.raf); for (const f of this.off) f(); this.crowd.dispose(); this.scene.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); this.renderer.dispose(); this.renderer.domElement.remove(); this.labels.remove(); }
}

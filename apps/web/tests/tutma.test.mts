/** Taking hold of a dot of the map (C184): it has to move as things do. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Sway } from '../src/app/(village)/dashboard/sway.ts';

const line = (n: number, gap = 90) => ({ dots: Array.from({ length: n }, (_, i) => ({ id: 'n' + i, x: 100 + i * gap, y: 200 })), links: Array.from({ length: n - 1 }, (_, i) => ['n' + i, 'n' + (i + 1)] as const) });
const made = (n: number, gap?: number) => { const s = new Sway(), { dots, links } = line(n, gap); s.set(dots, links); return { s, dots, links }; };
const live = (s: Sway, seconds: number, hz = 60, each?: (t: number) => void) => { for (let i = 0; i < Math.round(seconds * hz); i++) { each?.(i / hz); s.step(1 / hz); } };
const far = (s: Sway, dots: { id: string; x: number; y: number }[], i: number) => Math.hypot(s.at('n' + i)!.x - dots[i].x, s.at('n' + i)!.y - dots[i].y);

test('nobody touches it, and nothing moves: where the map was laid out is where it rests', () => {
  const { s, dots } = made(6);
  assert.equal(s.moving, false); live(s, 1); assert.deepEqual(dots.map((d) => s.at(d.id)), dots.map(({ x, y }) => ({ x, y })));
});

test('the one in the hand goes where the hand goes; its neighbour comes along, the next one less, and all of them come home', () => {
  const { s, dots } = made(6);
  s.hold('n0'); live(s, 1.2, 60, (t) => s.pull(100, 200 - Math.min(1, t / 0.5) * 220));
  assert.ok(far(s, dots, 0) > 219 && far(s, dots, 0) < 221); const [a, b, c] = [1, 2, 3].map((i) => far(s, dots, i)); assert.ok(a > 60 && a > b && b > c && c > 0.5, [a, b, c].join());
  s.drop(); let t = 0; while (s.step(1 / 60) && t < 12) t += 1 / 60; assert.ok(t > 0.6 && t < 6, 'it takes a while and it ends: ' + t);
  assert.deepEqual(dots.map((d) => s.at(d.id)), dots.map(({ x, y }) => ({ x, y })));
});

test('let go while moving, it goes on; let go at rest, it does not', () => {
  const go = (still: boolean) => { const { s } = made(3); s.hold('n2'); live(s, 0.25, 60, (t) => s.pull(280 + t * 800, 200)); if (still) live(s, 0.6); const x = s.at('n2')!.x; s.drop(); let most = x; live(s, 0.5, 60, () => (most = Math.max(most, s.at('n2')!.x))); return most - x; };
  assert.ok(go(false) > 12, String(go(false))); assert.ok(go(true) < 1.5, String(go(true)));
});

test('what one does to another the other does back, and the heavy one moves less', () => {
  // The first step from rest, before air and ground have any say: weights times speeds add up to nothing.
  const s = new Sway(), leaves = Array.from({ length: 8 }, (_, i) => ({ id: 'l' + i, x: 300 + 100 * Math.cos((i * Math.PI) / 4), y: 300 + 100 * Math.sin((i * Math.PI) / 4) })), dots = [{ id: 'hub', x: 300, y: 300 }, ...leaves];
  s.set(dots, leaves.map((l) => ['hub', l.id] as const)); s.set(dots.map((d) => (d.id === 'l0' ? { ...d, x: d.x + 60 } : d)), leaves.map((l) => ['hub', l.id] as const), true);
  s.step(1 / 120); const h = s.at('hub')!.x - 300, l = s.at('l0')!.x - 400, ground = 7 * 60 * (1 / 120) ** 2 * Math.exp(-4.6 / 120);
  assert.ok(h < 0 && l > 0, 'they part'); assert.ok(Math.abs(h * 3 + (l - ground) * 1.25) < 1e-6, String(h * 3 + (l - ground) * 1.25)); assert.ok(l > 2 * -h);
});

test('two that come too near push each other away', () => {
  const s = new Sway(), dots = [{ id: 'n0', x: 100, y: 100 }, { id: 'n1', x: 300, y: 100 }]; s.set(dots, []);
  s.hold('n0'); live(s, 1, 60, (t) => s.pull(100 + Math.min(1, t) * 190, 100)); assert.ok(s.at('n1')!.x > 318, String(s.at('n1')!.x)); assert.ok(s.at('n1')!.x - s.at('n0')!.x > 20);
});

test('it is the same on a slow screen and a fast one, and never flies apart', () => {
  const at = (hz: number) => { const { s } = made(5); s.hold('n1'); live(s, 0.5, hz, (t) => s.pull(190 + 300 * t, 200 + 200 * t)); s.drop(); live(s, 0.5, hz); return s.at('n3')!; };
  const [a, b] = [at(30), at(120)]; assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 9, JSON.stringify([a, b]));
  const { s } = made(40, 30); s.hold('n20'); live(s, 3, 60, (t) => s.pull(700 + 900 * Math.sin(t * 40), 200 + 900 * Math.cos(t * 33))); s.drop(); live(s, 1); for (let i = 0; i < 40; i++) { const p = s.at('n' + i)!; assert.ok(Number.isFinite(p.x + p.y) && Math.abs(p.x) < 6000 && Math.abs(p.y) < 6000); }
});

test('somebody new on the map while one is in the hand: it stays in the hand, and the others walk to their new places', () => {
  const { s, dots, links } = made(4); s.hold('n0'); s.pull(100, 60); live(s, 0.3);
  s.set([{ id: 'yeni', x: 500, y: 300 }, ...dots.map((d) => ({ ...d, y: d.y + 40 }))], [...links, ['yeni', 'n3']], true);
  assert.ok(Math.abs(s.at('n0')!.y - 60) < 1); s.pull(100, 50); live(s, 0.1); assert.ok(Math.abs(s.at('n0')!.y - 50) < 1); s.drop(); live(s, 8); assert.deepEqual(s.at('n3'), { x: 370, y: 240 }); assert.equal(s.moving, false);
  // Another window is another map: nobody glides across it.
  s.set(dots, links); assert.equal(s.moving, false); assert.deepEqual(s.at('n3'), { x: 370, y: 200 });
});

test('a map of two hundred and forty is moved in a small part of a frame', () => {
  const n = 240, s = new Sway(), dots = Array.from({ length: n }, (_, i) => ({ id: 'n' + i, x: (i % 20) * 50, y: Math.floor(i / 20) * 60 })); s.set(dots, dots.slice(1).map((d, i) => [d.id, 'n' + Math.floor(i / 3)] as const)); s.hold('n0'); s.pull(300, 300);
  live(s, 1); const t = performance.now(); live(s, 2); const ms = (performance.now() - t) / 120; assert.ok(ms < 4, ms.toFixed(2) + ' ms');
});

test('however they were tangled, all of them get home, and soon', () => {
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 24; k++) {
    const n = 20 + Math.floor(r() * 90), dots = Array.from({ length: n }, (_, i) => ({ id: 'n' + i, x: i ? 90 + r() * 620 : 400, y: i ? 90 + r() * 620 : 400 })), links = dots.slice(1).flatMap((d, i): [string, string][] => [[d.id, r() < 0.4 ? 'n0' : 'n' + Math.floor(r() * (i + 1))], ...(r() < 0.6 ? [[d.id, 'n' + Math.floor(r() * n)] as [string, string]] : [])]), s = new Sway(); s.set(dots, links);
    const id = 'n' + Math.floor(r() * n), o = s.at(id)!; s.hold(id); live(s, 0.8, 60, (t) => s.pull(o.x + Math.min(1, t / 0.35) * 300 * Math.cos(k), o.y + Math.min(1, t / 0.35) * 300 * Math.sin(k))); s.drop();
    let t = 0; while (s.step(1 / 60) && t < 6) t += 1 / 60; assert.ok(t < 4.5, k + ': ' + t.toFixed(1)); for (const d of dots) assert.deepEqual(s.at(d.id), { x: d.x, y: d.y });
  }
});

test('for whoever asked for less movement it comes back without swinging', () => {
  const { s } = made(2); s.calm = true; s.hold('n1'); live(s, 0.4, 60, (t) => s.pull(190 + 400 * t, 200)); s.drop(); let least = Infinity; for (let i = 0; i < 1200 && s.step(1 / 60); i++) least = Math.min(least, s.at('n1')!.x); assert.ok(least > 182, String(least)); assert.equal(s.moving, false);
});

/** A small flat place and somebody in it, for testing the loop: not the village, and nobody. */
import { gauss, kindNo, rng } from "./kinds.js";
import { Senser } from "./sense.js";
import { DT, PACKED, SOURCE, newTick, pack, unpack } from "./tick.js";

const THINGS = [["well", 0, 0], ["bench", 6, 3], ["house", -14, 8], ["villager", 10, -6], ["boulder", -5, -9], ["villager", -20, -15], ["dock", 25, 20]] as const;

/** Ticks of someone who walks between things at their own pace, stops for their own time and looks at their own kind of thing. */
export function* somebody(seed: number, ticks: number, day = 0, source: number = SOURCE.person): Generator<Float32Array> {
  const me = rng(seed), r = rng(seed * 7919 + day * 104729 + 13), s = new Senser(), b = s.body;
  const pace = 1.2 + me() * 0.9, runs = me() * 0.4, rest = 1 + me() * 9, drift = (me() - 0.5) * 0.5, love = THINGS.map(() => Math.exp(gauss(me) * 1.5)), eye = me();
  const d = new DataView(new ArrayBuffer(PACKED)), raw = newTick(), out = newTick();
  let goal = 0, wait = 0, speed = 0, run = false;
  b.source = source;
  for (let i = 0; i < ticks; i++) {
    const [, gx, gy] = THINGS[goal], dx = gx - b.x, dy = gy - b.y, far = Math.hypot(dx, dy);
    b.touched = false;
    if (wait > 0) {
      wait -= DT;
      speed = 0;
      if (r() < 0.05 * eye) (b.camHeading += gauss(r) * 0.5), (b.touched = true);
      if (wait <= 0) {
        let u = r() * love.reduce((x, y, k) => x + (k === goal ? 0 : y), 0);
        goal = love.findIndex((v, k) => k !== goal && (u -= v) <= 0);
        if (goal < 0) goal = 0;
        run = r() < runs;
      }
    } else if (far < 2) wait = rest * -Math.log(1 - r()) + 0.5;
    else {
      const want = Math.atan2(dy, dx) + drift * Math.min(1, far / 8), turn = Math.atan2(Math.sin(want - b.heading), Math.cos(want - b.heading));
      b.heading += Math.max(-0.6, Math.min(0.6, turn)) + gauss(r) * 0.02;
      b.camHeading += Math.atan2(Math.sin(b.heading - b.camHeading), Math.cos(b.heading - b.camHeading)) * 0.1;
      speed = run ? 4.2 : pace;
      b.touched = true;
    }
    b.x += Math.cos(b.heading) * speed * DT;
    b.y += Math.sin(b.heading) * speed * DT;
    b.speed = speed;
    b.run = run && speed > 0;
    b.state = speed === 0 ? 0 : run ? 2 : 1;
    b.inX = speed ? Math.cos(b.heading) : 0;
    b.inY = speed ? Math.sin(b.heading) : 0;
    s.begin();
    let near = 3, at = -1;
    THINGS.forEach(([, x, y], k) => { const q = Math.hypot(x - b.x, y - b.y); if (q < near) (near = q), (at = k); });
    THINGS.forEach(([kind, x, y], k) => s.see(kind + k, kindNo(kind), x, y, kind === "villager" ? 1 : NaN, 0, 1, k === at ? 3 : 0));
    if (at >= 0 && speed === 0 && r() < 0.01 * love[at]) s.begun(THINGS[at][0] + at, kindNo(THINGS[at][0]), r() < 0.5 ? 0 : 1);
    s.end(raw);
    pack(raw, d);
    unpack(d, 0, out);
    yield out.slice();
    b.t += DT;
  }
}

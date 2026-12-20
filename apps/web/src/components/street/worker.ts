/// <reference lib="webworker" />
/**
 * A village on a page: the world's own rules, with nothing drawn (`@echo/sim`), somebody in it, and the network that
 * learns them (`@echo/brain`), ten times a second. It is what runs in the 3D world, seen from above.
 *
 * Nothing that happens here is kept or sent: when the page goes, so does the point.
 */
import { Live, Net, SOURCE, TICK, Ways, fnv, gauss, pack, rng, shadow, somewhere, unpack, PACKED, type Skill, type SkillWeights, type Weights } from '@echo/brain';
import { Lived, invent, openVillage, type Body, type Village, type Walker } from '@echo/sim';
import { chartOf } from './chart';
import type { FromStreet, Shade, ToStreet, Who } from './say';

const CELL = '84dcee5ffffffff';
const DAY = 12480;
/** Somebody invented whom the network was not trained on: every fifth is kept apart (`scripts/walk.ts`). This one stays in the village and is on their feet in the morning. */
const SOMEBODY = 165;
const TEN = 10;
/** A day of the world is twelve minutes: this many seconds to its hour. */
const HOUR_S = 30;

const say = (m: FromStreet, give: Transferable[] = []) => self.postMessage(m, give);

let v: Village, b: Body, net: Net, live: Live, walker: Walker | null = null, lived: Lived | null = null, skill: SkillWeights | null = null;
let who: Who = 'other', rest = false, ticks = 0, last = 0, seconds = 0, picture = false;
let shade: ((c: ArrayLike<number>) => [number, number]) | null = null;
const row = new Float32Array(TICK), packed = new DataView(new ArrayBuffer(PACKED));
/** Where the body was in the last second, for guesses that come due. */
const was: { x: number; y: number; heading: number }[] = [];
let trail: number[] = [];

async function open(m: Extract<ToStreet, { kind: 'open' }>): Promise<void> {
  const get = async (url: string) => {
    const r = await fetch(new URL(url, self.location.origin));
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return r.json();
  };
  const [weights, learnt] = await Promise.all([m.weights ?? (get(m.url) as Promise<Weights>), m.skill ? (get(m.skill) as Promise<SkillWeights>).catch(() => null) : null]);
  net = new Net(weights);
  skill = learnt;
  // so that it is morning when the first minutes have been caught up with
  v = openVillage({ cell: CELL, day: DAY, hour: 8.5 - m.head / HOUR_S, seed: 'street', weather: 'clear' });
  b = v.body({ ref: 'body:me', seed: 'street', ...v.somewhere('street', 22) });
  walker = invent(SOMEBODY).in(b, 'street');
  live = new Live({ weights: net, rand: rng(fnv('street')) });
  const ways = Ways.of(net);
  shade = ways && shadow(ways);
  say({ kind: 'chart', chart: chartOf(v), net: { version: net.version, from: net.from, size: net.size } });
  report(true);

  // their first minutes, as fast as they go, a little at a time so that the page can show it
  let left = m.head * TEN;
  const run = () => {
    if (who !== 'other') left = 0;
    const until = performance.now() + 12;
    while (left > 0 && performance.now() < until) left--, tick(false);
    if (left > 0) {
      frame(true);
      if (ticks % 5 === 0 || left % 100 < 20) report();
      setTimeout(run, 14);
    } else beat();
  };
  run();
}

/** A tenth of a second. */
function tick(tell = true): void {
  v.tick();
  if (lived) lived.tick(), row.set(lived.row);
  else b.sense(row);
  // through the same bytes a record is kept in, so that what is learned here is what would be learned from the record
  pack(row, packed);
  unpack(packed, 0, row);
  live.step(row);
  walker?.tick(row);
  ticks++;
  was.push({ x: b.x, y: b.y, heading: b.heading });
  if (was.length > TEN + 1) was.shift();
  trail.push(b.x, b.y);
  if (who !== 'echo') seconds += 0.1;
  if (tell && ticks % TEN === 0 && who !== 'echo' && was.length > TEN) {
    const due = live.report().due, from = was[0];
    if (due) say({ kind: 'guess', ...from, p: due.me, to: [b.x, b.y] });
  }
}

function frame(fast = false): void {
  const people = Float32Array.from(v.villagers.filter((p) => p.out && !p.atSea).flatMap((p) => [p.x, p.y, p.heading]));
  const beasts = Float32Array.from(v.beasts.filter((p) => p.out).flatMap((p) => [p.x, p.y, p.heading]));
  const t = Float32Array.from(trail);
  trail = [];
  say({ kind: 'frame', frame: { who, seconds, x: b.x, y: b.y, heading: b.heading, gaze: b.view, seated: b.seated, trail: t, people, beasts, fast } }, [t.buffer, people.buffer, beasts.buffer]);
}

/** How it stands, twice a second; with the network's picture while somebody can see it. */
function report(first = false): void {
  const place = live.point.place;
  let s: Shade | null = null;
  if (place && shade) {
    s = { at: shade(place.c), others: null };
    if (first) {
      const r = rng(fnv('others')), ways = Ways.of(net)!;
      s.others = Float32Array.from(Array.from({ length: 240 }, () => shade!(somewhere(ways, () => gauss(r)))).flat());
    }
  }
  say({ kind: 'report', report: live.report(picture), shade: s });
}

function beat(): void {
  last = performance.now();
  setInterval(() => {
    if (rest) return void (last = performance.now());
    // a page that was asleep does not make up for it
    let n = Math.min(3, Math.floor((performance.now() - last) / 100));
    if (n <= 0) return;
    last = Math.max(last + n * 100, performance.now() - 200);
    while (n--) tick();
    frame();
    if (ticks % 5 === 0) report();
    if (ticks % 300 === 0) live.settle();
  }, 25);
}

function become(next: Who): void {
  if (next === who) return;
  const before = who;
  who = next;
  b.stop();
  b.want({ x: 0, y: 0 });
  b.turn(0, 0);
  walker = null;
  if (next === 'echo') {
    const { point } = live;
    const mind = { net, skill: skill ? live.player.skill as Skill | null : null, rand: rng(fnv(`echo/${ticks}`)), lean: (z: Float32Array) => (point.ask(z), point.lean()) };
    lived = new Lived(b, mind);
    return;
  }
  lived = null;
  b.source = SOURCE.person;
  if (before === 'other') {
    // somebody new: a point in the middle again, and whoever was here first to be compared with
    live = new Live({ weights: net, rand: rng(fnv('you')), skill, other: live.point.save(net.version) });
    seconds = 0;
    was.length = 0;
  }
}

self.onmessage = ({ data: m }: MessageEvent<ToStreet>) => {
  if (m.kind === 'open') open(m).catch((e) => say({ kind: 'failed', why: String(e).slice(0, 200) }));
  else if (m.kind === 'picture') picture = m.on;
  else if (m.kind === 'rest') rest = m.on;
  else if (!live) return;
  else if (m.kind === 'want' && who === 'you') b.want({ x: m.x, y: m.y, run: m.run });
  else if (m.kind === 'look' && who === 'you') b.look(m.heading);
  else if (m.kind === 'who') become(m.who);
};

/**
 * A body its echo plays as it has learned its person (DECISIONS C119), with the clock and the dice in hand: no server,
 * no connection, invented people.
 *
 *   1. A COPY IS A COPY, OR IT IS NOT USED — the one handed in leans as the point did; one that is too large, not the one
 *      vouched for, for another network, or not a copy of a point in every part is refused, and why is said.
 *   2. IT GOES WHERE A BODY CAN, AS THEY WOULD — ten minutes of two people's echoes: every place it is seen at is floor,
 *      with nothing built or grown in it, at no more than a run. Thrown with the same dice, one point's body goes the same way
 *      again and another's goes another way; and a point that leans to standing makes a body that stands more.
 *   3. WHAT IT MAY NOT DO NEVER HAPPENS — with no yes for a kind of moment it does nothing at it, and it never begins an
 *      act that leaves a mark, is done to somebody or is at somebody's thing; with one, it does what the brief says.
 *   4. IT CANNOT TELL — ten minutes watched and not watched are byte for byte the same.
 *   5. SPOKEN TO — it notices, stops, turns, answers when its person would and stays a moment; where it may not answer it
 *      looks up all the same, says nothing and goes on; where it sits it answers from there; it is the same body on the wire.
 *   6. LEFT WHERE THERE IS NO FLOOR — it walks out by the door; where there is none near it is not played.
 *   7. WHAT IT COSTS — one body and eight, milliseconds of work a second.
 *   8. WHAT IT DID IS TOLD — where it went, whom it was with, what it did and what it left, each with the moment it was chosen at:
 *      said of any of them, "not me" moves the point away from that, and nothing in it is a score.
 *
 * Run:  npm run test:played -w @echo/realtime   (cwd=apps/realtime so tsx honours the decorators)
 */
import "./env.js";
import { strict as assert } from "node:assert";
import { ACTS, AT, CHI, Copy, KINDS, Live, THINGS, describe, guess, half, newGuess, newSight, readMoment, rng, whole, type Compiled } from "@echo/brain";
import { FREE, flip } from "@echo/sim";
import { RECAP, STAND_IN, TALK_KIND, type MetMsg, type PoseMsg, type StandInBrief, type StandInLevel } from "@echo/shared";

import { GAPS, ON, Trail, advanceKept, keepBody, meetable, newsFor, type EchoBody, type KeptBody } from "./echoBody.js";
import { networks, readCopy, shared, type Lent } from "./mind.js";
import { Home } from "./played.js";
import { CELL, MORNING, NET, briefAt, learned, sealOf, type Learned } from "./helpers.test.mjs";

const lent = (p: Learned): Lent => {
  const got = readCopy(p.text, p.seal);
  assert.ok("mind" in got, "why" in got ? got.why : "");
  return got.mind;
};

// ── 1. a copy is a copy, or it is not used ───────────────────────────────────────

function copies(p: Learned): void {
  const { net, waves } = shared(NET)!, mine = new Copy({ ...p.copy }, net, waves), theirs = lent(p).copy, z = new Float32Array(192);
  for (let k = 0; k < 20; k++) {
    z.forEach((_, i) => (z[i] = Math.sin(i * (k + 1))));
    assert.deepEqual([...theirs.lean(z)], [...mine.lean(z)], "it leans as the point's own copy does");
  }
  assert.ok(p.text.length < STAND_IN.copyMaxBytes, `${p.text.length} characters`);
  // how they write comes with it, where they let that be learned (C129)
  const PEN = [1.1, 0.4, -1.6, 0.2, 0.02, 0.1], penned = JSON.stringify({ ...p.copy, pen: PEN }), with_ = readCopy(penned, sealOf(penned, NET));
  assert.deepEqual("mind" in with_ && with_.mind.pen, PEN);
  assert.equal(lent(p).pen, null, "and nothing is said of it where they did not");

  const c = p.copy, half = Buffer.from([0, 0x7e]).toString("base64"), huge = Buffer.from(c.every, "base64");
  for (let k = 0; k < huge.length; k += 2) huge.writeUInt16LE(0x7bff, k);
  const as = (o: object) => JSON.stringify({ ...c, ...o }), nan = (s: string) => Buffer.concat([Buffer.from(half, "base64"), Buffer.from(s, "base64").subarray(2)]).toString("base64");
  const bad: [string, unknown, string | undefined, "none" | "network" | "unreadable"][] = [
    ["nothing beside the brief that vouches for it", undefined, NET, "none"],
    ["not text", { kind: "echo.copy/1" }, NET, "unreadable"],
    ["larger than a copy can be", as({ more: "x".repeat(STAND_IN.copyMaxBytes) }), NET, "unreadable"],
    ["for a network that is not here", as({ net: "v999" }), "v999", "network"],
    ["for another network than its seal says", as({ net: "v999" }), NET, "unreadable"],
    ["not JSON", p.text.slice(0, -5), NET, "unreadable"],
    ["nothing", "null", NET, "unreadable"],
    ["another kind of thing", as({ kind: "echo.point/1" }), NET, "unreadable"],
    ["other waves", as({ waves: 256 }), NET, "unreadable"],
    ["no directions", as({ rank: 0 }), NET, "unreadable"],
    ["half a direction", as({ rank: 1.5 }), NET, "unreadable"],
    ["more directions than it has", as({ rank: c.rank + 1 }), NET, "unreadable"],
    ["a part missing", as({ right: undefined }), NET, "unreadable"],
    ["a part cut short", as({ left: c.left.slice(0, -8) }), NET, "unreadable"],
    ["a part that is not numbers", as({ left: `!${c.left.slice(1)}` }), NET, "unreadable"],
    ["a number that is none", as({ every: nan(c.every) }), NET, "unreadable"],
    ["a leaning nobody has", as({ every: huge.toString("base64") }), NET, "unreadable"],
    ["a way of writing nobody has", as({ pen: [99, ...PEN.slice(1)] }), NET, "unreadable"],
    ["half a way of writing", as({ pen: PEN.slice(0, 3) }), NET, "unreadable"],
    ["a place where there is none, or none where there is one", as({ place: c.place ? undefined : c.every }), NET, "unreadable"],
  ];
  for (const [what, text, of, why] of bad) {
    const got = readCopy(text, sealOf(typeof text === "string" ? text : "", of!));
    assert.deepEqual(got, { why }, what);
  }
  assert.deepEqual(readCopy(p.text, sealOf(`${p.text} `, NET)), { why: "unreadable" }, "not the one that was vouched for");
  assert.deepEqual(readCopy(p.text, undefined), { why: "none" }, "a copy nobody vouched for");
  console.log(`✓ a copy of ${(p.text.length / 1024).toFixed(1)} KB (rank ${c.rank}) leans as the point does; ${bad.length + 2} that are not one are refused, each with its reason (networks here: ${networks().join(", ")})`);
}

// ── a body, kept and played ──────────────────────────────────────────────────────

interface Run {
  poses: PoseMsg[];
  body: KeptBody & { id: string };
  echo: EchoBody;
  home: Home;
}
interface RunOptions {
  brief?: StandInBrief;
  dice?: number;
  seconds?: number;
  at?: PoseMsg;
  each?(r: Run, k: number): void;
  others?: KeptBody[];
  gaps?: readonly number[];
}
/** Their echo, given the body at the arrival for so long, moved as the room moves it: twenty steps a second. */
function keep(p: Learned, o: RunOptions = {}): Run {
  const home = new Home(CELL, MORNING, (id) => `the look of ${id}`), a = home.village.ground.arrival, r = rng(o.dice ?? 1);
  const at: PoseMsg = o.at ?? { x: a.x, y: flip(a.y), yaw: Math.PI / 2 - a.heading, speed: 0, activity: "stand" };
  const echo = keepBody(at, new Trail(), o.brief ?? { sub: "s", exp: MORNING + 3_600_000, calls: {} }, "echo|unit", MORNING);
  const body = { id: "me", here: true, ...at, echo };
  echo.play = home.enter(body.id, at, lent(p), echo, r);
  if (o.gaps) echo.gaps = o.gaps;
  const run: Run = { poses: [], body, echo, home }, all = [body, ...(o.others ?? [])];
  for (let k = 1; k <= (o.seconds ?? 600) * 20; k++) {
    assert.equal(advanceKept(all, MORNING + k * 50, 50, r, home).length, 0);
    run.poses.push({ x: body.x, y: body.y, yaw: body.yaw, speed: body.speed, activity: body.activity as PoseMsg["activity"] });
    o.each?.(run, k);
  }
  return run;
}
const metresOf = (poses: PoseMsg[]) => poses.reduce((m, p, i) => (i ? m + Math.hypot(p.x - poses[i - 1]!.x, p.y - poses[i - 1]!.y) : 0), 0);

// ── 2. it goes where a body can, as they would ───────────────────────────────────

function ground(walks: Learned, stays: Learned): void {
  assert.ok(walks.metres > 1.5 * stays.metres, `one of the two walked much more than the other (${walks.metres.toFixed(0)} m and ${stays.metres.toFixed(0)} m)`);
  const far: Record<string, number[]> = { walks: [], stays: [] };
  const ways: string[] = [];
  for (const [who, p] of [["walks", walks], ["stays", stays]] as const)
    for (const dice of [1, 2]) {
      const r = keep(p, { dice }), g = r.home.village.ground;
      let wide = 0;
      for (const [i, q] of r.poses.entries()) {
        const x = q.x, y = flip(q.y);
        assert.ok(g.walkable(x, y), `floor at ${x.toFixed(2)},${y.toFixed(2)}`);
        // on a bench is on the bench; anywhere else nothing stands where it stands
        if (q.activity !== "sit") assert.ok(!g.solid(x, y, 0.34), `nothing in the way at ${x.toFixed(2)},${y.toFixed(2)} (${q.activity})`);
        assert.ok(q.speed <= 4.3 && Number.isFinite(q.yaw) && Math.abs(q.yaw) <= Math.PI);
        if (i && q.activity !== "sit" && r.poses[i - 1]!.activity !== "sit") assert.ok(Math.hypot(q.x - r.poses[i - 1]!.x, q.y - r.poses[i - 1]!.y) < 0.45, "no step longer than a run's");
        wide = Math.max(wide, Math.hypot(x - g.arrival.x, y - g.arrival.y));
      }
      assert.ok(wide > 20, "it gets about");
      far[who]!.push(metresOf(r.poses));
      ways.push(r.poses.filter((_, i) => i % 200 === 0).map((q) => `${q.x.toFixed(0)},${q.y.toFixed(0)}`).join(" "));
    }
  // thrown with the same dice, whatever differs is the point
  assert.equal(new Set(ways).size, 4, "no two go the same way, with the same dice or with others");
  const again = keep(walks, { dice: 1 }).poses.filter((_, i) => i % 200 === 0).map((q) => `${q.x.toFixed(0)},${q.y.toFixed(0)}`).join(" ");
  assert.equal(again, ways[0], "and the same point goes the same way again");
  // a point that leans one way or the other at everything: how much the body stands is the point's to say
  const leans = (by: number): Learned => {
    const every = whole(walks.copy.every);
    every[AT.a]! += by;
    const copy = { ...walks.copy, every: half(every) }, text = JSON.stringify(copy);
    return { ...walks, copy, text, seal: sealOf(text, NET) };
  };
  const [stander, goer] = [1.5, -1.5].map((by) => [1, 2].map((dice) => metresOf(keep(leans(by), { dice }).poses)));
  assert.ok(Math.min(...goer!) > 1.5 * Math.max(...stander!), `${goer} m and ${stander} m`);
  // and one that would stand for good sets off all the same, after no time anybody could know it by
  const longest: number[] = [], r = keep(leans(12), { seconds: 900 });
  let from = 0;
  r.poses.forEach((q, i) => {
    if (q.speed > 0 || q.activity === "sit") from = i + 1;
    else if (r.poses[i + 1]?.speed) longest.push((i + 1 - from) / 20);
  });
  const stands = longest.filter((t) => t > 30);
  assert.ok(stands.length >= 6 && Math.max(...stands) <= 93, `it stood for ${stands.map((t) => t.toFixed(0)).join(", ")} s`);
  assert.ok(Math.max(...stands) - Math.min(...stands) > 8, `and never for the same time (${stands.map((t) => t.toFixed(0)).join(", ")} s)`);
  const m = (l: number[]) => l.map((v) => v.toFixed(0)).join(" and ");
  console.log(`✓ a point that would stand for good stands for ${stands.map((t) => t.toFixed(0)).join(", ")} s and sets off`);
  console.log(`✓ ten minutes each, always on floor with nothing in it, and every point goes its own way; two people who walked ${walks.metres.toFixed(0)} and ${stays.metres.toFixed(0)} m in five minutes have echoes that go ${m(far.walks!)} m and ${m(far.stays!)} m in ten; a point that leans to standing goes ${m(stander!)} m, one that leans away from it ${m(goer!)} m`);
}

// ── 3. what it may not do never happens ──────────────────────────────────────────

function marks(p: Learned): void {
  const told: string[] = [];
  for (const may of ["watch", "ask", "act"] as StandInLevel[]) {
    const began: { ref: string; verb: string }[] = [];
    let free = 0, sat = 0;
    const r = keep(p, {
      brief: briefAt(may, "s", MORNING + 3_600_000),
      dice: 5,
      each: ({ echo }) => {
        const b = echo.play!.body, a = b.acting;
        assert.ok(!b.aboard, "never in a boat");
        assert.ok(!b.talk, "it speaks to nobody by itself");
        assert.deepEqual(b.pack, may === "act" ? b.pack : {}, "nothing comes into its hands that it was not let take");
        if (!a || began.at(-1)?.ref === a.ref) return;
        began.push({ ref: a.ref, verb: a.verb.id });
        if (a.ref.startsWith("moment:")) return;
        free++;
        if (a.sits) sat++;
        assert.ok(FREE.has(a.no), `${ACTS[a.no - 1]?.id} at a ${a.id} is not its to begin`);
      },
    });
    const at = began.filter((b) => b.ref.startsWith("moment:")), { log } = r.echo;
    assert.ok(log.length >= 8, `moments come to it (${log.length})`);
    assert.ok(log.every((e) => meetable(e.kind as never)), "and only those that come on its way");
    if (may === "act") {
      assert.ok(at.length >= 5 && log.every((e) => e.did === e.call && e.may === "act"), "where it may act, it does what the brief says");
      assert.deepEqual(at.map((b) => b.verb).slice(-log.length), log.map((e) => e.did), "and nothing else there");
    } else {
      assert.equal(at.length, 0, "without a yes it does nothing at any of them");
      assert.ok(log.every((e) => e.did === ON && e.call !== ON && e.may === may), "and what it would have done is kept");
    }
    told.push(`${may}: ${log.length} met, ${at.length} done, ${free} free acts${sat ? ` (${sat} sitting down)` : ""}`);
  }
  console.log(`✓ what it may not do never happens, what it may is what the brief says (${told.join("; ")})`);
}

// ── 4. it cannot tell ────────────────────────────────────────────────────────────

const bytes = (b: EchoBody) => JSON.stringify(b, (_k, v) => (v instanceof Map ? [...v.entries()] : v));
function cannotTell(p: Learned): void {
  const run = (watched: boolean) => {
    let seen = 0, heard = 0, asked = 0;
    const r = keep(p, {
      brief: briefAt("act", "s", MORNING + 3_600_000),
      dice: 11,
      gaps: GAPS,
      each: ({ echo }, k) => {
        if (!watched) return;
        // what the room does for a watcher after every step, and what it sends; and the story so far, when they ask for it
        const before = bytes(echo), news = newsFor(echo, seen);
        if (k % 300 === 0) asked += JSON.stringify(echo.play!.recap()).length;
        if (news.entries.length) JSON.stringify({ entries: news.entries } satisfies MetMsg);
        seen = news.seen;
        heard += news.entries.length;
        assert.equal(bytes(echo), before, "hearing of a moment leaves the body as it was");
      },
    });
    return { poses: JSON.stringify(r.poses), log: JSON.stringify(r.echo.log), story: JSON.stringify(r.echo.play!.recap()), heard, asked };
  };
  const alone = run(false), watched = run(true);
  assert.ok(watched.heard >= 8 && watched.asked > 1000 && !alone.asked);
  assert.equal(watched.poses, alone.poses, "the same 12000 poses, byte for byte");
  assert.equal(watched.log, alone.log, "the same moments, and the same done at each");
  assert.equal(watched.story, alone.story, "and the same story told at the end");
  console.log(`✓ it cannot tell: ten minutes watched and not watched are byte for byte the same (${watched.heard} moments heard)`);
}

// ── 5. spoken to ─────────────────────────────────────────────────────────────────

function spokenTo(p: Learned): void {
  for (const may of [true, false]) {
    let asked = 0, turned = 0, would = 0, said = 0, left = 0;
    const them = { id: "them", here: true, x: 0, y: 0, yaw: 0, speed: 0, activity: "stand", echo: null };
    const r = keep(p, {
      dice: 8,
      seconds: 120,
      others: [them],
      each: ({ body, echo }, k) => {
        const play = echo.play!;
        if (!asked) {
          // they come up to it while it walks, four metres off to one side
          them.x = body.x + Math.cos(body.yaw) * 4;
          them.y = body.y + Math.sin(body.yaw) * 4;
          if (k > 100 && body.speed > 1) (asked = k), play.spokenTo("them", may);
          return;
        }
        const to = Math.PI / 2 - Math.atan2(-(them.y - body.y), them.x - body.x), off = Math.abs(Math.atan2(Math.sin(to - body.yaw), Math.cos(to - body.yaw)));
        if (!turned && body.speed === 0 && off < 0.02) turned = k;
        if (turned && !said && may) assert.ok(body.speed === 0 && off < 0.02, "it stands turned to them until the answer is said");
        if (!would && turned && play.wouldAnswer) would = k;
        if (may && would && !said && k > would + 20) (said = k), play.said("them");
        if (said && k <= said + 48) assert.equal(body.speed, 0, "and a moment after");
        if (turned && !left && body.speed > 0.5) left = k;
        if (turned && k <= turned + 48) assert.equal(body.speed, 0, "nobody turns to somebody and is off again at once");
      },
    });
    assert.ok(asked && turned && left, `${asked} ${turned} ${left}`);
    // by the turn to them, not by the stop: it may have been about to stop anyway
    assert.ok(turned - asked >= 8 && turned - asked <= 70, `somebody takes a moment to notice, and no longer (${(turned - asked) / 20} s)`);
    assert.ok((would - turned) / 20 <= 22.2, "an answer comes while the one who asked is still there to hear it");
    assert.ok(r.echo.play!.body.talk === null, "and the talk is over once it has walked on");
    console.log(`✓ spoken to ${may ? "where it may answer" : "where it may not"}: it stands turned to them ${((turned - asked) / 20).toFixed(1)} s after, ${may ? `would answer ${((would - turned) / 20).toFixed(1)} s after that, stays` : "says nothing"}, and goes on ${((left - (said || turned)) / 20).toFixed(1)} s later`);
  }
}

/**
 * Called after while it walks away, from near and from far: whatever its person would do next, it turns round and looks for a
 * moment first, also where the two are too far apart to talk by then. Nobody turns to somebody and is off again at once.
 */
function calledAfter(people: Learned[]): void {
  const turns: number[] = [], looks: number[] = [];
  let far = 0;
  for (const p of people)
    for (let dice = 1; dice <= 6; dice++)
      for (const behind of [2, 5, 8.5]) {
        let asked = 0, turned = 0, left = 0;
        const them = { id: "them", here: true, x: 0, y: 0, yaw: 0, speed: 0, activity: "stand", echo: null };
        keep(p, {
          dice,
          seconds: 45,
          others: [them],
          each: ({ body, echo }, k) => {
            if (!asked) {
              (them.x = body.x - Math.sin(body.yaw) * behind), (them.y = body.y + Math.cos(body.yaw) * behind);
              if (k > 100 && body.speed > 1 && !echo.play!.body.acting) (asked = k), echo.play!.spokenTo("them", false);
              return;
            }
            const to = Math.PI / 2 - Math.atan2(-(them.y - body.y), them.x - body.x), off = Math.abs(Math.atan2(Math.sin(to - body.yaw), Math.cos(to - body.yaw)));
            if (!turned && body.speed === 0 && off < 0.02) (turned = k), (far = Math.max(far, Math.hypot(them.x - body.x, them.y - body.y)));
            if (turned && k <= turned + 48) assert.ok(body.speed === 0 && off < 0.02, `dice ${dice}, ${behind} m: off again after ${(k - turned) / 20} s`);
            if (turned && !left && body.speed > 0.5) (left = k), looks.push((left - turned) / 20);
          },
        });
        if (turned) turns.push((turned - asked) / 20);
      }
  const mid = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1]!;
  assert.ok(turns.length >= 24 && looks.length >= 12 && far > 9, `${turns.length} ${looks.length} ${far.toFixed(1)}`);
  assert.ok(Math.max(...turns) < 8, `nobody is left without a look (${Math.max(...turns)} s)`);
  console.log(`✓ called after from behind ${turns.length} times: it turns round ${mid(turns).toFixed(1)} s after (middle one), up to ${far.toFixed(0)} m away by then, looks for ${Math.min(...looks).toFixed(1)} s at least and ${mid(looks).toFixed(1)} s in the middle, and goes on`);
}

/** Spoken to where it sits, it answers from there, as somebody at the page does: the page turns a standing body only. */
function seated(p: Learned): void {
  for (let dice = 1; dice <= 12; dice++) {
    let asked = 0, would = 0, said = 0, up = 0;
    const them = { id: "them", here: true, x: 0, y: 0, yaw: 0, speed: 0, activity: "stand", echo: null };
    keep(p, {
      dice,
      seconds: 300,
      others: [them],
      each: ({ body, echo }, k) => {
        const play = echo.play!;
        if (!asked) {
          them.x = body.x + 1.5;
          them.y = body.y;
          if (body.activity === "sit") (asked = k), play.spokenTo("them", true);
          return;
        }
        if (!said) assert.equal(body.activity, "sit", "it stays where it sits until the answer is said");
        if (!would && play.wouldAnswer) would = k;
        if (would && !said && k > would + 20) (said = k), play.said("them");
        if (said && k <= said + 48) assert.equal(body.activity, "sit", "and a moment after");
        if (said && !up && body.activity !== "sit") up = k;
      },
    });
    if (!asked || !said) continue;
    console.log(`✓ spoken to where it sits: it would answer after ${((would - asked) / 20).toFixed(1)} s, from where it sits${up ? `, and gets up ${((up - said) / 20).toFixed(0)} s later` : ""}`);
    return;
  }
  assert.fail("it never sat down in an hour");
}

// ── 6. left where there is no floor ──────────────────────────────────────────────

function noFloor(p: Learned): void {
  const home = new Home(CELL, MORNING), g = home.village.ground, q = g.plan.plots[2]!;
  const r = keep(p, { at: { x: q.x, y: q.y, yaw: 0, speed: 0, activity: "stand" }, seconds: 30 });
  const door = { x: q.x + Math.cos(q.facing) * (q.depthM / 2), y: q.y + Math.sin(q.facing) * (q.depthM / 2) };
  const nearest = Math.min(...r.poses.map((s) => Math.hypot(s.x - door.x, s.y - door.y)));
  const out = r.poses.findIndex((s) => !g.solid(s.x, flip(s.y)) && g.walkable(s.x, flip(s.y)));
  assert.ok(nearest < 0.25 && out > 0 && out < 20 * 8, `out by the door (${nearest.toFixed(2)} m from it, after ${out / 20} s)`);
  assert.ok(r.poses.slice(out).every((s) => !g.solid(s.x, flip(s.y), 0.34)), "and not in again through a wall");
  const sea = { x: g.arrival.x + 4000, y: 0, yaw: 0, speed: 0, activity: "stand" } as const;
  assert.equal(home.enter("x", sea, lent(p), keepBody(sea, new Trail(), { sub: "s", exp: MORNING + 1e6, calls: {} }, "s", MORNING), rng(1)), null, "nowhere near any floor: it is not played");
  console.log(`✓ left in a house, it walks out by the door (${(out / 20).toFixed(1)} s) and goes on from there; where no floor is near, it is not played`);
}

// ── 7. what it costs ─────────────────────────────────────────────────────────────

function cost(people: Learned[]): void {
  const told: string[] = [];
  for (const n of [1, 8]) {
    const home = new Home(CELL, MORNING), r = rng(n), g = home.village.ground;
    const bodies = Array.from({ length: n }, (_, i) => {
      const s = home.village.somewhere(`cost ${i}`, 40), at: PoseMsg = { x: s.x, y: flip(s.y), yaw: 0, speed: 0, activity: "stand" };
      const echo = keepBody(at, new Trail(), briefAt("act", "s", MORNING + 3_600_000), `echo|${i}`, MORNING);
      echo.play = home.enter(`b${i}`, at, lent(people[i % people.length]!), echo, r);
      echo.gaps = GAPS;
      return { id: `b${i}`, here: true, ...at, echo };
    });
    void g;
    let now = MORNING;
    const step = () => advanceKept(bodies, (now += 50), 50, r, home);
    for (let k = 0; k < 400; k++) step();
    let worst = 0;
    const t0 = performance.now(), seconds = 60;
    for (let k = 0; k < seconds * 20; k++) {
      const t = performance.now();
      step();
      worst = Math.max(worst, performance.now() - t);
    }
    const per = (performance.now() - t0) / seconds;
    assert.ok(per / n < 5, `under 5 ms of work a second for each body (${(per / n).toFixed(2)})`);
    told.push(`${n} ${n === 1 ? "body" : "bodies"}: ${per.toFixed(2)} ms a second, ${(per / n).toFixed(2)} each, longest step ${worst.toFixed(1)} ms`);
  }
  console.log(`✓ what it costs: ${told.join("; ")}`);
}

// ── 8. what it did is told ───────────────────────────────────────────────────────

function told(p: Learned): void {
  const said: string[] = [], KNOWN = new Set(["what", "at", "thing", "who", "spoke", "act", "s", "e", "m", "chose"]), NAMES = new Set<string>(KINDS.map((k) => k.kind));
  for (const may of ["watch", "act"] as const) {
    const them = { id: "them", here: true, x: 0, y: 0, yaw: 0, speed: 0, activity: "stand", echo: null };
    const r = keep(p, {
      dice: 4,
      seconds: 720,
      brief: briefAt(may, "s", MORNING + 3_600_000),
      others: [them],
      each: ({ body, echo }, k) => {
        if (k === 4000) (them.x = body.x + 2), (them.y = body.y), echo.play!.spokenTo("them", true);
        if (k !== 4300) return;
        const e = { at: MORNING + k * 50, kind: TALK_KIND, call: "answer", p: 0.9, may: "act" as const, did: "answer", said: "I think so, yes." };
        echo.log.push(e), echo.play!.said("them", e);
      },
    });
    const recap = r.echo.play!.recap(), of = (what: string) => recap.lines.filter((l) => l.what === what);
    assert.ok(Math.abs(recap.metres / metresOf(r.poses) - 1) < 0.05, `as far as it was seen to walk (${recap.metres} and ${metresOf(r.poses).toFixed(0)} m)`);
    for (const what of ["went", "with", "did", "left"] as const) assert.ok(of(what).length >= 1 && of(what).length <= RECAP[what], `${what}: ${of(what).length}`);
    for (const l of recap.lines) {
      assert.ok(Object.keys(l).every((k) => KNOWN.has(k)), `nothing in a line but what happened (${Object.keys(l)})`);
      assert.ok(l.at >= MORNING && l.at <= MORNING + 720_000);
      assert.ok(l.thing === undefined || NAMES.has(l.thing));
      assert.ok(l.what !== "with" || (l.who && !l.thing), "somebody is a name, and not said to be a person or a villager");
    }
    // where it says it went, it was
    const g = r.home.village, places = of("went").filter((l) => g.things.some((t) => t.id === l.thing));
    for (const l of places) assert.ok(g.things.some((t) => t.id === l.thing && r.poses.some((q) => Math.hypot(q.x - t.x, flip(q.y) - t.y) < 12)), `it was by a ${l.thing}`);
    const talk = of("with").find((l) => l.spoke === "both");
    assert.ok(talk && /^\S+ \S+$/.test(talk.who!) && of("did").some((l) => l.e?.said === "I think so, yes."), "whom it spoke with, and what it said for them");
    const marks = recap.lines.filter((l) => l.e && l.e.kind !== TALK_KIND);
    assert.ok(marks.length >= 1 && marks.every((l) => (may === "act" ? l.what === "did" && l.e!.did === l.e!.call : l.what === "left" && l.e!.did === ON)), "what was not its to do is told as left");
    assert.ok(of("left").every((l) => l.e || !FREE.has(ACTS.findIndex((a) => a.id === l.act && KINDS[a.kind - 1]!.kind === (l.thing ?? "person")) + 1)), "and nothing it might have done is");

    // "not me" of each line that has its moment: the point leans away from what was chosen there, and from nothing else by hand
    const about = recap.lines.filter((l) => l.m);
    assert.ok(about.length >= recap.lines.length - marks.length - 1, `nearly every line has the moment it was chosen at (${about.length} of ${recap.lines.length})`);
    const was = p.live.save();
    let less = 0;
    for (const l of about) {
      const m = readMoment(l.m!)!, live = new Live({ weights: p.live.net, saved: was }), sight = newSight(), chi = new Float32Array(THINGS * CHI);
      assert.ok(m && l.m!.length <= RECAP.momentMax);
      live.net.see(m.enc, m.row, sight), describe(m.enc, chi);
      const how = (): number => {
        live.point.ask(sight.zn);
        const q = guess(sight, chi, live.point.lean(), newGuess()), c = l.chose!;
        return c.goal !== undefined ? q.goal[c.goal]! : c.act !== undefined ? q.rate[c.act]! : q.a[c.a!]!;
      };
      const before = how();
      assert.ok(before > 0, "it was one of the answers there were");
      live.notMe(sight, chi, l.chose!);
      const after = how();
      assert.ok(after < before, `${l.what} ${l.thing ?? l.who}: ${before.toFixed(4)} to ${after.toFixed(4)}`);
      less += after / before;
    }
    said.push(`${may}: ${recap.lines.length} lines (${["went", "with", "did", "left"].map((w) => `${of(w).length} ${w}`).join(", ")}), ${(JSON.stringify(recap).length / 1024).toFixed(0)} KB, "not me" of ${about.length} of them makes what was chosen ${(less / about.length).toFixed(2)} times as likely`);
  }
  console.log(`✓ what it did is told: ${said.join("; ")}`);
}

const t0 = performance.now();
const walks = learned(5, 5), stays = learned(9, 5);
console.log(`two invented people, learned from for five minutes each (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
copies(walks);
ground(walks, stays);
marks(stays);
cannotTell(walks);
spokenTo(walks);
calledAfter([walks, stays]);
seated(stays);
noFloor(walks);
cost([walks, stays]);
told(stays);
void ({} as Compiled);
console.log(`an echo playing: all good (${((performance.now() - t0) / 1000).toFixed(0)} s)`);

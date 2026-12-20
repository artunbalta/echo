/**
 * The figure that walks beside them, drawn (C119, section 10.2). What it does is `lib/brain/beside.ts`'s, played by the
 * person's point; here it is given a place to stand, a body to be seen in, and is taken away again.
 *
 * A second rig on the existing renderer. Its motion never enters the player's body, the pack, the server or the sense,
 * and nobody else's page shows it.
 *
 * THERE ONLY WHILE IT CAN BE: asked for, with a point to walk as, its person on their own feet out of doors, and their
 * echo not in their body (`brain.accompanied`). When it has lost them it fades where it is and comes again at their side;
 * a body in plain sight is never moved there.
 *
 * ITS TICK IS IN THE FRAME AFTER ITS PERSON'S, one for each of theirs, so that no frame pays for both. Between two of
 * them it is drawn on its way from the one to the next, a tenth of a second behind itself.
 */
import { brain as pages, type Brain } from "../../lib/brain/client";
import { Beside, type Does, type Sits } from "../../lib/brain/beside";
import { worldRoom } from "../../lib/villageRoom";
import { Crowd, lookFor, type Pose } from "./crowd";
import type { InteriorLayer } from "./interiorLayer";
import type { LayerContext, WorldLayer } from "./PlanetWorld";
import type { PlayerLayer } from "./playerLayer";
import { seatOf } from "./seats";
import type { SenseLayer } from "./senseLayer";

/** How near it comes to them in the beginning, metres, and at which sides there may be room. */
const FIRST_M = 1.48;
const SIDES = [1.1, -1.1, 1.35, -1.35, 2, -2, Math.PI, 0];
const TICK_S = 0.1;
/** The head turns so far, radians; standing still, the rest is turned by the body. */
const NECK = 0.9;

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export interface CompanionLayer extends WorldLayer {
  /** Where it is, tiles, for whoever would sit down in the same place; null while it is not there. */
  position(): { x: number; y: number } | null;
  /** For the browser's tests. */
  figure(): Beside | null;
}

/** What a body in the crowd can show of an act. */
const shown = (d: Does): Pose["activity"] => {
  const { gesture, pose } = d.verb;
  if (!d.there) return "walk";
  if (pose === "sit") return "sit";
  if (gesture === "fish") return "fish";
  if (pose === "climb" || pose === "push") return "work";
  return pose === "still" ? "stand" : "stoop";
};

export function companionLayer(brain: Pick<Brain, "accompanied" | "aside" | "figure"> = pages): CompanionLayer {
  let crowd: Crowd | null = null;
  let figure: Beside | null = null;
  /** The person's ticks as far as the figure has followed them, and the seconds since its last. */
  let ticks = 0;
  let since = 0;
  let t = 0;
  let fade = 0;
  let facing = 0;
  const look = lookFor("village-echo", "traveller", 31);
  look.cloth.setHex(0x36546a);

  const away = () => {
    if (figure) brain.figure = null;
    figure = null;
    fade = 0;
  };
  const release = () => {
    away();
    crowd?.group.removeFromParent();
    crowd?.dispose();
    crowd = null;
  };

  /** Beside them, where there is room and nothing in between. */
  const come = (ctx: LayerContext, sense: SenseLayer, player: PlayerLayer): Beside | null => {
    const ground = sense.ground();
    // in a room with others in it there is no second one of anybody
    if (!ground || worldRoom(ctx.region.cell)) return null;
    const { frame } = ctx, unit = frame.tileM, body = player.mover(), px = body.x * unit, py = body.y * unit;
    for (const side of SIDES) {
      const a = body.heading + side, c = Math.cos(a), s = Math.sin(a);
      let room = true;
      for (let d = 0.6; room && d <= FIRST_M + 0.01; d += 0.22) room = ground.open(px + c * d, py + s * d);
      if (!room) continue;
      const seat = (thing: { ref: string; kind: string; x: number; y: number }, verb: string, from: { x: number; y: number }): Sits | null => {
        const q = seatOf(ctx, { ...thing, y: -thing.y }, verb, { x: from.x / unit, y: from.y / unit });
        return q && { x: q.x * unit, y: q.y * unit, heading: q.heading, topM: q.topM, up: { x: q.up.x * unit, y: q.up.y * unit } };
      };
      return new Beside({ ground, tileM: unit, seat, tell: (row, begins, ask) => brain.aside(row, begins, ask) }, { x: px + c * FIRST_M, y: py + s * FIRST_M, heading: body.heading });
    }
    return null;
  };

  return {
    name: "companion",
    async build() {},
    position: () => figure && { x: figure.mover.x, y: figure.mover.y },
    figure: () => figure,
    update(dt, ctx) {
      const sense = ctx.layer<SenseLayer>("sense"), player = ctx.layer<PlayerLayer>("player");
      if (!brain.accompanied || !sense || !player?.people() || player.aboard() || ctx.layer<InteriorLayer>("interior")?.inside()) {
        if (crowd) release();
        return;
      }
      const { frame } = ctx, unit = frame.tileM;
      if (!crowd) {
        crowd = new Crowd(1, unit, player.people());
        crowd.group.name = "your-echo";
        ctx.scene.add(crowd.group);
      }
      if (!figure) {
        figure = come(ctx, sense, player);
        if (!figure) return;
        const now = figure;
        brain.figure = (c) => now.led.hear(c);
        facing = now.mover.heading;
        ticks = sense.sense.ticks;
        since = TICK_S;
      }
      const at = player.position(), you = { x: at.x * unit, y: at.y * unit, eye: player.view().heading };
      since += dt;
      for (let due = Math.min(10, sense.sense.ticks - ticks); due > 0; due--) figure.tick(you), (since = 0);
      ticks = sense.sense.ticks;

      fade = Math.max(0, Math.min(1, fade + dt * (figure.lost ? -1.6 : 2)));
      if (!fade && figure.lost) {
        away();
        crowd.begin();
        crowd.end();
        return;
      }

      // ── on its way from the last tenth of a second to this one ──
      t += dt;
      const { was, mover, does } = figure, k = Math.min(1, since / TICK_S);
      const x = was.x + (figure.x - was.x) * k, y = was.y + (figure.y - was.y) * k;
      const heading = wrap(was.heading + wrap(mover.heading - was.heading) * k), eye = wrap(was.cam + wrap(figure.camHeading - was.cam) * k);
      const going = figure.speed > 0.13, activity = does ? shown(does) : going ? "walk" : "stand";
      // Standing, whoever looks further round than the neck goes turns on their feet. Its own heading, which is what it
      // sees by, stays where its last step left it, as its person's does.
      const over = wrap(eye - heading), to = activity === "stand" && Math.abs(over) > NECK ? eye - Math.sign(over) * NECK : heading;
      facing = wrap(facing + wrap(to - facing) * (1 - Math.exp(-dt * 9)));
      const tx = x / unit, ty = y / unit, floor = Math.max(0, frame.heightAtTile(tx, ty), player.deckAt?.(tx, ty) ?? -Infinity);
      const topM = activity === "sit" ? (does?.seat?.topM ?? null) : null;
      crowd.begin();
      crowd.pose(
        {
          x,
          y: floor,
          z: y,
          yaw: Math.PI / 2 - facing,
          activity,
          speed: activity === "walk" ? figure.speed / 1.65 : 0,
          time: t,
          phase0: 8.22,
          lookYaw: -wrap(eye - facing),
          seatM: topM === null ? undefined : topM - floor,
          echo: fade,
        },
        look,
      );
      crowd.end();
    },
    dispose: release,
  };
}

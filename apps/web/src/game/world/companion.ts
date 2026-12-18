import type { WorldLayer } from "./PlanetWorld";
import type { PlayerLayer } from "./playerLayer";
import type { InteractLayer } from "./interactLayer";
import { Crowd, lookFor, type Pose } from "./crowd";
import { historyOf, selectAction, toHabit } from "../../lib/knowable/habits";
import type { Visit } from "../../lib/knowable/visit";

type Point = { x: number; y: number };
type Barrier = WorldLayer & { blockedTile?(x: number, y: number, r: number): boolean };
export type Company = { state: Visit; paused: boolean };
export function styleOf(state: Visit) {
  const { tally, pace } = historyOf(state);
  const help = state.log.filter((x) => !x.ignored && !x.delegated && x.choice === 0).length;
  const warm =
    (1 + tally.people + tally.help + help) / (3 + tally.people + tally.help + tally.study + tally.roam + help);
  return {
    speed: 1.1 + pace * 1.26,
    space: 1.95 - 0.79 * warm,
    warm,
    attention: Math.min(3.8, 0.85 + tally.study * 0.35 + tally.rest * 0.25),
  };
}

// A second rig on the existing renderer. Its motion never enters the player
// controller, inventory, physics, server or the observation stream.
export function companionLayer(read: () => Company | null): WorldLayer {
  let crowd: Crowd | null = null,
    at: Point | null = null,
    waypoints: Point[] = [];
  let last: Visit | null = null,
    style = styleOf({ initial: [], log: [] });
  let t = 0,
    heading = 0,
    fade = 0,
    speed = 0,
    stop = 0,
    blocked = 0,
    nextCheck = 0;
  let focus: Point | null = null,
    action = "",
    target = "",
    side = 1;
  let flank: Point | null = null;
  const look = lookFor("village-echo", "traveller", 31);
  look.cloth.setHex(0x36546a);
  const release = () => {
    if (crowd) {
      crowd.group.removeFromParent();
      crowd.dispose();
      crowd = null;
    }
    last = null;
    at = null;
    waypoints = [];
    fade = speed = stop = blocked = 0;
    focus = null;
    action = target = "";
  };
  return {
    name: "companion",
    async build() {},
    update(dt, ctx) {
      const company = read();
      if (!company) {
        if (crowd) release();
        return;
      }
      const player = ctx.layer<PlayerLayer>("player");
      if (
        !player?.people() ||
        player.aboard() ||
        ctx.layer<WorldLayer & { inside(): unknown }>("interior")?.inside()
      ) {
        if (crowd) release();
        return;
      }
      const { frame } = ctx,
        unit = frame.tileM,
        body = player.mover();
      const narrow = ctx.camera.aspect < 0.75;
      if (!crowd) {
        crowd = new Crowd(1, unit, player.people());
        crowd.group.name = "your-echo";
        ctx.scene.add(crowd.group);
      }
      if (company.state !== last) {
        style = styleOf(company.state);
        last = company.state;
        target = "";
      }
      const delta = company.paused ? 0 : Math.min(dt, 0.08);
      t += delta;
      const clear = (x: number, y: number) => {
        if (!frame.walkableTile(x, y)) return false;
        for (const layer of ["settlement", "scatter", "home", "market", "villagers", "others"]) {
          if (ctx.layer<Barrier>(layer)?.blockedTile?.(x, y, 0.34)) return false;
        }
        return true;
      };
      const distance = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y) * unit;
      const clearLine = (p: Point, q: Point) => {
        const n = Math.ceil(distance(p, q) / 0.34);
        for (let i = 1; i <= n; i++)
          if (!clear(p.x + ((q.x - p.x) * i) / n, p.y + ((q.y - p.y) * i) / n)) return false;
        return true;
      };
      // Place the new companion at shoulder distance with a half-second reveal.
      if (!at) {
        for (const a of [narrow ? 0.64 : 1.1, narrow ? -0.64 : -1.1, 1.35, -1.35, 2, -2, Math.PI, 0]) {
          const p = {
            x: body.x + (Math.cos(body.heading + a) * 1.48) / unit,
            y: body.y + (Math.sin(body.heading + a) * 1.48) / unit,
          };
          if (clearLine(body, p)) {
            at = p;
            side = a < 0 ? -1 : 1;
            heading = body.heading;
            break;
          }
        }
        if (!at) return;
      }
      const gap = distance(at, body);
      const tail = waypoints.at(-1);
      if (!tail || distance(tail, body) > 0.38) {
        waypoints.push({ x: body.x, y: body.y });
        if (waypoints.length > 54) waypoints.shift();
      }
      // Only copy the local trail while turning corners. Never save a route.
      if (t >= nextCheck) {
        nextCheck = t + 0.28;
        // Walk at the shoulder where there is room, fall in behind through narrow passages.
        flank = null;
        if (gap < 6 && clearLine(at, body)) {
          waypoints.splice(0, waypoints.length - 1);
          const offset = side * (narrow ? 0.64 : 1.15);
          const d = (style.space * (narrow ? 0.9 : 1)) / unit;
          const q = {
            x: body.x + Math.cos(body.heading + offset) * d,
            y: body.y + Math.sin(body.heading + offset) * d,
          };
          if (clearLine(body, q) && clearLine(at, q)) flank = q;
        }
        const near = ctx.layer<InteractLayer>("interact")?.nearest();
        if (near && target !== near.ref && gap < 3.4 && !/^(staged|person):/.test(near.ref)) {
          target = near.ref;
          const choice = selectAction(last, near.kind, near.verbs);
          if (choice) {
            const [x, y] = frame.fromLocalM(near.x, near.y);
            focus = { x, y };
            action = toHabit(choice.id, near.kind).domain;
            stop = t + style.attention + (action === "people" ? style.warm : 0);
          }
        }
      }
      const interested = focus && stop > t && gap < 3.4 ? focus : null;
      while (waypoints.length > 1 && distance(at, waypoints[0]!) < 0.46) waypoints.shift();
      const toward = flank ?? (waypoints.length > 1 ? waypoints[0]! : body);
      const remaining = flank ? distance(at, flank) : gap - style.space;
      const away = gap < 0.9;
      const follow = away || (!interested && remaining > 0.16);
      const angle = away ? Math.atan2(at.y - body.y, at.x - body.x) : Math.atan2(toward.y - at.y, toward.x - at.x);
      const aim = interested ?? body;
      const goal = follow ? angle : Math.atan2(aim.y - at.y, aim.x - at.x);
      heading += Math.atan2(Math.sin(goal - heading), Math.cos(goal - heading)) * (1 - Math.exp(-delta * 7));
      const wanted = follow
        ? away
          ? 1.1
          : Math.min(4.8, style.speed + Math.max(0, gap - 2.6) * 1.3, Math.max(0.25, remaining * 3))
        : 0;
      speed += (wanted - speed) * (1 - Math.exp(-delta * 8));
      const step = Math.min(delta * speed, 0.26) / unit;
      let moved = false;
      if (step > 0.0001 && follow) {
        for (const offset of [0, 0.52, -0.52, 1, -1, 1.41, -1.41]) {
          const x = at.x + step * Math.cos(angle + offset),
            y = at.y + step * Math.sin(angle + offset);
          if (clear(x, y) && Math.hypot(x - body.x, y - body.y) * unit > Math.min(0.8, gap)) {
            at.x = x;
            at.y = y;
            moved = true;
            break;
          }
        }
      }
      blocked = follow && !moved ? blocked + delta : 0;
      // Losing the path never teleports a visible body to the player's side.
      fade = Math.max(0, Math.min(1, fade + delta * (gap > 13 || blocked > 3 ? -1.6 : 2)));
      if (fade === 0 && !company.paused) {
        release();
        return;
      }
      const walk = moved && speed > 0.13;
      const close = interested && distance(at, interested) < 2.65;
      let activity: Pose["activity"] = walk ? "walk" : "stand";
      if (!walk && close) {
        if (["animals", "collect", "study", "make"].includes(action)) activity = "stoop";
        if (action === "rest") activity = "sit";
      }
      const greeting = !walk && close && ["people", "help", "trade", "play"].includes(action);
      crowd.begin();
      crowd.pose(
        {
          x: at.x * unit,
          y: Math.max(0, frame.heightAtTile(at.x, at.y), player.deckAt?.(at.x, at.y) ?? -Infinity),
          z: at.y * unit,
          yaw: Math.PI / 2 - heading,
          activity,
          speed: walk ? speed / 1.65 : 0,
          time: t,
          phase0: 8.22,
          wave: greeting ? Math.min(1, (stop - t) * 2) * style.warm : 0,
          lookUp: close && action === "roam" ? 0.4 : 0,
          echo: fade,
        },
        look,
      );
      crowd.end();
    },
    dispose: release,
  };
}

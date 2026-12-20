/**
 * "Let it play" (C119): the echo's hands on this page.
 *
 * What to do is the network's guess about this person, drawn and not the likeliest (`Live.decide`, in the worker). What
 * a pair of hands would do about it is `Driver`'s, the same in a room and in the village without a screen. This file is
 * what those hands hold here: the second input of the player layer, the eye, the prompt's own `begin`, the ways round
 * the houses.
 *
 * ASKED A TICK AHEAD. A decision is due every half second, and whoever makes it lives in a worker. So the question goes
 * one tick early, after the tick it is about, and the answer is there when the driver turns to it: a tenth of a second
 * to think. When the worker is late the body goes on with what it was doing, as anybody does.
 *
 * WHAT IT MAY DO (10.4): walk, stand, look and sit, and acts that leave nothing behind and touch nobody. Never anything
 * to a person or an animal, or to what is somebody's; never an answer to what came to this person alone, which is asked
 * once and is theirs; nothing given, taken or spent; not a word. It is one list of acts, written below, and the worker
 * draws from no other.
 *
 * THEIR HAND IS ABOVE IT. A key, the stick or a drag takes the body back inside the player layer, in that frame. An act,
 * a talk or a boat of theirs is seen here at the next tick and does the same.
 *
 * NOT STUCK. The ways know the walls and not who stands in them. Whoever wants to go and has got nowhere for two seconds
 * lets go of where they were headed, looks at the ground again and chooses anew.
 */
import { ACTS, DECIDE_S, Driver, G, HZ, actNo, groupOf, kindName, type At, type Command, type GoalNow } from "@echo/brain";
import type { MoveInput } from "@echo/shared";
import { verbsOf, type ThingKind } from "@echo/planet";

import type { PlayerLayer } from "../../game/world/playerLayer";
import type { Sense } from "../../game/world/senseLayer";
import { touchesTheWorld } from "../acts";
import type { Brain, Hands, NotNow } from "./client";
import type { Doing, Doings } from "./doings";
import { Ways } from "./way";

/** Somebody's, or somebody: not its to act on. */
const SOMEBODY = new Set<number>([G.villager, G.person, G.animal, G.moment]);
/** Your own land, house and things: yours, and what is done to them stays done. */
const YOURS = new Set(["land", "home", "furnishing"]);

/** The acts an echo may begin here, by their numbers. */
export const MAY: readonly number[] = ACTS.flatMap((a, i) => {
  const kind = kindName(a.kind), v = verbsOf(kind as ThingKind).find((w) => w.id === a.id);
  const its = v && !SOMEBODY.has(groupOf(a.kind)) && !YOURS.has(kind) && !touchesTheWorld(v) && !v.gives && !v.takes && !v.spends && !v.needs && v.owner !== "household" && v.stakes !== "high";
  return its ? [i + 1] : [];
});

/** Ticks between two decisions. */
const EVERY = Math.round(DECIDE_S * HZ);
/** Wanting to go for this long, seconds, and not this far from where it began, metres: stuck. */
const STUCK_S = 2;
const STUCK_M = 0.5;

/** Hands whose decisions come from the worker: on the person's body here, and on the figure's beside them (`beside.ts`). */
export class Led {
  readonly driver: Driver;
  private said: Command | null = null;
  private n = 0;
  private held = { x: 0, y: 0, ticks: 0 };

  constructor(hands: Driver["hands"], private ways: Ways) {
    this.driver = new Driver(hands);
  }

  /** Anew: from standing, or going this way already. */
  begin(going?: { x: number; y: number; run: boolean }): void {
    this.said = null;
    this.n = this.held.ticks = 0;
    this.ways.forget();
    this.driver.begin(going);
    this.driver.hands.want(going?.x ?? 0, going?.y ?? 0, !!going?.run, false);
  }
  /** What the worker says to do. */
  hear(c: Command): void {
    this.said = c;
  }
  /** A tenth of a second of them. What is to be asked of the worker, when it is time to; `goes`: whether it wants to go anywhere. */
  tick(busy: boolean, goes: () => boolean): GoalNow | null {
    const n = this.n++;
    if (n) this.driver.tick(() => this.answer(), busy);
    const q = n % EVERY ? null : { ...this.driver.goalNow() };
    this.free(busy || !goes());
    return q;
  }
  private answer(): Command | null {
    const c = this.said;
    this.said = null;
    return c;
  }
  /** Out of where it is stuck. */
  private free(still: boolean): void {
    const { held } = this, { x, y } = this.driver.hands;
    if (still || Math.hypot(x - held.x, y - held.y) > STUCK_M) return void ((held.x = x), (held.y = y), (held.ticks = 0));
    if (++held.ticks < STUCK_S * HZ) return;
    held.ticks = 0;
    this.ways.forget();
    this.driver.begin();
    this.n = 0;
  }
}

export interface PlayOptions {
  sense: Sense;
  doings: Doings;
  brain: Pick<Brain, "decide" | "takeBack">;
  /** The body in the world in front of the person, or null while there is none. */
  player(): Pick<PlayerLayer, "drive" | "driven" | "look" | "aboard"> | null;
  /** The body goes to the echo, or comes back: for whoever would take what it does for the person's doing. */
  plays?(on: boolean): void;
}

export class Play implements Hands {
  readonly led: Led;
  /** What is asked of the body: one object, lent to the player layer when it is handed over and written from then on. */
  private move: MoveInput = { dx: 0, dy: 0, run: false, jump: false, activity: null };
  private player: ReturnType<PlayOptions["player"]> = null;
  /** An act the person was in the middle of when they handed over: it is the echo's to leave. */
  private begun: Doing | null = null;

  constructor(private o: PlayOptions) {
    const { sense } = o, { senser } = sense, { body } = senser, { move } = this, ways = new Ways(sense);
    // What its hand does counts as a hand's doing, the eye it turns as much as the way it goes: the network is told how long
    // nobody has touched anything, and to it somebody who stands and looks about is there, and somebody who touches nothing
    // is not, and stands on for minutes.
    const touch = () => void (sense.touched = true);
    const hands = {
      get x() {
        return body.x;
      },
      get y() {
        return body.y;
      },
      get heading() {
        return body.heading;
      },
      get camHeading() {
        return body.camHeading;
      },
      way: (to: At) => ways.way(body, to),
      thing: (slot: number) => senser.at(slot),
      want: (x: number, y: number, run: boolean, jump: boolean) => {
        if (x !== move.dx || y !== move.dy || run !== move.run || jump !== move.jump) touch();
        (move.dx = x), (move.dy = y), (move.run = run), (move.jump = jump);
      },
      turn: (yaw: number, pitch: number) => {
        if (yaw || pitch) touch();
        this.player?.look(yaw, pitch);
      },
      begin: (slot: number, verb: number) => {
        const at = senser.at(slot), ref = senser.ref(slot), may = !!at && !!ref && MAY.includes(actNo(at.kind, verb));
        if (!may || !o.doings.beginByEcho?.(ref, verb)) return false;
        touch();
        return true;
      },
    };
    this.led = new Led(hands, ways);
  }
  get driver(): Driver {
    return this.led.driver;
  }

  /** The body is handed over. Not in a boat, which it has not learned to row, and not in the middle of a talk. */
  begin(): NotNow | null {
    const { sense, doings, brain, plays } = this.o, player = this.o.player();
    if (!player || !sense.session) return "asleep";
    if (player.aboard()) return "boat";
    if (doings.talking) return "talk";
    this.player = player;
    this.begun = doings.doing;
    this.led.begin();
    player.drive(this.move, () => brain.takeBack());
    sense.onTick = () => this.tick();
    sense.handed("echo");
    plays?.(true);
    return null;
  }

  end(): void {
    const { player } = this, { sense, plays } = this.o;
    if (!player) return;
    this.player = null;
    sense.onTick = null;
    player.drive(null);
    sense.handed("mine");
    plays?.(false);
  }

  command(c: Command): void {
    this.led.hear(c);
  }

  /** After each tick of the sense: what the hands do for the next tenth of a second. */
  private tick(): void {
    const { o, player, move } = this, { doing } = o.doings;
    // something of their own, or another world in front of them: the body is theirs
    if (!player?.driven() || o.player() !== player || player.aboard() || o.doings.talking || (doing && !doing.byEcho && doing !== this.begun)) return o.brain.takeBack();
    if (!doing) this.begun = null;
    const goal = this.led.tick(doing !== null, () => move.dx !== 0 || move.dy !== 0);
    if (goal) o.brain.decide(goal, MAY);
  }
}

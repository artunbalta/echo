/**
 * An echo in a village without a screen (C119): `@echo/brain`'s own echo with this body for hands and feet.
 *
 * Nothing is decided here. The row it is shown is the row a page would have made of the same moment, and what it wants
 * goes through the same few things a hand can do: a way held, an eye turned, an act begun, a line answered.
 */
import { Echo, SOURCE, TICK, type Command, type Hands, type Mind, type Sight } from "@echo/brain";
import type { Body } from "./body.js";

export const handsOf = (b: Body): Hands => ({
  get x() {
    return b.x;
  },
  get y() {
    return b.y;
  },
  get heading() {
    return b.heading;
  },
  get camHeading() {
    // what the eye sees the middle of, as the sense has it, and not the boom of the camera
    return b.view;
  },
  way: (to) => b.way(to),
  thing: (slot) => b.sensed.at(slot),
  want: (x, y, run, jump) => b.want({ x, y, run, jump }),
  turn: (yaw, pitch) => b.turn(yaw, pitch),
  begin: (slot, verb) => {
    const ref = b.sensed.ref(slot);
    return ref !== null && b.begin(ref, verb);
  },
});

/** Somebody's echo, in a body of its own. Call `tick` after the village's. */
export class Lived {
  readonly echo: Echo;
  /** What it saw last. */
  readonly row = new Float32Array(TICK);
  constructor(readonly body: Body, mind: Mind, may?: (pair: number, s: Sight) => boolean) {
    body.source = SOURCE.echo;
    this.echo = new Echo(mind, handsOf(body), may);
  }
  tick(): Command | null {
    const { body: b, row, echo } = this;
    b.sense(row);
    const c = echo.tick(row, !!b.acting || !!b.talk);
    if (echo.answers && b.talk?.awaited) b.answer();
    return c;
  }
}

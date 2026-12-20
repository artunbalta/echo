/**
 * An echo with a body and nothing to learn (C119): in a room while its person is away, in the village without a screen,
 * and in a villager. What `Live` does for somebody who plays, without the guessing about them, the scoring and the
 * learning: the past is remembered ten times a second, and twice a second the network is asked and answered.
 *
 * A MIND IS THREE THINGS: the shared network, how this somebody leans at a moment (a live point, a compiled copy of one
 * or an invented one), and how to get there without being stuck, if that has been learned. Which of them it is makes no
 * difference in here, and nothing in here says whose it is.
 *
 * A LINE WAITING FOR AN ANSWER is answered after as long as this somebody takes: the same guess as any other (E),
 * drawn once, when the line has come. What is said is not this file's, nor is whether anything may be said at all.
 */
import { Player, type Command, type GoalNow } from "./act.js";
import { Driver, type Hands } from "./drive.js";
import { History, newEnc, type Enc } from "./encode.js";
import { describe } from "./guess.js";
import { CHI, E_AT, E_N, waitIn } from "./heads.js";
import { newSight, type Net, type Sight } from "./net.js";
import type { Skill } from "./skill.js";
import { DT, T, THINGS } from "./tick.js";

export interface Mind {
  net: Net;
  /** How they lean at a moment like this, from the moment's own place (`Sight.zn`); null: people in general. */
  lean(zn: Float32Array): Float32Array | null;
  skill?: Skill | null;
  rand(): number;
}

export class Echo {
  readonly player: Player;
  readonly driver: Driver;
  /** The moment of the last decision. */
  readonly enc: Enc = newEnc();
  readonly sight: Sight = newSight();
  readonly chi = new Float32Array(THINGS * CHI);
  private hist = new History();
  private left = NaN;

  constructor(readonly mind: Mind, hands: Hands, private may: (pair: number, sight: Sight) => boolean = () => true) {
    this.player = new Player(mind.net, mind.rand, mind.skill ?? null);
    this.driver = new Driver(hands);
  }

  /** The body has just been given to it: it starts from standing, or from going this way already, with no past and nowhere to go. */
  begin(going?: { x: number; y: number; run: boolean }): void {
    this.player.begin(going ? (going.run ? 2 : 1) : 0);
    this.driver.begin(going);
    this.hist.reset();
    this.left = NaN;
  }

  /** A tenth of a second, after its row has been written. Returns the decision, when this was the time of one. */
  tick(row: Float32Array, busy = false): Command | null {
    this.hist.push(row);
    const awaited = row[T.awaited] > 0;
    if (!awaited) this.left = NaN;
    else if (Number.isNaN(this.left)) this.left = this.wait(row);
    else this.left -= DT;
    return this.driver.tick((goal) => this.decide(row, goal), busy);
  }

  /** True in the tick in which it would answer the line that waits. */
  get answers(): boolean {
    return this.left <= 0;
  }
  /** Seconds until it would; NaN while no line waits. Drawn when the line came. */
  get answersIn(): number {
    return this.left;
  }

  /** Seconds since it set off for where it is headed; 0 when it is headed nowhere. */
  goalAge(): number {
    return this.driver.age;
  }

  /** The moment as it stands in `row`, put in `sight` and `chi`: what a decision is made from. */
  see(row: Float32Array): Float32Array | null {
    this.hist.encode(row, this.enc);
    this.mind.net.see(this.enc, row, this.sight);
    describe(this.enc, this.chi);
    return this.mind.lean(this.sight.zn);
  }

  private decide(row: Float32Array, goal: GoalNow): Command {
    const g = this.see(row), { may, sight } = this;
    return this.player.decide(row, sight, this.chi, g, goal, (pair) => may(pair, sight));
  }

  private wait(row: Float32Array): number {
    const g = this.see(row), { e } = this.player.weigh(this.sight, this.chi, g), { rand } = this.mind;
    let u = rand(), c = 0;
    while (c < E_N[2] - 1 && (u -= e[E_AT[2] + c]) > 0) c++;
    return waitIn(c, rand());
  }
}

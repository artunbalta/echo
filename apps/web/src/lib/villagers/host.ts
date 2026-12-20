/**
 * The villagers' lives, off the page's thread (C121): the same village opened a second time here from what the page
 * built (its people, its houses, its sea level), and half a minute of somebody lived whenever it is asked for.
 *
 * All of the thinking is `@echo/sim/villagers`, which the village without a screen runs too. Here is only what a page
 * needs of it: which network this day goes by, and messages. It is written without a worker in it, so that a test can
 * be the other end.
 */
import { Net, Skill, type SkillWeights, type Weights } from "@echo/brain";
import { Ground, type Built } from "@echo/sim/ground";
import { planetAs } from "@echo/sim/planet";
import type { Stretch } from "@echo/sim/stance";
import { Lives, sceneOf } from "@echo/sim/villagers";
import type { Calibration } from "@echo/planet";

import { VILLAGERS, sinceOf } from "./which";

export type ToLives =
  | { kind: "open"; seed: string; cell: string; radiusKm: number; calibration: Calibration }
  /** Who lives here on a day: when the village is built, when a day turns, and when a conversation has changed something. */
  | { kind: "people"; village: Built; day: number }
  | { kind: "ask"; day: number; person: string; tick: number };
export type FromLives =
  /** A day can be asked about. `version` null: nobody lives by a network on it. */
  | { kind: "ready"; day: number; version: string | null }
  | { kind: "stretch"; day: number; person: string; stretch: Stretch | null }
  | { kind: "cannot"; why: string };

export interface Around {
  load(path: string): Promise<unknown>;
  post(m: FromLives, transfer: Transferable[]): void;
}

export class LivesHost {
  private at: Extract<ToLives, { kind: "open" }> | null = null;
  private ground: Ground | null = null;
  private nets = new Map<string, Net>();
  private skills = new Map<string, Skill>();
  private lives: Lives | null = null;
  private day = -1;
  /** One day after another, however long a network takes to come. */
  private turn: Promise<void> = Promise.resolve();

  constructor(private around: Around) {}

  hear(m: ToLives): void {
    if (m.kind === "open") this.at = m;
    else if (m.kind === "people") this.turn = this.turn.then(() => this.people(m.village, m.day)).catch((e: unknown) => this.around.post({ kind: "cannot", why: String((e as Error)?.message ?? e) }, []));
    else this.ask(m.day, m.person, m.tick);
  }

  private async people(village: Built, day: number): Promise<void> {
    const { at, around } = this;
    if (!at) throw new Error("no village was opened");
    // a list that cannot be had is an empty one: nobody lives by a network until it can
    const which = sinceOf(await around.load(VILLAGERS).catch(() => null), day);
    this.day = day;
    if (!which?.net) {
      this.lives = null;
      return around.post({ kind: "ready", day, version: null }, []);
    }
    let net = this.nets.get(which.net), skill: Skill | null = null;
    if (!net) this.nets.set(which.net, (net = new Net((await around.load(which.net)) as Weights)));
    if (which.skill) {
      skill = this.skills.get(which.skill) ?? new Skill((await around.load(which.skill)) as SkillWeights);
      this.skills.set(which.skill, skill);
      // it corrects the guesses of the network it was learned with, and of no other
      if (skill.weights.net !== net.version) skill = null;
    }
    this.ground ??= new Ground(planetAs(at.seed, at.calibration, at.radiusKm), at.cell, day, village);
    this.lives = new Lives(sceneOf(this.ground, at.seed, day, village.changes, village), net, skill, this.lives);
    around.post({ kind: "ready", day, version: this.lives.version }, []);
  }

  private ask(day: number, person: string, tick: number): void {
    const stretch = day === this.day && this.lives ? this.lives.stretch(person, tick) : null;
    this.around.post({ kind: "stretch", day, person, stretch }, stretch?.at ? [stretch.at.buffer as ArrayBuffer] : []);
  }
}

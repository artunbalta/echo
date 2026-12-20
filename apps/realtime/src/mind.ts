/**
 * The minds this server can lend a body (DECISIONS C119): the shared networks it has, and the copy of a person's
 * point that came beside their brief.
 *
 * A COPY BELONGS TO ONE NETWORK. It says how somebody leans at a moment as that network sees moments; under another it
 * means nothing. So a network is found by the version written in its file, never by the file's name and never by
 * which is newest, and when the one a copy is for is not here there is no copy: the body is walked the old way
 * (C104), the person's page is told so and the log says which network was asked for and which there are.
 *
 * WHERE THE FILES ARE. The page fetches its network from `apps/web/public/brain`; this server reads the same folder of
 * the same repository, so the two are of one commit. `packages/brain/weights` comes after it, and `ECHO_BRAIN_DIR` before
 * both, for a server that keeps its files elsewhere. The paths are from this file and not from where the process was
 * started, and are the same from `src`, from `dist` and in the image (`Dockerfile`).
 *
 * WHAT IS KEPT. A network and its waves are the same for everybody and stay for as long as the process does. A copy is one
 * person's: it is read here, held by the room beside their body and nowhere else, never written down and never sent
 * on, and wiped when the keeping ends (`Copy.forget`). Nothing of one is ever logged, a refusal included.
 */
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { Copy, Net, OUT, PARTS, WAVES, Waves, Ways, Z, type Compiled, type SkillWeights, type Weights } from "@echo/brain";
import { STAND_IN, readPen, type CopySeal, type KeepsMsg, type Pen } from "@echo/shared";

/** A shared network, with what it needs to read copies of people's points, and how to get there without being stuck. */
export interface Shared {
  net: Net;
  waves: Waves;
  skill: SkillWeights | null;
}

const HERE = dirname(fileURLToPath(import.meta.url));
const folders = (): string[] => [
  ...(process.env.ECHO_BRAIN_DIR ? [resolve(process.env.ECHO_BRAIN_DIR)] : []),
  resolve(HERE, "../../web/public/brain"),
  resolve(HERE, "../../../packages/brain/weights"),
];

/** Looked for again when a network is missing, no more often than this, ms: the files may have been put there since. */
const AGAIN_MS = 60_000;

interface Found {
  nets: Map<string, string>;
  /** The skills, by the network they were learned with, newest first. */
  skills: Map<string, { path: string; from: number }[]>;
  at: number;
}
let found: Found | null = null;
const open = new Map<string, Shared>();

/** Every file of weights in the folders, by what it says it is. The first of a version counts. */
function look(now: number): Found {
  const nets = new Map<string, string>(), skills: Found["skills"] = new Map();
  for (const dir of folders()) {
    let names: string[];
    try {
      names = readdirSync(dir).filter((n) => n.endsWith(".json")).sort();
    } catch {
      continue; // not every server has every folder
    }
    for (const name of names) {
      const path = join(dir, name);
      try {
        const f = JSON.parse(readFileSync(path, "utf8")) as Partial<Weights & SkillWeights>;
        if (typeof f.version !== "string" || !f.mats) continue;
        if (typeof f.net === "string") skills.set(f.net, [...(skills.get(f.net) ?? []), { path, from: f.fromDay ?? 0 }].sort((a, b) => b.from - a.from));
        else if (f.hyper && !nets.has(f.version)) nets.set(f.version, path);
      } catch (e) {
        console.warn(`[echo] ${path} is not a file of weights: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }
  return (found = { nets, skills, at: now });
}

/** The versions of the shared networks here: what a page may make a copy for. */
export function networks(): string[] {
  return [...(found ?? look(Date.now())).nets.keys()];
}

/** The shared network of this version, or null when this server does not have it. */
export function shared(version: string): Shared | null {
  const had = open.get(version);
  if (had) return had;
  let f = found ?? look(Date.now());
  if (!f.nets.has(version) && Date.now() - f.at > AGAIN_MS) f = look(Date.now());
  const path = f.nets.get(version);
  if (!path) return null;
  try {
    const net = new Net(JSON.parse(readFileSync(path, "utf8")) as Weights);
    const skill = f.skills.get(version)?.[0];
    const s: Shared = { net, waves: new Waves(WAVES, net.hyper.l2, net.version), skill: skill ? (JSON.parse(readFileSync(skill.path, "utf8")) as SkillWeights) : null };
    open.set(version, s);
    return s;
  } catch (e) {
    console.warn(`[echo] the network "${version}" could not be opened: ${e instanceof Error ? e.message : String(e)}`);
    f.nets.delete(version);
    return null;
  }
}

/** Somebody's mind, to play a body by: the network everybody shares and the copy of how this person leans. */
export interface Lent extends Shared {
  copy: Copy;
  /** How they write, where they said yes to that (C129): for how long their echo takes over an answer. */
  pen: Pen | null;
}

/** A leaning no point of anybody's comes near: past this a copy is not a copy of a person. */
const LEAN_MOST = 60;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
/** Half numbers as text: how many, or -1 when it is not that. */
const halves = (v: unknown): number => {
  if (typeof v !== "string" || v.length % 4 || !BASE64.test(v)) return -1;
  const bytes = (v.length / 4) * 3 - (v.endsWith("==") ? 2 : v.endsWith("=") ? 1 : 0);
  return bytes % 2 ? -1 : bytes / 2;
};

/**
 * The copy a page handed in beside its brief, or why it is not used. It must be the very text the web app vouched for,
 * no larger than a copy can be, a copy of a point in every part, for a network that is here, and lean as a person
 * leans. Says nothing of what is in it.
 */
export function readCopy(text: unknown, seal: CopySeal | undefined): { mind: Lent } | { why: Exclude<NonNullable<KeepsMsg["why"]>, "rooms"> } {
  if (!seal || text === undefined || text === null) return { why: "none" };
  if (typeof text !== "string" || Buffer.byteLength(text) > STAND_IN.copyMaxBytes) return { why: "unreadable" };
  if (createHash("sha256").update(text).digest("hex") !== seal.sha256) return { why: "unreadable" };
  const s = shared(seal.net);
  if (!s) return { why: "network" };
  try {
    const raw = JSON.parse(text) as Partial<Compiled> | null;
    if (!raw || raw.kind !== "echo.copy/1" || raw.net !== seal.net) return { why: "unreadable" };
    const { waves, rank, left, right, every, place } = raw, pen = raw.pen === undefined ? null : readPen(raw.pen);
    if (raw.pen !== undefined && !pen) return { why: "unreadable" };
    if (waves !== s.waves.d || typeof rank !== "number" || !Number.isInteger(rank) || rank < 1 || rank > OUT) return { why: "unreadable" };
    if (halves(left) !== waves * rank || halves(right) !== rank * OUT || halves(every) !== OUT) return { why: "unreadable" };
    // where they are along the ways people differ, when this network knows any: all of it, or it is another network's
    const ways = Ways.of(s.net);
    if (ways ? halves(place) !== PARTS.length * ways.k : place !== undefined) return { why: "unreadable" };
    const copy = new Copy({ kind: raw.kind, net: raw.net, waves, rank, left: left!, right: right!, every: every!, ...(place !== undefined ? { place } : {}), kl: NaN, probes: 0 }, s.net, s.waves);
    // what it was made from is not kept beside what was made
    const { c } = copy;
    c.left = c.right = c.every = "";
    delete c.place;
    const z = new Float32Array(Z);
    for (let k = 0; k < 4; k++) {
      z.fill(k / 4);
      if (!copy.lean(z).every((v) => Math.abs(v) <= LEAN_MOST)) return copy.forget(), { why: "unreadable" };
    }
    return { mind: { ...s, copy, pen } };
  } catch {
    return { why: "unreadable" };
  }
}

/**
 * A parcel held for someone for two days, and kept once they leave an email (DECISIONS C115).
 *
 * WHY IT IS REALLY HELD. The page that ends the first game says "Parcel 84a1b2c is held for you for 48
 * hours". Said to everyone about one parcel, or about a parcel nobody wrote down, that is a trick. So each
 * person is drawn a parcel of their own and it is written down (migration 0044): its primary key is the
 * cell, so it cannot be held twice. Where it cannot be written down nothing is promised: this answers null
 * and the page goes back to the plain waitlist.
 *
 * WHICH PARCELS. The founding ones: resolution 4, the size the registry sells until a fifth of them are
 * left, when every parcel still unsold splits into seven (`packages/planet/lib/rounds.ts`). So a parcel
 * held now really is as large as any there will be. Drawn at random like a claim (section 7.1), from land
 * a person can stand on, never from the commons and never one of the villages people share.
 *
 * Without a database a development machine keeps holds in memory, so the page can be worked on. Production
 * never does: a hold that dies with a process is the trick again.
 */
import "server-only";

import { createHash, randomBytes, randomInt } from "node:crypto";
import { PLANET_PARAMS, spawnPointFor } from "@echo/planet";
import { ROOM_VILLAGES } from "@echo/shared";
import { cellToParent, getResolution, isValidCell, latLngToCell } from "h3-js";

import { HOLD_HOURS } from "@/lib/heldParcel";
import { OPEN_VILLAGE } from "@/lib/openVillage";
import { PILOT_DEFAULT_CELL } from "@/lib/pilot";
import { planet } from "@/lib/planet";
import { adminClient } from "@/lib/supabaseAdmin";

export interface Hold {
  cell: string;
  /** What lets the browser that was shown the parcel keep it. Returned once; only its hash is stored. */
  key: string;
  /** When it lapses, in ms. */
  until: number;
}

const SHARED = new Set<string>([OPEN_VILLAGE, PILOT_DEFAULT_CELL, process.env.PILOT_CELL ?? "", ...ROOM_VILLAGES]);
const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

/** Whether a cell is a founding parcel someone could be given: dry, standable, and not a shared place. */
export function holdable(cell: string): boolean {
  if (!isValidCell(cell) || getResolution(cell) !== PLANET_PARAMS.startResolution || SHARED.has(cell)) return false;
  const { commons, field, calibration, landFraction, world } = planet();
  if (commons.reserved.includes(cellToParent(cell, getResolution(commons.reserved[0]!)))) return false;
  if (landFraction(cell) < PLANET_PARAMS.minLandFraction) return false;
  return spawnPointFor(cell, field, calibration, world.radiusKm) !== null;
}

/** A founding parcel at random, evenly over the sphere. Three quarters of the draws are sea. */
export function drawParcel(): string | null {
  const unit = () => randomInt(0, 2 ** 40) / 2 ** 40;
  for (let tries = 0; tries < 400; tries++) {
    const lat = (Math.asin(2 * unit() - 1) * 180) / Math.PI;
    const cell = latLngToCell(lat, unit() * 360 - 180, PLANET_PARAMS.startResolution);
    if (holdable(cell)) return cell;
  }
  return null;
}

const g = globalThis as unknown as { __echoHolds?: Map<string, { until: number }> };

/** Write a hold down. Its end, or "taken" if the cell is somebody's, or null if it cannot be written. */
async function write(cell: string, keyHash: string): Promise<number | "taken" | null> {
  const admin = adminClient();
  if (!admin) {
    if (process.env.NODE_ENV === "production") return null;
    const holds = (g.__echoHolds ??= new Map());
    if ((holds.get(cell)?.until ?? 0) > Date.now()) return "taken";
    const until = Date.now() + HOLD_HOURS * 3_600_000;
    holds.set(cell, { until });
    return until;
  }
  const { data, error } = await admin.rpc("parcel_hold", { p_cell: cell, p_key_hash: keyHash, p_hours: HOLD_HOURS });
  if (error) {
    console.warn(`[parcel] not held: ${error.message}`);
    return null;
  }
  const until = typeof data === "string" ? Date.parse(data) : NaN;
  return Number.isFinite(until) ? until : "taken";
}

/**
 * Hold a parcel for one browser: the one asked for if it is free, otherwise one at random. The one asked
 * for is the parcel they are standing on, or the one they were shown before and let lapse.
 */
export async function holdParcel(want?: string): Promise<Hold | null> {
  const key = randomBytes(16).toString("hex");
  let cell = want && holdable(want) ? want : drawParcel();
  for (let tries = 0; cell && tries < 6; tries++) {
    const until = await write(cell, hashKey(key));
    if (until === null) return null;
    if (until !== "taken") return { cell, key, until };
    cell = drawParcel();
  }
  return null;
}

/** Keep a held parcel for an address on the waitlist: kept just now, already theirs, or not possible. */
export async function keepParcel(parcel: { cell: string; key: string }, email: string): Promise<"kept" | "already" | "no"> {
  const admin = adminClient();
  if (!admin) return "no";
  const { data, error } = await admin.rpc("parcel_keep", { p_cell: parcel.cell, p_key_hash: hashKey(parcel.key), p_email: email });
  if (error) {
    console.error(`[parcel] not kept: ${error.message}`);
    return "no";
  }
  return data === "kept" || data === "already" ? data : "no";
}

/** The cell and key a browser sends back, or null if they are not a pair this could have given out. */
export function parcelClaim(value: unknown): { cell: string; key: string } | null {
  const v = value as { cell?: unknown; key?: unknown } | null;
  if (!v || typeof v !== "object" || typeof v.cell !== "string" || typeof v.key !== "string") return null;
  return /^[0-9a-f]{15}$/.test(v.cell) && /^[0-9a-f]{32}$/.test(v.key) ? { cell: v.cell, key: v.key } : null;
}

/** Whether a parcel has been promised to somebody, so that a claim never hands it to another. */
export async function promised(cell: string): Promise<boolean> {
  const admin = adminClient();
  if (!admin) return (g.__echoHolds?.get(cell)?.until ?? 0) > Date.now();
  const { data, error } = await admin.from("parcel_holds").select("kept_at, held_until").eq("cell", cell).maybeSingle();
  if (error) console.warn(`[parcel] hold unreadable: ${error.message}`);
  const row = data as { kept_at: string | null; held_until: string } | null;
  return Boolean(row && (row.kept_at || Date.parse(row.held_until) > Date.now()));
}

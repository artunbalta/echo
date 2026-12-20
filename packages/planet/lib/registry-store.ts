/**
 * The registry behind one seam, with two backends.
 *
 * The repository's convention, and the right one: a store interface, an in memory implementation
 * that needs no keys and no database, and a durable one that is used when the connection exists.
 * A missing database degrades the world to one process, it does not break the page.
 *
 * The in memory backend is not a stub. It runs the same rules as the SQL: the trigger watches the
 * assignable pool, a landless cell is terminal and never subdivides, and the round closes exactly
 * once. It is a real registry with a short memory, which is what local development wants.
 *
 * IT MEASURES THE LAND ONLY WHEN SOMEBODY ASKS FOR SOME, AND NEVER IN ONE GO. A quarter of a million cells are ten to
 * thirty seconds of work, and a server has one thread: done at once, on the first visit to a server just started, every
 * other request waited behind it, the page's own files among them, and whoever had come stood in a village that learned
 * nothing from them. Who owns what needs no land measured (nobody has claimed any yet), and the rest is done a few
 * milliseconds at a time.
 */

import { cellToChildren } from "h3-js";

import { cellAreaKm2 } from "./geo.js";
import { WORLD_EPOCH, type PlanetParams } from "./manifest.js";
import { classify, type ClaimedParcel, type SqlClient, type WorldRow } from "./registry.js";
import {
  claimParcel as claimInPostgres,
  registryStats,
  runPendingSubdivision,
} from "./registry.js";
import { findAdjacentParcel } from "./referral.js";
import { seedInventory } from "./rounds.js";

export interface RegistryStatus {
  round: number;
  resolution: number;
  /** Assignable parcels still unclaimed. */
  remaining: number;
  /** The round ends when `remaining` falls to this. */
  triggerAt: number;
  /** How many more claims before every remaining parcel splits into seven. Section 9's sentence. */
  untilSplit: number;
  parcelsSold: number;
  atFloor: boolean;
}

export interface RegistryClaim {
  status: "assigned" | "waitlisted";
  parcel?: ClaimedParcel;
  /** True when this claim was the one that ended a round. */
  endedRound?: boolean;
  /** True when the parcel is next to the referrer's. False after a fallback to random. */
  placedAdjacent?: boolean;
}

/** What a claim carries beyond its key. */
export interface ClaimOptions {
  /** What the owner calls themselves. Stored on the parcel; never used to look one up. */
  displayName?: string;
  /** A parcel to try to settle beside (section 7.2). */
  referrerParcel?: string;
  /** Whether a parcel is promised to somebody else, held or kept (web DECISIONS C115). */
  promised?: (cell: string) => Promise<boolean>;
}

export interface ParcelRegistry {
  world(): WorldRow;
  status(): Promise<RegistryStatus>;
  /**
   * Claim a parcel. With a referrer, try to place the arrival beside them first (section 7.2).
   *
   * A failed adjacency is not an error and must not be silent: the caller gets placedAdjacent false
   * and is expected to say plainly that no land was free near their friend, which is what section
   * 7.2 asks for and is a better outcome than a mystery.
   */
  /**
   * `ownerId` IS THE KEY AND IT IS NOT A NAME (SOC-2.B). The claim route used to pass the trimmed
   * typed display name here, so two people called Sam were one owner and the claim page's "exactly
   * one owner, permanently" was backed by a string anybody could retype. What someone calls
   * themselves goes in `displayName`, which is stored and shown and decides nothing.
   */
  claim(ownerId: string, options?: ClaimOptions): Promise<RegistryClaim>;
  parcelOf(ownerId: string): Promise<ClaimedParcel | null>;
  /**
   * The most recently claimed parcels, for lighting the globe. Newest first.
   *
   * **THE OWNER ID IS NOT IN HERE, and it used to be.** Both consumers — `HeroPlanet` and
   * `ClaimClient` — type the response as `{ h3Index }` and map straight to `c.h3Index`, so the owner
   * id was never read by anything; it was simply serialised. `/api/planet/status` is unauthenticated
   * and `force-dynamic`, and it passes a limit of 1500, so what was actually published was up to
   * fifteen hundred owner ids to anyone who asked.
   *
   * WHAT MADE IT SERIOUS WAS THE FIX ABOVE. While `ownerId` was the trimmed typed display name, this
   * leaked first names. SOC-2.B made the owner id the canonical user key — correctly — and in doing
   * so converted this endpoint from publishing first names into publishing **the key every
   * `BehavioralEvent` is written under**, which is also the only thing `/api/agent/persona`,
   * `/api/telemetry/recent` and `/api/account/delete` ask for before answering. Neither half of that
   * was wrong on its own.
   */
  recentlyClaimed(limit: number): Promise<Array<{ h3Index: string }>>;
}

// ── in memory ───────────────────────────────────────────────────────────────────

interface MemoryCell {
  resolution: number;
  assignable: boolean;
  terminal: boolean;
  landFraction: number;
}

/** mulberry32. Seeded so a local world is reproducible; the SQL backend uses Postgres random(). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How long it measures before it lets others have the thread, milliseconds. */
const SLICE_MS = 8;

export class MemoryRegistry implements ParcelRegistry {
  private readonly cells = new Map<string, MemoryCell>();
  private readonly assignablePool: string[] = [];
  private readonly parcels = new Map<string, ClaimedParcel & { ownerId: string }>();
  private readonly byOwner = new Map<string, string>();
  private readonly order: string[] = [];
  private round = 1;
  private resolution: number;
  private triggerAt = 0;
  private random: () => number;
  private measuring: Promise<void> | null = null;

  constructor(
    private readonly manifest: WorldRow,
    private readonly landFraction: (cell: string) => number,
    seed = 0x91a7,
    /** Told once the land is measured, and how long that took. */
    private readonly onMeasured?: (ms: number) => void,
  ) {
    this.resolution = manifest.startResolution;
    this.random = mulberry32(seed);
  }

  /** The inventory of the first round: measured once, on being asked for. */
  private measured(): Promise<void> {
    return (this.measuring ??= this.measure());
  }
  private async measure(): Promise<void> {
    const began = Date.now(), { startResolution, reserved } = this.manifest;
    let until = began + SLICE_MS;
    for (const cell of seedInventory(startResolution, reserved)) {
      this.add(cell, startResolution);
      if (Date.now() < until) continue;
      await new Promise<void>((on) => setTimeout(on));
      until = Date.now() + SLICE_MS;
    }
    this.openRound();
    this.onMeasured?.(Date.now() - began);
  }

  private add(cell: string, resolution: number): void {
    const land = this.landFraction(cell);
    const kind = classify(land, this.manifest.minLandFraction);
    this.cells.set(cell, { resolution, landFraction: land, ...kind });
    if (kind.assignable) this.assignablePool.push(cell);
  }

  private openRound(): void {
    this.triggerAt = Math.floor(this.manifest.triggerFraction * this.assignablePool.length);
  }

  world(): WorldRow {
    return this.manifest;
  }

  async status(): Promise<RegistryStatus> {
    await this.measured();
    return {
      round: this.round,
      resolution: this.resolution,
      remaining: this.assignablePool.length,
      triggerAt: this.triggerAt,
      untilSplit: Math.max(0, this.assignablePool.length - this.triggerAt),
      parcelsSold: this.parcels.size,
      atFloor: this.resolution >= this.manifest.floorResolution,
    };
  }

  async claim(ownerId: string, options: ClaimOptions = {}): Promise<RegistryClaim> {
    const { displayName, referrerParcel, promised } = options;
    await this.measured();
    const existing = this.byOwner.get(ownerId);
    if (existing) return { status: "assigned", parcel: this.parcels.get(existing)! };
    if (this.assignablePool.length === 0) return { status: "waitlisted" };

    let cell: string | undefined;
    let placedAdjacent = false;

    if (referrerParcel) {
      const near = findAdjacentParcel({
        referrerParcel,
        currentResolution: this.resolution,
        isAvailable: (candidate) => this.cells.get(candidate)?.assignable === true,
        choose: (candidates) => candidates[Math.floor(this.random() * candidates.length)]!,
      });
      if (near.cell && this.assignablePool.includes(near.cell)) {
        cell = near.cell;
        placedAdjacent = true;
      }
    }

    // Random by default, and after a referral that found nothing free nearby.
    const draw = () => this.assignablePool[Math.floor(this.random() * this.assignablePool.length)]!;
    cell ??= draw();
    if (promised) {
      for (let tries = 0; tries < 20 && (await promised(cell)); tries++) {
        cell = draw();
        placedAdjacent = false;
      }
      // Asking took time, and another claim may have gone through meanwhile.
      if (this.byOwner.has(ownerId) || !this.assignablePool.includes(cell)) return this.claim(ownerId, options);
    }

    // Swap remove, so a uniformly random draw costs nothing and never leaves a hole.
    const index = this.assignablePool.indexOf(cell);
    this.assignablePool[index] = this.assignablePool[this.assignablePool.length - 1]!;
    this.assignablePool.pop();

    const record = this.cells.get(cell)!;
    this.cells.delete(cell);
    const parcel: ClaimedParcel = {
      h3Index: cell,
      resolution: record.resolution,
      landFraction: record.landFraction,
      areaKm2: cellAreaKm2(cell, this.manifest.radiusKm),
      roundAssigned: this.round,
      displayName,
    };
    this.parcels.set(cell, { ...parcel, ownerId });
    this.byOwner.set(ownerId, cell);
    this.order.unshift(cell);

    const atFloor = this.resolution >= this.manifest.floorResolution;
    const endedRound = !atFloor && this.assignablePool.length <= this.triggerAt;
    if (endedRound) this.subdivide();
    return { status: "assigned", parcel, endedRound, placedAdjacent };
  }

  private subdivide(): void {
    const parents: string[] = [];
    for (const [cell, record] of this.cells) {
      if (!record.terminal && record.resolution === this.resolution) parents.push(cell);
    }
    for (const parent of parents) {
      this.cells.delete(parent);
      const at = this.assignablePool.indexOf(parent);
      if (at >= 0) {
        this.assignablePool[at] = this.assignablePool[this.assignablePool.length - 1]!;
        this.assignablePool.pop();
      }
      for (const child of cellToChildren(parent, this.resolution + 1)) {
        this.add(child, this.resolution + 1);
      }
    }
    this.resolution += 1;
    this.round += 1;
    this.openRound();
  }

  async parcelOf(ownerId: string): Promise<ClaimedParcel | null> {
    const cell = this.byOwner.get(ownerId);
    return cell ? this.parcels.get(cell)! : null;
  }

  async recentlyClaimed(limit: number): Promise<Array<{ h3Index: string }>> {
    return this.order.slice(0, limit).map((cell) => ({ h3Index: this.parcels.get(cell)!.h3Index }));
  }
}

// ── postgres ────────────────────────────────────────────────────────────────────

/**
 * The durable backend. Every method is a thin call into lib/registry.ts, which holds the SQL and
 * the advisory locking, so there is one implementation of the rules and this is only plumbing.
 */
export class PostgresRegistry implements ParcelRegistry {
  constructor(
    private readonly db: SqlClient,
    private readonly manifest: WorldRow,
    private readonly landFraction: (cell: string) => number,
  ) {}

  world(): WorldRow {
    return this.manifest;
  }

  async status(): Promise<RegistryStatus> {
    const stats = await registryStats(this.db);
    const open = stats.openRound;
    return {
      round: open?.n ?? 0,
      resolution: open?.resolution ?? this.manifest.floorResolution,
      remaining: stats.assignable,
      triggerAt: open?.triggerAt ?? 0,
      untilSplit: Math.max(0, stats.assignable - (open?.triggerAt ?? 0)),
      parcelsSold: stats.parcels,
      atFloor: (open?.resolution ?? this.manifest.floorResolution) >= this.manifest.floorResolution,
    };
  }

  async claim(ownerId: string, options: ClaimOptions = {}): Promise<RegistryClaim> {
    void options.referrerParcel;
    const mine = await this.parcelOf(ownerId);
    if (mine) return { status: "assigned", parcel: mine };

    const result = await claimInPostgres(this.db, {
      ownerId,
      displayName: options.displayName,
      world: this.manifest,
      landFraction: this.landFraction,
    });
    if (result.status === "waitlisted") return { status: "waitlisted" };
    return { status: "assigned", parcel: result.parcel, endedRound: Boolean(result.subdivision) };
  }

  /** Run any restock the last claim left pending. Safe and cheap when there is nothing to do. */
  async settle(): Promise<void> {
    await runPendingSubdivision(this.db, this.manifest, this.landFraction);
  }

  async parcelOf(ownerId: string): Promise<ClaimedParcel | null> {
    const { rows } = await this.db.query<{
      h3_index: string; resolution: number; land_fraction: number; area_km2: number;
      round_assigned: number; display_name: string | null;
    }>(
      `select h3_index, resolution, land_fraction, area_km2, round_assigned, display_name
         from parcels where owner_id = $1 limit 1`,
      [ownerId],
    );
    const row = rows[0];
    return row
      ? {
          h3Index: row.h3_index,
          resolution: row.resolution,
          landFraction: row.land_fraction,
          areaKm2: row.area_km2,
          roundAssigned: row.round_assigned,
          displayName: row.display_name ?? undefined,
        }
      : null;
  }

  async recentlyClaimed(limit: number): Promise<Array<{ h3Index: string }>> {
    // `owner_id` is not SELECTed rather than selected and dropped: the column a query does not ask
    // for cannot be leaked by a later author who adds it back to the mapped object out of symmetry.
    const { rows } = await this.db.query<{ h3_index: string }>(
      `select h3_index from parcels order by assigned_at desc limit $1`,
      [limit],
    );
    return rows.map((r) => ({ h3Index: r.h3_index }));
  }
}

/** The manifest a memory world runs on, built from the params and a calibrated terrain. */
export function memoryWorld(
  params: PlanetParams,
  seed: string,
  seaLevel: number,
  peakElevation: number,
  commons: string[],
  reserved: string[],
): WorldRow {
  return {
    ...params,
    id: "echo-local",
    seed,
    terrainVersion: 1,
    seaLevel,
    peakElevation,
    commons,
    reserved,
    // Not `new Date()`. C24: the epoch is a property of the world, and a memory world rebuilt on
    // every cold start would otherwise hand each serverless instance its own morning.
    createdAt: WORLD_EPOCH,
  };
}

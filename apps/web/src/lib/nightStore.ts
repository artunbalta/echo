import "server-only";

/**
 * Where a night is kept (DECISIONS C131, migration 0045): the night, its guests, who met whom, what each
 * said of the others, and the walks of those who said yes.
 *
 * TWO BACKENDS, ONE SHAPE, as `villageStore.ts`: Supabase through the service role wherever it is
 * configured, and an in-process store when `VILLAGE_STORE=memory` (tests and a rehearsal on one machine).
 * A read that could not be made is `undefined`; one that found nothing is `null`. A write says whether it
 * was made.
 *
 * WHAT IS NEVER HERE: the link a guest was given (only its SHA-256), and anything a guest said in a line.
 */
import { adminClient } from "./supabaseAdmin";

export interface NightRow {
  id: string;
  cell: string;
  code: string;
  start: number;
  end: number;
  reveal: number;
  madeBy: string | null;
  madeAt: number;
}

export interface GuestRow {
  night: string;
  n: number;
  keyHash: string;
  subject: string | null;
  adult: boolean;
  track: boolean;
  enteredAt: number | null;
  leftAt: number | null;
  stayed: boolean;
  removedAt: number | null;
  again: boolean | null;
  contact: string | null;
  answeredAt: number | null;
}

export interface PairRow {
  a: number;
  b: number;
  first: number | null;
  s: number;
  talked: boolean;
}

export interface VoteRow {
  from: number;
  to: number;
  yes: boolean | null;
  block: boolean;
  at: number;
}

export interface NightStore {
  kind: "memory" | "supabase";
  /** A night, and a key's hash for each of its guests, 1 to `hashes.length`. */
  make(night: NightRow, hashes: string[]): Promise<boolean>;
  nights(limit: number): Promise<NightRow[] | undefined>;
  night(id: string): Promise<NightRow | null | undefined>;
  setHours(id: string, start: number, end: number, reveal: number): Promise<boolean>;
  byKey(hash: string): Promise<GuestRow | null | undefined>;
  guests(night: string): Promise<GuestRow[] | undefined>;
  setKey(night: string, n: number, hash: string): Promise<boolean>;
  /** Coming in: their yes to being an adult, their yes or no to the walk (a no takes what was kept), and who they are if they had an identity. */
  enter(night: string, n: number, e: { subject: string | null; track: boolean; at: number }): Promise<boolean>;
  remove(night: string, n: number, at: number): Promise<boolean>;
  /** What the room saw of who was in, and at the end who stayed. */
  seen(night: string, seen: { n: number; in: number; out: number | null }[], stayed: number[] | null): Promise<boolean>;
  /** Pairs as the room has them: the longest time, the first meeting, a line once passed stays passed. */
  savePairs(night: string, pairs: PairRow[]): Promise<boolean>;
  pairs(night: string): Promise<PairRow[] | undefined>;
  block(night: string, from: number, to: number, at: number): Promise<boolean>;
  vote(night: string, from: number, to: number, yes: boolean | null, at: number): Promise<boolean>;
  votes(night: string): Promise<VoteRow[] | undefined>;
  answer(night: string, n: number, again: boolean | null, contact: string | null, at: number): Promise<boolean>;
  /** A stretch of a walk: kept only if its guest said yes. */
  saveTrack(night: string, n: number, part: number, bytes: Uint8Array): Promise<boolean>;
  tracks(night: string): Promise<{ n: number; part: number; bytes: number }[] | undefined>;
  /** "Delete this night": the guest's row, and with it every pair, vote and walk of theirs, on both sides. */
  erase(night: string, n: number): Promise<boolean>;
  forgetSubject(subject: string): Promise<boolean>;
  /** Contacts left past their days after the answers were shown: erased. */
  purgeContacts(now: number, days: number): Promise<boolean>;
}

const iso = (ms: number) => new Date(ms).toISOString();
const ms = (v: unknown): number | null => (typeof v === "string" ? Date.parse(v) : null);

// ── in-process ────────────────────────────────────────────────────────────────────

interface Memory {
  nights: Map<string, NightRow>;
  guests: Map<string, GuestRow>;
  pairs: Map<string, PairRow & { night: string }>;
  votes: Map<string, VoteRow & { night: string }>;
  tracks: Map<string, { night: string; n: number; part: number; bytes: Uint8Array }>;
}

const shared = globalThis as typeof globalThis & { __echoNightStore?: Memory };
const memory: Memory = (shared.__echoNightStore ??= { nights: new Map(), guests: new Map(), pairs: new Map(), votes: new Map(), tracks: new Map() });
const gk = (night: string, n: number) => `${night}|${n}`;
const pk = (night: string, a: number, b: number) => `${night}|${Math.min(a, b)}|${Math.max(a, b)}`;
const vk = (night: string, from: number, to: number) => `${night}|${from}|${to}`;

/** For tests: empty the in-process store. */
export function resetNightMemory(): void {
  memory.nights.clear();
  memory.guests.clear();
  memory.pairs.clear();
  memory.votes.clear();
  memory.tracks.clear();
}

/** For tests: what the in-process store holds, as the tables would. */
export function nightMemoryRows(): { guests: number; pairs: number; votes: number; tracks: { night: string; n: number; part: number }[] } {
  return { guests: memory.guests.size, pairs: memory.pairs.size, votes: memory.votes.size, tracks: [...memory.tracks.values()].map((t) => ({ night: t.night, n: t.n, part: t.part })) };
}

function dropGuest(night: string, n: number): void {
  memory.guests.delete(gk(night, n));
  for (const [k, p] of memory.pairs) if (p.night === night && (p.a === n || p.b === n)) memory.pairs.delete(k);
  for (const [k, v] of memory.votes) if (v.night === night && (v.from === n || v.to === n)) memory.votes.delete(k);
  for (const [k, t] of memory.tracks) if (t.night === night && t.n === n) memory.tracks.delete(k);
}

function memoryStore(): NightStore {
  const guest = (night: string, n: number) => memory.guests.get(gk(night, n));
  return {
    kind: "memory",
    async make(night, hashes) {
      if (memory.nights.has(night.id) || [...memory.nights.values()].some((x) => x.code === night.code)) return false;
      if (hashes.some((h) => [...memory.guests.values()].some((g) => g.keyHash === h))) return false;
      memory.nights.set(night.id, { ...night });
      hashes.forEach((keyHash, i) =>
        memory.guests.set(gk(night.id, i + 1), { night: night.id, n: i + 1, keyHash, subject: null, adult: false, track: false, enteredAt: null, leftAt: null, stayed: false, removedAt: null, again: null, contact: null, answeredAt: null }),
      );
      return true;
    },
    async nights(limit) {
      return [...memory.nights.values()].sort((a, b) => b.start - a.start).slice(0, limit).map((x) => ({ ...x }));
    },
    async night(id) {
      const x = memory.nights.get(id);
      return x ? { ...x } : null;
    },
    async setHours(id, start, end, reveal) {
      const x = memory.nights.get(id);
      if (!x) return false;
      memory.nights.set(id, { ...x, start, end, reveal });
      return true;
    },
    async byKey(hash) {
      const g = [...memory.guests.values()].find((x) => x.keyHash === hash);
      return g ? { ...g } : null;
    },
    async guests(night) {
      return [...memory.guests.values()].filter((g) => g.night === night).sort((a, b) => a.n - b.n).map((g) => ({ ...g }));
    },
    async setKey(night, n, hash) {
      const g = guest(night, n);
      if (!g || [...memory.guests.values()].some((x) => x.keyHash === hash)) return false;
      g.keyHash = hash;
      return true;
    },
    async enter(night, n, e) {
      const g = guest(night, n);
      if (!g) return false;
      g.adult = true;
      g.track = e.track;
      if (e.subject) g.subject = e.subject;
      g.enteredAt ??= e.at;
      if (!e.track) for (const [k, t] of memory.tracks) if (t.night === night && t.n === n) memory.tracks.delete(k);
      return true;
    },
    async remove(night, n, at) {
      const g = guest(night, n);
      if (!g) return false;
      g.removedAt ??= at;
      return true;
    },
    async seen(night, seen, stayed) {
      for (const s of seen) {
        const g = guest(night, s.n);
        if (!g) continue;
        g.enteredAt = g.enteredAt === null ? s.in : Math.min(g.enteredAt, s.in);
        g.leftAt = s.out;
      }
      for (const n of stayed ?? []) {
        const g = guest(night, n);
        if (g) g.stayed = true;
      }
      return true;
    },
    async savePairs(night, pairs) {
      for (const p of pairs) {
        if (!guest(night, p.a) || !guest(night, p.b) || p.a === p.b) continue;
        const k = pk(night, p.a, p.b);
        const was = memory.pairs.get(k);
        const firsts = [was?.first, p.first].filter((x): x is number => typeof x === "number");
        memory.pairs.set(k, { night, a: Math.min(p.a, p.b), b: Math.max(p.a, p.b), first: firsts.length ? Math.min(...firsts) : null, s: Math.max(was?.s ?? 0, p.s), talked: !!was?.talked || p.talked });
      }
      return true;
    },
    async pairs(night) {
      return [...memory.pairs.values()].filter((p) => p.night === night).map(({ night: _n, ...p }) => ({ ...p }));
    },
    async block(night, from, to, at) {
      if (!guest(night, from) || !guest(night, to) || from === to) return false;
      const k = vk(night, from, to);
      const was = memory.votes.get(k);
      memory.votes.set(k, { night, from, to, yes: was?.yes ?? null, block: true, at });
      return true;
    },
    async vote(night, from, to, yes, at) {
      if (!guest(night, from) || !guest(night, to) || from === to) return false;
      const k = vk(night, from, to);
      const was = memory.votes.get(k);
      memory.votes.set(k, { night, from, to, yes, block: was?.block ?? false, at });
      return true;
    },
    async votes(night) {
      return [...memory.votes.values()].filter((v) => v.night === night).map(({ night: _n, ...v }) => ({ ...v }));
    },
    async answer(night, n, again, contact, at) {
      const g = guest(night, n);
      if (!g) return false;
      g.again = again;
      g.contact = contact;
      g.answeredAt = at;
      return true;
    },
    async saveTrack(night, n, part, bytes) {
      const g = guest(night, n);
      if (!g || !g.track) return false;
      memory.tracks.set(`${night}|${n}|${part}`, { night, n, part, bytes: new Uint8Array(bytes) });
      return true;
    },
    async tracks(night) {
      return [...memory.tracks.values()].filter((t) => t.night === night).map((t) => ({ n: t.n, part: t.part, bytes: t.bytes.byteLength }));
    },
    async erase(night, n) {
      if (!guest(night, n)) return true;
      dropGuest(night, n);
      return true;
    },
    async forgetSubject(subject) {
      for (const g of [...memory.guests.values()]) if (g.subject === subject) dropGuest(g.night, g.n);
      return true;
    },
    async purgeContacts(now, days) {
      for (const x of memory.nights.values()) {
        if (x.reveal + days * 86_400_000 > now) continue;
        for (const g of memory.guests.values()) if (g.night === x.id) g.contact = null;
      }
      return true;
    },
  };
}

// ── Supabase ──────────────────────────────────────────────────────────────────────

type GuestDb = {
  night_id: string;
  n: number;
  key_hash: string;
  subject: string | null;
  adult: boolean;
  track: boolean;
  entered_at: string | null;
  left_at: string | null;
  stayed: boolean;
  removed_at: string | null;
  again: boolean | null;
  contact: string | null;
  answered_at: string | null;
};
const GUEST_COLUMNS = "night_id, n, key_hash, subject, adult, track, entered_at, left_at, stayed, removed_at, again, contact, answered_at";
const guestOf = (r: GuestDb): GuestRow => ({
  night: r.night_id,
  n: r.n,
  keyHash: r.key_hash,
  subject: r.subject,
  adult: r.adult,
  track: r.track,
  enteredAt: ms(r.entered_at),
  leftAt: ms(r.left_at),
  stayed: r.stayed,
  removedAt: ms(r.removed_at),
  again: r.again,
  contact: r.contact,
  answeredAt: ms(r.answered_at),
});
type NightDb = { id: string; cell: string; code: string; start_at: string; end_at: string; reveal_at: string; made_by: string | null; made_at: string };
const NIGHT_COLUMNS = "id, cell, code, start_at, end_at, reveal_at, made_by, made_at";
const nightOf = (r: NightDb): NightRow => ({ id: r.id, cell: r.cell, code: r.code, start: Date.parse(r.start_at), end: Date.parse(r.end_at), reveal: Date.parse(r.reveal_at), madeBy: r.made_by, madeAt: Date.parse(r.made_at) });

function supabaseStore(): NightStore | null {
  const admin = adminClient();
  if (!admin) return null;
  const warn = (what: string, message: string) => console.warn(`[night-store] ${what} failed: ${message}`);
  const numbers = async (night: string): Promise<Set<number> | undefined> => {
    const { data, error } = await admin.from("night_guests").select("n").eq("night_id", night);
    if (error) return warn("guests", error.message), undefined;
    return new Set((data as { n: number }[]).map((r) => r.n));
  };
  return {
    kind: "supabase",
    async make(night, hashes) {
      const { error } = await admin
        .from("nights")
        .insert({ id: night.id, cell: night.cell, code: night.code, start_at: iso(night.start), end_at: iso(night.end), reveal_at: iso(night.reveal), made_by: night.madeBy, made_at: iso(night.madeAt) });
      if (error) return warn("make", error.message), false;
      const { error: e2 } = await admin.from("night_guests").insert(hashes.map((key_hash, i) => ({ night_id: night.id, n: i + 1, key_hash })));
      if (e2) {
        warn("make guests", e2.message);
        await admin.from("nights").delete().eq("id", night.id);
        return false;
      }
      return true;
    },
    async nights(limit) {
      const { data, error } = await admin.from("nights").select(NIGHT_COLUMNS).order("start_at", { ascending: false }).limit(limit);
      if (error) return warn("nights", error.message), undefined;
      return (data as NightDb[]).map(nightOf);
    },
    async night(id) {
      const { data, error } = await admin.from("nights").select(NIGHT_COLUMNS).eq("id", id).maybeSingle();
      if (error) return warn("night", error.message), undefined;
      return data ? nightOf(data as NightDb) : null;
    },
    async setHours(id, start, end, reveal) {
      const { error } = await admin.from("nights").update({ start_at: iso(start), end_at: iso(end), reveal_at: iso(reveal) }).eq("id", id);
      if (error) return warn("setHours", error.message), false;
      return true;
    },
    async byKey(hash) {
      const { data, error } = await admin.from("night_guests").select(GUEST_COLUMNS).eq("key_hash", hash).maybeSingle();
      if (error) return warn("byKey", error.message), undefined;
      return data ? guestOf(data as GuestDb) : null;
    },
    async guests(night) {
      const { data, error } = await admin.from("night_guests").select(GUEST_COLUMNS).eq("night_id", night).order("n");
      if (error) return warn("guests", error.message), undefined;
      return (data as GuestDb[]).map(guestOf);
    },
    async setKey(night, n, hash) {
      const { error } = await admin.from("night_guests").update({ key_hash: hash }).eq("night_id", night).eq("n", n);
      if (error) return warn("setKey", error.message), false;
      return true;
    },
    async enter(night, n, e) {
      const { data, error } = await admin.from("night_guests").select("entered_at").eq("night_id", night).eq("n", n).maybeSingle();
      if (error || !data) return warn("enter", error?.message ?? "no guest"), false;
      const patch: Record<string, unknown> = { adult: true, track: e.track };
      if (e.subject) patch.subject = e.subject;
      if (!(data as { entered_at: string | null }).entered_at) patch.entered_at = iso(e.at);
      const { error: e2 } = await admin.from("night_guests").update(patch).eq("night_id", night).eq("n", n);
      if (e2) return warn("enter", e2.message), false;
      if (!e.track) {
        const { error: e3 } = await admin.from("night_tracks").delete().eq("night_id", night).eq("n", n);
        if (e3) return warn("enter tracks", e3.message), false;
      }
      return true;
    },
    async remove(night, n, at) {
      const { error } = await admin.from("night_guests").update({ removed_at: iso(at) }).eq("night_id", night).eq("n", n).is("removed_at", null);
      if (error) return warn("remove", error.message), false;
      return true;
    },
    async seen(night, seen, stayed) {
      const { data, error } = await admin.from("night_guests").select("n, entered_at").eq("night_id", night);
      if (error) return warn("seen", error.message), false;
      const had = new Map((data as { n: number; entered_at: string | null }[]).map((r) => [r.n, ms(r.entered_at)]));
      for (const s of seen) {
        if (!had.has(s.n)) continue;
        const was = had.get(s.n);
        const patch: Record<string, unknown> = { left_at: s.out === null ? null : iso(s.out) };
        if (was === null || was === undefined || s.in < was) patch.entered_at = iso(s.in);
        const { error: e2 } = await admin.from("night_guests").update(patch).eq("night_id", night).eq("n", s.n);
        if (e2) return warn("seen", e2.message), false;
      }
      if (stayed?.length) {
        const { error: e3 } = await admin.from("night_guests").update({ stayed: true }).eq("night_id", night).in("n", stayed);
        if (e3) return warn("stayed", e3.message), false;
      }
      return true;
    },
    async savePairs(night, pairs) {
      if (!pairs.length) return true;
      const here = await numbers(night);
      if (!here) return false;
      const { data, error } = await admin.from("night_pairs").select("a, b, first_at, seconds, talked").eq("night_id", night);
      if (error) return warn("pairs", error.message), false;
      const was = new Map((data as { a: number; b: number; first_at: string | null; seconds: number; talked: boolean }[]).map((r) => [`${r.a}:${r.b}`, r]));
      const rows = pairs
        .filter((p) => p.a !== p.b && here.has(p.a) && here.has(p.b))
        .map((p) => {
          const a = Math.min(p.a, p.b);
          const b = Math.max(p.a, p.b);
          const w = was.get(`${a}:${b}`);
          const firsts = [ms(w?.first_at ?? null), p.first].filter((x): x is number => typeof x === "number");
          return { night_id: night, a, b, first_at: firsts.length ? iso(Math.min(...firsts)) : null, seconds: Math.max(w?.seconds ?? 0, p.s), talked: !!w?.talked || p.talked };
        });
      if (!rows.length) return true;
      const { error: e2 } = await admin.from("night_pairs").upsert(rows, { onConflict: "night_id,a,b" });
      if (e2) return warn("savePairs", e2.message), false;
      return true;
    },
    async pairs(night) {
      const { data, error } = await admin.from("night_pairs").select("a, b, first_at, seconds, talked").eq("night_id", night);
      if (error) return warn("pairs", error.message), undefined;
      return (data as { a: number; b: number; first_at: string | null; seconds: number; talked: boolean }[]).map((r) => ({ a: r.a, b: r.b, first: ms(r.first_at), s: r.seconds, talked: r.talked }));
    },
    async block(night, from, to, at) {
      const { error } = await admin.from("night_votes").upsert({ night_id: night, from_n: from, to_n: to, block: true, updated_at: iso(at) }, { onConflict: "night_id,from_n,to_n" });
      if (error) return warn("block", error.message), false;
      return true;
    },
    async vote(night, from, to, yes, at) {
      const { error } = await admin.from("night_votes").upsert({ night_id: night, from_n: from, to_n: to, yes, updated_at: iso(at) }, { onConflict: "night_id,from_n,to_n" });
      if (error) return warn("vote", error.message), false;
      return true;
    },
    async votes(night) {
      const { data, error } = await admin.from("night_votes").select("from_n, to_n, yes, block, updated_at").eq("night_id", night);
      if (error) return warn("votes", error.message), undefined;
      return (data as { from_n: number; to_n: number; yes: boolean | null; block: boolean; updated_at: string }[]).map((r) => ({ from: r.from_n, to: r.to_n, yes: r.yes, block: r.block, at: Date.parse(r.updated_at) }));
    },
    async answer(night, n, again, contact, at) {
      const { error } = await admin.from("night_guests").update({ again, contact, answered_at: iso(at) }).eq("night_id", night).eq("n", n);
      if (error) return warn("answer", error.message), false;
      return true;
    },
    async saveTrack(night, n, part, bytes) {
      const { data, error } = await admin.from("night_guests").select("track").eq("night_id", night).eq("n", n).maybeSingle();
      if (error) return warn("saveTrack", error.message), false;
      if (!data || !(data as { track: boolean }).track) return false;
      const { error: e2 } = await admin
        .from("night_tracks")
        .upsert({ night_id: night, n, part, bytes: `\\x${Buffer.from(bytes).toString("hex")}` }, { onConflict: "night_id,n,part", ignoreDuplicates: true });
      if (e2) return warn("saveTrack", e2.message), false;
      return true;
    },
    async tracks(night) {
      const { data, error } = await admin.from("night_tracks").select("n, part, bytes").eq("night_id", night);
      if (error) return warn("tracks", error.message), undefined;
      return (data as { n: number; part: number; bytes: string }[]).map((r) => ({ n: r.n, part: r.part, bytes: Math.max(0, (r.bytes.length - 2) / 2) }));
    },
    async erase(night, n) {
      const { error } = await admin.from("night_guests").delete().eq("night_id", night).eq("n", n);
      if (error) return warn("erase", error.message), false;
      return true;
    },
    async forgetSubject(subject) {
      const { error } = await admin.from("night_guests").delete().eq("subject", subject);
      if (error) return warn("forgetSubject", error.message), false;
      return true;
    },
    async purgeContacts(now, days) {
      const { data, error } = await admin.from("nights").select("id").lt("reveal_at", iso(now - days * 86_400_000));
      if (error) return warn("purge", error.message), false;
      const ids = (data as { id: string }[]).map((r) => r.id);
      if (!ids.length) return true;
      const { error: e2 } = await admin.from("night_guests").update({ contact: null }).in("night_id", ids).not("contact", "is", null);
      if (e2) return warn("purge", e2.message), false;
      return true;
    },
  };
}

/** The store for this process, or null when there is none to use. */
export function nightStore(): NightStore | null {
  return process.env.VILLAGE_STORE === "memory" ? memoryStore() : supabaseStore();
}

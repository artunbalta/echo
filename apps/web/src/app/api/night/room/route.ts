/**
 * What a night's room tells the web app, signed with a word of its own (DECISIONS C131): `POST
 * /api/night/room`. Who is in, who met whom, who stopped seeing whom and what the host was told, every ten
 * seconds and at the end; a stretch of a walk now and then, kept only for a guest who said yes. Answered
 * with the night's hours, who is out, and who stopped seeing whom; and to a room that has just come up
 * (`hello`), what the last one knew, so a restart loses nobody's meetings.
 */
import { NextResponse } from "next/server";
import { NIGHT, worldKey, type NightSync, type NightTrackPart } from "@echo/shared";
import { verifyNightRoom } from "@echo/shared/standin";
import { worldClock, worldDayIndex, WORLD_EPOCH } from "@echo/planet";

import { nightData, roomAnswer } from "@/lib/night";
import { nightStore } from "@/lib/nightStore";
import { identitySecrets } from "@/lib/subject";
import { villageStore } from "@/lib/villageStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const no = (error: string, status: number) => NextResponse.json({ error }, { status });
const int = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const time = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

export async function POST(req: Request) {
  const text = await req.text();
  if (text.length > 200_000 || !verifyNightRoom(text, req.headers.get("x-echo-room"), identitySecrets())) return no("unsigned", 401);
  let m: NightSync | NightTrackPart;
  try {
    m = JSON.parse(text);
  } catch {
    return no("bad_request", 400);
  }
  const store = nightStore();
  if (!store) return no("no_store", 503);
  if (!m || typeof m.night !== "string") return no("bad_request", 400);
  const night = await store.night(m.night);
  if (night === undefined) return no("unavailable", 503);
  if (night === null || m.code !== night.code) return no("not_found", 404);
  const now = Date.now();

  if (m.kind === "track") {
    const bytes = typeof m.bytes === "string" ? Buffer.from(m.bytes, "base64") : null;
    // Whole samples only, and no more than a stretch holds; kept only where the guest said yes (the store asks).
    if (!int(m.n, 1, NIGHT.guests) || !int(m.part, 0, 24 * 3_600_000) || !bytes || bytes.byteLength === 0 || bytes.byteLength > 65_536 || bytes.byteLength % NIGHT.sampleBytes) return no("bad_track", 400);
    await store.saveTrack(night.id, m.n, m.part, new Uint8Array(bytes));
  } else if (m.kind === "hello" || m.kind === "sync" || m.kind === "end" || m.kind === "shutdown") {
    const seen = (m.seen ?? []).filter((s) => int(s.n, 1, NIGHT.guests) && time(s.in) && (s.out === null || time(s.out)));
    const stayed = m.kind === "end" ? (m.stayed ?? []).filter((n) => int(n, 1, NIGHT.guests)) : null;
    if (seen.length || stayed?.length) await store.seen(night.id, seen, stayed);
    const pairs = (m.pairs ?? []).filter((p) => int(p.a, 1, NIGHT.guests) && int(p.b, 1, NIGHT.guests) && p.a !== p.b && typeof p.s === "number" && p.s >= 0 && p.s < 86_400 && (p.first === null || time(p.first)));
    if (pairs.length) await store.savePairs(night.id, pairs.map((p) => ({ a: p.a, b: p.b, first: p.first, s: p.s, talked: p.talked === true })));
    for (const b of m.blocks ?? []) if (Array.isArray(b) && int(b[0], 1, NIGHT.guests) && int(b[1], 1, NIGHT.guests) && b[0] !== b[1]) await store.block(night.id, b[0], b[1], now);
    // What a guest told the host goes where reports go (C67), as numbers.
    const tells = (m.tells ?? []).filter((t) => int(t.from, 1, NIGHT.guests) && int(t.about, 1, NIGHT.guests) && time(t.at));
    if (tells.length) {
      const reports = villageStore(night.code);
      const day = worldDayIndex(worldClock(WORLD_EPOCH), now);
      for (const t of tells) {
        await reports?.addReport({
          reporter: null,
          cell: worldKey(night.cell, night.code),
          reason: "other",
          note: `night ${night.id}: ${t.from} about ${t.about}`,
          day,
          madeAt: new Date(t.at).toISOString(),
          snapshot: [],
          resolvedAt: null,
          resolvedBy: null,
          outcome: null,
        });
      }
    }
  } else return no("bad_request", 400);

  const data = await nightData(store, night.id);
  if (!data) return no("unavailable", 503);
  return NextResponse.json(roomAnswer(night, data.guests, data.pairs, data.votes, m.kind === "hello"));
}

import "server-only";
import {
  createHash,
  createHmac,
  timingSafeEqual,
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { adminClient } from "../supabaseAdmin";
import {
  studyVersion,
  studyConsent,
  validAdvance,
  type WindowPlan,
  consentVersion,
  parseReading,
  retention,
  type Reading,
  type RecordRow,
} from "./protocol";

const bucket = "echo-research-83";
const site = process.env.VERCEL_ENV === "production" ? "runs" : "sandbox";
const revoked = site + "-withdrawn";
const token = /^[a-f0-9]{64}$/;
const runPattern = /^[a-f0-9]{32}$/;
function storage() {
  const c = adminClient();
  if (!c) throw Error("store");
  return c.storage.from(bucket);
}
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
function key(label: string) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw Error("key");
  return createHmac("sha256", secret)
    .update("echo/research/v1/" + site + "/" + label)
    .digest();
}
function equal(x: string, y: string) {
  return token.test(x) && token.test(y) && timingSafeEqual(Buffer.from(x, "hex"), Buffer.from(y, "hex"));
}
export const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  Vary: "Cookie",
  "X-Robots-Tag": "noindex, nofollow",
};
export const respond = (body: object, status = 200) => NextResponse.json(body, { status, headers });
export const failure = (status = 503) => respond({ ok: false }, status);
export const cookie = "echo_research_owner";
export async function validKey(value: unknown) {
  if (typeof value !== "string" || !token.test(value)) return false;
  const { data, error } = await storage().download("control/owner.json");
  if (error || !data) throw Error("provisioning");
  return equal(hash(value), JSON.parse(await data.text()).hash);
}
export const lifetime = 8 * 3600;
function sign(stamp: string) {
  return createHmac("sha256", key("session")).update(stamp).digest("hex");
}
export function issue() {
  const stamp = String(Date.now() + lifetime * 1000);
  return stamp + "." + sign(stamp);
}
export function authorized(req: NextRequest) {
  const [stamp, mac, more] = (req.cookies.get(cookie)?.value ?? "").split(".");
  return (
    more === undefined &&
    !!mac &&
    /^[0-9]{13}$/.test(stamp) &&
    Number(stamp) > Date.now() &&
    equal(mac, sign(stamp))
  );
}
export function setOwner(res: NextResponse, active: boolean) {
  res.cookies.set(cookie, active ? issue() : "", {
    path: "/api/playtest",
    maxAge: active ? lifetime : 0,
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "strict",
  });
  return res;
}
// Bound the body even for a request that does not declare Content-Length.
export async function body(req: Request, limit = 12000) {
  if (!req.body || Number(req.headers.get("content-length")) > limit) return null;
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  return Buffer.concat(parts).toString("utf8");
}
export async function json(req: Request, limit?: number) {
  try {
    return JSON.parse((await body(req, limit)) ?? "null");
  } catch {
    return null;
  }
}
const path = (id: string) => site + "/" + id + ".json";
const options = { cacheControl: "0", contentType: "application/json" };
// Each upload replaces one envelope. No activity trail or player identity
// is passed to storage. Bind the envelope to this run and namespace.
function seal(row: RecordRow) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key("data"), nonce);
  cipher.setAAD(Buffer.from(path(row.id)));
  const bytes = Buffer.concat([cipher.update(JSON.stringify(row)), cipher.final()]);
  return JSON.stringify({ data: Buffer.concat([nonce, cipher.getAuthTag(), bytes]).toString("base64") });
}
async function read(id: string) {
  const { data, error } = await storage().download(path(id));
  if (error) {
    const status = String((error as { statusCode?: string }).statusCode ?? "");
    if (status === "404" || /not found|does not exist/i.test(error.message)) return null;
    throw Error("read");
  }
  const raw = JSON.parse(await data.text());
  if (raw.deleted === true) return "deleted" as const;
  const bytes = Buffer.from(raw.data, "base64");
  const decoder = createDecipheriv("aes-256-gcm", key("data"), bytes.subarray(0, 12));
  decoder.setAAD(Buffer.from(path(id)));
  decoder.setAuthTag(bytes.subarray(12, 28));
  const record = JSON.parse(
    Buffer.concat([decoder.update(bytes.subarray(28)), decoder.final()]).toString(),
  ) as RecordRow;
  if (id !== record.id || !parseReading(record.data)) throw Error("invalid record");
  return record;
}
export const idFrom = (secret: unknown) =>
  typeof secret === "string" && token.test(secret) ? hash("run:" + secret).slice(0, 32) : null;
export async function write(id: string, v: number, data: Reading) {
  const prior = await read(id);
  if (prior === "deleted") return 410;
  if (prior && (prior.data.kind !== data.kind || Date.parse(prior.start) < Date.now() - retention)) return 409;
  if (
    prior &&
    (prior.v >= v ||
      (data.kind !== "village" &&
        (prior.data.count > data.count || (prior.data.phase === "finished" && data.phase !== "finished"))))
  )
    return 200;
  if (prior && !validAdvance(prior.data, data)) return 409;
  if (prior?.data.study && prior.data.phase !== "playing") return 200;
  const now = new Date().toISOString();
  const row = {
    id,
    v,
    firstCount: prior?.firstCount ?? (prior ? undefined : data.count),
    start: prior?.start ?? now,
    updated: now,
    data,
    consent: data.study ? studyConsent : consentVersion,
  };
  const store = storage();
  const { error } = prior
    ? await store.update(path(id), seal(row), options)
    : await store.upload(path(id), seal(row), options);
  if (error) throw Error("write");
  // A deletion racing an earlier upload must win, including from a second tab.
  const marker = await store.list(revoked, { search: id, limit: 1 });
  if (marker.error) throw Error("withdrawal check");
  if (marker.data.some((f) => f.name === id + ".json")) {
    await wipe(id);
    return 410;
  }
  return 200;
}
// Replace the contents with an empty marker. It blocks a delayed retry
// from restoring the run. The daily sweep also clears these markers.
export async function withdraw(id: string) {
  if (!runPattern.test(id)) throw Error("id");
  const marker = await storage().upload(revoked + "/" + id + ".json", '{"deleted":true}', {
    ...options,
    upsert: true,
  });
  if (marker.error) throw Error("mark");
  await wipe(id);
}
async function wipe(id: string) {
  const { error } = await storage().upload(path(id), '{"deleted":true}', { ...options, upsert: true });
  if (error) throw Error("remove");
}
async function files(folder = site) {
  const result: { id: string; version: string; start: string; removed: boolean }[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await storage().list(folder, {
      limit: 500,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw Error("list");
    for (const f of data) {
      const id = f.name.replace(/\.json$/, "");
      if (runPattern.test(id))
        result.push({
          id,
          version: f.updated_at + ":" + f.metadata?.eTag,
          start: f.created_at ?? f.updated_at ?? "",
          removed: f.metadata?.size === 16,
        });
    }
    if (data.length < 500) break;
  }
  return result;
}
export async function manifest() {
  const cutoff = Date.now() - retention;
  const [all, hidden] = await Promise.all([files(), files(revoked)]);
  const withdrawn = new Set(hidden.map((f) => f.id));
  return all
    .filter((f) => !f.removed && !withdrawn.has(f.id) && Date.parse(f.start) > cutoff)
    .map(({ id, version }) => ({ id, version }));
}
export async function fetchRows(ids: string[]) {
  if (ids.length > 24 || !ids.every((id) => typeof id === "string" && runPattern.test(id)))
    throw Error("invalid batch");
  const [out, hidden] = await Promise.all([Promise.all(ids.map(read)), files(revoked)]);
  const removed = new Set(hidden.map((f) => f.id));
  return out.filter(
    (item): item is RecordRow =>
      !!item && item !== "deleted" && !removed.has(item.id) && Date.parse(item.start) > Date.now() - retention,
  );
}
export async function sweepLive() {
  try {
    const revokedRows = await files(revoked);
    const expired = (await files())
      .filter(
        (f) =>
          Date.parse(f.start) <= Date.now() - retention || (!f.removed && revokedRows.some((w) => w.id === f.id)),
      )
      .map((f) => path(f.id));
    for (const f of revokedRows)
      if (Date.parse(f.start) <= Date.now() - retention) expired.push(revoked + "/" + f.id + ".json");
    for (let i = 0; i < expired.length; i += 500) {
      const { error } = await storage().remove(expired.slice(i, i + 500));
      if (error) throw Error("prune");
    }
  } catch {
    console.warn("[research] Could not finish expiry sweep");
  }
}

// Immutable dated windows. Create competes for a single unique object per
// sequence number, so concurrent presses can never reset a live window.
const windows = site + "-" + studyVersion + "-windows";
const windowDays = 14 * 86400000;
async function listWindows() {
  const { data, error } = await storage().list(windows, { limit: 8, sortBy: { column: "name", order: "desc" } });
  if (error) throw Error("list windows");
  return data
    .filter((f) => /^\d{8}\.json$/.test(f.name))
    .map((f) => {
      const opens = Date.parse(f.created_at ?? "");
      if (!Number.isFinite(opens)) throw Error("window creation");
      const id = createHmac("sha256", key("window"))
        .update(f.name + f.created_at)
        .digest("hex")
        .slice(0, 16);
      return {
        slot: parseInt(f.name, 10),
        plan: { id, opens, closes: opens + windowDays, version: studyVersion } as WindowPlan,
      };
    });
}
export async function windowPlans() {
  return (await listWindows()).map((w) => w.plan).filter((p) => p.closes + retention > Date.now());
}
export async function startWindow() {
  const last = (await listWindows())[0];
  if (last && last.plan.closes > Date.now()) return last.plan;
  const next = String((last?.slot ?? 0) + 1).padStart(8, "0");
  const { error } = await storage().upload(
    windows + "/" + next + ".json",
    JSON.stringify({ version: studyVersion, days: 14 }),
    options,
  );
  const first = (await listWindows())[0];
  if (!first || first.plan.closes <= Date.now() || (error && first.plan.id === last?.plan.id))
    throw Error("start window");
  return first.plan;
}

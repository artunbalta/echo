import { NextResponse } from "next/server";

import { clientIp, hashIp, rateLimit } from "@/lib/rateLimit";
import { createHash } from "node:crypto";
import { adminClient } from "@/lib/supabaseAdmin";
import { hasFal, submitPortrait } from "@/lib/fal-portrait";
import { keepParcel, parcelClaim } from "@/lib/parcelHold";
import { photoPathReady } from "@/lib/photo-path-ready";
import { sendJoinedEmail } from "@/lib/waitlist-email";
import { PUBLISHED_CAPACITY } from "@echo/planet";

export const runtime = "nodejs";
/** The selfie upload to fal.storage happens inside the request (see below), so this needs more than
 *  the default. Generation itself is NOT waited on. */
export const maxDuration = 60;

/**
 * Waitlist signup (landing §1b/§3). Server-side insert only, via the service role — the anon key
 * must never be able to read this table back (db/migrations/0007_waitlist.sql enables RLS with zero
 * policies to guarantee that). Returns { ok: true, already } on success.
 *
 * Deliberately NOT /api/auth/signup: that endpoint creates a real Supabase Auth user with a
 * password and claims an island. A waitlist row is an intent to be invited, nothing more.
 *
 * Abuse protection, in the order it runs (cheapest first, so a bot pays before the DB does):
 *   1. honeypot   — a hidden field no human fills in. Answered 200 OK, silently discarded.
 *   2. validation — hand-rolled; zod is not a dependency of this repo and is not worth adding.
 *   3. rate limit — a fixed window per hashed IP, counted in Postgres (waitlist_rate_hit).
 * Rate limiting matters more here than it looks: the selfie path spends real image-generation money
 * per submit, so an unlimited endpoint is a budget hole, not just a spam hole.
 */

// Fixed window rather than a sliding one: it costs a single atomic statement and one row per IP per
// window. The worst case is a burst straddling a boundary letting through ~2x MAX_PER_WINDOW, which
// is an acceptable price for a landing page. Tighten to a sliding window only if that shows up.
const WINDOW_MS = 60 * 60 * 1000; // 1 hour
const MAX_PER_WINDOW = 5;

/**
 * How long after someone's last signup a repeat is answered with the confirmation again (C97). A first
 * signup always is. A repeat is how a person who saw no message asks for it once more, and it is also
 * how a stranger could have one sent to an address over and over: so, once more, and not within this.
 */
const RECONFIRM_AFTER_MS = 10 * 60 * 1000;

const MAX_NAME = 80;
const MAX_EMAIL = 254; // RFC 5321 maximum length of a forward-path

/**
 * Selfie limits. Enforced HERE and not only in the browser: client-side validation is a courtesy to
 * the person, never a control — anyone can POST this endpoint directly, and this one costs money.
 */
const MAX_SELFIE_BYTES = 10 * 1024 * 1024; // 10MB
const MIN_SELFIE_PX = 384; // FAL rejects references under 384x384 outright
const MAX_SELFIE_PX = 5000;

/**
 * THE CAP. The landing says places are limited and shows the real remaining count, so this number
 * has to mean something: past it, the endpoint REFUSES rather than the form quietly disappearing.
 * Enforced atomically in Postgres by waitlist_join() under an advisory lock, because a
 * count-then-insert from here would let two simultaneous requests both take the last place.
 *
 * It is now the number of parcels the planet will ever have. A place on this list is a claim on
 * land, every parcel has exactly one owner and no parcel is ever resold, so the list cannot
 * honestly be longer than the land: the 500th person and the 1,074,942nd both get a deed, and the
 * next one would be promised something that does not exist.
 *
 * PUBLISHED_CAPACITY is measured rather than assumed. It is the capacity simulation's output for
 * the shipped parameters and the shipped seed, counted cell by cell, and section 4.3 requires
 * exactly that: the real number, not cells(floorResolution), which is 92 times larger and would be
 * a lie. Re-measure it if the seed or the parameters move.
 *
 * WAITLIST_CAP still overrides, for a smaller invited cohort. It cannot honestly be raised above
 * the capacity, so it is clamped.
 */
const CAP = Math.min(
  Number(process.env.WAITLIST_CAP ?? PUBLISHED_CAPACITY),
  PUBLISHED_CAPACITY,
);

/**
 * Deliberately stricter than the RFC and deliberately not a clever regex. The full grammar allows
 * quoted local parts and bracketed IP literals that no real signup uses, and every "perfect" email
 * regex is a well-known catastrophic-backtracking hazard. This is a linear-time shape check; the
 * only real proof an address exists is sending mail to it.
 */
function validEmail(s: string): boolean {
  if (s.length > MAX_EMAIL || s.length < 3) return false;
  if (/\s/.test(s)) return false;
  const at = s.indexOf("@");
  if (at < 1 || at !== s.lastIndexOf("@") || at === s.length - 1) return false;
  const domain = s.slice(at + 1);
  if (domain.length > 253 || !domain.includes(".")) return false;
  if (domain.startsWith(".") || domain.endsWith(".") || domain.includes("..")) return false;
  return /^[^@]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(s);
}

// `hashIp` and `clientIp` now live in `lib/rateLimit.ts` beside the limiter that uses them.

/**
 * Decode and check the uploaded selfie.
 *
 * JPEG/PNG only, and PNG must have NO alpha: a transparent selfie composites unpredictably at the
 * generator and the "background" the pipeline later measures would be whatever showed through.
 * Dimensions are read from the file's own header rather than trusted from the client.
 */
async function readSelfie(
  dataUri: string,
): Promise<{ buf: Buffer; error?: undefined } | { buf?: undefined; error: string }> {
  const m = /^data:image\/(jpeg|jpg|png);base64,([A-Za-z0-9+/=]+)$/.exec(dataUri.trim());
  if (!m) return { error: "That photo must be a JPEG or PNG." };
  const buf = Buffer.from(m[2], "base64");
  if (!buf.length) return { error: "That photo did not arrive. Try again." };
  if (buf.length > MAX_SELFIE_BYTES) return { error: "That photo is over 10MB." };

  const sharp = (await import("sharp")).default;
  let meta;
  try {
    meta = await sharp(buf).metadata();
  } catch {
    return { error: "That file is not an image we can read." };
  }
  const w = meta.width ?? 0;
  const h = meta.height ?? 0;
  if (!w || !h) return { error: "That file is not an image we can read." };
  if (Math.min(w, h) < MIN_SELFIE_PX)
    return { error: `That photo is too small. It needs to be at least ${MIN_SELFIE_PX}px on each side.` };
  if (Math.max(w, h) > MAX_SELFIE_PX)
    return { error: `That photo is too large. Keep it under ${MAX_SELFIE_PX}px on a side.` };
  if (meta.hasAlpha) return { error: "That photo has transparency. Send a plain JPEG or PNG." };
  return { buf };
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));

  if (!body || typeof body !== "object" || Array.isArray(body))
    return NextResponse.json({ error: "Invalid signup." }, { status: 400 });

  // 1. Honeypot. A bot fills every field it finds; a human never sees this one. Answer 200 so the
  //    bot has no signal to adapt to, but write nothing. Returning 400 would just teach it.
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return NextResponse.json({ ok: true, already: false });
  }

  // 2. Validation.
  // The first-screen form only asks for email. Never accept character changes on it.
  const landing = body.entry === "landing";
  const name = landing ? "" : typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!name && !landing) return NextResponse.json({ error: "Tell us what to call you." }, { status: 400 });
  if (name.length > MAX_NAME)
    return NextResponse.json({ error: "That name is too long." }, { status: 400 });
  if (!validEmail(email))
    return NextResponse.json({ error: "That email address does not look right." }, { status: 400 });

  // The language the form was read in, for the confirmation's words.
  const lang = body.lang === "tr" ? "tr" : "en";
  const source = !landing && body.characterSource === "selfie" ? "selfie" : "premade";
  const characterRef = !landing && typeof body.characterRef === "string" ? body.characterRef.slice(0, 64) : null;
  // Never persist a data URL: uploadSheet() returns one inline when Storage is unconfigured, and a
  // base64 sprite sheet does not belong in a text column. Null means "no art persisted", which the
  // premade path can always rebuild from character_ref anyway (styleFromId is deterministic).
  const rawSprite = !landing && typeof body.characterSpriteUrl === "string" ? body.characterSpriteUrl : "";
  const spriteUrl = /^https?:\/\//i.test(rawSprite) ? rawSprite.slice(0, 2048) : null;
  const attributes =
    !landing && body.characterAttributes && typeof body.characterAttributes === "object"
      ? body.characterAttributes
      : null;

  // The photo path. Validated here, before the rate limit and long before anything is paid for.
  let selfie: Buffer | null = null;
  if (source === "selfie") {
    // Consent is a precondition, not a checkbox we record after the fact. No consent, no upload,
    // and the request is refused rather than quietly downgraded to a premade.
    if (body.selfieConsent !== true)
      return NextResponse.json(
        { error: "We need your say-so before sending your photo to be drawn." },
        { status: 400 },
      );
    if (typeof body.selfie !== "string" || !body.selfie)
      return NextResponse.json({ error: "No photo arrived. Try again." }, { status: 400 });
    const r = await readSelfie(body.selfie);
    if (r.error) return NextResponse.json({ error: r.error }, { status: 400 });
    selfie = r.buf ?? null;
  }

  const admin = adminClient();
  if (!admin) {
    // Honest failure over a comforting lie: never tell someone they are on a list that does not
    // exist. Zero-key dev renders the whole form and roster; only the write needs Supabase.
    console.warn("[waitlist] SUPABASE_SERVICE_ROLE_KEY / NEXT_PUBLIC_SUPABASE_URL unset — refusing.");
    return NextResponse.json(
      { error: "The waitlist is not available right now. Please try again later." },
      { status: 503 },
    );
  }

  // 3a. Can the photo path actually deliver? Checked BEFORE the seat and BEFORE any spend.
  //     If migration 0007 is missing, or FAL, or Resend, this flow cannot keep its promise: it would
  //     take a seat, pay for an image, and then go silent because there is nowhere to record the job
  //     or no way to hand it over. Refuse honestly instead. The premade path is untouched.
  if (source === "selfie") {
    const gate = await photoPathReady(admin);
    if (!gate.ready) {
      console.warn(`[waitlist] photo path unavailable: ${gate.reason}`);
      return NextResponse.json(
        {
          error:
            "Photo characters are not available right now. Your place is still yours: pick someone from the roster and join.",
          photoPath: false,
        },
        { status: 503 },
      );
    }
  }

  // 3. Rate limit. After validation so a malformed flood does not consume a window, before the
  //    write so a valid flood does not. Fail OPEN: if the counter is unavailable (e.g. migration
  //    0006 not yet applied) a real person must still be able to join.
  // THE SAME LIMITER THE PAID ROUTES USE, with this route's own posture kept verbatim. It moved to
  // `lib/rateLimit.ts` with a BUCKET column (0018) because `waitlist_rate`'s key is
  // `(ip_hash, window_start)` alone: the moment a second caller used it, a burst on that caller
  // would consume this one's window and tell a real person the waitlist was full. `hashIp` and
  // `clientIp` moved with it rather than being copied — two IP-hashing policies with two salts is
  // the drift L5 is about. Behaviour here is unchanged, INCLUDING the fail-open, whose reason still
  // stands and is now declared rather than implied: if the counter is unavailable a real person
  // must still be able to join. The paid routes declare the opposite for the opposite reason.
  const rate = await rateLimit(req, {
    bucket: "waitlist",
    windowMs: WINDOW_MS,
    max: MAX_PER_WINDOW,
    onUnavailable: "allow",
  });
  if (!rate.ok) {
    return NextResponse.json(
      { error: "Too many signups from here. Try again a little later." },
      { status: 429 },
    );
  }

  // 3b. What the list already holds for this address, read once before the write (C97). Two things
  //     turn on it, and if it cannot be read the person is new as far as this request can tell.
  //
  //     A place taken with no character said. The short form at the head of the landing asks for a
  //     name and an email and sends `keepCharacter`. For someone already on the list that must not
  //     undo the figure they chose, or the photo they sent: waitlist_join() writes the source and the
  //     figure it is handed, whatever the row held. So it is handed what the row holds.
  //
  //     And when they last signed up, for whether a repeat is answered with the confirmation again.
  const had = await admin.from("waitlist").select("character_source, character_ref, updated_at").eq("email", email).maybeSingle();
  // Give the same public acknowledgement for an existing address. Keep its name,
  // character and seat intact and do not trigger a second email, unless it has just kept a parcel
  // (C115): the link to it is in that email, and an address can keep three in all.
  const parcel = landing ? parcelClaim(body.parcel) : null;
  if (landing) {
    if (had.error) return NextResponse.json({ ok: false }, { status: 503 });
    if (had.data) {
      if (!parcel) return NextResponse.json({ ok: true });
      const kept = await keepParcel(parcel, email);
      if (kept === "kept") await sendJoinedEmail({ to: email, name: "", seat: null, lang, parcel: parcel.cell });
      return NextResponse.json({ ok: true, kept: kept !== "no" });
    }
  }
  const row = (had.data ?? null) as { character_source?: string; character_ref?: string | null; updated_at?: string | null } | null;
  let joinSource: "selfie" | "premade" = source;
  let joinRef = characterRef;
  if (row && body.keepCharacter === true && source === "premade" && characterRef === null) {
    joinSource = row.character_source === "selfie" ? "selfie" : "premade";
    joinRef = typeof row.character_ref === "string" ? row.character_ref : null;
  }

  // 4. The write. One RPC, not an upsert: waitlist_join() takes the advisory lock, counts confirmed
  //    seats, refuses past the cap and assigns the seat number in a single atomic transaction. A
  //    repeat signup updates in place and keeps its original seat (§3), consuming no second seat.
  const { data, error } = await admin.rpc("waitlist_join", {
    p_email: email,
    p_name: name,
    p_cap: CAP,
    p_source: joinSource,
    p_ref: joinRef,
    p_sprite_url: spriteUrl,
    p_attributes: attributes,
    p_ip_hash: hashIp(clientIp(req)),
    p_user_agent: (req.headers.get("user-agent") ?? "").slice(0, 512),
  });

  if (error) {
    console.error("[waitlist] join failed:", error.message);
    return NextResponse.json({ error: "Could not save that. Please try again." }, { status: 500 });
  }

  const r = (data ?? {}) as {
    ok?: boolean;
    already?: boolean;
    full?: boolean;
    seat?: number | null;
    taken?: number;
    remaining?: number;
  };

  // The list being full is a real answer, so it gets a real refusal — 409, not a hidden form. If we
  // say spots are limited, the limit has to bite.
  if (r.full) {
    return NextResponse.json(
      { error: "Every spot is taken.", full: true, taken: r.taken ?? CAP, cap: CAP, remaining: 0 },
      { status: 409 },
    );
  }

  if (landing) {
    if (r.ok !== true) return NextResponse.json({ ok: false }, { status: 503 });
    const kept = parcel ? await keepParcel(parcel, email) : "no";
    if (!r.already) await sendJoinedEmail({ to: email, name, seat: r.seat ?? null, lang, portraitPending: false, parcel: kept === "no" ? null : parcel!.cell });
    return NextResponse.json(parcel ? { ok: true, kept: kept !== "no" } : { ok: true });
  }

  // 5. The photo path. THE SEAT IS ALREADY TAKEN and nothing below can lose it.
  //
  //    The selfie upload is synchronous and the submit is not. That split is deliberate: the selfie
  //    is the ONE thing that cannot be recreated — it lives only in this request's memory — so it is
  //    put on fal.storage and recorded before we risk anything. Once selfie_fal_url exists, a failed
  //    submit is just a retry for the sweeper. Doing it the other way round would mean a transient
  //    FAL blip at submit time permanently costs someone their character.
  if (selfie && source === "selfie") {
    const nowIso = new Date().toISOString();
    if (!hasFal()) {
      // No key: mark it pending anyway. The sweeper will close it out with an honest email rather
      // than leaving them waiting for a character that was never coming.
      await admin
        .from("waitlist")
        .update({ portrait_status: "pending", selfie_consent_at: nowIso, updated_at: nowIso })
        .eq("email", email);
    } else {
      try {
        const base =
          process.env.WAITLIST_PUBLIC_URL ||
          (process.env.VERCEL_PROJECT_PRODUCTION_URL
            ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
            : new URL(req.url).origin);
        const hook = `${base}/api/waitlist/fal-webhook`;

        const { requestId, selfieUrl } = await submitPortrait(selfie, hook);
        await admin
          .from("waitlist")
          .update({
            portrait_status: "claimed",
            portrait_attempts: 1,
            portrait_lease_until: new Date(Date.now() + 300_000).toISOString(),
            fal_request_id: requestId,
            selfie_fal_url: selfieUrl,
            selfie_consent_at: nowIso,
            updated_at: nowIso,
          })
          .eq("email", email);
      } catch (e) {
        // Pending, not failed: the sweeper retries. Their seat is untouched either way.
        console.error("[waitlist] portrait submit failed, leaving pending:", e);
        await admin
          .from("waitlist")
          .update({
            portrait_status: "pending",
            selfie_consent_at: nowIso,
            portrait_error: String(e).slice(0, 500),
            updated_at: nowIso,
          })
          .eq("email", email);
      }
    }
    // The selfie is out of scope from here. It was never written to our storage and never touches
    // the waitlist row.
    selfie = null;
  }

  // 6. The confirmation (C97). THE PLACE IS ALREADY TAKEN and nothing here can lose it: a message
  //    that does not go is said so in the answer (`emailed: false`), and the page then promises none.
  //    A first signup is always answered; a repeat only if the last one was a while ago (see
  //    RECONFIRM_AFTER_MS), which is how someone who saw no message asks for it again.
  const last = row?.updated_at ? Date.parse(row.updated_at) : NaN;
  const confirm = !r.already || (Number.isFinite(last) && Date.now() - last > RECONFIRM_AFTER_MS);
  const emailed = confirm ? await sendJoinedEmail({ to: email, name, seat: r.seat ?? null, lang, portraitPending: source === "selfie" }) : false;

  return NextResponse.json({
    ok: true,
    already: Boolean(r.already),
    emailed,
    portraitPending: source === "selfie",
    seat: r.seat ?? null,
    taken: r.taken ?? 0,
    cap: CAP,
    remaining: r.remaining ?? 0,
  });
}

/**
 * The true remaining count for the landing's scarcity line. Real row count, confirmed rows only,
 * no PII — the one thing about this table the world may know. Never cached: a stale "3 left" is a
 * lie with extra steps, and this is a single indexed count.
 */
/**
 * Opportunistic rescue. Vercel's Hobby plan allows ONE cron run per day, so the sweeper alone could
 * leave a stuck job waiting up to 24 hours — and a stuck job means a person who uploaded their face
 * and heard nothing. Every read of this endpoint (the landing polls it) also nudges the sweeper, so
 * in practice a stray is picked up within a page view rather than within a day.
 *
 * Fire-and-forget and never awaited: this is a read for the scarcity line, and it must not get
 * slower or fail because a background rescue had a bad minute.
 */
function nudgeSweeper() {
  const secret = process.env.CRON_SECRET;
  const base =
    process.env.WAITLIST_PUBLIC_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "");
  if (!secret || !base) return;
  fetch(`${base}/api/cron/waitlist-sweep`, {
    headers: { authorization: `Bearer ${secret}` },
  }).catch(() => {});
}

export async function GET() {
  const admin = adminClient();
  if (!admin) {
    // Honest null over a comforting number. The UI renders the cap without a count rather than
    // inventing one; an invented count is exactly the growth-hack pattern the brief forbids.
    return NextResponse.json({ cap: CAP, taken: null, remaining: null, available: false });
  }
  const { data, error } = await admin.rpc("waitlist_taken");
  if (error) {
    console.warn("[waitlist] count unavailable:", error.message);
    return NextResponse.json({ cap: CAP, taken: null, remaining: null, available: false, photoPath: false });
  }
  const taken = Number(data ?? 0);
  // photoPath tells the UI whether to offer the photo option at all. The reason is deliberately NOT
  // returned: it names our infrastructure, and a browser has no business knowing which migration is
  // outstanding.
  const gate = await photoPathReady(admin);
  nudgeSweeper();
  return NextResponse.json({
    cap: CAP,
    taken,
    remaining: Math.max(0, CAP - taken),
    available: true,
    photoPath: gate.ready,
  });
}

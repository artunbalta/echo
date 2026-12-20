/**
 * One short-lived invitation per saved first story. Everything sent is in the fragment.
 * The guest receives only an ID, creation time, language and one-use public key. The
 * three guesses travel back encrypted for the original browser. There is no score or
 * answer key in either link. Possession of an invitation permits answering it. Neither
 * the identity of the sender nor the time of their decision is independently verified.
 *
 * The protocol version pins the ordered scenes and option meanings in story.ts. Bump
 * it before changing those meanings. Importers must be mounted for saved games only.
 */
import type { Lang, Picks } from "./story";

export const FRIEND_DAYS = 7;
const lifetime = FRIEND_DAYS * 86_400_000;
const prefix = "echo.first.friend.";
const idPattern = /^[0-9a-f]{32}$/;
const invitation = /^#invite\.1\.([0-9a-f]{32})\.([a-z0-9]{8,10})\.(tr|en)\.([\w-]{87})$/;
const response = /^#reply\.1\.([0-9a-f]{32})\.([a-z0-9]{8,10})\.([\w-]{87})\.([\w-]{16})\.([\w-]{23})$/;
const curve = { name: "ECDH", namedCurve: "P-256" };
const utf8 = new TextEncoder();

type Problem = "invalid" | "expired" | "wrong" | "lost" | "storage" | "crypto" | "occupied";
class LetterError extends Error {
  constructor(readonly problem: Problem) {
    super(problem);
  }
}

export function letterProblem(error: unknown): Problem {
  return error instanceof LetterError ? error.problem : "invalid";
}

function checkTime(stamp: string) {
  const created = parseInt(stamp, 36);
  if (!Number.isSafeInteger(created) || created.toString(36) !== stamp || created > Date.now() + 300_000) {
    throw new LetterError("invalid");
  }
  if (Date.now() - created >= lifetime) throw new LetterError("expired");
}

function secure() {
  if (!globalThis.crypto?.subtle) throw new LetterError("crypto");
  return globalThis.crypto.subtle;
}

function encode(input: ArrayBuffer) {
  return btoa(String.fromCharCode(...new Uint8Array(input)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

function decode(input: string) {
  const out = Uint8Array.from(atob(input.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
  if (encode(out.buffer) !== input) throw new LetterError("invalid");
  return out;
}

export function replyId(hash: string): string | null {
  return response.exec(hash)?.[1] ?? null;
}

/** A paste can be either the fragment itself or an exact same-site URL. Never navigate to it. */
export function readFragment(value: string, page: "duel" | "first", origin: string) {
  if (value.length > 800) throw new LetterError("invalid");
  // Native share sheets often paste the invitation message and its URL together.
  const links = value
    .trim()
    .split(/\s+/)
    .filter((s) => /^(https?:\/\/|#)/i.test(s));
  if (links.length !== 1) throw new LetterError("invalid");
  const s = links[0];
  if (s.startsWith("#")) return s;
  const u = new URL(s);
  // The one thing a link of ours may carry beside its hash is the tag that says where it was posted (C115).
  if (u.origin !== origin || u.username || u.password || u.pathname !== "/" + page || !/^(\?ref=[a-z0-9_-]{1,16})?$/.test(u.search)) {
    throw new LetterError("invalid");
  }
  return u.hash;
}

async function readPublic(key: string) {
  return secure().importKey("raw", decode(key), curve, false, []);
}

export async function checkInvite(hash: string) {
  const found = invitation.exec(hash);
  if (!found) throw new LetterError("invalid");
  const [, id, stamp, lang, publicPart] = found;
  checkTime(stamp);
  const key = await readPublic(publicPart);
  return { id, stamp, lang: lang as Lang, key, hash, expiresAt: parseInt(stamp, 36) + lifetime };
}

type LocalLetter = { invite: string; privatePart: string; reply?: string };
function read(id: string): LocalLetter | null {
  if (!idPattern.test(id)) return null;
  let raw;
  try {
    raw = localStorage.getItem(prefix + id);
  } catch {
    throw new LetterError("storage");
  }
  if (!raw) return null;
  try {
    const record: LocalLetter = JSON.parse(raw);
    const match = invitation.exec(record.invite);
    if (
      match?.[1] !== id ||
      typeof record.privatePart !== "string" ||
      record.privatePart.length > 400 ||
      (record.reply != null && (typeof record.reply !== "string" || replyId(record.reply) !== id))
    )
      throw new LetterError("lost");
    checkTime(match[2]);
    return record;
  } catch (error) {
    if (letterProblem(error) === "expired") {
      clearFriend(id);
      return null;
    }
    throw new LetterError("lost");
  }
}

function write(id: string, record: LocalLetter) {
  try {
    localStorage.setItem(prefix + id, JSON.stringify(record));
  } catch {
    throw new LetterError("storage");
  }
}

export function clearFriend(id: string) {
  if (!idPattern.test(id)) return;
  try {
    localStorage.removeItem(prefix + id);
  } catch {
    // The browser has denied access to local storage.
  }
}

export function hasFriend(id: string): boolean {
  try {
    return !!read(id)?.reply;
  } catch {
    return false;
  }
}

export function savedReply(id: string): string | null {
  return read(id)?.reply ?? null;
}

/** The caller owns this newly generated invitation until committing it on the same mounted session. */
export async function getInvite(id: string, lang: Lang, active = () => true, created = Date.now()) {
  if (!idPattern.test(id)) throw new LetterError("wrong");
  const saved = read(id);
  if (saved) return saved.invite;
  const subtle = secure();
  const pair = await subtle.generateKey(curve, true, ["deriveBits"]);
  const publicPart = encode(await subtle.exportKey("raw", pair.publicKey));
  const privatePart = encode(await subtle.exportKey("pkcs8", pair.privateKey));
  checkTime(created.toString(36));
  const invite = ["#invite", "1", id, created.toString(36), lang, publicPart].join(".");
  // A second tab (or React Strict Mode) may have finished first.
  const current = read(id);
  if (current) return current.invite;
  if (!active()) throw new LetterError("lost");
  write(id, { invite, privatePart });
  return invite;
}

// Only one message is encrypted with a guest's ephemeral key. The complete invitation is
// authenticated as associated data so an envelope belongs to one specific story.
async function wrapKey(privateKey: CryptoKey, publicKey: CryptoKey, iv: Uint8Array<ArrayBuffer>) {
  const subtle = secure();
  const raw = await subtle.deriveBits({ name: "ECDH", public: publicKey }, privateKey, 256);
  const material = await subtle.importKey("raw", raw, "HKDF", false, ["deriveKey"]);
  return subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: iv, info: utf8.encode("echo.first.friend.v1") },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function sealFriend(invite: string, picks: Picks) {
  if (picks.length !== 3 || !picks.every((p) => p === 0 || p === 1)) throw new LetterError("invalid");
  const { key, id, stamp } = await checkInvite(invite);
  const subtle = secure();
  const ephemeral = await subtle.generateKey(curve, false, ["deriveBits"]);
  const publicPart = encode(await subtle.exportKey("raw", ephemeral.publicKey));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const secret = await wrapKey(ephemeral.privateKey, key, iv);
  const plain = Uint8Array.of((picks[0] << 2) | (picks[1] << 1) | picks[2]);
  const body = await subtle.encrypt({ name: "AES-GCM", iv, additionalData: utf8.encode(invite) }, secret, plain);
  return ["#reply", "1", id, stamp, publicPart, encode(iv.buffer), encode(body)].join(".");
}

/** Only store ciphertext. Until all the player's choices are made, return no predictions to the UI. */
export async function receiveFriend(
  id: string,
  hash: string,
  { reveal = false, replace = false }: { reveal?: boolean; replace?: boolean } = {},
): Promise<Picks | null> {
  const found = response.exec(hash);
  if (!found) throw new LetterError("invalid");
  const [, session, stamp, publicPart, nonce, ciphertext] = found;
  checkTime(stamp);
  if (session !== id) throw new LetterError("wrong");
  const letter = read(id);
  if (!letter || invitation.exec(letter.invite)?.[2] !== stamp) throw new LetterError("lost");
  const subtle = secure();
  const recipient = await subtle.importKey("pkcs8", decode(letter.privatePart), curve, false, ["deriveBits"]);
  const iv = decode(nonce);
  const secret = await wrapKey(recipient, await readPublic(publicPart), iv);
  const data = await subtle.decrypt(
    { name: "AES-GCM", iv, additionalData: utf8.encode(letter.invite) },
    secret,
    decode(ciphertext),
  );
  const value = new Uint8Array(data)[0];
  if (data.byteLength !== 1 || value > 7) throw new LetterError("invalid");

  // A late reply cannot recreate an erased story, or silently overwrite someone else's guesses.
  const current = read(id);
  if (current?.invite !== letter.invite) throw new LetterError("lost");
  if (current.reply !== hash) {
    if (current.reply && (!replace || current.reply !== letter.reply)) throw new LetterError("occupied");
    write(id, { ...current, reply: hash });
  }
  return reveal ? ([value >> 2, (value >> 1) & 1, value & 1] as Picks) : null;
}

export type DuelSeat = "friend" | "echo" | "self";
export function comparison(actual: Picks, echo: Picks, friend: Picks, self?: Picks) {
  const seats: DuelSeat[] = self ? ["friend", "echo", "self"] : ["friend", "echo"];
  const cards = seats.map((seat) => {
    const picks = seat === "friend" ? friend : seat === "echo" ? echo : self!;
    const hits = picks.map((value, i) => value === actual[i]);
    return { seat, picks, hits, score: hits.filter(Boolean).length };
  });
  const best = Math.max(...cards.map((c) => c.score));
  return { cards, winners: cards.filter((c) => c.score === best).map((c) => c.seat), best };
}

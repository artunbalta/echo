/**
 * One moment of an echo's, written small enough to send (C119): what it saw when it chose something, so that "that is not
 * me", said an hour later and on another screen, is said about exactly that and not about a description of it.
 *
 * It is what the network was shown (`Enc`) and which acts were on offer: distances and angles from the body, nothing
 * that says where on the planet or who. It goes back to the person whose echo it was and to nobody else (14).
 */
import { BODY, NUM, PLACE, newEnc, type Enc } from "./encode.js";
import { half, whole } from "./compile.js";
import { HEAD, O, SIZE, T, THINGS, newTick } from "./tick.js";

const KIND = "1";

/** `1.<how many things>.<a kind and its open acts for each>.<half numbers>`: about a kilobyte and a half at most. */
export function momentText(e: Enc, row: Float32Array): string {
  const n = e.n, facts: string[] = [], v = new Float32Array(BODY + PLACE + n * NUM);
  for (let i = 0; i < n; i++) facts.push((e.kinds[i] * 256 + (row[HEAD + i * SIZE + O.verbs] & 255)).toString(36));
  v.set(e.body), v.set(e.place, BODY), v.set(e.things.subarray(0, n * NUM), BODY + PLACE);
  return `${KIND}.${facts.join("-")}.${half(v)}`;
}

/** The same moment again: what the network is shown, and as much of the tick as it is read beside (`Net.see`). Null when it is not one. */
export function readMoment(text: string): { enc: Enc; row: Float32Array } | null {
  const [kind, facts, numbers, more] = text.split(".");
  if (kind !== KIND || facts === undefined || !numbers || more !== undefined) return null;
  const enc = newEnc(), row = newTick(), each = facts ? facts.split("-").map((f) => parseInt(f, 36)) : [], n = each.length;
  if (n > THINGS || each.some((f) => !(f >= 0 && f < 65536))) return null;
  let v: Float32Array;
  try {
    v = whole(numbers);
  } catch {
    return null;
  }
  if (v.length !== BODY + PLACE + n * NUM) return null;
  enc.body.set(v.subarray(0, BODY)), enc.place.set(v.subarray(BODY, BODY + PLACE)), enc.things.set(v.subarray(BODY + PLACE));
  enc.n = row[T.n] = n;
  each.forEach((f, i) => {
    enc.kinds[i] = row[HEAD + i * SIZE + O.kind] = f >> 8;
    row[HEAD + i * SIZE + O.verbs] = f & 255;
  });
  return { enc, row };
}

import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, concatBytes, hexToBytes, randomBytes, utf8ToBytes } from '@noble/hashes/utils.js';

export { bytesToHex, concatBytes, hexToBytes, randomBytes, utf8ToBytes };
export const sha = (...parts: Uint8Array[]): Uint8Array =>
  sha256(parts.length === 1 ? parts[0]! : concatBytes(...parts));
export const shaHex = (...parts: Uint8Array[]): string => bytesToHex(sha(...parts));
export const shaText = (s: string): string => shaHex(utf8ToBytes(s));

const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
let lastMs = 0;
let lastRand: number[] = [];
/** A ULID: sortable by time, and strictly rising inside one process. */
export function ulid(now = Date.now()): string {
  if (now <= lastMs && lastRand.length) {
    now = lastMs;
    for (let i = 15; i >= 0; i--) {
      if (lastRand[i]! < 31) {
        lastRand[i]!++;
        break;
      }
      lastRand[i] = 0;
    }
  } else {
    lastMs = now;
    lastRand = Array.from(randomBytes(16), (b) => b & 31);
  }
  let t = '';
  let n = now;
  for (let i = 0; i < 10; i++) {
    t = B32[n % 32] + t;
    n = Math.floor(n / 32);
  }
  return t + lastRand.map((x) => B32[x]).join('');
}
export const newId = (prefix: string): string => `${prefix}_${ulid()}`;

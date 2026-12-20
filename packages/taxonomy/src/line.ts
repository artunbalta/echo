import { sha256 } from '@noble/hashes/sha2.js';

/**
 * A few numbers as one short line that people pass on by hand, so that something can be added up with no server in between. The line says what
 * it is of and which rules counted it, and then holds nothing but whole numbers and a check. It is not hidden: whoever has it can read it,
 * and whatever prints one has to say so.
 */
const ABC = '0123456789abcdefghjkmnpqrstvwxyz'; // without i, l, o and u, which are misread
const MAX = 2 ** 40;
const to32 = (b: number[]): string => {
  let out = '',
    hold = 0,
    bits = 0;
  for (const x of b) {
    hold = (hold << 8) | x;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += ABC[(hold >> bits) & 31];
      hold &= (1 << bits) - 1;
    }
  }
  return bits ? out + ABC[(hold << (5 - bits)) & 31] : out;
};
const from32 = (s: string): number[] | null => {
  const out: number[] = [];
  let hold = 0,
    bits = 0;
  for (const c of s) {
    const v = ABC.indexOf(c);
    if (v < 0) return null;
    hold = (hold << 5) | v;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((hold >> bits) & 255);
      hold &= (1 << bits) - 1;
    }
  }
  return hold ? null : out;
};
const bytes = (s: string): Uint8Array => new TextEncoder().encode(s);
const check = (of: string, b: number[]): number[] => [
  ...sha256(new Uint8Array([...bytes(`forenod-${of}`), ...b])).slice(0, 2),
];
/** A number that tells one line from another and says nothing about whose it is. The same counts of the same things give the same one. */
export const ownOf = (from: string): number => {
  const h = sha256(bytes(from));
  return h[0]! * 65_536 + h[1]! * 256 + h[2]!;
};
export interface Line {
  own: number;
  numbers: number[];
}
export function packLine(what: string, rules: number, own: number, numbers: number[]): string {
  const b: number[] = [(own >> 16) & 255, (own >> 8) & 255, own & 255];
  for (let n of numbers) {
    if (!Number.isInteger(n) || n < 0 || n >= MAX) throw new Error(`not a count: ${n}`);
    while (n > 127) {
      b.push((n % 128) + 128);
      n = Math.floor(n / 128);
    }
    b.push(n);
  }
  return `forenod-${what}-${rules}-${to32([...b, ...check(`${what}-${rules}`, b)])}`;
}
/** Null when it is not such a line, or when a letter of it was lost on the way. `rules` says which rules counted it. */
export function openLine(what: string, s: string): (Line & { rules: number }) | null {
  const m = new RegExp(`^forenod-${what}-(\\d{1,4})-([0-9a-z]{9,400})$`).exec(s.trim().toLowerCase());
  const all = m && from32(m[2]!);
  if (!all || all.length < 6) return null;
  const b = all.slice(0, -2);
  if (check(`${what}-${m[1]}`, b).some((x, i) => x !== all[all.length - 2 + i])) return null;
  const numbers: number[] = [];
  for (let i = 3, n = 0, by = 1; i < b.length; i++) {
    n += (b[i]! & 127) * by;
    by *= 128;
    if (n >= MAX) return null;
    if (b[i]! < 128) {
      numbers.push(n);
      n = 0;
      by = 1;
    } else if (i === b.length - 1) return null;
  }
  return { rules: Number(m[1]), own: b[0]! * 65_536 + b[1]! * 256 + b[2]!, numbers };
}

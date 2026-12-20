import { canonical } from './canonical.ts';
import { hexToBytes, sha, bytesToHex, utf8ToBytes } from './hash.ts';

/** One person in the daily tree: a pseudonym and where their chain stood. */
export interface Leaf {
  u: string;
  h: string;
  n: number;
}
export interface ProofStep {
  side: 'l' | 'r';
  hash: string;
}

const L = new Uint8Array([0]);
const N = new Uint8Array([1]);
export const leafHash = (l: Leaf): Uint8Array => sha(L, utf8ToBytes(canonical({ u: l.u, h: l.h, n: l.n })));
const node = (a: Uint8Array, b: Uint8Array): Uint8Array => sha(N, a, b);

export const sortLeaves = (ls: Leaf[]): Leaf[] =>
  [...ls].sort((a, b) => (a.u < b.u ? -1 : a.u > b.u ? 1 : 0));

function levels(ls: Leaf[]): Uint8Array[][] {
  let cur = ls.map(leafHash);
  const out = [cur];
  while (cur.length > 1) {
    const next: Uint8Array[] = [];
    // an odd one out moves up unchanged, so no leaf is ever counted twice
    for (let i = 0; i < cur.length; i += 2)
      next.push(i + 1 < cur.length ? node(cur[i]!, cur[i + 1]!) : cur[i]!);
    out.push(next);
    cur = next;
  }
  return out;
}
export const EMPTY_ROOT = bytesToHex(sha(utf8ToBytes('forenod-empty')));
export function merkleRoot(leaves: Leaf[]): string {
  if (!leaves.length) return EMPTY_ROOT;
  return bytesToHex(levels(sortLeaves(leaves)).at(-1)![0]!);
}
export function merkleProof(leaves: Leaf[], u: string): ProofStep[] | null {
  const ls = sortLeaves(leaves);
  let i = ls.findIndex((l) => l.u === u);
  if (i < 0) return null;
  const path: ProofStep[] = [];
  for (const level of levels(ls).slice(0, -1)) {
    const j = i ^ 1;
    if (j < level.length) path.push({ side: j < i ? 'l' : 'r', hash: bytesToHex(level[j]!) });
    i >>= 1;
  }
  return path;
}
export function proves(leaf: Leaf, path: ProofStep[], root: string): boolean {
  try {
    let h = leafHash(leaf);
    for (const s of path) {
      const o = hexToBytes(s.hash);
      h = s.side === 'l' ? node(o, h) : node(h, o);
    }
    return bytesToHex(h) === root;
  } catch {
    return false;
  }
}

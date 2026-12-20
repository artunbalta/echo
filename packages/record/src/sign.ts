import { ed25519 } from '@noble/curves/ed25519.js';
import { canonical } from './canonical.ts';
import { bytesToHex, hexToBytes, shaHex, utf8ToBytes } from './hash.ts';

export interface KeyPair {
  secret: string;
  public: string;
  id: string;
}
export const keyId = (pub: string): string => shaHex(hexToBytes(pub)).slice(0, 12);
export function keyPair(secretHex?: string): KeyPair {
  const secret = secretHex ? hexToBytes(secretHex) : ed25519.utils.randomSecretKey();
  const pub = bytesToHex(ed25519.getPublicKey(secret));
  return { secret: bytesToHex(secret), public: pub, id: keyId(pub) };
}
/** "ed25519:<key id>:<signature>" over a domain tag and the canonical value */
export function sign(domain: string, value: unknown, key: KeyPair): string {
  const msg = utf8ToBytes(`${domain}\n${canonical(value)}`);
  return `ed25519:${key.id}:${bytesToHex(ed25519.sign(msg, hexToBytes(key.secret)))}`;
}
export function verify(domain: string, value: unknown, sig: string, publicKeys: string[]): boolean {
  const m = /^ed25519:([0-9a-f]{12}):([0-9a-f]{128})$/.exec(sig);
  if (!m) return false;
  const pub = publicKeys.find((k) => keyId(k) === m[1]);
  if (!pub) return false;
  try {
    return ed25519.verify(hexToBytes(m[2]!), utf8ToBytes(`${domain}\n${canonical(value)}`), hexToBytes(pub), {
      zip215: false,
    });
  } catch {
    return false;
  }
}

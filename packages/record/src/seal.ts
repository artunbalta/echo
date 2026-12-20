import { canonical } from './canonical.ts';
import type { SealedPayload } from './events.ts';
import { bytesToHex, hexToBytes, randomBytes, shaHex, utf8ToBytes } from './hash.ts';

export interface Seal {
  salt: string;
  commitment: string;
}
/** commitment = SHA-256(salt || canonical(prediction)), salt fresh and 16 bytes long */
export function seal<T extends object = SealedPayload>(payload: T, salt = bytesToHex(randomBytes(16))): Seal {
  return { salt, commitment: commit(payload, salt) };
}
export const commit = (payload: unknown, salt: string): string => {
  const s = hexToBytes(salt);
  if (s.length !== 16) throw new TypeError('seal: the salt is 16 bytes');
  return shaHex(s, utf8ToBytes(canonical(payload)));
};
export const opens = (commitment: string, salt: string, payload: unknown): boolean => {
  try {
    return commit(payload, salt) === commitment;
  } catch {
    return false;
  }
};
/** The eight characters people see. */
export const short = (commitment: string): string => commitment.slice(0, 8);

import { posterior, predict, worldGuess, type Person } from '@forenod/model';
import { seal, short, type SealedPayload } from '@forenod/record';
import { describe } from '@forenod/taxonomy';
import type { Ask } from './asks';

export interface Locked {
  commitment: string;
  short: string;
  salt: string;
  payload: SealedPayload;
  yes: boolean;
  p: number;
}
/**
 * The same model and the same seal the product uses, in the visitor's own browser. A handful of answers moves one thing here:
 * how much this person would rather be asked.
 */
export function guesser() {
  let m = 0,
    v = 0.9;
  const person = (): Person => ({ P1: { m, v }, P2: { m: m * 0.7, v } }) as Person;
  return {
    lock(a: Ask): Locked {
      const p =
        a.kind === 'code'
          ? predict(
              [a.type],
              {
                novelty: 'seen',
                reversibility:
                  a.type === 'shell.delete' ? 'irreversible' : a.type === 'shell.test' ? 'trivial' : 'easy',
              },
              { [a.type]: posterior(a.type, 0, 0, person()) },
            ).p
          : worldGuess(describe(a.say ?? '', 'email'), person(), { s: 0, n: 0 }).p;
      const payload: SealedPayload = {
        seal_id: `seal_${a.id}`,
        request: a.id,
        model: 'front-page',
        p,
        guess: p >= 0.5 ? 'approve' : 'reject',
        recommendation: 'ask',
        baseline_rule_p: p,
        created_at: new Date().toISOString(),
      };
      const k = seal(payload);
      return {
        commitment: k.commitment,
        short: short(k.commitment),
        salt: k.salt,
        payload,
        yes: p >= 0.5,
        p,
      };
    },
    learn(l: Locked, yes: boolean) {
      const miss = (yes ? 1 : 0) - l.p;
      m = Math.max(-2, Math.min(2, m - miss * 2.1));
      v *= 0.72;
    },
  };
}

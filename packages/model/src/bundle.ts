import {
  HARD_NEVER_VERSION,
  actionType,
  canBeGranted,
  needsAsking,
  type Classified,
  type Novelty,
} from '@forenod/taxonomy';
import { sign, verify, type KeyPair } from '@forenod/record';
import { careful, posterior, predict, reasons, specific, type OwnCounts, type Posterior } from './predict.ts';

export interface Grant {
  id: string;
  type: string;
  level: 'act_and_tell' | 'act_quietly';
  agent: string;
  /** "*" or repo ids */ scope: '*' | string[];
  min_p: number;
  granted_at: string;
  rehearsal?: boolean;
  expires_at?: string;
}
/** Everything the computer needs to answer by itself for a day (spec 9.7). Signed, and only ever data. */
export interface Bundle {
  v: 1;
  user: string;
  device: string;
  issued_at: string;
  expires_at: string;
  hard_never_version: number;
  mode: 'shadow' | 'active' | 'paused';
  paused_until?: string | null;
  pause_why?: 'you' | 'breaker' | 'plan' | null;
  grants: Grant[];
  revoked: string[];
  posteriors: Record<string, Posterior>;
  /** the person's own yes and total for each kind: what a permission has to stand on without the game */ counts?: OwnCounts;
  limits: { tools: number | null; grants: number | null; seals_left: number | null };
  guard: { always: string[]; predicted: boolean; budget: number; quiet_repos?: string[] };
  opts: { corrections: boolean; repo_names: boolean; full_commands: boolean; status_line?: boolean };
  owners: string[];
  profile: string[];
  stats: { day: number; sealed: number; auto_today: number; offers: number };
  pilot?: boolean;
}
export interface SignedBundle extends Bundle {
  sig: string;
}
const DOMAIN = 'forenod-grants-v1';
export const signBundle = (b: Bundle, key: KeyPair): SignedBundle => ({ ...b, sig: sign(DOMAIN, b, key) });
export function openBundle(x: unknown, keys: string[]): Bundle | null {
  if (!x || typeof x !== 'object' || (x as any).v !== 1 || typeof (x as any).sig !== 'string') return null;
  const { sig, ...b } = x as SignedBundle;
  return verify(DOMAIN, b, sig, keys) ? b : null;
}

export interface Situation {
  c: Classified;
  novelty: Novelty;
  agent: string;
  repo: string;
  now: number;
  /** true only when a person is known to be there */ attended: boolean;
  managed: boolean;
  paused: boolean;
  rehearsal: boolean;
  localRevoked?: string[];
}
export interface Verdict {
  allow: boolean;
  p: number;
  baseline: number;
  guess: 'approve' | 'reject';
  reason: string;
  /** what is sealed with the guess as its reason */ why: string;
  grants: string[];
  quiet: boolean;
}
/** The only place where Forenod may say yes. Every reason to ask comes before it. */
export function decide(b: Bundle | null, s: Situation): Verdict {
  const x = { novelty: s.novelty, reversibility: s.c.rev };
  const pr = predict(s.c.types, x, b?.posteriors ?? {});
  const why = reasons(s.c.types, x, b?.posteriors ?? {}, b?.counts ?? {});
  const no = (reason: string): Verdict => ({
    allow: false,
    p: pr.p,
    baseline: pr.baseline,
    guess: pr.guess,
    reason,
    why,
    grants: [],
    quiet: false,
  });
  if (!b) return no('no valid grants on this computer');
  if (b.hard_never_version > HARD_NEVER_VERSION) return no('this version of forenod is too old for the list');
  if (!(Date.parse(b.expires_at) > s.now) || Date.parse(b.issued_at) > s.now + 300_000)
    return no('the grants have expired');
  if (s.paused || b.mode === 'paused') return no('paused');
  if (s.managed) return no('this computer is managed');
  if (!s.attended) return no('nobody is known to be at the keyboard');
  if (!s.c.types.every(canBeGranted)) return no(s.c.why ?? 'never automated');
  const ask = needsAsking(s.c, s.novelty);
  if (ask) return no(ask);
  const used: Grant[] = [];
  for (const t of s.c.types) {
    const g = b.grants.find(
      (g) =>
        g.type === t &&
        g.agent === s.agent &&
        !!g.rehearsal === s.rehearsal &&
        !b.revoked.includes(g.id) &&
        !s.localRevoked?.includes(g.id) &&
        !s.localRevoked?.includes(t) &&
        (g.scope === '*' || g.scope.includes(s.repo)) &&
        (!g.expires_at || Date.parse(g.expires_at) > s.now),
    );
    if (!g)
      return no(
        b.mode === 'shadow' && !s.rehearsal
          ? 'shadow mode'
          : `no grant for ${actionType(t).en.toLowerCase()}`,
      );
    // a practice folder has a count of its own, and nothing out of the game is in it
    const p = s.rehearsal
      ? specific(t, b.posteriors[`rehearsal:${t}`] ?? posterior(t, 0, 0), x)
      : careful(t, b.posteriors, b.counts ?? {}, x);
    if (p < Math.max(g.min_p, s.rehearsal ? 0.5 : 0.8)) return no('not sure enough about this one');
    used.push(g);
  }
  return {
    allow: used.length > 0,
    p: pr.p,
    baseline: pr.baseline,
    guess: pr.guess,
    reason: 'granted',
    why,
    grants: used.map((g) => g.id),
    quiet: used.every((g) => g.level === 'act_quietly'),
  };
}
/**
 * The other direction: where an agent would go ahead by itself, should it stop and ask? Guard only ever adds a question, and nothing out of
 * the game takes one of them away: each is asked when the guess calls for it or when their answers at work alone do.
 */
export function guard(
  b: Bundle | null,
  s: Pick<Situation, 'c' | 'novelty' | 'now' | 'attended' | 'paused'> & { managed?: boolean },
  asked: { today: number },
): {
  ask: boolean;
  why: 'always' | 'predicted' | 'learning' | null;
  p: number;
  /** the kind it asks about */
  type?: string;
  /** false when the request may be of that kind, but could not be read to the end */
  sure?: boolean;
} {
  const x = { novelty: s.novelty, reversibility: s.c.rev };
  const p = predict(s.c.types, x, b?.posteriors ?? {}).p;
  const no = { ask: false, why: null, p } as const;
  if (
    !b ||
    !(Date.parse(b.expires_at) > s.now) ||
    s.paused ||
    b.mode === 'paused' ||
    !s.attended ||
    s.managed
  )
    return no;
  const chosen = (t: string): boolean =>
    b.guard.always.includes(t) || b.guard.always.includes(actionType(t).never ?? '-');
  const type = s.c.types.find(chosen) ?? s.c.maybe.find(chosen);
  if (type) return { ask: true, why: 'always', p, type, sure: s.c.types.includes(type) };
  const own = b.counts ?? {};
  const weight = s.c.types.some((t) =>
    [b.posteriors[t], own[t] && posterior(t, ...own[t])].some((q) => !!q && q[0] + q[1] >= 12),
  );
  // what the guess would be by their answers at work alone
  const alone = predict(
    s.c.types,
    x,
    Object.fromEntries(Object.entries(own).map(([t, n]) => [t, posterior(t, ...n)])),
  ).p;
  if (b.guard.predicted && weight && Math.min(p, alone) <= 0.35) return { ask: true, why: 'predicted', p };
  const unsure = [p, alone].some((q) => q > 0.3 && q < 0.85);
  if (b.guard.budget > asked.today && unsure && !s.c.types.every((t) => t.startsWith('read.')))
    return { ask: true, why: 'learning', p };
  return no;
}

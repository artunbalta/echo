import type { Classified } from './classify.ts';
import type { Blast, Reversibility, Scope } from './types.ts';

export type Novelty = 'first_in_repo' | 'seen' | 'routine';
/** The situation, never the content (spec 7.3). This is all the baseline ever sees. */
export interface Features {
  action_type: string;
  reversibility: Reversibility;
  blast_radius: Blast;
  scope: Scope;
  novelty: Novelty;
  session_min: number;
  prompts_before: number;
  prompt_streak: number;
  tod: 'night' | 'morning' | 'afternoon' | 'evening';
  weekday: string;
  repo: string;
  size: string;
  files?: number;
  agent?: string;
  mode?: string;
  helper?: boolean;
}
export interface Session {
  startedAt: number;
  prompts: number;
  /** times of earlier prompts, newest last */ recent: number[];
}
export const noveltyOf = (seen: number): Novelty =>
  seen <= 0 ? 'first_in_repo' : seen < 5 ? 'seen' : 'routine';
export function features(
  c: Classified,
  o: {
    seen: number;
    session: Session;
    repo: string;
    now?: number;
    agent?: string;
    mode?: string;
    helper?: boolean;
  },
): Features {
  const now = o.now ?? Date.now();
  const d = new Date(now);
  const h = d.getHours();
  return {
    action_type: c.type,
    reversibility: c.rev,
    blast_radius: c.blast,
    scope: c.scope,
    novelty: noveltyOf(o.seen),
    session_min: Math.min(1440, Math.max(0, Math.round((now - o.session.startedAt) / 60000))),
    prompts_before: o.session.prompts,
    prompt_streak: o.session.recent.filter((t) => now - t < 600_000).length,
    tod: h < 6 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening',
    weekday: ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][d.getDay()]!,
    repo: o.repo,
    size: c.size,
    ...(c.files > 1 ? { files: c.files } : {}),
    ...(o.agent ? { agent: o.agent } : {}),
    ...(o.mode ? { mode: o.mode } : {}),
    ...(o.helper ? { helper: true } : {}),
  };
}
/** Things a grant does not stretch to, even when its type is granted (spec 9.6, 12.6). */
export function needsAsking(c: Classified, novelty: Novelty): string | null {
  if (!c.grantable) return c.blocked ?? c.why ?? 'never automated';
  const edit = c.types.every((t) => t.startsWith('edit.') || t.startsWith('read.'));
  const read = c.types.every((t) => t.startsWith('read.') || t === 'web.search');
  if (novelty === 'first_in_repo' && !read && !(edit && c.rev === 'trivial'))
    return 'the first time in this repo';
  if (novelty === 'first_in_repo' && (c.rev === 'hard' || c.rev === 'irreversible'))
    return 'new, and hard to undo';
  if (edit && (c.files > 5 || c.size === 'l' || c.size === 'xl')) return 'an unusually large change';
  return null;
}

import { shaText } from '@forenod/record';
import type { Wrote } from './rhythm.ts';
import { append, at, join, lines, tail } from './store.ts';

// What happened in one session, one line at a time. Several hooks may write at once, so lines are only ever added.
export interface Pre {
  k: 'pre';
  t: number;
  h: string;
  id?: string;
  tool: string;
  key: string;
  type: string;
  helper?: boolean;
  guard?: string;
  /** the one file an edit is about; it stays in this journal */ file?: string;
  /** what that file was, as a digest, where their rhythm is noted */ was?: string | null;
}
export interface AskLine {
  k: 'ask';
  t: number;
  r: string;
  h: string;
  id?: string;
  key: string;
  type: string;
  types: string[];
  auto?: { grants: string[]; quiet: boolean };
  seal?: 'server' | 'local' | 'none';
  p?: number;
  guess?: string;
  rules?: string;
  rehearsal?: boolean;
  repo: string;
}
export interface Done {
  k: 'done';
  t: number;
  r: string;
  outcome: string;
}
export interface Start {
  k: 'start';
  t: number;
  source?: string;
}
/** An edit a grant let through, and what the file was before it. */
export interface EditLine {
  k: 'edit';
  t: number;
  r: string;
  file: string;
  was: string | null;
  grants: string[];
}
export interface Undone {
  k: 'undone';
  t: number;
  r: string;
  by: 'person' | 'agent';
}
export type Line =
  | Pre
  | AskLine
  | Done
  | Start
  | EditLine
  | Undone
  | Wrote
  | { k: 'seen'; t: number; of: number }
  | { k: 'post'; t: number; id?: string; h: string };
const file = (session: string): string => join(at.state(), `${shaText(session).slice(0, 24)}.jsonl`);
export const note = (session: string, l: Line): void => append(file(session), JSON.stringify(l));
export const recall = (session: string): Line[] => lines<Line>(tail(file(session), 262_144));
/** Requests that have had no answer yet, oldest first. */
export function waiting(ls: Line[]): AskLine[] {
  const done = new Set(ls.filter((l): l is Done => l.k === 'done').map((l) => l.r));
  return ls.filter((l): l is AskLine => l.k === 'ask' && !done.has(l.r));
}
export const startedAt = (ls: Line[], now: number): number =>
  ls.find((l) => l.k === 'start')?.t ?? ls[0]?.t ?? now;

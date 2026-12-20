/** What the API says about somebody's echo at work (apps/api/src/lend.ts). */
export interface AskedRow {
  id: string;
  title: string | null;
  text: string | null;
  ways: { id: string; label: string }[];
  project: string | null;
  kind: string;
  by: string | null;
  client: string | null;
  at: string;
  state: 'waits' | 'answered' | 'call' | 'own';
  said: string | null;
  /** asked while it only kept score */ quiet: boolean;
  /** what it would have said then, if it was sure, once its owner has chosen */ would: string | null;
  you: string | null;
  open: boolean;
  looked: boolean;
  forgotten: boolean;
}
export interface Scope {
  everyone: boolean;
  people: string[];
  projects: string[] | null;
  kinds: string[] | null;
  shows: boolean;
  /** it only keeps score for now */ quiet: boolean;
}
export interface MyEcho {
  terms: { v: number; lines: string[] };
  team: { id: string; name: string; paid: boolean } | null;
  others: { id: string; name: string }[];
  kinds: { id: string; name: string }[];
  projects: string[];
  suggestion: string;
  loan:
    | (Scope & {
        id: string;
        handle: string;
        status: 'on' | 'paused';
        rests: boolean;
        made_at: string;
        quiet_until: string | null;
      })
    | null;
  asked: AskedRow[];
  waiting: number;
}

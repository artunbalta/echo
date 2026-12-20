/** What the API hands the page. The guess itself stays on the server until the choice is made. */
export interface Shown {
  kind: 'scene' | 'mirror' | 'ran' | 'agent' | 'fork';
  i: number;
  of: number;
  id: string;
  plate: string;
  title: string;
  text: string;
  time?: string;
  options: { id: string; label: string }[];
  sealed: { id: string; short: string; commitment: string };
  from?: string;
  code?: string;
  /** the question before this one once more, with one thing changed */ again?: boolean;
  /** the answers are things to say, so it can be said in their own words as well */ talk?: boolean;
  /** a day at work instead of the ferry */ work?: boolean;
  /** a fork of their own project, and whether the agent has already gone one way, for them or by itself */ project?: string;
  taken?: boolean;
  alone?: boolean;
  /** a teammate's, brought to the echo they have lent: whose it was, and whether it only keeps score */
  lent?: { by: string | null; quiet?: boolean };
}
/** the first crossing, the ferry of the day, five more, what the agent decided, and the questions it never asked */
export type Kind = 'onboarding' | 'daily' | 'more' | 'turn' | 'back';
/** An answer by name: where it was given, and what was chosen there. */
export interface Named {
  title: string;
  chose: string;
  /** a line they wrote themselves */ own?: true;
}
export interface Opened {
  hit: boolean;
  guessed: { id: string; text: string };
  chose: string;
  result: string;
  /** what the guess rested on */ because: { line: string; title?: string; chose?: string } | null;
  seal: { id: string; salt: string; payload: Record<string, unknown>; commitment: string };
  next: Shown | null;
  done: Result | null;
}
export interface Asked {
  id: 'q1' | 'q2' | 'q3';
  text: { en: string; tr: string };
  options: { id: string; label: { en: string; tr: string } }[];
}
/** Who somebody is by now: not a score on a few scales, but the directions they are known in and what comes first when. */
export interface Portrait {
  ways: number;
  choices: number;
  lines: string[];
  /** what comes first mostly, then the situations that turn it around */ rules: {
    id: string;
    when: string;
    first: string[];
  }[];
  /** one thing changed, and they went another way */ bends: {
    id: string;
    title: string;
    when: string;
    was: string;
    now: string;
  }[];
  known: { key: string; name: string; at: number; doubt: number; from: Named[] }[];
}
/** The way the point has come, to be looked at along two of its directions at a time. */
export interface Way {
  /** the first station that belongs to this sitting */ since: number;
  by: (Named | null)[];
  /** which way each of them pushed it the most */ to: string[];
  sides: { hi: string; lo: string; m: number[] }[];
}
export interface Result {
  session: string;
  kind: Kind;
  called: number;
  of: number;
  baseline: number;
  surprises: { title: string; said: string; did: string }[];
  portrait: Portrait | null;
  trail: Way | null;
  /** what became clearer in this sitting */ cleared: string[];
  /** in how many directions they were known before it, and after */ ways: [number, number];
  streak: number;
  total: number;
  self: Asked[] | null;
  daily?: { closer: string[] };
  back?: { first: string[]; fine: string[]; guard: { always: string[]; predicted: boolean; budget: number } };
  turn?: {
    taken: number;
    same: number;
    alone: number;
    asked: number;
    left: number;
    lent?: { asked: number; said: number; same: number; would: number };
  };
}
export interface Started {
  session: string;
  next: Shown | null;
  resumed: boolean;
  total: number;
  marks: Mark[];
  done?: Result;
}
/** called, not called, or a question where calling it means nothing */
export type Mark = boolean | null;
export interface Who {
  email: string;
  linked: boolean;
}

import type { Param, Traits } from '@forenod/model';
import type { Point } from './space.ts';
export type Lang = 'en' | 'tr';
export interface Text {
  en: string;
  tr: string;
}
export interface Situation {
  cost_bearer: 'self' | 'other' | 'both';
  reversibility: 'trivial' | 'easy' | 'hard' | 'irreversible';
  time_pressure: 'none' | 'low' | 'medium' | 'high';
  observed: boolean;
  stakes: 'low' | 'medium' | 'high';
  more_info_possible: boolean;
  can_ask: boolean;
  ask_cost?: 'low' | 'high';
  /** at work, or anywhere else */ place?: 'work';
  /** somebody close, or somebody who decides about them, instead of whoever it was */ who?:
    'friend' | 'boss';
}
export interface Option {
  id: string;
  label: Text;
  guess: Text;
  result: Text;
  evidence: Partial<Record<Param, number>>;
  /** what else speaks for it, or against it when it is below zero: words of the book of reasons, or new ones */
  reasons?: Record<string, number>;
}
/** What the estimate needs to know about a question: the situation, its answers, what speaks for each, and how often people pick it. */
export interface Item {
  id: string;
  /** what a fork of their own project was called, or what they wrote themselves; a scene is named in the book of scenes */ name?: string;
  /** the same in both languages, and its ways on in their order, when the words are ours and not an agent's */ names?: Record<
    Lang,
    { title: string; ways: string[] }
  >;
  story?: string;
  situation?: Partial<Situation>;
  /** how it was put */ words?: string;
  options: {
    id: string;
    evidence: Partial<Record<Param, number>>;
    reasons?: Record<string, number>;
    words?: string;
  }[];
  expected: Record<string, number>;
  calibration?: null | { split: Record<string, number> };
}
export interface Scene {
  id: string;
  family: string;
  parameter: Param;
  version: number;
  story: string;
  plate: string;
  /** the hour on the clock, for the four stops of the crossing */ time?: string;
  /** a day at work instead of the ferry: the agent answers these first, as you */ deck?: 'work';
  /** the answers are things to say, so it may also be said in their own words */ talk?: boolean;
  /** the same question, the way it comes up at work */ work?: Text;
  pair?: { with: string; differs: keyof Situation };
  /** what may be asked right after it, with one thing changed */ twists?: string[];
  /** this is one of those: the scene it came from and what changed */ twist?: { of: string; by: string };
  situation: Situation;
  title: Text;
  text: Text;
  options: Option[];
  expected: Record<string, number>;
  moral: boolean;
  calibration: null | { n: number; split: Record<string, number>; discrimination: number };
}
/** The same question with one thing changed: the line, and what becomes different. */
export interface Twist extends Text {
  at: Partial<Situation>;
}
/** One answer, as the estimate needs it. */
export interface Choice {
  scene: string;
  option: string;
  /** a question that is not one of ours: a fork in somebody's own project, or something done in the village */ item?: Item;
  position?: number;
  rt_ms?: number | null;
  ts: number;
  weight?: number;
}
export interface SelfReport {
  q1?: 'ask' | 'tell' | 'do';
  q2?: number;
  q3?: number;
}
export interface Estimate {
  /** the fifteen scales, as fifteen views of the point: how it leans along each on the whole, and how much is still open */
  traits: Required<Traits>;
  /** the point itself, in a space with no last dimension */ point: Point;
}

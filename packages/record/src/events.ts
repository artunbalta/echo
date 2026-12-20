/** Every fact about a person is one of these, written once and never changed (spec 10.1). */
export const EVENT_TYPES = [
  'record.opened',
  'game.choice',
  'game.self_report',
  'agent.request',
  'agent.outcome',
  'agent.ran',
  'agent.context',
  'prediction.sealed',
  'prediction.revealed',
  'prediction.skipped',
  'auto.allowed',
  'auto.feedback',
  'guard.asked',
  'offer.made',
  'offer.accepted',
  'offer.declined',
  'grant.created',
  'grant.revoked',
  'grant.rolled_back',
  'grant.paused',
  'grant.resumed',
  'grant.level',
  'mcp.check',
  'mcp.outcome',
  'mcp.question',
  'profile.edited',
  'mode.changed',
  'consent.granted',
  'consent.revoked',
  'learn.taken',
  'learn.forgotten',
  'echo.out',
  'echo.back',
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export interface EventSource {
  agent: string;
  agent_version?: string;
  device?: string;
  session?: string;
  client?: string;
}
export interface EventBody {
  id: string;
  user: string;
  type: EventType;
  ts: string;
  source: EventSource;
  data: Record<string, unknown>;
}
export interface ChainedEvent extends EventBody {
  prev: string;
  hash: string;
}

/** What is sealed before an answer exists (appendix F). */
export interface SealedPayload {
  seal_id: string;
  request: string;
  model: string;
  p: number;
  guess: string;
  recommendation: 'ask' | 'act_and_tell' | 'act';
  baseline_rule_p: number;
  created_at: string;
  /** the game uses the same scheme with more than two possible answers */
  options?: Record<string, number>;
  /** the next model, sealed beside this one so the two can be compared */
  challenger?: { model: string; p: number };
  /** what somebody who does not know the person would have picked, sealed beside the guess it is measured against */
  beside?: { by: string; guess: string };
  /** a lent echo that only keeps score says nothing: whether it would have answered */
  would?: boolean;
  /** the seal of a second guess that is measured in the dark, for whoever said yes to that: nobody is shown it (docs/MODEL.md) */
  shadow?: string;
  why?: string;
}
export const OUTCOMES = [
  'approved',
  'approved_always',
  'rejected',
  'interrupted',
  'modified',
  'undone',
  'unknown',
] as const;
export type Outcome = (typeof OUTCOMES)[number];
/** 1 approved, 0 rejected, null when it says nothing about the person */
export const outcomeY = (o: string): 0 | 1 | null =>
  o === 'approved' || o === 'approved_always' ? 1 : o === 'rejected' || o === 'undone' ? 0 : null;

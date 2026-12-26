/** A contest counted from its entrants and its prizes, and from nothing else (C143). */
export type Contest = { hours: number; weeks: number; teams: number; prizes: number; /** How strong the team is against the usual one: 1, 2 or 4. */ strong: number };
/** Every place is drawn from those still in, a stronger team more often. */
export function prize(c: Contest) { let none = 1, left = c.teams - 1; for (let i = 0; i < Math.min(c.prizes, c.teams); i++) { none *= left <= 0 ? 0 : left / (left + c.strong); left--; } return 1 - none; }

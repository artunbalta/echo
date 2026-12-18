/** One voluntary usability run. No browser storage, player IDs, wall-clock dates
 * or event log. Only a fixed vocabulary and one optional rounded statistic may leave. */
export const obstacles = {
  controls: "Finding the controls",
  story: "Following the story",
  prediction: "Understanding the predictions",
  trust: "Trust or privacy",
  pace: "Pacing",
  performance: "Loading or performance",
  invite: "Inviting a friend",
  other: "Something else",
  none: "Nothing",
} as const;
export type Obstacle = keyof typeof obstacles;
export type Feedback = {
  assisted: boolean | null;
  comprehension: "before" | "after" | "unsure" | null;
  clarity: 1 | 2 | 3 | 4 | 5 | null;
  friction: Obstacle[];
};
export type Reach = { self: boolean; friend: boolean; meet: boolean };
export type FieldScore = { model: 2; n: 3; gain: number };
export type FieldResult = { seconds: number; score?: FieldScore };
export type Report = Feedback &
  Reach & {
    schema: "echo.playtest.1";
    id: string;
    completed: boolean;
    seconds: number | null;
    score?: FieldScore;
  };

export const blankFeedback = (): Feedback => ({ assisted: null, comprehension: null, clarity: null, friction: [] });
export const newReportId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => x.toString(16).padStart(2, "0")).join("");

export function selectObstacle(selected: Obstacle[], key: Obstacle): Obstacle[] {
  if (selected.includes(key)) return selected.filter((x) => x !== key);
  return key === "none" ? ["none"] : [...selected.filter((x) => x !== "none"), key].sort();
}

export function atReveal(started: number, now: number, score?: { model: number; n: number; gain: number }): FieldResult | null {
  const delta = now - started;
  if (!Number.isFinite(delta) || delta < 0 || delta > 86400000) return null;
  const seconds = Math.max(1, Math.ceil(delta / 1000));
  if (!score || score.model !== 2 || score.n !== 3 || !Number.isFinite(score.gain) || Math.abs(score.gain) > 1)
    return { seconds };
  // Symmetric nearest 0.05. No per-trial losses or direction of any choice.
  return { seconds, score: { model: 2, n: 3, gain: (Math.sign(score.gain) * Math.round(Math.abs(score.gain) * 20)) / 20 } };
}

export function report(id: string, result: FieldResult | null, reach: Reach, f: Feedback, includeScore: boolean): Report {
  const friction: Obstacle[] = Array.from(new Set(f.friction))
    .filter((o) => Object.hasOwn(obstacles, o))
    .sort();
  const seconds = result?.seconds ?? null;
  if (!/^[0-9a-f]{24}$/.test(id) || (seconds !== null && (!Number.isInteger(seconds) || seconds < 1 || seconds > 86400)))
    throw Error("Invalid playtest");
  const metric = seconds !== null && includeScore ? atReveal(0, seconds * 1000, result?.score)?.score : undefined;
  return {
    schema: "echo.playtest.1",
    id,
    completed: seconds !== null,
    seconds,
    assisted: typeof f.assisted === "boolean" ? f.assisted : null,
    comprehension: ["before", "after", "unsure"].includes(f.comprehension ?? "") ? f.comprehension : null,
    clarity: f.clarity !== null && [1, 2, 3, 4, 5].includes(f.clarity) ? f.clarity : null,
    friction: friction.includes("none") ? ["none"] : friction,
    self: reach.self === true,
    friend: reach.friend === true,
    meet: seconds !== null && reach.meet === true,
    ...(metric ? { score: metric } : {}),
  };
}

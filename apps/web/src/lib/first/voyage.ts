import { FERRY_STOPS, type Pick, type Picks } from "./story";
import { MODEL_VERSION, predict } from "./model";

export { MODEL_VERSION };

/** Kept apart from village calls, telemetry, pilot outcomes and any voice training.
 * One observation followed by three out-of-sample, conditional forecasts.
 * This small illustrative model has no fitted population parameters. */
export type Forecast = {
  // Probability assigned to option zero in basis points.
  p: number;
  baseline?: number;
  spread?: number;
  call: Pick;
  at: number;
  hash: string;
};
export type Voyage = {
  v: 1;
  // Absent on legacy saves. Invitation format stays independent.
  model?: typeof MODEL_VERSION;
  id: string;
  created: number;
  choices: Pick[];
  forecasts: Forecast[];
  self?: Picks;
  opened: boolean;
  tomorrow?: Forecast;
  revisit?: Pick;
};
export const STORY_KEY = "echo.first.ferry.1";
export const LIFETIME = 7 * 86400000;
export const RETURN_DELAY = 20 * 3600000;
export const newVoyage = (now = Date.now()): Voyage => ({
  v: 1,
  model: MODEL_VERSION,
  id: Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join(""),
  created: now,
  choices: [],
  forecasts: [],
  opened: false,
});

export function forecast(past: readonly Pick[], version: 1 | 2 = MODEL_VERSION) {
  const { p, call } = version === 1 ? legacyForecast(past) : predict(past);
  return { p, call };
}

// Keep the v1 algorithm and byte format for in-progress stories.
// Each scene asks about stopping at a personal cost. Start even. Add one
// vote for each choice, discounting earlier ones, with two votes on each side
// to temper the response to an extremely small sample. There is no deadline
// or personality inference in the model. Positions are independent of display order.
function legacyForecast(past: readonly Pick[]) {
  let a = 2,
    b = 2;
  past.forEach((x, i) => {
    const mass = 0.76 ** (past.length - i - 1);
    if (x === 0) a += mass;
    else b += mass;
  });
  const p = Math.round((10000 * a) / (a + b));
  return { p, call: (p >= 5000 ? 0 : 1) as Pick };
}

async function lock(v: Voyage, index: number, at: number): Promise<Forecast> {
  const input = v.choices.slice(0, index + 1);
  const prev = index ? v.forecasts[index - 1]!.hash : "start";
  // Optional self-predictions are committed to the chain, never predictors.
  const shared = [v.id, v.created, prev, v.self ?? null, index, input];
  const result: Omit<Forecast, "at" | "hash"> =
    v.model === MODEL_VERSION ? predict(input) : legacyForecast(input);
  const payload =
    "baseline" in result
      ? [
          "last-ferry-2",
          ...shared,
          FERRY_STOPS[index + 1],
          result.p,
          result.call,
          result.baseline,
          result.spread,
          at,
        ]
      : ["last-ferry-1", ...shared, result.p, result.call, at];
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const sum = await crypto.subtle.digest("SHA-256", bytes);
  return {
    ...result,
    at,
    hash: Array.from(new Uint8Array(sum), (b) => b.toString(16).padStart(2, "0")).join(""),
  };
}

/** Resolve the previous decision and seal the following guess BEFORE
 * exposing the next scene. An asynchronous seal never updates the old object. */
export async function choose(v: Voyage, pick: Pick, at = Date.now()): Promise<Voyage> {
  const i = v.choices.length;
  if (i > 3 || v.opened || v.forecasts.length !== i || !binary(pick)) throw Error("order");
  const next = { ...v, choices: [...v.choices, pick] };

  const stamp = Math.max(v.created, v.forecasts.at(-1)?.at ?? 0, at);
  const prediction = await lock(next, i, stamp);
  if (i === 3) return { ...next, tomorrow: prediction };
  return { ...next, forecasts: [...v.forecasts, prediction] };
}

const binary = (x: unknown): x is Pick => x === 0 || x === 1;
export const expired = (v: Voyage, now = Date.now()) =>
  !Number.isSafeInteger(v.created) || v.created > now + 300000 || now - v.created >= LIFETIME;

// This is a local consistency check, not a signed timestamp or a remote attestation.
export async function intact(v: Voyage, now = Date.now()) {
  try {
    if (
      v.v !== 1 ||
      (v.model !== undefined && v.model !== MODEL_VERSION) ||
      !/^[0-9a-f]{32}$/.test(v.id) ||
      expired(v, now) ||
      !Array.isArray(v.choices) ||
      !Array.isArray(v.forecasts) ||
      v.choices.length > 4 ||
      v.forecasts.length !== Math.min(3, v.choices.length) ||
      !v.choices.every(binary) ||
      typeof v.opened !== "boolean" ||
      (v.opened && v.choices.length !== 4) ||
      (v.self !== undefined && (!Array.isArray(v.self) || v.self.length !== 3 || !v.self.every(binary))) ||
      (v.choices.length === 4) !== !!v.tomorrow ||
      (v.revisit !== undefined && (!v.opened || !binary(v.revisit)))
    )
      return false;
    for (let i = 0; i < v.choices.length; i++) {
      const f = i === 3 ? v.tomorrow! : v.forecasts[i]!;
      if (!Number.isSafeInteger(f.at) || f.at < (v.forecasts[i - 1]?.at ?? v.created) || f.at > now + 300000)
        return false;
      const expected = await lock(v, i, f.at);
      if (
        f.hash !== expected.hash ||
        f.call !== expected.call ||
        f.p !== expected.p ||
        f.baseline !== expected.baseline ||
        f.spread !== expected.spread
      )
        return false;
    }
    return true;
  } catch {
    return false;
  }
}
export function compare(v: Voyage) {
  if (!v.opened || v.choices.length !== 4) return;
  const actual = v.choices.slice(1) as Picks;
  const echo = v.forecasts.map((f) => f.call) as Picks;
  const hits = (p: Picks) => p.filter((call, i) => call === actual[i]).length;
  return { actual, echo, hits: hits(echo), self: v.self ? hits(v.self) : undefined };
}

/** Score only verified, opened v2 voyages. Average paired binary Brier
 * losses per person, excluding the warmup and delayed choice. */
export function pairedScore(v: Voyage) {
  if (
    v.model !== MODEL_VERSION ||
    !v.opened ||
    v.choices.length !== 4 ||
    v.forecasts.length !== 3 ||
    !v.tomorrow ||
    !v.choices.every(binary)
  )
    return;
  const n = 3 as const;
  let own = 0,
    baseline = 0;
  for (let i = 0; i < n; i++) {
    const f = v.forecasts[i];
    if (!f || f.baseline === undefined) return;
    const check = predict(v.choices.slice(0, i + 1));
    if (
      f.p !== check.p ||
      f.baseline !== check.baseline ||
      f.call !== check.call ||
      f.spread !== check.spread
    )
      return;
    const y = v.choices[i + 1] === 0 ? 1 : 0;
    own += (f.p / 10000 - y) ** 2;
    baseline += (f.baseline / 10000 - y) ** 2;
  }
  own /= n;
  baseline /= n;
  return { model: MODEL_VERSION, n, own, baseline, gain: baseline - own };
}

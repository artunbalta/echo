import type { VillagePlan } from "@echo/planet";
import type { Visit, Cost } from "./visit";
import type { Domain } from "./habits";

// Only this histogram survives a visit. Order and exact positions are transient.
export const areas = ["green", "homes", "pier", "fields", "mine", "trail"] as const;
export type Area = (typeof areas)[number];
export type Areas = Record<Area, number>;
export const emptyAreas = (): Areas => ({ green: 0, homes: 0, pier: 0, fields: 0, mine: 0, trail: 0 });
export function readAreas(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("Invalid area counts");
  const out = emptyAreas();
  for (const k of areas) {
    const v = (value as Areas)[k];
    if (!Number.isInteger(v) || v < 0 || v > 255) throw Error("Invalid area count");
    out[k] = v;
  }
  return out;
}
export function arrive(s: Visit, k: Area): Visit {
  if (!s.areas) return s;
  const a = { ...s.areas };
  if (a[k] === 255) for (const key of areas) a[key] >>= 1;
  a[k]++;
  return { ...s, areas: a };
}
export function clearContext(s: Visit): Visit {
  return {
    ...s,
    areas: undefined,
    log: s.log.map(({ band, ...row }) => {
      const { forecast } = row;
      if (!forecast.trial?.local) return row;
      const { local, ...trial } = forecast.trial;
      return { ...row, forecast: { ...forecast, trial } };
    }),
    actions: s.actions?.map(({ resident, ...row }) => row),
  };
}
type Point = { x: number; y: number };
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export function areaAt(plan: VillagePlan, p: Point): Area {
  const dock = plan.dock;
  if (dock) {
    const x = p.x - dock.root.x,
      y = p.y - dock.root.y;
    const u = Math.cos(dock.heading),
      v = Math.sin(dock.heading);
    const t = x * u + y * v;
    if (t >= -4 && t <= dock.lengthM + 3 && Math.abs(y * u - x * v) < 4) return "pier";
  }
  if (plan.mine && dist(p, plan.mine) < 9) return "mine";
  if (dist(p, plan.centre) < plan.greenRadiusM + 1) return "green";
  for (const f of plan.fields) {
    const x = p.x - f.x,
      y = p.y - f.y,
      u = Math.cos(f.heading),
      v = Math.sin(f.heading);
    if (Math.abs(x * u + y * v) < f.lengthM / 2 + 2 && Math.abs(y * u - x * v) < f.widthM / 2 + 2)
      return "fields";
  }
  for (const h of plan.plots) if (dist(p, h) < 3 + Math.hypot(h.widthM, h.depthM) / 2) return "homes";
  return "trail";
}
// Called at 300 ms intervals. Require real movement and a stable destination.
// Pauses, teleports and jitter around the same boundary earn no new arrival.
export class Walk {
  private point?: Point;
  private candidate?: Area;
  private last?: Area;
  private steps = 0;
  private distance = 0;
  sample(p: Point, area: Area, moving: boolean) {
    const d = this.point ? dist(this.point, p) : 0;
    this.point = { x: p.x, y: p.y };
    if (d > 6) {
      this.distance = this.steps = 0;
      return;
    }
    if (moving && d > 0.05) this.distance += d;
    if (this.candidate !== area) {
      this.candidate = area;
      this.steps = 0;
    }
    if (++this.steps < 5 || this.distance < 5 || area === this.last) return;
    this.last = area;
    this.distance = 0;
    return area;
  }
}
export type Band = 0 | 1 | 2;
export function responseBand(ms: number): Band | undefined {
  if (!Number.isFinite(ms) || ms < 300 || ms > 45000) return;
  return ms < 3000 ? 0 : ms < 9000 ? 1 : 2;
}
export function counts(s: Visit) {
  const ids = new Set<string>();
  let timed = 0;
  for (const a of s.actions ?? []) if (!a.ignored && a.resident) ids.add(a.resident);
  for (const row of s.log)
    if (!row.delegated && !row.ignored) {
      if (row.band !== undefined) timed++;
      if (!row.speaker.startsWith("note")) ids.add(row.speaker);
    }
  return {
    timed,
    residents: ids.size,
    visits: s.areas ? Object.values(s.areas).reduce((a, b) => a + b, 0) : 0,
  };
}

// The trainer and the browser share this encoder. No unique IDs, player
// types, clocks, story slots, forecast outcomes or target labels as features.
export function encode(s: Visit, cost: Cost, topic?: Domain, speaker?: string) {
  const history = s.log.filter((x) => !x.delegated && !x.ignored).slice(-18);
  let sum = 0,
    same = 0,
    ns = 0,
    related = 0,
    nr = 0,
    person = 0,
    np = 0,
    fast = 0,
    slow = 0,
    nf = 0,
    nl = 0,
    mid = 0,
    nm = 0;
  const n = history.length;
  const who = speaker && !speaker.startsWith("note") ? speaker : undefined;
  for (const x of history) {
    const y = 1 - 2 * x.choice;
    sum += y;
    if (x.cost === cost) {
      same += y;
      ns++;
    }
    if (x.topic === topic) {
      related += y;
      nr++;
    }
    if (who && x.speaker === who) {
      person += y;
      np++;
    }
    if (x.band === 0) {
      fast += y;
      nf++;
    }
    if (x.band === 1) {
      mid += y;
      nm++;
    }
    if (x.band === 2) {
      slow += y;
      nl++;
    }
  }
  const a = s.areas ?? emptyAreas();
  const m = areas.reduce((z, k) => z + a[k], 0);
  const contacts = (s.actions ?? []).filter((x) => !x.ignored && x.resident);
  const visits = who ? contacts.filter((x) => x.resident === who).length : 0;
  const base = [
    Number(cost === "quick"),
    Number(cost === "delay"),
    n / 18,
    sum / (1 + n),
    same / (1 + ns),
    ns / 10,
    related / (1 + nr),
    nr / 18,
    n ? 1 - 2 * history[n - 1].choice : 0,
  ];
  const places = [Math.min(m / 10, 1), ...areas.map((k) => a[k] / (m + 2))];
  const people = [
    visits / (visits + 2),
    (contacts.length - visits) / (contacts.length - visits + 4),
    person / (1 + np),
    np / (2 + np),
  ];
  const pace = [
    fast / (1 + nf),
    nf / (2 + nf),
    mid / (1 + nm),
    nm / (2 + nm),
    slow / (1 + nl),
    nl / (2 + nl),
  ];
  return { base, places, people, pace };
}

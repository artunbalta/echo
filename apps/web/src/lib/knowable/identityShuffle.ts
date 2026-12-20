/**
 * Does assigning the same predictions to the right respondents improve accuracy?
 *
 * Within each item, every derangement (a permutation without self-matches) gives
 * each row equal probability of receiving any other row's prediction. By linearity,
 * averaging over those donors is the exact shuffle mean. The sorted prefix sums
 * avoid materialising the quadratic set of pairs. No re-fitting or random draws.
 *
 * Like the main audit, average items in each person's group, then groups, then
 * people. Both scores exclude the same missing cells and singleton items.
 */
import type { Panel, Table } from "./audit";

export interface IdentityCheck {
  people: number;
  items: number;
  cells: number;
  complete: number;
  own: number | null;
  shuffled: number | null;
  lift: number | null;
  reviewScale: boolean;
}

function* steps(panel: Panel, table: Table, reviewScale: boolean): Generator<void, IdentityCheck> {
  const rows = new Map(table.ids.map((id, i) => [id, i]));
  const columns = new Map(table.columns.map((id, i) => [id, i]));
  const data = panel.ids.map((id) => table.values[rows.get(id) ?? -1]);
  const n = panel.ids.length;
  const personal = new Float64Array(n),
    shuffled = new Float64Array(n),
    groups = new Uint32Array(n);
  const own = new Float64Array(n),
    other = new Float64Array(n),
    total = new Uint32Array(n);
  const byGroup = panel.groups.map(() => [] as number[]);
  panel.groupOf.forEach((g, c) => byGroup[g]!.push(c));
  let items = 0,
    complete = 0,
    cells = 0;
  for (const group of byGroup) {
    own.fill(0);
    other.fill(0);
    total.fill(0);
    for (const c of group) {
      yield;
      const j = columns.get(panel.columns[c]!);
      if (j === undefined) continue;
      const truth = panel.truth[c]!,
        earlier = panel.earlier[c]!;
      const span = panel.span[c]!;
      const valid: number[] = [];
      for (let i = 0; i < n; i++) {
        if (Number.isFinite(data[i]?.[j]) && Number.isFinite(truth[i]) && Number.isFinite(earlier[i])) valid.push(i);
      }
      complete += valid.length;
      if (valid.length < 2) continue;
      cells += valid.length;
      items++;
      const prediction = (i: number) => data[i]![j]!;
      const sorted = valid.map(prediction).sort((a, b) => a - b);
      const origin = sorted[0]!;
      const sums = new Float64Array(sorted.length + 1);
      for (let k = 0; k < sorted.length; k++) sums[k + 1] = sums[k]! + (sorted[k]! - origin);
      for (const i of valid) {
        const y = truth[i]!,
          m = sorted.length;
        let left = 0,
          right = m;
        while (left < right) {
          const mid = (left + right) >>> 1;
          if (sorted[mid]! < y) left = mid + 1;
          else right = mid;
        }
        const below = left * (y - origin) - sums[left]!;
        const above = sums[m]! - sums[left]! - (m - left) * (y - origin);
        const miss = Math.abs(prediction(i) - y);
        const donors = sorted[0] === sorted[m - 1] ? miss : Math.max(0, below + above - miss) / (m - 1);
        own[i] += miss / span;
        other[i] += donors / span;
        total[i]++;
      }
    }
    for (let i = 0; i < n; i++)
      if (total[i]) {
        groups[i]++;
        personal[i] += own[i]! / total[i]!;
        shuffled[i] += other[i]! / total[i]!;
      }
  }
  let people = 0,
    score = 0,
    control = 0;
  for (let i = 0; i < n; i++)
    if (groups[i]) {
      people++;
      score += 1 - personal[i]! / groups[i]!;
      control += 1 - shuffled[i]! / groups[i]!;
    }
  const unusable = !Number.isFinite(score) || !Number.isFinite(control) || panel.span.some((x) => !Number.isFinite(x));
  const base = { people, items, cells, complete, reviewScale: reviewScale || unusable };
  if (!people || unusable) return { ...base, own: null, shuffled: null, lift: null };
  const gap = (score - control) / people;
  return { ...base, own: score / people, shuffled: control / people, lift: Math.abs(gap) < 1e-12 ? 0 : gap };
}

/** Run in short slices alongside the cancellable browser audit. */
export async function identityShuffle(
  panel: Panel,
  table: Table,
  reviewScale = false,
  signal?: AbortSignal,
): Promise<IdentityCheck> {
  const work = steps(panel, table, reviewScale);
  let start = Date.now();
  for (;;) {
    if (signal?.aborted) throw new DOMException("Audit cancelled", "AbortError");
    const step = work.next();
    if (step.done) return step.value;
    if (Date.now() - start >= 12) {
      await new Promise<void>((resume) => setTimeout(resume, 0));
      start = Date.now();
    }
  }
}

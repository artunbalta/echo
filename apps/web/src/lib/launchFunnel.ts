/**
 * The owner's four numbers, by link (DECISIONS C115). `step_funnel` (migration 0044) answers with each
 * step's total, which has no tag, and each tag's own count; this sets them out as a table: everyone first,
 * then each link by how many it brought, and last the ones who came without a tag.
 */
import { FUNNEL } from "./steps";

export interface Count {
  step: string;
  ref: string | null;
  n: number;
}

export interface FunnelRow {
  /** "all", "none", or a link's tag. */
  source: string;
  /** In the order of `FUNNEL`. */
  counts: number[];
}

export function funnelRows(counts: readonly Count[]): FunnelRow[] {
  const of = (ref: string | null) => FUNNEL.map((step) => counts.filter((c) => c.step === step && c.ref === ref).reduce((sum, c) => sum + Number(c.n), 0));
  const all = of(null);
  const tags = [...new Set(counts.filter((c) => c.ref !== null && (FUNNEL as readonly string[]).includes(c.step)).map((c) => c.ref!))]
    .map((ref) => ({ source: ref, counts: of(ref) }))
    .sort((a, b) => b.counts[0]! - a.counts[0]! || a.source.localeCompare(b.source));
  const none = all.map((n, i) => Math.max(0, n - tags.reduce((sum, t) => sum + t.counts[i]!, 0)));
  return [{ source: "all", counts: all }, ...tags, ...(tags.length ? [{ source: "none", counts: none }] : [])];
}

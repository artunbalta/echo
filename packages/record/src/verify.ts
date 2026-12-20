import { checkChain, type ChainFault } from './chain.ts';
import { outcomeY, type ChainedEvent, type SealedPayload } from './events.ts';
import { proves, type ProofStep } from './merkle.ts';
import { opens } from './seal.ts';
import { verify } from './sign.ts';

export interface ExportHeader {
  kind: 'forenod.export';
  version: 1;
  user: string;
  pub: string;
  created_at: string;
  head: string;
  count: number;
  keys: string[];
  /** exported while a sealed pilot runs: whoever reads the file aloud should keep the score to themselves */
  blind?: true;
}
export interface PublishedRoot {
  date: string;
  root: string;
  size: number;
  sig: string;
}
export interface RootLine extends PublishedRoot {
  kind: 'root';
  leaf: { u: string; h: string; n: number };
  path: ProofStep[];
}
export const rootBody = (r: { date: string; root: string; size: number }) => ({
  date: r.date,
  root: r.root,
  size: r.size,
});

export interface TypeTally {
  type: string;
  n: number;
  approved: number;
  right: number;
  baseline: number;
}
export interface Report {
  ok: boolean;
  user: string;
  events: number;
  head: string;
  chain: { ok: boolean; faults: ChainFault[] };
  seals: {
    made: number;
    opened: number;
    waiting: number;
    bad: string[];
    late: string[];
    server: number;
    local: number;
  };
  roots: {
    checked: number;
    bad: string[];
    first?: string;
    last?: string;
    /** the same days looked up in the published log, when it was at hand: how many were compared, which say something else there, and which are not there */
    log?: { compared: number; differ: string[]; missing: string[] };
  };
  score: {
    n: number;
    right: number;
    baselineRight: number;
    lossBits: number;
    baselineLossBits: number;
    types: TypeTally[];
    game: { n: number; right: number };
    /** guesses locked on the person's own computer: theirs to count, but nobody else saw when they were made */ local: {
      n: number;
      right: number;
    };
    /** what agents reported over MCP: kept apart, because the agent says it and not the person */ mcp: {
      n: number;
      right: number;
    };
  };
  /** the person is in a sealed pilot: the score is here for the analysis and not to be shown */
  blind: boolean;
  notes: string[];
}
const clamp = (p: number) => Math.min(1 - 1e-6, Math.max(1e-6, p));
export const bits = (p: number, y: 0 | 1): number => -Math.log2(y ? clamp(p) : clamp(1 - p));

/**
 * Check an exported record from nothing but the file itself and the published keys. With the published log as well (`log`), each daily root
 * in the file is held against the one everybody else can see: a root made up for one person would be signed, and would still not be there.
 */
export function verifyExport(
  text: string,
  trustedKeys?: string[],
  log?: Pick<PublishedRoot, 'date' | 'root' | 'size'>[],
): Report {
  const notes: string[] = [];
  let header: ExportHeader | undefined;
  const events: ChainedEvent[] = [];
  const roots: RootLine[] = [];
  text.split(/\r?\n/).forEach((l, i) => {
    if (!l.trim()) return;
    let o: any;
    try {
      o = JSON.parse(l);
    } catch {
      notes.push(`line ${i + 1} is not JSON`);
      return;
    }
    if (o.kind === 'forenod.export') header = o;
    else if (o.kind === 'root') roots.push(o);
    else if (o.kind === 'event') {
      const { kind: _k, ...e } = o;
      events.push(e as ChainedEvent);
    } else if (o.kind !== 'beside')
      // their own words and the like travel with the record and are no part of it: nothing about them is sealed
      notes.push(`line ${i + 1} is something this checker does not know`);
  });
  if (!header) throw new Error('This is not a Forenod record: the first line should say "forenod.export".');
  const keys = trustedKeys?.length ? trustedKeys : (header.keys ?? []);
  const chain = checkChain(header.user, events);
  if (events.length !== header.count)
    notes.push(`the file says ${header.count} events and holds ${events.length}`);
  if (chain.head !== header.head)
    chain.faults.push({ index: events.length, reason: 'the last hash is not the one the file promises' });

  const sealed = new Map<
    string,
    { at: number; commitment: string; by: string; game: boolean; mcp: boolean }
  >();
  const answered = new Map<string, { at: number; outcome: string; type?: string; choice?: string }>();
  const payloads = new Map<string, SealedPayload>();
  const reqType = new Map<string, string>();
  const bad: string[] = [];
  const late: string[] = [];
  let server = 0;
  let local = 0;
  events.forEach((e, at) => {
    const d = e.data as any;
    if (e.type === 'agent.request') reqType.set(e.id, d.action_type);
    if (e.type === 'prediction.sealed') {
      if (sealed.has(d.seal_id)) bad.push(d.seal_id);
      sealed.set(d.seal_id, {
        at,
        commitment: d.commitment,
        by: d.sealed_by ?? 'server',
        game: e.source.agent === 'game',
        mcp: e.source.agent === 'mcp',
      });
      if ((d.sealed_by ?? 'server') === 'server') server++;
      else local++;
    }
    if (
      (e.type === 'agent.outcome' || e.type === 'game.choice' || e.type === 'mcp.outcome') &&
      d.seal_id &&
      !answered.has(d.seal_id)
    )
      answered.set(d.seal_id, { at, outcome: d.outcome, type: d.action_type, choice: d.choice });
    if (e.type === 'prediction.revealed') {
      const s = sealed.get(d.seal_id);
      if (!s || !opens(s.commitment, d.salt, d.payload) || d.payload?.seal_id !== d.seal_id)
        bad.push(d.seal_id);
      else {
        payloads.set(d.seal_id, d.payload);
        const a = answered.get(d.seal_id);
        if (a && a.at < s.at) late.push(d.seal_id);
      }
    }
  });

  const tally = new Map<string, TypeTally>();
  let n = 0,
    right = 0,
    base = 0,
    loss = 0,
    bloss = 0;
  const game = { n: 0, right: 0 };
  const mcp = { n: 0, right: 0 };
  const own = { n: 0, right: 0 };
  for (const [id, p] of payloads) {
    const s = sealed.get(id)!;
    const a = answered.get(id);
    if (!a || a.at < s.at) continue;
    if (s.game) {
      game.n++;
      if (a.choice === p.guess) game.right++;
      continue;
    }
    // a fork in somebody's own project: more than two ways on, so it is right when they went the way that was written down
    if (s.mcp && a.choice) {
      mcp.n++;
      if (a.choice === p.guess) mcp.right++;
      continue;
    }
    const y = outcomeY(a.outcome);
    if (y === null) continue;
    if (s.by !== 'server') {
      own.n++;
      if ((p.p >= 0.5 ? 1 : 0) === y) own.right++;
      continue;
    } // only guesses the server timed count in a published figure
    if (s.mcp) {
      mcp.n++;
      if ((p.p >= 0.5 ? 1 : 0) === y) mcp.right++;
      continue;
    }
    const type = a.type ?? reqType.get(p.request) ?? 'other';
    const t = tally.get(type) ?? { type, n: 0, approved: 0, right: 0, baseline: 0 };
    tally.set(type, t);
    const ok = (p.p >= 0.5 ? 1 : 0) === y;
    const bok = (p.baseline_rule_p >= 0.5 ? 1 : 0) === y;
    t.n++;
    t.approved += y;
    n++;
    if (ok) {
      right++;
      t.right++;
    }
    if (bok) {
      base++;
      t.baseline++;
    }
    loss += bits(p.p, y);
    bloss += bits(p.baseline_rule_p, y);
  }

  const at = new Map(events.map((e, i) => [e.hash, i + 1]));
  const badRoots: string[] = [];
  for (const r of roots) {
    const ok =
      r.leaf.u === header.pub &&
      proves(r.leaf, r.path, r.root) &&
      verify('forenod-root', rootBody(r), r.sig, keys) &&
      (r.leaf.n === 0 || at.get(r.leaf.h) === r.leaf.n);
    if (!ok) badRoots.push(r.date);
  }
  const dates = roots.map((r) => r.date).sort();
  let held: Report['roots']['log'];
  if (log) {
    const seen = new Map(log.map((r) => [r.date, r]));
    const oldest = [...seen.keys()].sort()[0] ?? '';
    held = { compared: 0, differ: [], missing: [] };
    for (const r of roots) {
      const q = seen.get(r.date);
      if (q) {
        held.compared++;
        if (q.root !== r.root || q.size !== r.size) held.differ.push(r.date);
      } else if (r.date >= oldest) held.missing.push(r.date);
      else notes.push(`the log that was at hand does not go back to ${r.date}`);
    }
  }
  if (!trustedKeys?.length)
    notes.push(
      'the signing keys came from the file itself; compare them with the ones on the transparency page',
    );
  return {
    ok:
      !chain.faults.length &&
      !bad.length &&
      !late.length &&
      !badRoots.length &&
      !held?.differ.length &&
      !held?.missing.length,
    user: header.user,
    events: events.length,
    head: chain.head,
    chain: { ok: !chain.faults.length, faults: chain.faults.slice(0, 20) },
    seals: {
      made: sealed.size,
      opened: payloads.size,
      waiting: sealed.size - payloads.size,
      bad,
      late,
      server,
      local,
    },
    roots: {
      checked: roots.length,
      bad: badRoots,
      first: dates[0],
      last: dates.at(-1),
      ...(held ? { log: held } : {}),
    },
    score: {
      n,
      right,
      baselineRight: base,
      lossBits: n ? loss / n : 0,
      baselineLossBits: n ? bloss / n : 0,
      types: [...tally.values()].sort((a, b) => b.n - a.n),
      game,
      local: own,
      mcp,
    },
    blind: !!header.blind,
    notes,
  };
}

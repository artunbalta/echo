import { isKnownType } from './types.ts';

/**
 * What `forenod lookback` counted, written into an address. It stands behind the #, the part a browser keeps to itself:
 * no server ever sees it. Only numbers and the names of kinds go in, and only those are read back.
 */
export interface Look {
  /** how many things the agent did */ calls: number;
  /** how many of them it asked about */ asked: number;
  /** how many times the answer was no */ no: number;
  days: number;
  sessions: number;
  /** how many were of a kind that is never handed over */ never: number;
  /** most of it ran in auto mode */ auto: boolean;
  /** the kinds there were most of */ kinds: { type: string; n: number; asked: number }[];
  /** where the questions were, in the row of everything that was done, counted from 0. Empty when there are too many to write down. */
  at: number[];
}
const MOST = 4000;

export function packLook(l: Look): string {
  const kinds = new Map<string, { n: number; asked: number }>();
  for (const k of l.kinds) {
    // which tools somebody has connected is nobody's business: mcp.linear.read is only mcp.read here
    const type = k.type.replace(/^mcp\.[^.]+\.(read|write)$/, 'mcp.$1');
    const x = kinds.get(type) ?? { n: 0, asked: 0 };
    kinds.set(type, { n: x.n + k.n, asked: x.asked + k.asked });
  }
  let last = 0;
  const at = [...l.at].sort((a, b) => a - b);
  return [
    `calls=${l.calls}`,
    `asked=${l.asked}`,
    `no=${l.no}`,
    `days=${l.days}`,
    `sessions=${l.sessions}`,
    `never=${l.never}`,
    `auto=${l.auto ? 1 : 0}`,
    `kinds=${[...kinds]
      .sort((a, b) => b[1].n - a[1].n)
      .slice(0, 8)
      .map(([k, v]) => `${k}:${v.n}:${v.asked}`)
      .join(',')}`,
    // the distance from one question to the next, which is shorter than where each one is
    `at=${at.length > MOST ? '' : at.map((x) => [(x - last).toString(36), (last = x)][0]).join('.')}`,
  ].join('&');
}

export function openLook(text: string): Look | null {
  const q = new URLSearchParams(text.replace(/^#/, ''));
  const num = (k: string, max: number): number | null => {
    const v = q.get(k) ?? '';
    return /^\d{1,9}$/.test(v) && Number(v) <= max ? Number(v) : null;
  };
  const calls = num('calls', 999_999_999);
  if (!calls) return null;
  const asked = num('asked', calls);
  const no = num('no', calls);
  const days = num('days', 9999);
  const sessions = num('sessions', 999_999);
  const never = num('never', calls);
  if (asked === null || no === null || no > asked || !days || !sessions || never === null) return null;
  const kinds = (q.get('kinds') ?? '')
    .split(',')
    .slice(0, 8)
    .flatMap((x) => {
      const m = /^([a-z_.-]{2,40}):(\d{1,9}):(\d{1,9})$/.exec(x);
      if (!m || !isKnownType(m[1]!)) return [];
      const n = Number(m[2]),
        a = Number(m[3]);
      return n <= calls && a <= n ? [{ type: m[1]!, n, asked: a }] : [];
    });
  const at: number[] = [];
  let last = 0;
  for (const x of (q.get('at') ?? '').split('.').slice(0, MOST)) {
    if (!/^[0-9a-z]{1,6}$/.test(x)) break;
    last += parseInt(x, 36);
    if (last >= calls) break;
    at.push(last);
  }
  return {
    calls,
    asked,
    no,
    days,
    sessions,
    never,
    auto: q.get('auto') === '1',
    kinds,
    at: at.length === asked ? at : [],
  };
}

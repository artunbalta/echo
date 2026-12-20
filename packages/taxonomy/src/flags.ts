import type { Word } from './shell/parse.ts';

/** Which options a tool may be given. Anything that is not listed makes the whole command "unknown". */
export interface FlagSpec {
  /** plain switches */ b?: string;
  /** switches that take a value */ v?: string;
  /** switches that take a path */ p?: string;
  /** -20 and the like */ num?: boolean;
  /** +5, which only tail reads as a number */ plus?: boolean;
}
export interface Scanned {
  ok: true;
  pos: Word[];
  paths: Word[];
  flags: Map<string, string | true>;
  /** every value given, also when a switch is given more than once */ vals: [string, string][];
  shape: string[];
}
export type ScanResult = Scanned | { ok: false; why: string };

const cache = new Map<string, Set<string>>();
const set = (s?: string): Set<string> => {
  if (!s) return EMPTY;
  let r = cache.get(s);
  if (!r) cache.set(s, (r = new Set(s.split(/\s+/).filter(Boolean))));
  return r;
};
const EMPTY = new Set<string>();

export function scan(args: Word[], spec: FlagSpec): ScanResult {
  const b = set(spec.b),
    v = set(spec.v),
    p = set(spec.p);
  const pos: Word[] = [],
    paths: Word[] = [];
  const flags = new Map<string, string | true>();
  const vals: [string, string][] = [];
  const shape: string[] = [];
  const no = (w: string): ScanResult => ({ ok: false, why: `the option ${w.slice(0, 40)}` });
  for (let i = 0; i < args.length; i++) {
    const w = args[i]!;
    const a = w.value;
    if (a === '--') {
      pos.push(...args.slice(i + 1));
      shape.push('--');
      break;
    }
    if (a === '-' || !a.startsWith('-') || a.length < 2) {
      if (spec.plus && /^\+\d+$/.test(a)) continue;
      pos.push(w);
      continue;
    }
    if (w.glob && !/^--?[\w-]+=/.test(a)) return no(a);
    if (spec.num && /^-\d+$/.test(a)) {
      shape.push('-<n>');
      continue;
    }
    const eq = a.startsWith('--') ? a.indexOf('=') : -1;
    const name = eq > 0 ? a.slice(0, eq) : a;
    const inline = eq > 0 ? a.slice(eq + 1) : null;
    const take = (n: string, isPath: boolean, val: Word | null): boolean => {
      // a pattern on its own becomes as many words as there are files, and only the first of them is the value
      if (!val || (val.glob && val !== w && inline === null && val.pos !== w.pos)) return false;
      flags.set(n, val.value);
      vals.push([n, val.value]);
      shape.push(n, isPath ? '<path>' : '<val>');
      if (isPath) paths.push(val);
      return true;
    };
    if (b.has(name) && (inline === null || !(v.has(name) || p.has(name)))) {
      if (inline !== null && !/^(true|false|always|never|auto|\d+)$/.test(inline)) return no(name);
      flags.set(name, inline ?? true);
      shape.push(name);
      continue;
    }
    if (v.has(name) || p.has(name)) {
      const isPath = p.has(name);
      const val = inline !== null ? { ...w, value: inline } : (args[i + 1] ?? null);
      // some programs hand the value on to another one, where it would be an option
      if (inline?.startsWith('-') && !/^-\d/.test(inline)) return no(name);
      if (
        inline === null &&
        val &&
        val.value.startsWith('-') &&
        val.value.length > 1 &&
        !/^-\d/.test(val.value)
      )
        return no(name);
      if (!take(name, isPath, val)) return no(name);
      if (inline === null) i++;
      continue;
    }
    if (/^-[A-Za-z0-9]{2,}$/.test(a) || (/^-[A-Za-z]./.test(a) && !a.startsWith('--'))) {
      // -abc, or -n20
      let done = false;
      for (let k = 1; k < a.length; k++) {
        const f = '-' + a[k];
        if (b.has(f)) {
          flags.set(f, true);
          shape.push(f);
          continue;
        }
        if (v.has(f) || p.has(f)) {
          const rest = a.slice(k + 1);
          const val = rest ? { ...w, value: rest } : (args[i + 1] ?? null);
          if (!rest && val && val.value.startsWith('-') && !/^-\d/.test(val.value)) return no(f);
          if (!take(f, p.has(f), val)) return no(f);
          if (!rest) i++;
          done = true;
          break;
        }
        return no(a);
      }
      void done;
      continue;
    }
    return no(name);
  }
  return { ok: true, pos, paths, flags, vals, shape };
}

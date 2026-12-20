/** RFC 8785 JSON canonicalisation: the one way a value is written before it is hashed. */
export type Json = null | boolean | number | string | Json[] | { [k: string]: Json | undefined };

const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

function str(s: string): string {
  if (LONE.test(s)) throw new TypeError('canonical: lone surrogate in string');
  return JSON.stringify(s);
}

export function canonical(v: unknown): string {
  if (v === null) return 'null';
  switch (typeof v) {
    case 'boolean':
      return v ? 'true' : 'false';
    case 'string':
      return str(v);
    case 'number':
      if (!Number.isFinite(v)) throw new TypeError('canonical: number is not finite');
      return JSON.stringify(v);
    case 'object': {
      if (Array.isArray(v)) return '[' + v.map((x) => canonical(x === undefined ? null : x)).join(',') + ']';
      const proto = Object.getPrototypeOf(v);
      if (proto !== Object.prototype && proto !== null) throw new TypeError('canonical: only plain objects');
      const o = v as Record<string, unknown>;
      // default sort compares UTF-16 code units, which is what the RFC asks for
      const keys = Object.keys(o)
        .filter((k) => o[k] !== undefined)
        .sort();
      return '{' + keys.map((k) => str(k) + ':' + canonical(o[k])).join(',') + '}';
    }
    default:
      throw new TypeError(`canonical: cannot write ${typeof v}`);
  }
}

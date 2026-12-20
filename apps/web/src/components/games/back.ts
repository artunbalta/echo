/** Where "back to the world" goes: a path on this site, or nowhere. Never another site, and never a script. */
export function backOf(v: unknown): string | null {
  if (typeof v !== 'string' || v.length > 300) return null;
  if (!v.startsWith('/') || v.startsWith('//') || /[\\\s]/.test(v)) return null;
  return v;
}

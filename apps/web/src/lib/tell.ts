const said = new Set<string>();
/** Counts one thing this page saw, once for each time it is opened. A browser that asks not to be tracked says nothing. */
export function tell(
  name: 'landing_view' | 'film_played' | 'try_command' | 'verify_used' | 'lookback_opened' | 'lookback_saved',
): void {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (said.has(name) || n.globalPrivacyControl || n.doNotTrack === '1') return;
  said.add(name);
  void fetch('/v1/track', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name }),
    credentials: 'same-origin',
    keepalive: true,
  }).catch(() => {});
}

/** Tells us that something of ours broke on this page: what kind of error and which line. Never its words, and nothing from somebody's browser extension. */
export function broke(e: unknown): void {
  const x = (e ?? {}) as { name?: unknown; stack?: unknown };
  const name = typeof x.name === 'string' && /^[\w$.]{1,40}$/.test(x.name) ? x.name : 'Error';
  const line =
    typeof x.stack === 'string' ? x.stack.split('\n').find((l) => /https?:\/\//.test(l)) : undefined;
  if (line && !line.includes(location.origin)) return;
  const at = line ? /([\w$.~@%[\]-]{1,80}):(\d{1,7})(?::(\d{1,7}))?\)?\s*$/.exec(line) : null;
  const kind = `${name}${at ? ` ${at[1]}:${at[2]}${at[2] === '1' && at[3] ? `:${at[3]}` : ''}` : ''}`;
  if (said.has(kind) || said.size > 12) return;
  said.add(kind);
  void fetch('/v1/faults', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ place: location.pathname, kind }),
    credentials: 'same-origin',
    keepalive: true,
  }).catch(() => {});
}

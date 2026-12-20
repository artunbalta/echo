import { firstLine } from './host.ts';
import { tail } from './store.ts';

export type Found = 'approved' | 'approved_always' | 'rejected' | 'modified' | null;
/**
 * Claude Code writes down how each call was decided. Forenod reads that label from the local file, and only the label:
 * the words of the conversation are never kept and never sent.
 */
export function decidedIn(path: string | undefined, ids: string[]): Map<string, Found> {
  const out = new Map<string, Found>();
  if (!path || !ids.length) return out;
  const text = tail(path, 3_000_000);
  const want = new Set(ids);
  for (const l of text.split('\n')) {
    if (!l.includes('"tool_result"') || !ids.some((i) => l.includes(i))) continue;
    let y: any;
    try {
      y = JSON.parse(l);
    } catch {
      continue;
    }
    const c = y.message?.content;
    if (!Array.isArray(c)) continue;
    for (const b of c)
      if (b?.type === 'tool_result' && want.has(b.tool_use_id)) {
        const s = String(y.permissionDecision?.source ?? '');
        const kind = String(y.toolDenialKind ?? '');
        out.set(
          b.tool_use_id,
          /user-rejected/.test(kind) || s === 'user_reject'
            ? 'rejected'
            : s === 'user_permanent'
              ? 'approved_always'
              : s === 'user_temporary'
                ? 'approved'
                : b.is_error && kind
                  ? 'rejected'
                  : null,
        );
      }
  }
  return out;
}
/** Codex says in the first line of its transcript which of its faces is running. Only those with a person in front count. */
export function codexAttended(path: string | undefined): boolean {
  if (!path) return false;
  try {
    const m = JSON.parse(firstLine(path));
    const p = m.payload ?? m;
    return (
      m.type === 'session_meta' &&
      p.source !== 'exec' &&
      ['codex-tui', 'codex_cli_rs', 'codex_vscode', 'Codex Desktop'].includes(String(p.originator))
    );
  } catch {
    return false;
  }
}

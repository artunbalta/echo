import { classifyTool, features, repoId } from '@forenod/taxonomy';
import { shaText } from '@forenod/record';
import { realHost, repoRoot } from '../host.ts';
import { later, savedBundle } from '../net.ts';
import { append, at, home, join, markSeen, seenCount, tally, today, type Config } from '../store.ts';
import type { Input, Surroundings } from '../hook.ts';

// Cursor's "before" hooks run ahead of every command and block it when their answer can't be read, and nothing in them tells
// whether the person was asked. So Forenod only listens to the "after" hooks: it can watch there, and it cannot change anything.
export async function cursorHook(name: string, i: Input, s: Surroundings, c: Config): Promise<void> {
  const session = String(i.conversation_id ?? i.session_id ?? '');
  const roots = i.workspace_roots as string[] | undefined;
  const cwd = (typeof i.cwd === 'string' && i.cwd) || roots?.[0] || process.cwd();
  if (!session) return;
  if (name === 'stop' || name === 'sessionEnd' || name === 'sessionStart') return later();
  const call =
    name === 'afterShellExecution'
      ? { tool: 'Bash', input: { command: String(i.command ?? '') } }
      : name === 'afterFileEdit'
        ? { tool: 'MultiEdit', input: { file_path: i.file_path, edits: i.edits } }
        : name === 'afterMCPExecution'
          ? { tool: `mcp__cursor__${String(i.tool_name ?? 'tool')}`, input: {} }
          : null;
  // its questions to Forenod are nothing it did. Cursor gives no server's name, and here nothing is ever answered for anybody
  if (!call || /^mcp__cursor__forenod_/.test(call.tool)) return;
  const r = repoRoot(cwd, roots?.[0]);
  const k = classifyTool({
    ...call,
    place: { cwd, root: r.root, home: home(), git: r.git },
    host: realHost(savedBundle().b?.owners ?? []),
  });
  if (!k) return;
  const repo = repoId(r.root ?? cwd, c.salt);
  const seen = seenCount(repo, k.key);
  append(
    join(at.day(), 'ran.jsonl'),
    JSON.stringify({
      d: today(s.now),
      a: 'cursor',
      m: null,
      y: k.type,
      k: k.key,
      x: k.shape.slice(0, 200),
      f: features(k, {
        seen,
        session: { startedAt: s.now, prompts: 0, recent: [] },
        repo,
        now: s.now,
        agent: 'cursor',
      }),
      t: s.now,
      n: seen,
      h: `sh_${shaText(`${c.salt}\n${session}`).slice(0, 16)}`,
    }),
  );
  tally('ran', s.now);
  markSeen(repo, k.key);
}

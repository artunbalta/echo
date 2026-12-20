import { spawnSync } from 'node:child_process';
import { parse as toml } from 'smol-toml';
import { config, existsSync, home, join, readText, readdirSync, type AgentId } from '../store.ts';
import {
  change,
  commandLine,
  ours,
  readConfig,
  set,
  undo,
  withHooks,
  withoutHooks,
  type HookGroup,
} from './files.ts';

export interface Agent {
  id: AgentId;
  arg: string;
  name: string;
  file(): string;
  /** is it on this computer? */ found(): boolean;
  events: string[];
  plan(text: string): string;
  strip(text: string): string;
  binary(): string | null;
  version(): string | null;
  addMcp(url: string): { ok: boolean; how: string; next: string };
  removeMcp(): boolean;
  /** where its Forenod MCP server points, if it has one */ mcpUrl(): string | null;
}

const newest = (dir: string, re: RegExp, rest: string): string | null => {
  if (!existsSync(dir)) return null;
  const v = (s: string) => (s.match(/\d+/g) ?? []).map((n) => n.padStart(6, '0')).join('.');
  const hit = readdirSync(dir)
    .filter((f) => re.test(f) && existsSync(join(dir, f, rest)))
    .sort((a, b) => (v(a) < v(b) ? 1 : -1))[0];
  return hit ? join(dir, hit, rest) : null;
};
function onPath(name: string): string | null {
  for (const d of (process.env.PATH ?? '').split(':'))
    if (d && existsSync(join(d, name))) return join(d, name);
  return null;
}
const run = (bin: string, args: string[]): { ok: boolean; out: string } => {
  const r = spawnSync(bin, args, {
    encoding: 'utf8',
    timeout: 30_000,
    env: { ...process.env, CLAUDECODE: undefined, CLAUDE_CODE_ENTRYPOINT: undefined } as NodeJS.ProcessEnv,
  });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
};
const read = (f: () => any): string | null => {
  try {
    const u = f();
    return typeof u === 'string' && u ? u : null;
  } catch {
    return null;
  }
};
/** One table out of a TOML file, and every other line left as it was. */
export function withoutTable(text: string, name: string): string {
  let inside = false;
  return text
    .split('\n')
    .filter((l) => {
      const h = /^\s*\[\[?\s*([^\]]+?)\s*\]/.exec(l)?.[1];
      if (h) inside = h === name || h.startsWith(`${name}.`);
      return !inside;
    })
    .join('\n');
}
const group = (arg: string, ev: string, matcher: string | null, timeout: number): HookGroup => ({
  ...(matcher ? { matcher } : {}),
  hooks: [{ type: 'command', command: commandLine(`hook ${arg} ${ev}`), timeout }],
});

/** Some events came late. An older Claude Code may not know their names, so they are only written where they are known to work. */
const SINCE: Record<string, number> = { Interrupt: 352, PermissionDenied: 319 };
const knows = (v: string | null | undefined, ev: string): boolean => {
  const need = SINCE[ev];
  if (!need) return true;
  const [a = 0, b = 0, c = 0] = (v ?? '0').split('.').map(Number);
  return a > 2 || (a === 2 && (b > 1 || (b === 1 && c >= need)));
};
const claudeDir = (): string => process.env.CLAUDE_CONFIG_DIR || join(home(), '.claude');
const claude: Agent = {
  id: 'claude_code',
  arg: 'claude',
  name: 'Claude Code',
  file: () => join(claudeDir(), 'settings.json'),
  found: () => existsSync(claudeDir()) || !!claude.binary(),
  events: [
    'SessionStart',
    'UserPromptSubmit',
    'PreToolUse',
    'PermissionRequest',
    'PostToolUse',
    'PostToolUseFailure',
    'PermissionDenied',
    'Interrupt',
    'Stop',
  ],
  plan: (text) =>
    withHooks(
      text,
      claude.file(),
      Object.fromEntries(
        wanted(claude).map((ev) => [
          ev,
          group('claude', ev, /Tool|Permission/.test(ev) ? '*' : null, ev === 'Stop' ? 5 : 3),
        ]),
      ),
    ),
  strip: (text) => {
    let out = withoutHooks(text, claude.file());
    if (ours(readConfig(out, claude.file()).statusLine?.command)) out = set(out, ['statusLine'], undefined);
    return out;
  },
  binary: () =>
    onPath('claude') ??
    [join(home(), '.claude/local/claude'), join(home(), '.local/bin/claude')].find(existsSync) ??
    ['.vscode', '.cursor', '.vscode-insiders']
      .map((d) =>
        newest(join(home(), d, 'extensions'), /^anthropic\.claude-code-/, 'resources/native-binary/claude'),
      )
      .find(Boolean) ??
    null,
  version: () => {
    const b = claude.binary();
    return b ? (/\d+\.\d+\.\d+/.exec(run(b, ['--version']).out)?.[0] ?? null) : null;
  },
  addMcp(url) {
    const args = ['mcp', 'add', '--transport', 'http', 'forenod', '--scope', 'user', url];
    const b = claude.binary();
    if (b) {
      run(b, ['mcp', 'remove', 'forenod', '--scope', 'user']);
      if (run(b, args).ok) return { ok: true, how: `claude ${args.join(' ')}`, next: 'claude' };
    }
    return { ok: false, how: `claude ${args.join(' ')}`, next: 'claude' };
  },
  removeMcp() {
    const b = claude.binary();
    if (!b || !claude.mcpUrl()) return false;
    run(b, ['mcp', 'logout', 'forenod']);
    return run(b, ['mcp', 'remove', 'forenod', '--scope', 'user']).ok;
  },
  mcpUrl: () =>
    read(
      () =>
        JSON.parse(readText(join(process.env.CLAUDE_CONFIG_DIR || home(), '.claude.json')) ?? '{}').mcpServers
          ?.forenod?.url,
    ),
};
const codexDir = (): string => process.env.CODEX_HOME || join(home(), '.codex');
const codexToml = (): string => join(codexDir(), 'config.toml');
const OUR_TABLE = 'mcp_servers.forenod';
const codex: Agent = {
  id: 'codex',
  arg: 'codex',
  name: 'Codex',
  file: () => join(codexDir(), 'hooks.json'),
  found: () => existsSync(codexDir()) || !!onPath('codex'),
  events: ['SessionStart', 'PreToolUse', 'PermissionRequest', 'PostToolUse', 'Interrupt', 'Stop'],
  plan: (text) =>
    withHooks(
      text,
      codex.file(),
      Object.fromEntries(
        codex.events.map((ev) => [
          ev,
          group('codex', ev, /Tool|Permission/.test(ev) ? '.*' : null, ev === 'Stop' ? 5 : 3),
        ]),
      ),
    ),
  strip: (text) => withoutHooks(text, codex.file()),
  binary: () =>
    onPath('codex') ??
    [
      '/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex',
      '/Applications/Codex.app/Contents/Resources/codex',
    ].find(existsSync) ??
    null,
  version: () => {
    const b = codex.binary();
    return b ? (/\d+\.\d+\.\d+[\w.-]*/.exec(run(b, ['--version']).out)?.[0] ?? null) : null;
  },
  // `codex mcp add` opens the browser by itself and waits there. Writing its three lines keeps the sign-in a question of its own.
  addMcp(url) {
    const how = `codex mcp add forenod --url ${url}`,
      next = 'codex mcp login forenod';
    const f = codexToml();
    const old = withoutTable(readText(f) ?? '', OUR_TABLE).trimEnd();
    const out = `${old ? `${old}\n\n` : ''}[${OUR_TABLE}]\nurl = ${JSON.stringify(url)}\n`;
    try {
      if ((toml(out) as any).mcp_servers.forenod.url !== url) throw new Error('not where it should be');
    } catch {
      return { ok: false, how, next };
    }
    change('codex-mcp', f, out, 0o600);
    return { ok: true, how: f, next };
  },
  removeMcp() {
    if (!codex.mcpUrl()) return false;
    const b = codex.binary();
    if (b) run(b, ['mcp', 'logout', 'forenod']);
    return undo('codex-mcp', (t) => `${withoutTable(t, OUR_TABLE).trimEnd()}\n`, codexToml()) !== 'nothing';
  },
  mcpUrl: () => read(() => (toml(readText(codexToml()) ?? '') as any).mcp_servers?.forenod?.url),
};
export const wanted = (a: Agent): string[] => {
  if (a.id !== 'claude_code') return a.events;
  const v = config()?.agents.claude_code?.version ?? a.version();
  return a.events.filter((e) => knows(v, e));
};
/** Codex runs a hook only after its owner has trusted it, and writes that down next to the hook's place in the file. */
export function codexTrust(): { trusted: number; of: number } {
  const f = codex.file();
  let t: Record<string, any> = {};
  try {
    t = (toml(readText(codexToml()) ?? '') as any).hooks?.state ?? {};
  } catch {
    /* no config yet */
  }
  const snake = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase();
  const h = (() => {
    try {
      return readConfig(readText(f) ?? '{}', f).hooks ?? {};
    } catch {
      return {};
    }
  })();
  let n = 0;
  for (const ev of codex.events) {
    const i = (h[ev] ?? []).findIndex((g: any) => g.hooks?.some((x: any) => ours(x.command)));
    if (
      i >= 0 &&
      Object.entries(t).some(
        ([k, v]) =>
          (k === `${f}:${ev}:${i}:0` || k === `${f}:${snake(ev)}:${i}:0`) &&
          v?.trusted_hash &&
          v.enabled !== false,
      )
    )
      n++;
  }
  return { trusted: n, of: codex.events.length };
}

const cursorDir = (): string => join(home(), '.cursor');
const AFTER = ['afterShellExecution', 'afterMCPExecution', 'afterFileEdit', 'stop'];
const cursor: Agent = {
  id: 'cursor',
  arg: 'cursor',
  name: 'Cursor',
  file: () => join(cursorDir(), 'hooks.json'),
  found: () =>
    existsSync(cursorDir()) &&
    (existsSync('/Applications/Cursor.app') ||
      !!onPath('cursor') ||
      existsSync(join(cursorDir(), 'mcp.json'))),
  events: AFTER,
  plan(text) {
    let out = cursor.strip(text || '{\n  "version": 1\n}\n');
    if (readConfig(out, cursor.file()).version === undefined) out = set(out, ['version'], 1);
    for (const ev of AFTER) {
      const now = readConfig(out, cursor.file()).hooks?.[ev];
      const h = { command: commandLine(`hook cursor ${ev}`), timeout: 3 };
      out = Array.isArray(now) ? set(out, ['hooks', ev, now.length], h, true) : set(out, ['hooks', ev], [h]);
    }
    return out.endsWith('\n') ? out : out + '\n';
  },
  strip: (text) => withoutHooks(text, cursor.file()),
  binary: () => onPath('cursor'),
  version: () => null,
  addMcp(url) {
    const f = join(cursorDir(), 'mcp.json');
    const text = readText(f) ?? '{}\n';
    change('cursor-mcp', f, set(text, ['mcpServers', 'forenod'], { url }));
    return { ok: true, how: f, next: '' };
  },
  removeMcp: () =>
    undo('cursor-mcp', (t) => set(t, ['mcpServers', 'forenod'], undefined), join(cursorDir(), 'mcp.json')) !==
    'nothing',
  mcpUrl: () =>
    read(
      () => readConfig(readText(join(cursorDir(), 'mcp.json')) ?? '{}', 'mcp.json').mcpServers?.forenod?.url,
    ),
};
export const AGENTS: Agent[] = [claude, codex, cursor];
export const agentOf = (s: string): Agent | undefined =>
  AGENTS.find((a) => [a.id, a.arg, a.name.toLowerCase(), a.id.replace('_', '-')].includes(s.toLowerCase()));
export const installed = (a: Agent): number => {
  try {
    const h = readConfig(readText(a.file()) ?? '{}', a.file()).hooks ?? {};
    return a.events.filter((ev) =>
      (h[ev] ?? []).some((g: any) => ours(g?.command) || g?.hooks?.some((x: any) => ours(x?.command))),
    ).length;
  } catch {
    return 0;
  }
};
/** Connected, whether through the settings file or through the plugin. */
export const linked = (a: Agent): number =>
  installed(a) || (config()?.agents[a.id]?.via === 'plugin' ? wanted(a).length : 0);

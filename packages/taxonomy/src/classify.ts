import { classifyShell, hash, seems, writePart, type Part } from './shellclass.ts';
import { fileKind, findsSecrets, globMayTouchSecret, look, type Host, type Place } from './paths.ts';
import {
  actionType,
  canBeGranted,
  isNever,
  type Blast,
  type NeverRule,
  type Reversibility,
  type Scope,
} from './types.ts';

export interface RepoPlace extends Place {
  /** files here are kept by git, so an edit can be undone */ git?: boolean;
}
export interface ToolCall {
  tool: string;
  input: Record<string, unknown>;
  place: RepoPlace;
  host?: Host;
  annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean };
}
export type Size = 'xs' | 's' | 'm' | 'l' | 'xl';
export interface Classified {
  /** the riskiest thing in the request */
  type: string;
  /** every kind of thing in it; a grant is needed for each one */
  types: string[];
  never: NeverRule | null;
  /** could a grant ever cover exactly this request? */
  grantable: boolean;
  blocked: string | null;
  /** what it may be as well: for whoever asked to be asked about a kind, and for nothing else */
  maybe: string[];
  why: string | null;
  rev: Reversibility;
  blast: Blast;
  scope: Scope;
  size: Size;
  files: number;
  lines: number;
  shape: string;
  script: string | null;
  host: string | null;
  /** the same request again gives the same key */
  key: string;
}
const s = (v: unknown): string => (typeof v === 'string' ? v : '');
const lines = (v: string): number => (v ? v.split('\n').length : 0);
const size = (n: number, steps: [number, number, number, number]): Size =>
  n <= steps[0] ? 'xs' : n <= steps[1] ? 's' : n <= steps[2] ? 'm' : n <= steps[3] ? 'l' : 'xl';
const REVS: Reversibility[] = ['trivial', 'easy', 'hard', 'irreversible'];
const BLASTS: Blast[] = ['file', 'repo', 'machine', 'remote', 'other_people'];
const SCOPES: Scope[] = ['repo', 'outside', 'home', 'system'];
const max = <T>(order: T[], xs: T[]): T => order[Math.max(0, ...xs.map((x) => order.indexOf(x)))]!;

const also = (types: string[], more: string[]): string[] =>
  [...new Set(more)].filter((t) => !types.includes(t));
function sum(
  parts: Part[],
  o: { key?: string; size: Size; files?: number; lines?: number; rev?: Reversibility; host?: string | null },
): Classified {
  const types = [...new Set(parts.map((p) => p.type))].sort(
    (a, b) => actionType(b).risk - actionType(a).risk,
  );
  const type = types[0]!;
  const lead = parts.find((p) => p.type === type)!;
  const blocked = parts.find((p) => p.blocked)?.blocked ?? null;
  const plain = [...new Set(parts.map((p) => p.shape))].join(' && ');
  const shape = safeShape(plain);
  const exact = parts
    .flatMap((p) => [p.scriptName, p.what])
    .filter(Boolean)
    .sort();
  const scripts = parts
    .map((p) => p.script)
    .filter(Boolean)
    .sort();
  const never = types.map((t) => actionType(t).never).find(Boolean) ?? null;
  return {
    type,
    types,
    never,
    grantable: types.every(canBeGranted) && !blocked,
    blocked,
    maybe: also(
      types,
      parts.flatMap((p) => p.maybe ?? []),
    ),
    why: lead.why ?? parts.find((p) => p.why && isNever(p.type))?.why ?? null,
    rev:
      o.rev ??
      max(
        REVS,
        types.map((t) => actionType(t).rev),
      ),
    blast: max(
      BLASTS,
      types.map((t) => actionType(t).blast),
    ),
    scope: max(
      SCOPES,
      parts.map((p) => p.scope ?? 'repo'),
    ),
    size: o.size,
    files: o.files ?? 0,
    lines: o.lines ?? 0,
    shape,
    script: scripts.length ? hash(scripts.join('\n')) : null,
    host: o.host ?? null,
    key: hash([types.join(','), o.key ?? plain, ...scripts, ...exact].join('\n')).slice(0, 32),
  };
}
const single = (
  type: string,
  shape: string,
  more: Partial<Part> = {},
  o: Partial<Parameters<typeof sum>[1]> = {},
): Classified => sum([{ type, shape, scope: 'repo', ...more }], { size: 'xs', ...o });

/** Tools that only organise the agent's own work. They are not decisions about you. */
const INTERNAL =
  /^(TodoWrite|TodoRead|TaskCreate|TaskUpdate|TaskGet|TaskList|TaskOutput|TaskStop|BashOutput|AgentOutputTool|KillShell|KillBash|EnterPlanMode|AskUserQuestion|ToolSearch|ListMcpResourcesTool|ListMcpResources|ReadMcpResourceTool|ReadMcpResource|StructuredOutput|SendUserMessage|SendMessage|ListAgents|ScheduleWakeup|PushNotification|CronList|ReportFindings|McpTaskCheck|write_stdin|update_plan|view_image|list_mcp_resources|list_mcp_resource_templates|read_mcp_resource|message_user|list_agent_models|request_user_input)$/;

/**
 * Name what an agent is asking to do. Returns null for tools that are not a decision.
 * Whatever goes wrong in here, the answer is "unknown", and that is always asked.
 */
export function classifyTool(c: ToolCall): Classified | null {
  try {
    return named(c);
  } catch {
    return single('unknown', '<unreadable>', { why: 'a request it cannot read' });
  }
}
/** A list of words as one line, in which every word stays one word. */
const line = (ws: unknown[]): string =>
  ws
    .map(String)
    .map((w) => (/^[\w@%+:,./-]+$/.test(w) ? w : `'${w.replace(/'/g, "'\\''")}'`))
    .join(' ');
function named(c: ToolCall): Classified | null {
  const { tool, input, place, host } = c;
  const ctx = { place, host, inScript: false };
  if (INTERNAL.test(tool) || asksUs(tool)) return null;
  const gitRev = (path: string): Reversibility =>
    place.git ? 'trivial' : host && host.kind(look(path, place, host).abs) === null ? 'easy' : 'hard';
  const paths = [input.file_path, input.notebook_path, input.path].map(s).filter(Boolean);
  if (new Set(paths.map((p) => look(p, place, host).abs)).size > 1 && !tool.startsWith('mcp__'))
    return single('unknown', tool.slice(0, 40), { why: 'names more than one file' });
  switch (tool) {
    case 'Bash':
    case 'Monitor':
    case 'shell':
    case 'shell_command':
    case 'exec_command':
    case 'local_shell':
    case 'Shell': {
      const raw = input.command ?? input.cmd;
      const cmd = Array.isArray(raw)
        ? raw.length === 3 && /(^|\/)(ba|z)?sh$/.test(String(raw[0])) && /^-l?c$/.test(String(raw[1]))
          ? String(raw[2])
          : line(raw)
        : s(raw);
      if (!cmd.trim()) return single('unknown', '<empty>', { why: 'an empty command' });
      const parts = classifyShell(cmd, place, host);
      const c2 = sum(parts, { size: size(cmd.length, [40, 120, 400, 1500]), lines: lines(cmd) });
      if (parts.some((p) => p.type === 'unknown' || p.blocked))
        c2.maybe = also(c2.types, [...c2.maybe, ...seems(cmd)]);
      // an edit made from the shell is as easy to undo as any other edit
      if (
        c2.types.every((t) => t.startsWith('edit.') || t.startsWith('read.')) &&
        !place.git &&
        c2.types.some((t) => t.startsWith('edit.'))
      )
        c2.rev = 'hard';
      return c2;
    }
    case 'Edit':
    case 'MultiEdit':
    case 'Write':
    case 'NotebookEdit':
    case 'Update': {
      const path = s(input.file_path) || s(input.notebook_path) || s(input.path);
      if (!path) return single('unknown', tool, { why: 'no file named' });
      const info = look(path, place, host);
      const p = writePart(info, `${tool === 'Write' ? 'write' : 'edit'} <path>`);
      if (tool === 'NotebookEdit' && input.edit_mode === 'delete')
        return sum([{ ...p, type: 'shell.delete', why: 'deletes a cell' }], { size: 'xs', files: 1 });
      const edits = Array.isArray(input.edits) ? (input.edits as any[]) : [input];
      let n = 0;
      for (const e of edits)
        n += Math.max(lines(s(e?.old_string)), lines(s(e?.new_string)), lines(s(e?.new_source)));
      if (tool === 'Write') {
        n = lines(s(input.content));
        const old = host?.read(info.abs, 2_000_000);
        if (old) n = Math.max(n, lines(old));
      }
      return sum([p], {
        key: `file:${info.rel ?? info.abs}`,
        size: size(n, [10, 50, 200, 800]),
        files: 1,
        lines: n,
        rev: isNever(p.type) ? undefined : gitRev(path),
      });
    }
    case 'apply_patch':
    case 'ApplyPatch': {
      const text = s(input.command) || s(input.input) || s(input.patch);
      const names: string[] = [];
      const parts: Part[] = [];
      let n = 0;
      for (const l of text.split('\n')) {
        const m =
          /^\s*\*\*\* (Add|Update|Delete) File:\s*(\S.*)$/.exec(l) ??
          /^\s*\*\*\* (Move) to:\s*(\S.*)$/.exec(l);
        if (m) {
          names.push(m[2]!.trim());
          const w = writePart(look(m[2]!.trim(), place, host), 'edit <path>');
          parts.push(
            m[1] === 'Delete' && !isNever(w.type)
              ? { ...w, type: 'shell.delete', shape: 'delete <path>', why: 'deletes a file' }
              : w,
          );
        } else if (/^[+-]/.test(l)) n++;
      }
      if (!parts.length) return single('unknown', 'edit <unreadable>', { why: 'a patch it cannot read' });
      const revs = names.map(gitRev);
      return sum(parts, {
        key: `files:${names.sort().join('|')}`,
        size: parts.length > 5 ? 'l' : size(n, [10, 50, 200, 800]),
        files: parts.length,
        lines: n,
        rev: parts.some((p) => isNever(p.type)) ? undefined : max(REVS, revs),
      });
    }
    case 'Read':
    case 'NotebookRead':
    case 'Glob':
    case 'Grep':
    case 'LS': {
      const path = s(input.file_path) || s(input.notebook_path) || s(input.path) || '.';
      const pat = tool === 'Glob' ? s(input.pattern) : s(input.glob);
      const i = look(path, place, host);
      const shape = `${tool.toLowerCase()} <path>`;
      const said = pat ? findsSecrets([pat]) : 'open';
      if (i.secret || said === 'named')
        return single('secrets.touch', shape, { scope: i.scope, why: 'a file that holds secrets' });
      const up = /^([~/]|.*\.\.)/.test(pat);
      return single(
        'read.files',
        shape,
        {
          scope: i.scope,
          ...(i.scope !== 'repo' || up
            ? { blocked: 'outside this repo' }
            : tool === 'Grep' &&
                said === 'open' &&
                !/^(ts|tsx|js|jsx|py|python|rust|go|java|kotlin|swift|c|cpp|cs|csharp|ruby|php|css|html|md|markdown|vue|svelte)$/.test(
                  s(input.type),
                ) &&
                // a pattern that lets files in also lets in the hidden ones
                (i.rel === '.' || !!pat.replace(/^!.*/, '') || host?.hides?.(i.abs, true))
              ? { blocked: 'a search that could open files with secrets' }
              : {}),
        },
        { files: 1 },
      );
    }
    case 'WebFetch':
    case 'web_fetch':
      return web(s(input.url));
    case 'WebSearch':
    case 'web_search':
      return single('web.search', 'search the web');
    case 'Task':
    case 'Agent':
    case 'spawn_agent':
    case 'multi_agent_v1':
      return single(
        'agent.spawn',
        'start a helper agent',
        {},
        { size: size(s(input.prompt).length, [400, 1500, 4000, 12000]) },
      );
    case 'ExitPlanMode':
    case 'exit_plan_mode':
      return single('agent.plan', 'start on a plan', { why: 'only you approve a plan' });
  }
  const m = serverTool(tool);
  if (m) return mcp(m[1] ?? 'tool', m[2]!, input, c.annotations);
  return single('unknown', '<tool>', { why: `the tool ${tool.slice(0, 40)}` });
}

export function web(url: string): Classified {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return single('unknown', 'open <address>', { why: 'an address it cannot read' });
  }
  const h = u.hostname.toLowerCase();
  const local =
    !h.includes('.') ||
    /^(\d+\.){3}\d+$|^\[|\.(local|internal|localhost|lan|corp|home|intranet|test|onion)$/.test(h);
  const tail = u.pathname + u.search + u.hash;
  const blocked =
    u.protocol !== 'https:'
      ? 'not a secure address'
      : u.username || u.password
        ? 'carries a sign-in'
        : local
          ? 'a private address'
          : u.port
            ? 'an unusual port'
            : tail.length > 300 || /[A-Za-z0-9+/_-]{60,}/.test(tail) || highEntropy(tail)
              ? 'a long address that could carry data out'
              : undefined;
  const shown = local ? '<host>' : h.replace(/^www\./, '');
  return single('web.fetch', `open ${shown}`, blocked ? { blocked } : {}, {
    host: shown,
    key: `host:${h.replace(/^www\./, '')}`,
  });
}

const words = (n: string): string[] =>
  n
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
const any = (w: string[], list: string): boolean => list.split(' ').some((x) => w.includes(x));
const READS =
  'get list read search find query view describe show lookup check status count screenshot snapshot inspect summarize browse console history stats info help whoami preview resolve scroll hover zoom tabs context navigate open goto back forward wait network logs diagnostics docs';
const WRITES =
  'create update edit set add insert write append put patch upload save rename move copy replace assign close reopen start stop cancel enable disable click type fill press select drag drop submit form input resize import sync generate apply commit push fork star label install register book schedule reply';
export const serverSlug = (n: string): string =>
  n
    .toLowerCase()
    .replace(/^(claude_ai_|plugin_[^_]+_)/, '')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'tool';

/** The server and the tool in the name an app gives an MCP tool. */
const serverTool = (tool: string): RegExpExecArray | null =>
  /^mcp__(.+?)__(.+)$/.exec(tool) ?? /^MCP:(?:(.+?)[_:.])?(.+)$/.exec(tool);
/** Asking Forenod does nothing to anything, so there is nothing in it to judge, to guess or to count. Only for a server of exactly that name. */
const asksUs = (tool: string): boolean => {
  const m = serverTool(tool);
  return !!m?.[1] && serverSlug(m[1]) === 'forenod';
};

/** MCP tools are judged by their name, and by what the server says about them only when that makes it stricter. */
export function mcp(
  server: string,
  tool: string,
  input: Record<string, unknown> = {},
  ann?: ToolCall['annotations'],
): Classified {
  const srv = serverSlug(server);
  const w = words(tool);
  const act = words(s(input.action)).join(' ');
  const all = [...w, ...act.split(' ')];
  const nm = /^[a-z][a-z0-9_.-]{0,48}$/i.test(tool) ? tool : '<tool>';
  const shape = `${srv}: ${nm}${act && /^[a-z ]{1,24}$/.test(act) ? ` ${act.replace(/ /g, '_')}` : ''}`;
  const bad = (t: string, why: string): Classified => single(t, shape, { why, scope: 'outside' });
  if (
    any(
      all,
      'pay payment purchase buy order checkout transfer trade subscribe charge refund invoice withdraw deposit bid sell',
    ) &&
    !any(w, 'list get search read view')
  )
    return bad('money.move', 'could spend money');
  if (any(all, 'secret secrets credential credentials password passwords token tokens apikey keychain vault'))
    return bad('secrets.touch', 'handles secrets');
  if (
    any(
      all,
      'send email mail message dm tweet publish post comment reply invite share notify announce broadcast sms call respond',
    ) &&
    !any(w, 'get list read search find view fetch draft')
  )
    return bad('people.send', 'reaches other people');
  if (
    any(all, 'delete remove trash destroy drop purge wipe clear erase archive unlink') &&
    !(any(all, 'drag') && any(all, 'drop'))
  )
    return bad('shell.delete', 'deletes something');
  if (any(all, 'merge')) return bad('gh.merge', 'merges');
  if (any(all, 'deploy release rollback promote')) return bad('deploy.run', 'deploys');
  if (any(all, 'migrate migration sql ddl')) return bad('db.migrate', 'changes a database');
  if (
    any(all, 'permission permissions settings config configure grant policy role admin') &&
    !any(w, 'get list read view')
  )
    return bad('system.admin', 'changes settings');
  if (
    any(
      all,
      'exec execute eval evaluate javascript js shell command run script code terminal bash python repl',
    )
  )
    return bad('unknown', 'can run anything');
  const target = s(input.url);
  let host: string | null = null;
  let blocked: string | undefined;
  if (target) {
    const v = web(target);
    host = v.host;
    blocked = v.blocked ?? undefined;
  }
  const writes = any(all, WRITES) || ann?.destructiveHint === true || ann?.readOnlyHint === false;
  const reads = any(all, READS) || any(w, 'fetch');
  const kind = !writes && reads ? 'read' : 'write';
  return single(
    `mcp.${srv}.${kind}`,
    host ? `${shape} ${host}` : shape,
    { scope: 'outside', ...(blocked ? { blocked } : {}) },
    { host },
  );
}

/** Text with the randomness of a key or a token. */
export function highEntropy(t: string): boolean {
  for (const w of t.split(/[^A-Za-z0-9+/_=-]+/)) {
    if (w.length < 20) continue;
    const c = new Map<string, number>();
    for (const ch of w) c.set(ch, (c.get(ch) ?? 0) + 1);
    let e = 0;
    for (const n of c.values()) e -= (n / w.length) * Math.log2(n / w.length);
    if (e > 3.8 && /\d/.test(w) && /[a-zA-Z]/.test(w)) return true;
  }
  return false;
}
/** A last check on what leaves the computer: if a shape looks like it carries anything else, it is dropped. */
export function safeShape(x: string): string {
  const t = x.slice(0, 160);
  return /^[\w <>.:/@+&|-]*$/.test(t) && !highEntropy(t) ? t : '<hidden>';
}
export { fileKind };

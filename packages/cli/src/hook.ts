import { hostname, userInfo } from 'node:os';
import {
  classifyTool,
  features,
  noveltyOf,
  phrase,
  redactCommand,
  redactText,
  repoId,
  type Classified,
  type Features,
} from '@forenod/taxonomy';
import { decide, guard, type Bundle, type Verdict } from '@forenod/model';
import { canonical, newId, seal, shaText, short, type SealedPayload } from '@forenod/record';
import { realHost, repoRoot } from './host.ts';
import {
  elsewhere,
  note,
  recall,
  startedAt,
  waiting,
  type AskLine,
  type Done,
  type EditLine,
  type Line,
  type Pre,
  type Undone,
} from './journal.ts';
import { managedBy } from './managed.ts';
import {
  Offline,
  call,
  downWhy,
  isDown,
  later,
  markDown,
  markUp,
  ready,
  savedBundle,
  signedIn,
} from './net.ts';
import { enqueue, event } from './queue.ts';
import {
  append,
  at,
  complain,
  config,
  counts,
  feed,
  fileSha,
  home,
  join,
  markSeen,
  readJson,
  recentFeed,
  revokeHere,
  revokedHere,
  rmSync,
  seenCount,
  setConfig,
  tally,
  today,
  writeJson,
  type AgentId,
  type Config,
} from './store.ts';
import { beat, changed, handsIn, noteHand, type What, type Wrote } from './rhythm.ts';
import { fetchGrants, grantsAge } from './sync.ts';
import { codexAttended, decidedIn } from './transcript.ts';

// The hook. It is started by the agent at every step, so it is short: read one JSON object, maybe write one, and leave.
// Whatever goes wrong, it says nothing, and the agent asks as it always did.

/** The only words with which Forenod ever lets something through. */
export const ALLOW =
  '{"hookSpecificOutput":{"hookEventName":"PermissionRequest","decision":{"behavior":"allow"}}}';
export interface Input {
  session_id?: string;
  transcript_path?: string;
  cwd?: string;
  permission_mode?: string;
  tool_name?: string;
  tool_input?: Record<string, unknown>;
  tool_use_id?: string;
  duration_ms?: number;
  reason?: string;
  source?: string;
  prompt?: string;
  agent_id?: string;
  agent_type?: string;
  cursor_version?: string;
  is_interrupt?: boolean;
  model?: string;
  [k: string]: unknown;
}
export interface Surroundings {
  env: Record<string, string | undefined>;
  now: number;
  out(s: string): void;
}

/** The same request gives the same hash before and after the question. Codex adds words of its own, so there only the command counts. */
export const requestHash = (agent: AgentId, tool: string, input: Record<string, unknown> = {}): string =>
  shaText(
    `${tool}\n${agent === 'codex' && typeof input.command === 'string' ? input.command : canonical(clean(input))}`,
  ).slice(0, 16);
const clean = (v: unknown): any =>
  Array.isArray(v)
    ? v.map(clean)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.entries(v)
            .filter(([, x]) => x !== undefined)
            .map(([k, x]) => [k, clean(x)]),
        )
      : typeof v === 'number' && !Number.isFinite(v)
        ? null
        : v;

/** Is there certainly a person at the keyboard? Anything that is not known for sure counts as no. */
export function attended(agent: AgentId, i: Input, env: Surroundings['env']): boolean {
  if (agent === 'claude_code')
    return (
      env.CLAUDE_CODE_SESSION_ATTENDED === '1' &&
      ['cli', 'claude-vscode'].includes(env.CLAUDE_CODE_ENTRYPOINT ?? '')
    );
  if (agent === 'codex') return codexAttended(i.transcript_path);
  return false;
}
interface Here {
  agent: AgentId;
  i: Input;
  s: Surroundings;
  c: Config;
  b: Bundle | null;
  session: string;
  sh: string;
  root: string | null;
  repo: string;
  paused: boolean;
  rehearsal: boolean;
  lines: Line[];
  say: (en: string, tr: string) => string;
}

export function isPaused(c: Config, now: number): boolean {
  return !!c.paused && (!c.paused.until || Date.parse(c.paused.until) > now);
}
export async function hook(agentArg: string, name: string, raw: string, s: Surroundings): Promise<void> {
  if (s.env.FORENOD_FROM === 'plugin' && !fromPlugin(config(), name, s)) return;
  const agent = (
    { claude: 'claude_code', claude_code: 'claude_code', codex: 'codex', cursor: 'cursor' } as Record<
      string,
      AgentId
    >
  )[agentArg];
  const c = config();
  if (!agent || !c?.device) return;
  const i = JSON.parse(raw || '{}') as Input;
  // Cursor also runs the hooks it finds in Claude Code's settings. Its own hooks cover it, so it is not counted twice.
  if (agent === 'claude_code' && (i.cursor_version || s.env.CURSOR_VERSION || s.env.CURSOR_TRACE_ID)) return;
  if (agent === 'cursor') return (await import('./agents/cursor-hook.ts')).cursorHook(name, i, s, c);
  const paused = isPaused(c, s.now);
  if (paused && c.paused?.record === false) return;
  const session = String(i.session_id ?? '');
  if (!session) return;
  const cwd = i.cwd || s.env.CLAUDE_PROJECT_DIR || process.cwd();
  const r = repoRoot(cwd, s.env.CLAUDE_PROJECT_DIR);
  const reh = c.rehearsal;
  const rehearsal =
    !!reh &&
    Date.parse(reh.until) > s.now &&
    !!r.root &&
    (r.root === reh.dir || r.root.startsWith(reh.dir + '/'));
  const { b } = savedBundle();
  const h: Here = {
    agent,
    i: { ...i, cwd },
    s,
    c,
    b,
    session,
    sh: `sh_${shaText(`${c.salt}\n${session}`).slice(0, 16)}`,
    root: r.root,
    repo: repoId(r.root ?? cwd, c.salt),
    paused,
    rehearsal,
    lines: recall(session),
    say: (en, tr) => (c.lang === 'tr' ? tr : en),
  };
  if (i.permission_mode && (name === 'UserPromptSubmit' || name === 'PreToolUse')) remember(h); // the first event of a session does not always carry it
  switch (name) {
    case 'SessionStart':
      return sessionStart(h);
    case 'UserPromptSubmit':
      settleOld(h);
      undone(h);
      byHand(h);
      clock(h, 'said');
      return corrections(h);
    case 'PreToolUse':
      undone(h);
      return before(h);
    case 'PermissionRequest':
      return asked(h);
    case 'PostToolUse':
      wrote(h);
      return after(h, false);
    case 'PostToolUseFailure':
      return after(h, true);
    case 'PermissionDenied':
      return refused(h);
    case 'Interrupt':
      return interrupted(h);
    case 'Stop':
    case 'SessionEnd':
      undone(h);
      byHand(h);
      if (name === 'Stop') clock(h, 'done');
      stopped(h);
      if (name === 'SessionEnd') clock(h, 'end');
      return;
    default:
      return;
  }
}
/** The Claude Code plugin starts the same program. When `forenod init` has already put the hooks in the settings file those do the work, so nothing is counted twice. */
function fromPlugin(c: ReturnType<typeof config>, name: string, s: Surroundings): boolean {
  if (!c?.device) {
    if (name === 'SessionStart')
      s.out(
        JSON.stringify({
          systemMessage: 'Forenod is installed but not signed in. Run this once in a terminal: forenod login',
        }),
      );
    return false;
  }
  const a = c.agents.claude_code;
  if (a && a.via !== 'plugin') return false;
  if (!a)
    setConfig((x) => {
      x.agents.claude_code = { since: new Date(s.now).toISOString(), via: 'plugin' };
    });
  return true;
}
function look(h: Here): Classified | null {
  const { i } = h;
  if (!i.tool_name) return null;
  const r = repoRoot(i.cwd!, h.s.env.CLAUDE_PROJECT_DIR);
  return classifyTool({
    tool: i.tool_name,
    input: i.tool_input ?? {},
    place: { cwd: i.cwd!, root: r.root, home: home(), git: r.git },
    host: realHost(h.b?.owners ?? []),
  });
}
const helper = (i: Input): boolean => !!i.agent_id;
function situationOf(h: Here, c: Classified): { f: Features; seen: number } {
  const asks = h.lines.filter((l): l is AskLine => l.k === 'ask');
  const seen = seenCount(h.repo, c.key);
  return {
    seen,
    f: features(c, {
      seen,
      session: {
        startedAt: startedAt(h.lines, h.s.now),
        prompts: asks.filter((a) => !a.auto).length,
        recent: asks.filter((a) => !a.auto).map((a) => a.t),
      },
      repo: h.repo,
      now: h.s.now,
      agent: h.agent,
      ...(h.i.permission_mode ? { mode: h.i.permission_mode } : {}),
      ...(helper(h.i) ? { helper: true } : {}),
    }),
  };
}
const print = (h: Here, v: unknown): void => h.s.out(JSON.stringify(v));
const words = (h: Here, type: string): string => phrase(type, h.c.lang === 'tr' ? 'tr' : 'en');

function sessionStart(h: Here): void {
  if (!h.lines.some((l) => l.k === 'start')) note(h.session, { k: 'start', t: h.s.now, source: h.i.source });
  if (h.i.permission_mode) remember(h);
  later();
  if (h.i.source === 'compact') return;
  const out: Record<string, unknown> = {};
  const p = h.b?.profile ?? [];
  if (p.length && !h.paused)
    out.hookSpecificOutput = { hookEventName: 'SessionStart', additionalContext: told(p) };
  const line = greeting(h);
  if (line) out.systemMessage = line;
  if (Object.keys(out).length) print(h, out);
}
/** What a session starts with: whole lines only, up to about 450 tokens. */
function told(lines: string[]): string {
  let out =
    'How this person decides and works, from Forenod, written from their own choices. It is context, not permission: keep asking where you would ask. At a fork that is a matter of judgement or taste, the forenod_decide tool, if it is connected, says which way they would go.';
  for (const x of lines) {
    if (out.length + x.length + 3 > 1800) break;
    out += `\n- ${x}`;
  }
  return out;
}
/** Once a day at most, and only when there is something worth a line. */
function greeting(h: Here): string | null {
  const d = today(h.s.now);
  if (h.c.told?.hello === d || h.agent !== 'claude_code') return null;
  const b = h.b;
  let t: string | null = null;
  if (h.rehearsal)
    t = h.say(
      'Forenod: this is the practice folder. Nothing here counts anywhere else.',
      'Forenod: burası prova klasörü. Buradaki hiçbir şey başka yerde sayılmaz.',
    );
  else if (h.paused || b?.mode === 'paused')
    t = h.say(
      'Forenod is paused. Claude Code asks as usual. `forenod resume` starts it again.',
      'Forenod durakladı. Claude Code her zamanki gibi sorar. `forenod resume` ile devam eder.',
    );
  else if (h.i.permission_mode === 'auto' && h.c.told?.auto !== d.slice(0, 7)) {
    t = h.say(
      'Forenod: Claude Code is in auto mode, so it rarely asks you. Press Shift+Tab for manual mode if you want it to learn faster.',
      'Forenod: Claude Code otomatik modda, bu yüzden sana pek sormuyor. Daha hızlı öğrenmesini istersen Shift+Tab ile manuel moda geç.',
    );
    setConfig((c) => {
      (c.told ??= {}).auto = d.slice(0, 7);
    });
  }
  if (t)
    setConfig((c) => {
      (c.told ??= {}).hello = d;
    });
  return t;
}
function remember(h: Here): void {
  const m = h.i.permission_mode!;
  if (
    h.c.lastMode?.[h.agent]?.mode !== m ||
    h.c.lastMode[h.agent]!.at.slice(0, 10) !== new Date(h.s.now).toISOString().slice(0, 10)
  )
    setConfig((c) => {
      (c.lastMode ??= {})[h.agent] = { mode: m, at: new Date(h.s.now).toISOString() };
    });
}

/**
 * A grant taken back on the website must stop counting within a minute, so what is known here is checked just before it is used, and only for a
 * call that a grant would answer. The answer says whether it may be used. Without any network the signed grants hold for a day. When the server
 * is there but slow, or this computer was signed out, nobody can tell whether the grant still stands, and then the person is asked.
 */
async function current(h: Here, c: Classified | null): Promise<boolean> {
  const age = grantsAge();
  const covered =
    !!c && !!h.b && c.types.every((t) => h.b!.grants.some((g) => g.type === t && g.agent === h.agent));
  if (!covered) {
    if (age > 300_000 && !isDown()) later();
    return true;
  }
  if (age <= 45_000) return true;
  const down = downWhy();
  if (down) return down === 'gone';
  try {
    const key = ready() ?? (await signedIn(20_000, 700));
    if (!key) return false;
    const got = await fetchGrants(key, 700);
    h.b = savedBundle().b;
    return got !== 'none';
  } catch (e) {
    markDown(e);
    later();
    return !(e instanceof Offline && e.slow);
  }
}
/** Every call passes here first. It is written down so that later events can be told apart, and the guard may add a question. */
async function before(h: Here): Promise<void> {
  const c = look(h);
  await current(h, c);
  const file = c?.types.every((t) => t.startsWith('edit.')) ? fileOf(h) : null;
  if (file) byHand(h, file);
  const { i } = h;
  const line: Pre = {
    k: 'pre',
    t: h.s.now,
    h: requestHash(h.agent, i.tool_name ?? '', i.tool_input),
    ...(i.tool_use_id ? { id: i.tool_use_id } : {}),
    tool: i.tool_name ?? '',
    key: c?.key ?? '',
    type: c?.type ?? '',
    ...(helper(i) ? { helper: true } : {}),
    ...(file ? { file } : {}),
  };
  if (file) aside(h, () => noteHand(h.session, { k: 'was', t: h.s.now, h: line.h, sha: fileSha(file) }));
  settleOld(h, line.h);
  if (c && h.agent === 'claude_code' && !h.rehearsal) {
    const seen = seenCount(h.repo, c.key);
    const g = guard(
      h.b,
      {
        c,
        novelty: noveltyOf(seen),
        now: h.s.now,
        attended: attended(h.agent, i, h.s.env),
        paused: h.paused,
        managed: !!managedBy(h.agent),
      },
      { today: counts(h.s.now).learning ?? 0 },
    );
    if (g.ask && g.why && !(g.why === 'learning' && (seen > 3 || helper(i)))) {
      line.guard = g.why;
      note(h.session, line);
      tally(g.why === 'learning' ? 'learning' : 'guard', h.s.now);
      const type = g.type ?? c.type;
      feed({ t: h.s.now, k: 'guard', agent: h.agent, type, why: g.why });
      enqueue([
        event(
          'guard.asked',
          { action_type: type, why: g.why },
          { agent: h.agent, session: h.sh, at: h.s.now },
        ),
      ]);
      const why =
        g.why === 'always'
          ? g.sure === false
            ? h.say(
                `This may be something you asked Forenod to check with you first: ${words(h, type)}.`,
                `Bu, önce sana sormamı istediğin bir iş olabilir: ${words(h, type)}.`,
              )
            : h.say(
                `You asked Forenod to check with you first: ${words(h, type)}.`,
                `Bunu önce sana sormamı istemiştin: ${words(h, type)}.`,
              )
          : g.why === 'predicted'
            ? h.say(
                'Forenod thinks you would say no to this one.',
                'Forenod buna hayır diyeceğini düşünüyor.',
              )
            : h.say(
                'Forenod is asking so that it can learn. You set how often.',
                'Forenod öğrenmek için soruyor. Ne sıklıkta soracağını sen belirledin.',
              );
      print(h, {
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision: 'ask',
          permissionDecisionReason: why,
        },
      });
      return;
    }
  }
  note(h.session, line);
}

const allowRules = (h: Here): string => {
  const f = [
    join(h.root ?? h.i.cwd!, '.claude', 'settings.local.json'),
    join(h.root ?? h.i.cwd!, '.claude', 'settings.json'),
    join(h.s.env.CLAUDE_CONFIG_DIR || join(home(), '.claude'), 'settings.json'),
  ];
  return shaText(JSON.stringify(f.map((p) => readJson<any>(p)?.permissions?.allow ?? null))).slice(0, 12);
};
interface LocalSeal {
  id: string;
  salt: string;
  payload: SealedPayload;
}
const sealFile = (r: string): string => join(at.seals(), `${r}.json`);
/** A guess locked on this computer, with the reason inside. */
function envelope(
  v: Verdict,
  request: string,
  now: number,
  recommendation: SealedPayload['recommendation'],
): { payload: SealedPayload; salt: string; commitment: string } {
  const payload: SealedPayload = {
    seal_id: newId('seal'),
    request,
    model: 'v0.1',
    p: v.p,
    guess: v.guess,
    recommendation,
    baseline_rule_p: v.baseline,
    why: v.why,
    created_at: new Date(now).toISOString(),
  };
  return { payload, ...seal(payload) };
}

/** The agent is about to ask. Lock a guess, and only where a grant covers it answer for the person. */
async function asked(h: Here): Promise<void> {
  const { i, s } = h;
  const c = look(h);
  if (!c) return;
  const known = await current(h, c);
  const hash = requestHash(h.agent, i.tool_name!, i.tool_input);
  const taken = new Set(h.lines.filter((l): l is AskLine => l.k === 'ask').map((l) => l.id));
  const pre = [...h.lines]
    .reverse()
    .find((l): l is Pre => l.k === 'pre' && l.h === hash && (!l.id || !taken.has(l.id)));
  const { f, seen } = situationOf(h, c);
  const r = newId('evt');
  const v = decide(h.b, {
    c,
    novelty: noveltyOf(seen),
    agent: h.agent,
    repo: h.repo,
    now: s.now,
    attended: attended(h.agent, i, s.env),
    managed: !!managedBy(h.agent),
    paused: h.paused,
    rehearsal: h.rehearsal,
    localRevoked: revokedHere(),
  });
  const ask = {
    id: r,
    at: new Date(s.now).toISOString(),
    agent: h.agent,
    ...(version(h) ? { agent_version: version(h) } : {}),
    session: h.sh,
    ...(h.rehearsal ? { rehearsal: true } : {}),
    ...(pre?.guard ? { asked_by: 'guard' } : {}),
    request: {
      type: c.type,
      types: c.types,
      ...(c.never ? { never: c.never } : {}),
      shape: c.shape.slice(0, 200),
      features: f,
      ...(h.b?.opts.full_commands ? textOf(i) : {}),
      ...(h.b?.opts.repo_names && h.root ? { repo_name: h.root.split('/').pop()!.slice(0, 80) } : {}),
    },
  };
  const line: AskLine = {
    k: 'ask',
    t: s.now,
    r,
    h: hash,
    ...(pre?.id ? { id: pre.id } : {}),
    key: c.key,
    type: c.type,
    types: c.types,
    repo: h.repo,
    ...(h.rehearsal ? { rehearsal: true } : {}),
  };
  if (v.allow && known) {
    // the answer goes out before anything else happens, from what this computer already knows
    s.out(ALLOW);
    note(h.session, { ...line, auto: { grants: v.grants, quiet: v.quiet }, p: v.p, guess: 'approve' });
    const k = envelope(v, r, s.now, v.quiet ? 'act' : 'act_and_tell');
    enqueue([
      event(
        'agent.request',
        {
          ask,
          seal: { id: k.payload.seal_id, commitment: k.commitment },
          open: { salt: k.salt, payload: k.payload },
          auto: { grants: v.grants, p: v.p, baseline: v.baseline, ...(v.quiet ? { quiet: true } : {}) },
        },
        { id: r, agent: h.agent, session: h.sh, at: s.now },
      ),
    ]);
    tally('auto', s.now);
    watchEdit(h, c, r, v.grants);
    feed({
      t: s.now,
      k: 'auto',
      id: r,
      agent: h.agent,
      type: c.type,
      shape: c.shape,
      short: short(k.commitment),
      p: v.p,
      grants: v.grants,
      ...(v.quiet ? { quiet: true } : {}),
      ...(h.rehearsal ? { rehearsal: true } : {}),
    });
    return later();
  }
  const rules = h.agent === 'claude_code' ? allowRules(h) : undefined;
  note(h.session, { ...line, ...(rules ? { rules } : {}) }); // written first: an answer may come while the server is still thinking
  const key = isDown() ? null : ready();
  let done = false;
  if (key) {
    try {
      const a = await call('/predict', { body: ask, token: key, timeout: 800 });
      if (a.status === 200) {
        markUp();
        done = true;
        tally('sealed', s.now);
        if (a.json.skipped) tally('skipped', s.now);
        feed({
          t: s.now,
          k: 'sealed',
          id: r,
          agent: h.agent,
          type: c.type,
          shape: c.shape,
          ...(a.json.commitment ? { short: short(a.json.commitment) } : { why: a.json.skipped }),
          ...(a.json.p !== undefined ? { p: a.json.p, guess: a.json.guess } : {}),
          ...(h.rehearsal ? { rehearsal: true } : {}),
        });
      } else if (a.status >= 500) markDown();
      else if (a.status !== 401) complain('predict', `${a.status} ${a.json?.error ?? ''}`);
    } catch {
      markDown();
    }
  }
  if (!done && !h.rehearsal && h.b?.limits.seals_left === 0) {
    // the free plan's seals for this month are used up: the question is kept, and no guess
    enqueue([
      event('agent.request', { ask, skipped: 'month' }, { id: r, agent: h.agent, session: h.sh, at: s.now }),
    ]);
    tally('skipped', s.now);
    feed({ t: s.now, k: 'sealed', id: r, agent: h.agent, type: c.type, shape: c.shape, why: 'month' });
    return later();
  }
  if (!done) {
    // no server in time: lock the guess here. It counts for the person, and never in a published figure
    const k = envelope(v, r, s.now, 'ask');
    writeJson(sealFile(r), { id: k.payload.seal_id, salt: k.salt, payload: k.payload } satisfies LocalSeal);
    enqueue([
      event(
        'agent.request',
        { ask, seal: { id: k.payload.seal_id, commitment: k.commitment } },
        { id: r, agent: h.agent, session: h.sh, at: s.now },
      ),
    ]);
    tally('sealed', s.now);
    feed({
      t: s.now,
      k: 'sealed',
      id: r,
      agent: h.agent,
      type: c.type,
      shape: c.shape,
      short: short(k.commitment),
      local: true,
      ...(h.b?.pilot ? {} : { p: v.p, guess: v.guess }),
      ...(h.rehearsal ? { rehearsal: true } : {}),
    });
    later();
  }
}
/** The command itself, for people who turned that on, with names, addresses and written words taken out. A command that can't be read is not sent. */
function textOf(i: Input): { text?: string } {
  const t = i.tool_input ?? {};
  let user = '';
  try {
    user = userInfo().username;
  } catch {
    /* some containers have no name for the user */
  }
  const o = { home: home(), user, host: hostname().replace(/\.(local|lan|home)$/i, '') };
  const s =
    typeof t.command === 'string'
      ? redactCommand(t.command, o)
      : redactText(String(t.file_path ?? t.url ?? ''), o);
  return s ? { text: `${i.tool_name}: ${s}`.slice(0, 480) } : {};
}
const version = (h: Here): string | undefined => h.c.agents[h.agent]?.version;

/** The answer is in. Open what was sealed here, and hand the rest to the queue. */
function finish(h: Here, a: AskLine, outcome: string, by: string, rt: number | null): void {
  note(h.session, { k: 'done', t: h.s.now, r: a.r, outcome });
  if (a.auto) return;
  const yes = outcome === 'approved' || outcome === 'approved_always',
    no = outcome === 'rejected';
  // the moment of a yes is before the work it let through
  if (yes || no) clock(h, yes ? 'yes' : 'no', rt, rt === null ? h.s.now : a.t + rt);
  else clock(h, 'left', rt ?? h.s.now - a.t);
  const k = readJson<LocalSeal>(sealFile(a.r));
  enqueue([
    event(
      'agent.outcome',
      {
        request: a.r,
        outcome,
        rt_ms: rt === null ? null : Math.max(0, Math.min(86_400_000, Math.round(rt))),
        by,
        ...(k ? { seal: k } : {}),
      },
      { agent: h.agent, session: h.sh, at: h.s.now },
    ),
  ]);
  if (k) rmSync(sealFile(a.r), { force: true });
  const f = recentFeed(60_000)
    .reverse()
    .find((x) => x.id === a.r && x.k === 'sealed');
  feed({
    t: h.s.now,
    k: 'opened',
    id: a.r,
    agent: h.agent,
    type: a.type,
    outcome,
    ...(f?.short ? { short: f.short } : {}),
    ...(f?.p !== undefined ? { p: f.p, guess: f.guess } : {}),
  });
  if (outcome === 'approved' || outcome === 'approved_always') markSeen(a.repo, a.key);
}
function after(h: Here, failed: boolean): void {
  const { i, s } = h;
  const hash = requestHash(h.agent, i.tool_name ?? '', i.tool_input);
  const open = waiting(h.lines);
  const a = open.find((x) => (i.tool_use_id && x.id ? x.id === i.tool_use_id : x.h === hash));
  const ms = typeof i.duration_ms === 'number' ? i.duration_ms : 0;
  if (a) {
    let outcome = 'approved';
    if (a.rules && allowRules(h) !== a.rules) outcome = 'approved_always';
    if (
      !a.auto &&
      h.agent === 'claude_code' &&
      outcome === 'approved' &&
      a.id &&
      decidedIn(i.transcript_path, [a.id]).get(a.id) === 'approved_always'
    )
      outcome = 'approved_always';
    finish(h, a, outcome, 'event', s.now - ms - a.t);
    if (a.auto) markSeen(a.repo, a.key);
    if (a.auto && !a.auto.quiet && h.agent === 'claude_code')
      print(h, {
        systemMessage: h.say(
          `Forenod said yes for you: ${words(h, a.type)}. Wrong? forenod oops`,
          `Forenod senin yerine evet dedi: ${words(h, a.type)}. Yanlış mı? forenod oops`,
        ),
      });
    settleOld(h, hash);
    return a.auto ? undefined : later();
  }
  // nobody was asked: an allow rule, or a mode that does not ask. It is counted, and it is never evidence about the person
  const c = look(h);
  if (!c || failed) return;
  const seen = seenCount(h.repo, c.key);
  if (!h.rehearsal) {
    append(
      join(at.day(), 'ran.jsonl'),
      JSON.stringify({
        d: today(s.now),
        a: h.agent,
        m: i.permission_mode ?? null,
        y: c.type,
        k: c.key,
        x: c.shape.slice(0, 200),
        f: situationOf(h, c).f,
        t: s.now,
        n: seen,
        h: h.sh,
      }),
    );
    tally('ran', s.now);
  }
  markSeen(h.repo, c.key);
}
function interrupted(h: Here): void {
  const open = waiting(h.lines).filter((a) => !a.auto);
  const no = h.i.reason === 'permission_denied' || h.agent === 'codex';
  // a question refused is a no, and no stop beside it; either way the agent waits for them from now on
  const refusal = h.i.reason === 'permission_denied' || (no && open.length > 0);
  if (!refusal) clock(h, 'stop');
  for (const [n, a] of open.entries())
    finish(
      h,
      a,
      no && n === open.length - 1 ? 'rejected' : 'interrupted',
      'interrupt',
      no ? h.s.now - a.t : null,
    );
  if (refusal) clock(h, 'done');
  if (open.length) later();
}
/** "No, and do this instead" fires no event, so the transcript is asked. A helper agent may still be waiting, so the newest one is left alone. */
function settleOld(h: Here, except?: string): void {
  if (h.agent !== 'claude_code') return;
  const open = waiting(h.lines).filter((a) => !a.auto && a.id && a.h !== except);
  if (!open.length) return;
  const found = decidedIn(
    h.i.transcript_path,
    open.map((a) => a.id!),
  );
  for (const a of open) {
    const o = found.get(a.id!);
    if (o) {
      finish(h, a, o, 'transcript', null);
    }
  }
}
function stopped(h: Here): void {
  const open = waiting(h.lines).filter((a) => !a.auto);
  if (open.length) {
    const found =
      h.agent === 'claude_code'
        ? decidedIn(h.i.transcript_path, open.map((a) => a.id ?? '').filter(Boolean))
        : new Map<string, null>();
    for (const a of open)
      finish(
        h,
        a,
        (a.id && found.get(a.id)) || 'interrupted',
        a.id && found.get(a.id) ? 'transcript' : 'stop',
        null,
      );
  }
  later();
}
/** Auto mode said no by itself. That is not this person's answer, so it is only counted. */
function refused(h: Here): void {
  const c = look(h);
  if (!c || h.rehearsal) return;
  append(
    join(at.day(), 'ran.jsonl'),
    JSON.stringify({ d: today(h.s.now), a: h.agent, m: h.i.permission_mode ?? null, y: c.type, no: 1 }),
  );
  tally('refused', h.s.now);
}

// ── the times of their work with it (rhythm.ts) ──
/** Only with their own yes, and never while paused or in the practice folder. Whatever goes wrong here, an answer of theirs is still written down. */
function aside(h: Here, f: () => void): void {
  if (h.c.rhythm !== true || h.paused || h.rehearsal) return;
  try {
    f();
  } catch (e) {
    complain('rhythm', e);
  }
}
/** Noted only with somebody at the keyboard. */
function clock(h: Here, k: What, w?: number | null, t = h.s.now): void {
  aside(h, () => attended(h.agent, h.i, h.s.env) && beat(k, t, h.sh, w));
}
/** The file a request of this session was about. */
const fileIn = (h: Here, hash: string): string | undefined =>
  [...h.lines].reverse().find((l): l is Pre => l.k === 'pre' && l.h === hash)?.file;
/** The agent wrote one file: what it was before and after is remembered as two digests, so that another hand in it can be noticed. */
function wrote(h: Here): void {
  aside(h, () => {
    const hash = requestHash(h.agent, h.i.tool_name ?? '', h.i.tool_input),
      file = fileIn(h, hash);
    if (!file) return;
    const newest = handsIn(h.session).reverse(),
      was = newest.find((l) => l.k === 'was' && l.h === hash),
      before = newest.find((l) => l.k === 'wrote' && fileIn(h, l.h) === file);
    // one file is one file, however often the agent goes over it before anybody else does
    const again = !!before && !newest.some((l) => l.k === 'seen' && l.of === before.t);
    noteHand(h.session, {
      k: 'wrote',
      t: h.s.now,
      h: hash,
      was: was?.k === 'was' ? was.sha : null,
      sha: fileSha(file),
    });
    if (!again) clock(h, 'wrote');
  });
}
/** What the agent may do without any file of somebody's changing under it. */
const HARMLESS = /^(edit\.|read\.|web\.|mcp\..*\.read$|shell\.(test|build)$|git\.commit$)/;
/** The same, where it is not asked whether a file is as it was but whether it has changed at all: a test, a build or what runs at a commit may well do that. */
const STILL = /^(edit\.|read\.|web\.|mcp\..*\.read$)/;
function byHand(h: Here, only?: string): void {
  aside(h, () => {
    const all = handsIn(h.session),
      seen = new Set(all.flatMap((l) => (l.k === 'seen' ? [l.of] : []))),
      last = new Map<string, Wrote>();
    for (const l of all) {
      const file = l.k === 'wrote' ? fileIn(h, l.h) : undefined;
      if (file && l.k === 'wrote') last.set(file, l);
    }
    for (const [file, w] of last) {
      if (seen.has(w.t) || (only !== undefined && file !== only)) continue;
      const could = (until: number) => (l: Line) =>
        l.k === 'pre' && l.t > w.t && l.t <= until && (l.file === file || !STILL.test(l.type));
      const c = changed(
        file,
        w,
        (until) => h.lines.some(could(until)) || elsewhere(h.session, w.t).some(could(until)),
      );
      if (!c) continue;
      noteHand(h.session, { k: 'seen', t: h.s.now, of: w.t });
      clock(h, c.k, c.at - w.t, c.at);
    }
  });
}

const HALF_HOUR = 1_800_000;
const fileOf = (h: Here): string | null => {
  const p = h.i.tool_input?.file_path ?? h.i.tool_input?.notebook_path;
  return typeof p === 'string' && p ? (p.startsWith('/') ? p : join(h.i.cwd!, p)) : null;
};
/** One file was changed without a question. What it looked like before is remembered as a hash, so that it can be noticed when somebody puts it back. */
function watchEdit(h: Here, c: Classified, r: string, grants: string[]): void {
  const f = fileOf(h);
  if (f && c.files === 1 && c.types.every((t) => t.startsWith('edit.')))
    note(h.session, { k: 'edit', t: h.s.now, r, file: f, was: fileSha(f), grants });
}
/** Back to how it was within half an hour, and not by the agent: that says "wrong" as clearly as the button does. */
function undone(h: Here): void {
  const open = h.lines.filter((l): l is EditLine => l.k === 'edit' && h.s.now - l.t < HALF_HOUR);
  if (!open.length) return;
  const settled = new Set(h.lines.filter((l): l is Undone => l.k === 'undone').map((l) => l.r));
  for (const e of open) {
    if (settled.has(e.r)) continue;
    const ran = h.lines.find((l): l is Done => l.k === 'done' && l.r === e.r);
    if (!ran) continue; // the agent going over the same file again, or running any command, could have put it back itself
    const since = h.lines.filter((l): l is Pre => l.k === 'pre' && l.t > ran.t);
    const agent = since.some((l) => l.file === e.file || !HARMLESS.test(l.type));
    if (agent) {
      note(h.session, { k: 'undone', t: h.s.now, r: e.r, by: 'agent' });
      continue;
    }
    if (fileSha(e.file) !== e.was) continue;
    note(h.session, { k: 'undone', t: h.s.now, r: e.r, by: 'person' });
    enqueue([
      event(
        'auto.feedback',
        { request: e.r, verdict: 'reverted' },
        { agent: h.agent, session: h.sh, at: h.s.now },
      ),
    ]);
    revokeHere(e.grants);
    later();
  }
}
const UNDO =
  /\b(undo|revert|roll ?back|that(?:'s| is| was) wrong|not what i (?:asked|meant|wanted)|shouldn'?t have|don'?t do that|stop doing that)\b|geri al|yanlış (?:oldu|yaptın)|bunu istemedim|öyle değil/i;
/** Only for people who turned it on. The prompt is looked at here and nowhere else; all that is kept is "this was taken back". */
function corrections(h: Here): void {
  if (
    !h.b?.opts.corrections ||
    typeof h.i.prompt !== 'string' ||
    h.i.prompt.length > 600 ||
    !UNDO.test(h.i.prompt)
  )
    return;
  const a = [...h.lines]
    .reverse()
    .find((l): l is AskLine => l.k === 'ask' && !!l.auto && h.s.now - l.t < 600_000);
  if (!a) return;
  enqueue([
    event(
      'auto.feedback',
      { request: a.r, verdict: 'reverted' },
      { agent: h.agent, session: h.sh, at: h.s.now },
    ),
  ]);
  revokeHere(a.auto!.grants);
  later();
}

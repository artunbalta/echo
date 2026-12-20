import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { serve } from '@hono/node-server';
import { sql } from '@forenod/db';
import { newId } from '@forenod/record';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { features, world, type World } from '../../../apps/api/test/help.ts';
import { command } from '../src/commands/index.ts';
import { ALLOW, hook } from '../src/hook.ts';
import { managedBy } from '../src/managed.ts';
import { savedBundle } from '../src/net.ts';
import { at, config, setConfig } from '../src/store.ts';
import { sync } from '../src/sync.ts';

// When may an answer given earlier still count? Everything here happens on a computer that already has permissions, and then something goes wrong.

const root = realpathSync(mkdtempSync(join(tmpdir(), 'forenod-trust-')));
const homeDir = join(root, 'home');
const proj = join(root, 'proj');
let w: World;
let url = '';
let cookie = '';
let user = '';
let server: ReturnType<typeof serve>;
/** how long the server thinks before it answers */
let slow = 0;
let printed = '';
const write = process.stdout.write.bind(process.stdout);

async function run(...argv: string[]): Promise<{ code: number; text: string }> {
  printed = '';
  (process.stdout as any).write = (s: string) => ((printed += s), true);
  try {
    return { code: await command(argv), text: printed };
  } finally {
    (process.stdout as any).write = write;
  }
}
const put = (p: string, s: string): void => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, s);
};
let n = 0;
const sid = (): string => `t-${++n}-${Date.now()}`;
interface Say {
  session: string;
  id?: string;
  mode?: string;
  more?: Record<string, unknown>;
}
async function fire(
  ev: string,
  tool: string | null,
  input: Record<string, unknown> | null,
  o: Say,
): Promise<string> {
  let out = '';
  const body = {
    session_id: o.session,
    cwd: proj,
    permission_mode: o.mode ?? 'default',
    hook_event_name: ev,
    ...(tool ? { tool_name: tool, tool_input: input } : {}),
    ...(o.id && ev !== 'PermissionRequest' ? { tool_use_id: o.id } : {}),
    ...o.more,
  };
  await hook('claude', ev, JSON.stringify(body), {
    env: { CLAUDE_CODE_SESSION_ATTENDED: '1', CLAUDE_CODE_ENTRYPOINT: 'cli' },
    now: Date.now(),
    out: (s) => {
      out += s;
    },
  });
  return out;
}
/** One whole call: the agent asks, and when nobody answered for the person, the person says yes. Returns what the hook said. */
async function call(tool: string, input: Record<string, unknown>, session = sid()): Promise<string> {
  const id = `toolu_${++n}`;
  await fire('PreToolUse', tool, input, { session, id });
  const said = await fire('PermissionRequest', tool, input, { session, id });
  await fire('PostToolUse', tool, input, { session, id, more: { tool_response: {}, duration_ms: 1 } });
  return said;
}
const tests = (session?: string): Promise<string> =>
  call('Bash', { command: 'npm test', description: 'x' }, session);
/** The permissions were fetched so long ago that they have to be looked at again. */
const older = (ms: number): void => {
  const t = new Date(Date.now() - ms);
  utimesSync(at.grants(), t, t);
};
const active = async (type: string): Promise<boolean> =>
  !!(await w.c.db.one(
    sql`select id from grants where user_id = ${user} and type = ${type} and status = 'active'`,
  ));
const give = async (type: string): Promise<void> => {
  if (!(await active(type)))
    await w.c.db.run(
      sql`insert into grants (id, user_id, type, level, agent) values (${newId('grt')}, ${user}, ${type}, 'act_and_tell', 'claude_code')`,
    );
};
const login = async (): Promise<void> => {
  const p = run('login', '--server', url);
  for (let i = 0; i < 100; i++) {
    await new Promise((r) => setTimeout(r, 40));
    const m = /\b([A-Z0-9]{4}-[A-Z0-9]{4})\b/.exec(printed);
    if (m) {
      await w.req('/device/answer', { body: { code: m[1], yes: true }, cookie });
      break;
    }
  }
  expect((await p).code).toBe(0);
};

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
  put(join(proj, 'package.json'), JSON.stringify({ name: 'proj', scripts: { test: 'vitest run' } }));
  put(join(proj, 'a.js'), 'one\n');
  execFileSync('git', ['init', '-q', '-b', 'work', proj]);
  w = await world({}, new Date().toISOString());
  Object.defineProperty(w.clock, 't', { get: () => Date.now(), set: () => {} });
  server = serve({
    fetch: async (r) => {
      if (slow) await new Promise((ok) => setTimeout(ok, slow));
      return w.app.fetch(r);
    },
    port: 0,
    hostname: '127.0.0.1',
  });
  await new Promise<void>((r) => server.on('listening', r));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  cookie = await w.signIn('trust@example.com');
  user = (await w.c.db.one(sql`select id from users where email = 'trust@example.com'`))!.id;
  await w.c.db.run(sql`insert into plans (owner, plan, status) values (${user}, 'pro', 'active')`);
  for (const type of ['shell.test', 'edit.code'])
    for (let i = 0; i < 80; i++) {
      const when = new Date(Date.now() - (10 * 86_400_000 * (80 - i)) / 80);
      await w.c.db.run(
        sql`insert into decisions (id, user_id, at, agent, type, types, features, status, outcome, y, p, baseline, guess, resolved_at) values (${newId('evt')}, ${user}, ${when}, 'claude_code', ${type}, ${JSON.stringify([type])}::jsonb, ${JSON.stringify(features(type))}::jsonb, 'resolved', 'approved', 1, 0.95, 0.9, 'approve', ${when})`,
      );
    }
  await login();
  for (let i = 0; i < 4; i++) {
    await tests();
    await call('Edit', { file_path: join(proj, 'a.js'), old_string: 'one', new_string: 'one' });
  } // known here by now
}, 60_000);
beforeEach(async () => {
  slow = 0;
  setConfig((c) => {
    c.server = url;
    c.paused = null;
  });
  rmSync(at.down(), { force: true });
  rmSync(at.rules(), { force: true });
  await give('shell.test');
  await give('edit.code');
  await sync();
});
afterEach(() => {
  (process.stdout as any).write = write;
});
afterAll(async () => {
  server?.close();
  await w?.done();
  rmSync(root, { recursive: true, force: true });
});

describe('a permission is looked at again before it is used', () => {
  test('a fresh one answers at once, an older one after a look at the server', async () => {
    expect(await tests()).toBe(ALLOW);
    older(120_000);
    expect(await tests()).toBe(ALLOW);
    expect(Date.now() - statSync(at.grants()).mtimeMs).toBeLessThan(5000);
  });
  test('taken back on the website meanwhile: the person is asked', async () => {
    await w.req('/grants/shell.test/revoke', { cookie, body: {} });
    expect(await active('shell.test')).toBe(false);
    older(120_000);
    expect(await tests()).toBe('');
  });
  test('the server is there but too slow to say: the person is asked, and for the next minute too', async () => {
    older(120_000);
    slow = 1600;
    const t = Date.now();
    expect(await tests()).toBe('');
    expect(Date.now() - t).toBeLessThan(4000);
    older(120_000);
    expect(await tests()).toBe('');
    slow = 0;
    rmSync(at.down(), { force: true });
    expect(await tests()).toBe(ALLOW);
  });
  test('no network at all: the signed permissions hold', async () => {
    older(120_000);
    setConfig((c) => {
      c.server = 'http://127.0.0.1:9';
    });
    expect(await tests()).toBe(ALLOW);
  });
  test('after an idle hour the short key is renewed first', async () => {
    const s = JSON.parse(readFileSync(at.session(), 'utf8'));
    const idle = (): void => {
      writeFileSync(
        at.session(),
        JSON.stringify({ ...JSON.parse(readFileSync(at.session(), 'utf8')), until: Date.now() - 1000 }),
      );
      older(3_600_000);
    };
    idle();
    expect(await tests()).toBe(ALLOW);
    expect(JSON.parse(readFileSync(at.session(), 'utf8')).access).not.toBe(s.access);
    idle();
    await w.req('/grants/shell.test/revoke', { cookie, body: {} });
    expect(await tests()).toBe('');
  });
  test('signed out: nobody can tell whether it still stands, so the person is asked', async () => {
    const keys = [at.session(), at.credentials()].map((p) => [p, readFileSync(p, 'utf8')] as const);
    for (const [p] of keys) rmSync(p);
    older(120_000);
    expect(await tests()).toBe('');
    for (const [p, s] of keys) put(p, s);
  });
});

describe('what a nod leaves behind', () => {
  test('a guess that was locked and opened here, and the server checks that it fits', async () => {
    expect(await tests()).toBe(ALLOW);
    await sync();
    const d = (await w.c.db.one(
      sql`select d.*, s.commitment, s.opened_at, s.payload from decisions d join seals s on s.id = d.seal_id where d.user_id = ${user} and d.auto order by d.at desc limit 1`,
    ))!;
    expect(d).toMatchObject({ type: 'shell.test', sealed_by: 'local', outcome: 'auto' });
    expect(d.opened_at).not.toBeNull();
    expect(d.payload.why).toMatch(/^own \d+\/\d+/);
    expect(readFileSync(at.errors(), { encoding: 'utf8', flag: 'a+' })).not.toContain('seal_mismatch');
  });
  test('an edit put back by hand says "wrong" as clearly as the button does', async () => {
    const f = join(proj, 'a.js');
    const s = sid();
    expect(await call('Edit', { file_path: f, old_string: 'one', new_string: 'two' }, s)).toBe(ALLOW);
    writeFileSync(f, 'two\n');
    await fire('UserPromptSubmit', null, null, { session: s, more: { prompt: 'next' } });
    await sync();
    expect(await active('edit.code')).toBe(true);
    writeFileSync(f, 'one\n'); // the person, in their editor
    await fire('UserPromptSubmit', null, null, { session: s, more: { prompt: 'go on' } });
    await sync();
    expect(await active('edit.code')).toBe(false);
    expect(
      (await w.c.db.one(sql`select why from rollbacks where user_id = ${user} order by at desc limit 1`))!
        .why,
    ).toBe('reverted');
  });
  test('the agent putting its own edit back says nothing about the person', async () => {
    await w.c.db.run(sql`delete from rollbacks where user_id = ${user}`);
    const f = join(proj, 'a.js');
    const s = sid();
    expect(await call('Edit', { file_path: f, old_string: 'one', new_string: 'two' }, s)).toBe(ALLOW);
    writeFileSync(f, 'two\n');
    await new Promise((r) => setTimeout(r, 5));
    await call('Edit', { file_path: f, old_string: 'two', new_string: 'one' }, s);
    writeFileSync(f, 'one\n');
    await fire('UserPromptSubmit', null, null, { session: s, more: { prompt: 'go on' } });
    await sync();
    expect(await active('edit.code')).toBe(true);
  });
  test('what auto mode refused by itself is counted and nothing more', async () => {
    const before = (await w.c.db.one(sql`select count(*)::int as n from decisions where user_id = ${user}`))!
      .n;
    await fire(
      'PermissionDenied',
      'Bash',
      { command: 'rm -rf build' },
      { session: sid(), mode: 'auto', more: { reason: 'not asked for' } },
    );
    await sync();
    expect((await w.c.db.one(sql`select count(*)::int as n from decisions where user_id = ${user}`))!.n).toBe(
      before,
    );
    const e = await w.c.db.all(
      sql`select data from events where user_id = ${user} and type = 'agent.context' and data ? 'refused'`,
    );
    expect(e.at(-1)!.data.refused).toEqual({ 'shell.delete': 1 });
  });
});

describe('paused', () => {
  test('here, and started again on the website', async () => {
    expect((await run('pause')).code).toBe(0);
    await sync();
    expect(config()!.paused).toBeTruthy();
    expect(await tests()).toBe('');
    await w.req('/pause', { cookie, body: { paused: false } });
    await sync();
    expect(config()!.paused).toBeFalsy();
    expect(await tests()).toBe(ALLOW);
  });
  test('by itself, after two mistakes: this program cannot start it again, and says where to', async () => {
    await w.c.db.run(
      sql`update users set settings = settings || '{"paused":{"why":"breaker","until":null}}'::jsonb where id = ${user}`,
    );
    await w.c.db.run(sql`update heads set n = n where user_id = ${user}`);
    await sync();
    expect(savedBundle().b).toMatchObject({ mode: 'paused', pause_why: 'breaker' });
    expect(await tests()).toBe('');
    const r = await run('resume');
    expect(r.code).toBe(1);
    expect(r.text).toContain('/app');
    expect(savedBundle().b!.mode).toBe('paused');
    await w.req('/pause', { cookie, body: { paused: false } });
    await sync();
    expect(await tests()).toBe(ALLOW);
  });
});

describe('the profile in the files agents read', () => {
  const p = join(homeDir, '.claude/CLAUDE.md');
  test('is shown, written after a yes, and taken out again to the letter', async () => {
    const mine = '# Mine\n\nTabs, not spaces.';
    put(p, mine);
    expect((await run('profile')).text).toMatch(/ {2}- /);
    const no = await run('profile', '--write', '--agent', 'claude');
    expect(no.code).toBe(1); // nobody at a terminal, and no --yes
    expect(readFileSync(p, 'utf8')).toBe(mine);
    const r = await run('profile', '--write', '--agent', 'claude', '--yes');
    expect(r.code).toBe(0);
    expect(r.text).toContain('+');
    const now = readFileSync(p, 'utf8');
    expect(now.startsWith(mine)).toBe(true);
    expect(now).toContain('## How I tend to work');
    expect(now).toContain('not permission');
    expect((await run('profile', '--write', '--agent', 'claude', '--yes')).text).toContain('already');
    expect(readFileSync(p, 'utf8')).toBe(now);
    await run('profile', '--remove', '--agent', 'claude');
    expect(readFileSync(p, 'utf8')).toBe(mine);
  });
  test('only the part that is ours goes when the file was changed since, and uninstall takes it too', async () => {
    put(p, '# Mine\n');
    await run('profile', '--write', '--agent', 'claude', '--yes');
    writeFileSync(p, `${readFileSync(p, 'utf8')}\nAdded later.\n`);
    await run('uninstall', '--yes');
    const left = readFileSync(p, 'utf8');
    expect(left).toContain('# Mine');
    expect(left).toContain('Added later.');
    expect(left).not.toContain('forenod');
    expect(existsSync(at.config())).toBe(false);
  });
});

describe('an organisation’s rules', () => {
  const managed = () => join(root, 'managed'),
    website = () => join(homeDir, '.claude/remote-settings.json');
  const profile = (inside: string) =>
    `<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict>${inside}</dict></plist>`;

  test('are found in the settings Claude Code keeps from its website', () => {
    expect(managedBy('claude_code')).toBeNull();
    put(website(), '{"permissions":{"ask":["Bash(git push:*)"]}}');
    expect(managedBy('claude_code')).toBeNull();
    put(website(), '{"allowManagedHooksOnly":true}');
    expect(managedBy('claude_code')).toContain('allowManagedHooksOnly');
    put(website(), 'not json');
    expect(managedBy('claude_code')).toContain('could not be read');
    rmSync(website());
  });
  test.skipIf(process.platform !== 'darwin')(
    'are found in a device profile, for Claude Code and for Codex',
    () => {
      put(join(managed(), 'com.anthropic.claudecode.plist'), profile('<key>disableAllHooks</key><true/>'));
      expect(managedBy('claude_code')).toContain('disableAllHooks');
      put(
        join(managed(), 'com.anthropic.claudecode.plist'),
        profile('<key>model</key><string>opus</string>'),
      );
      expect(managedBy('claude_code')).toBeNull();
      const toml = (t: string) =>
        profile(`<key>requirements_toml_base64</key><string>${Buffer.from(t).toString('base64')}</string>`);
      put(join(managed(), 'com.openai.codex.plist'), toml('allowed_approval_policies = ["untrusted"]'));
      expect(managedBy('codex')).toBe('managed requirements');
      put(join(managed(), 'com.openai.codex.plist'), toml('model = "x"'));
      expect(managedBy('codex')).toBeNull();
      rmSync(managed(), { recursive: true });
    },
  );
});

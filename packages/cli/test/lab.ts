// How long does the agent wait for a hook? Runs the built program, the way an agent does, against a real server on this computer.
//   node packages/cli/test/lab.ts [path to the program]        (default: release/forenod-<platform>)
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { serve } from '@hono/node-server';
import { world } from '../../../apps/api/test/help.ts';

const bin = resolve(
  process.argv[2] ??
    join(import.meta.dirname, `../../../release/forenod-${process.platform}-${process.arch}`),
);
const root = realpathSync(mkdtempSync(join(tmpdir(), 'forenod-lab-')));
const home = join(root, 'home'),
  dir = join(root, 'practice');
mkdirSync(join(home, '.claude'), { recursive: true });
const env = {
  PATH: '/usr/bin:/bin',
  HOME: home,
  SHELL: '/bin/zsh',
  FORENOD_HOME: join(root, 'forenod'),
  FORENOD_NO_BROWSER: '1',
  FORENOD_MANAGED_DIR: join(root, 'none'),
  CLAUDE_CODE_SESSION_ATTENDED: '1',
  CLAUDE_CODE_ENTRYPOINT: 'cli',
};
const w = await world({}, new Date().toISOString());
Object.defineProperty(w.clock, 't', { get: () => Date.now(), set: () => {} });
const server = serve({ fetch: w.app.fetch, port: 0, hostname: '127.0.0.1' });
await new Promise<void>((r) => server.on('listening', r));
const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
const cookie = await w.signIn('lab@example.com');
const run = (
  args: string[],
  input = '',
  more: Record<string, string> = {},
): Promise<{ ms: number; out: string; code: number | null }> =>
  new Promise((ok) => {
    const t = performance.now();
    const p = spawn(bin, args, { env: { ...env, ...more }, cwd: root });
    let out = '';
    p.stdout.on('data', (d) => {
      out += d;
      const m = /\b([A-Z0-9]{4}-[A-Z0-9]{4})\b/.exec(out);
      if (args[0] === 'login' && m) void w.req('/device/answer', { body: { code: m[1], yes: true }, cookie });
    });
    p.stdin.on('error', () => {});
    p.stdin.end(input);
    p.on('close', (code) => ok({ ms: performance.now() - t, out, code }));
  });
const say = (ev: string, cmd: string, id: string, cwd = dir, session = 'lab') =>
  JSON.stringify({
    session_id: session,
    cwd,
    permission_mode: 'default',
    hook_event_name: ev,
    tool_name: 'Bash',
    tool_input: { command: cmd },
    ...(ev === 'PermissionRequest' ? {} : { tool_use_id: id, duration_ms: 1 }),
  });
const first = await run(['--version']);
const l = await run(['login', '--server', url]);
if (l.code !== 0) throw new Error(l.out);
const { setConfig } = await import('../src/store.ts');
process.env.FORENOD_HOME = env.FORENOD_HOME;
setConfig((c) => {
  c.agents.claude_code = { since: new Date().toISOString(), version: '2.1.352' };
  c.rehearsal = { dir, until: new Date(Date.now() + 8.64e7).toISOString() };
});
mkdirSync(dir);
spawnSync('git', ['init', '-q', dir]);
const { writeFileSync } = await import('node:fs');
writeFileSync(join(dir, 'package.json'), '{"scripts":{"test":"node --test"}}');
const call = async (ev: string, cmd: string, id: string) => run(['hook', 'claude', ev], say(ev, cmd, id));
for (let i = 0; i < 4; i++) {
  await call('PreToolUse', 'npm test', `a${i}`);
  await call('PermissionRequest', 'npm test', `a${i}`);
  await call('PostToolUse', 'npm test', `a${i}`);
}
await run(['sync']);
const offers = (await w.req('/offers', { cookie })).json;
const o = (offers.offers ?? offers).find((x: any) => x.type === 'shell.test');
if (!o) throw new Error('no offer');
await w.req(`/offers/${o.id}/accept`, { body: {}, cookie });
await run(['sync']);
const rows: [string, number[]][] = [];
const N = 60;
const measure = async (
  name: string,
  f: (i: number) => Promise<{ ms: number; out: string }>,
  check?: (out: string) => boolean,
) => {
  const ms: number[] = [];
  for (let i = 0; i < N; i++) {
    const r = await f(i);
    if (check && !check(r.out)) throw new Error(`${name}: ${r.out || 'nothing'}`);
    ms.push(r.ms);
  }
  ms.sort((a, b) => a - b);
  rows.push([name, ms]);
};
await measure('before a call                      ', (i) => call('PreToolUse', 'ls src', `b${i}`));
await measure(
  'asked, a grant answers             ',
  (i) => call('PermissionRequest', 'npm test', `c${i}`),
  (o) => o.includes('"allow"'),
);
await measure(
  'asked, the server seals the guess  ',
  (i) => call('PermissionRequest', 'npm run lint', `d${i}`),
  (o) => o === '',
);
await measure('after a call                       ', (i) => call('PostToolUse', 'npm run lint', `d${i}`));
process.env.FORENOD_HOME = env.FORENOD_HOME;
setConfig((c) => {
  c.server = 'http://127.0.0.1:9';
});
rmSync(join(env.FORENOD_HOME, 'server-down'), { force: true });
await measure(
  'asked, no server, sealed here      ',
  (i) => call('PermissionRequest', 'npm run lint', `e${i}`),
  (o) => o === '',
);
console.log(`first start ${first.ms.toFixed(0)} ms`);
for (const [n, ms] of rows)
  console.log(
    `${n} p50 ${ms[N / 2]!.toFixed(0).padStart(4)} ms   p95 ${ms[Math.floor(N * 0.95)]!.toFixed(0).padStart(4)} ms   max ${ms.at(-1)!.toFixed(0).padStart(4)} ms`,
  );
const errors = (() => {
  try {
    return readFileSync(join(env.FORENOD_HOME, 'errors.log'), 'utf8');
  } catch {
    return '';
  }
})();
if (errors) console.log(errors);
server.close();
await w.done();
await new Promise((r) => setTimeout(r, 500));
rmSync(root, { recursive: true, force: true });
process.exit(0);

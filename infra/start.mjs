// `npm start`: the whole of Forenod on this computer, at http://localhost:4747.
// The website, the API and the MCP server are one program here, and the database is a folder (.data).
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..'),
  web = join(root, 'apps/web'),
  args = process.argv.slice(2);
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 18)) {
  console.error(`This needs Node 22.18 or newer. You have ${process.versions.node}.`);
  process.exit(1);
}
// Forenod's own settings are in .env.local. The .env beside it belongs to the village and its services, and is left alone.
if (existsSync(join(root, '.env.local'))) process.loadEnvFile(join(root, '.env.local'));
const port = Number(process.env.PORT || 4747);
process.env.PORT = String(port);
process.env.NODE_ENV = 'production';
process.env.FORENOD_DATA = resolve(root, process.env.FORENOD_DATA || '.data');
const app = process.env.APP_URL || `http://localhost:${port}`;
if (process.env.HOST && !process.env.APP_URL) {
  // without an address the site takes itself for somebody's own computer, and lets in whoever asks
  console.error(
    'HOST opens this to other people, so it has to know its address: APP_URL=https://... (docs/RUNBOOK.md)',
  );
  process.exit(1);
}

if (!process.env.APP_URL) {
  // On somebody's own computer the village is open too. Elsewhere a visitor gets a short look and a waitlist.
  process.env.ECHO_OPEN ??= '1';
  // It signs a name for whoever walks in, with a key that stays in the data folder.
  const key = join(process.env.FORENOD_DATA, 'village.key');
  if (!process.env.ECHO_IDENTITY_SECRET) {
    if (!existsSync(key)) {
      mkdirSync(process.env.FORENOD_DATA, { recursive: true });
      writeFileSync(key, randomBytes(32).toString('hex'), { mode: 0o600 });
    }
    process.env.ECHO_IDENTITY_SECRET = readFileSync(key, 'utf8').trim();
  }
}

const there = await fetch(`http://localhost:${port}/v1/health`, { signal: AbortSignal.timeout(1500) }).then(
  (r) => r.ok,
  () => false,
);
if (there) {
  console.log(`Forenod is already running at ${app}`);
  process.exit(0);
}

/** Build when there is no build yet, or when something in it has changed since. */
const newest = (dir) => {
  let t = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    // what a test, a type check or a build leaves behind is not a change
    if (
      /^(node_modules|dist|tests?|test-results|playwright-report|\.next.*|next-env\.d\.ts|\.DS_Store|.*\.tsbuildinfo)$/.test(
        e.name,
      )
    )
      continue;
    const p = join(dir, e.name);
    t = Math.max(t, e.isDirectory() ? newest(p) : statSync(p).mtimeMs);
  }
  return t;
};
const id = join(web, '.next/BUILD_ID');
const changed = () =>
  [
    web,
    join(root, 'apps/api/src'),
    join(root, 'apps/mcp/src'),
    ...['db', 'game', 'model', 'planet', 'record', 'shared', 'taxonomy'].map((p) =>
      join(root, 'packages', p),
    ),
  ].some((d) => newest(d) > statSync(id).mtimeMs + 1000);
if (args.includes('--build') || !existsSync(id) || changed()) {
  console.log('Building the site. This happens once, and again only when something changes.');
  // the village reads two packages as they were compiled
  const ts = createRequire(join(root, 'package.json')).resolve('typescript/bin/tsc');
  for (const p of ['shared', 'planet'])
    if (spawnSync(process.execPath, [ts, '-p', join(root, 'packages', p)], { stdio: 'inherit' }).status !== 0)
      process.exit(1);
  const r = spawnSync(
    process.execPath,
    [createRequire(join(web, 'package.json')).resolve('next/dist/bin/next'), 'build'],
    {
      cwd: web,
      stdio: ['ignore', args.includes('--loud') ? 'inherit' : 'ignore', 'inherit'],
      env: { ...process.env, BROWSERSLIST_IGNORE_OLD_DATA: '1' },
    },
  );
  if (r.status !== 0) {
    console.error('The build did not finish. Run `npm run build` to see why.');
    process.exit(1);
  }
}

const next = createRequire(join(web, 'package.json'))('next');
const server = next({ dev: false, dir: web, hostname: 'localhost', port });
await server.prepare();
const handle = server.getRequestHandler();
// Only this computer can reach it: signing in is easy here on purpose, so nobody else on the network may try.
const hosts = process.env.HOST ? [process.env.HOST] : ['127.0.0.1', '::1'];
const open = await Promise.all(
  hosts.map(
    (h) =>
      new Promise((ok) => {
        const s = createServer((q, a) => handle(q, a));
        s.keepAliveTimeout = 65_000;
        s.on('error', (e) => {
          if (e.code === 'EADDRINUSE') {
            console.error(`Something else is using port ${port}. Try: PORT=4757 npm start`);
            process.exit(1);
          }
          ok(null);
        });
        s.listen(port, h, () => ok(s));
      }),
  ),
);
if (!open.some(Boolean)) {
  console.error('Could not open a port.');
  process.exit(1);
}
const on = (v) => (v ? 'live' : 'practice');
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
console.log(
  `\n  Forenod ${version}  It nods before you do.\n\n  Open            ${app}\n  Letters         ${process.env.RESEND_API_KEY && process.env.FORENOD_SEND === '1' ? 'sent with Resend' : `http://localhost:${port}/outbox (nothing is sent from this computer)`}\n  Payments        ${on(process.env.STRIPE_SECRET_KEY)}\n  MCP             ${process.env.MCP_URL || `${app}/mcp`}\n  Data            ${process.env.DATABASE_URL ? 'your Postgres' : process.env.FORENOD_DATA}\n\n  Connect your agents from another window:\n    npm i -g ${join(root, 'release/forenod-0.1.0.tgz')}\n    forenod init --server ${app}\n\n  Ctrl+C stops it.\n`,
);
const stop = () => {
  for (const s of open) s?.close();
  for (const s of open) s?.closeAllConnections?.();
  const G = globalThis;
  Promise.resolve(G.__forenod)
    .then((c) => c?.db?.close?.())
    .catch(() => {})
    .finally(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

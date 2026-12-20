// `npm run tunnel`: your own Forenod, reachable from the internet for as long as this window is open,
// so that Claude on the web or on your phone can ask it. Claude can only reach a public address.
// This makes a temporary one with Cloudflare's free program and closes it when you press Ctrl+C.
import { spawn, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';

const root = resolve(import.meta.dirname, '..');
const port = Number(process.env.PORT || 4747);
const stop = (text) => {
  console.error(`\n  ${text}\n`);
  process.exit(1);
};

if (spawnSync('cloudflared', ['--version']).status !== 0)
  stop('This needs cloudflared: brew install cloudflared');
const running = await fetch(`http://localhost:${port}/v1/health`, { signal: AbortSignal.timeout(1500) }).then(
  (r) => r.ok,
  () => false,
);
if (running)
  stop(
    'Forenod is running already. Stop it first (Ctrl+C in its window), then run this again. Its folder can only be open once.',
  );

console.log(`
  This puts the Forenod on this computer on a public address until you press Ctrl+C.
  Anybody who has the address can see the website and play the game.
  Signing in needs a link that appears only in this window.
  Letters and the administrator's pages stay on this computer.
`);
if (!process.argv.includes('--yes')) {
  const ask = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await ask.question('  Open it? (y/N) ');
  ask.close();
  if (!/^(y|yes|e|evet)$/i.test(answer.trim())) process.exit(0);
}

let server;
const tunnel = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://localhost:${port}`], {
  stdio: ['ignore', 'pipe', 'pipe'],
});
const end = () => {
  tunnel.kill('SIGINT');
  server?.kill('SIGINT');
  setTimeout(() => process.exit(0), 1500).unref();
};
process.on('SIGINT', end);
process.on('SIGTERM', end);
tunnel.on('exit', () => server?.kill('SIGINT'));

const address = new Promise((ok, no) => {
  let seen = '';
  const read = (d) => {
    seen += d;
    const m = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(seen);
    if (m) ok(m[0]);
  };
  tunnel.stdout.on('data', read);
  tunnel.stderr.on('data', read);
  tunnel.on('exit', () => no(new Error('cloudflared stopped')));
  setTimeout(() => no(new Error('no address after half a minute')), 30_000).unref();
});
const url = await address.catch((e) => {
  tunnel.kill('SIGINT');
  return stop(`It could not be opened: ${e.message}.`);
});

server = spawn(process.execPath, ['infra/start.mjs'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, PORT: String(port), APP_URL: url, FORENOD_LOCAL: '1', FORENOD_OPEN: '1' },
});
server.on('exit', () => {
  tunnel.kill('SIGINT');
  process.exit(0);
});

console.log(`
  The address       ${url}
  For Claude        ${url}/mcp
                    Settings, Connectors, Add custom connector. Paste it, then sign in with
                    the address you use here. The link to sign in with appears in this window.
`);

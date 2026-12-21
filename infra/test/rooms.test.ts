import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ROOMS_URL, openRooms, roomsAddress, whoIsAt } from '../rooms.mjs';

const root = resolve(import.meta.dirname, '../..');
const scratch = () => mkdtempSync(join(tmpdir(), 'forenod-rooms-'));
const listen = (s: Server) => new Promise<number>((ok) => s.listen(0, '127.0.0.1', () => ok((s.address() as { port: number }).port)));
const free = async () => {
  const s = createServer();
  const port = await listen(s);
  await new Promise((ok) => s.close(ok));
  return port;
};
const alive = (pid: number) => {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
};

describe('the rooms beside the site', () => {
  it('are looked for where the pages look for them', () => {
    const dir = scratch();
    expect(roomsAddress(dir, {})).toEqual({ url: ROOMS_URL, port: 2567, here: true });
    mkdirSync(join(dir, 'apps/web'), { recursive: true });
    writeFileSync(join(dir, 'apps/web/.env'), 'NEXT_PUBLIC_REALTIME_URL=ws://localhost:9001\n');
    expect(roomsAddress(dir, {}).port).toBe(9001);
    writeFileSync(join(dir, 'apps/web/.env.local'), 'OTHER=1\nNEXT_PUBLIC_REALTIME_URL="ws://127.0.0.1:2600"\n');
    expect(roomsAddress(dir, {})).toEqual({ url: 'ws://127.0.0.1:2600', port: 2600, here: true });
    expect(roomsAddress(dir, { NEXT_PUBLIC_REALTIME_URL: 'ws://localhost:2581' }).port).toBe(2581);
    // rooms somewhere else are not this computer's to open
    for (const url of ['wss://rooms.example.com', 'ws://192.168.1.4:2567', 'wss://localhost:2567', 'rooms'])
      expect(roomsAddress(dir, { NEXT_PUBLIC_REALTIME_URL: url }).here).toBe(false);
  });

  it('open when none are open, leave open ones alone, and close only their own', { timeout: 90_000 }, async () => {
    const port = await free(),
      site = await free();
    const before = process.env.PORT;
    process.env.PORT = String(site); // the site's port, which the rooms must not take
    try {
      const a = await openRooms({ root, port, web: `http://localhost:${site}` });
      expect(a.state, a.said.join('\n')).toBe('opened');
      expect(await whoIsAt(port)).toBe('rooms');
      expect(await whoIsAt(site)).toBe(null);
      const b = await openRooms({ root, port, web: `http://localhost:${site}` });
      expect(b.state).toBe('already');
      await b.stop();
      expect(await whoIsAt(port)).toBe('rooms');
      await a.stop();
      expect(await whoIsAt(port)).toBe(null);
      expect(alive(a.pid!)).toBe(false);
    } finally {
      if (before === undefined) delete process.env.PORT;
      else process.env.PORT = before;
    }
  });

  it('are stopped by their start when its window closes, not cut off by it', { timeout: 90_000 }, async () => {
    // A start in a process group of its own, as a window's: it stops its rooms when it is hung up on.
    const dir = scratch(),
      port = await free();
    const start = join(dir, 'start.mjs');
    writeFileSync(
      start,
      `import { openRooms } from ${JSON.stringify(join(root, 'infra/rooms.mjs'))};
const r = await openRooms({ root: ${JSON.stringify(root)}, port: ${port}, web: 'http://localhost:1' });
process.on('SIGHUP', async () => {
  await r.stop();
  console.log(JSON.stringify({ said: r.said }));
  process.exit(0);
});
console.log(JSON.stringify({ state: r.state, pid: r.pid }));
setInterval(() => {}, 1000);
`,
    );
    const window = spawn(process.execPath, [start], { cwd: dir, detached: true, stdio: ['ignore', 'pipe', 'inherit'] });
    const lines: Record<string, unknown>[] = [];
    let got = () => {};
    window.stdout.on('data', (b) => {
      for (const l of String(b).split('\n').filter(Boolean)) lines.push(JSON.parse(l));
      got();
    });
    const next = (n: number) => new Promise<void>((ok) => (got = () => lines.length >= n && ok()) && got());
    const gone = new Promise((ok) => window.once('exit', ok));
    try {
      await next(1);
      expect(lines[0]!.state).toBe('opened');
      process.kill(-window.pid!, 'SIGHUP'); // the whole group, as a closed window does
      await next(2);
      await gone;
      expect((lines[1]!.said as string[]).join('\n')).toMatch(/SIGTERM — shutting down/);
      expect(alive(lines[0]!.pid as number)).toBe(false);
      expect(await whoIsAt(port)).toBe(null);
    } finally {
      if (window.exitCode === null) process.kill(-window.pid!, 'SIGKILL');
      const pid = lines[0]?.pid as number | undefined;
      if (pid && alive(pid)) process.kill(pid, 'SIGKILL');
    }
  });

  it('leave a port another program holds to it', async () => {
    const s = createServer((_, res) => res.writeHead(404).end('not here'));
    const port = await listen(s);
    try {
      const r = await openRooms({ root, port, web: 'http://localhost:1' });
      expect(r.state).toBe('taken');
      expect(r.pid).toBeUndefined();
    } finally {
      await new Promise((ok) => s.close(ok));
    }
  });

  it('that cannot open say why', { timeout: 60_000 }, async () => {
    const dir = scratch();
    mkdirSync(join(dir, 'apps/realtime/src'), { recursive: true });
    symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'));
    writeFileSync(join(dir, 'apps/realtime/src/index.ts'), 'console.error("no room here");\nprocess.exit(1);\n');
    let closed = false;
    const r = await openRooms({ root: dir, port: await free(), web: 'http://localhost:1', onClose: () => (closed = true) });
    expect(r.state).toBe('failed');
    expect(r.said.join('\n')).toContain('no room here');
    expect(closed).toBe(false); // never open, so never "closed": said once, by the start
  });

  it('are opened by the start after its early answers, and closed before the site', () => {
    const s = readFileSync(join(root, 'infra/start.mjs'), 'utf8');
    expect(s.split('\n').slice(0, 2).join(' ')).toContain('ws://localhost:2567');
    const opened = s.indexOf('roomsAddress(root)');
    expect(s).toContain('process.env.APP_URL ? null : roomsAddress(root)');
    expect(opened).toBeGreaterThan(s.indexOf("args.includes('--make-way')) process.exit(3)"));
    expect(opened).toBeGreaterThan(s.indexOf('if (ready) {'));
    expect(s.indexOf('(await roomsOpen)?.stop()')).toBeGreaterThan(0);
    expect(s.indexOf('(await roomsOpen)?.stop()')).toBeLessThan(s.indexOf('for (const s of open) s?.close()'));
    expect(s).toMatch(/Rooms {11}\$\{rooms\.url\}/);
    expect(s).toContain("['SIGINT', 'SIGTERM', 'SIGHUP']");
  });

  it('are not opened by a start that only makes way', { timeout: 60_000 }, async () => {
    const rooms = await free();
    const r = spawnSync(process.execPath, [join(root, 'infra/start.mjs'), '--make-way'], {
      cwd: root,
      encoding: 'utf8',
      env: {
        ...process.env,
        PORT: String(await free()),
        FORENOD_DATA: scratch(),
        NEXT_PUBLIC_REALTIME_URL: `ws://localhost:${rooms}`,
        APP_URL: '',
        HOST: '',
      },
    });
    expect(r.status, r.stdout + r.stderr).toBe(3);
    expect(await whoIsAt(rooms)).toBe(null);
  });
});

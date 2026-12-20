import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cohorts, createCtx, readEnv } from '@forenod/api';
import { keyPair } from '@forenod/record';

const root = resolve(import.meta.dirname, '../..');
const scratch = () => mkdtempSync(join(tmpdir(), 'forenod-ops-'));
const run = (file: string, data: string, ...args: string[]) => {
  const r = spawnSync(process.execPath, [join(root, 'infra', file), ...args], {
    cwd: root,
    encoding: 'utf8',
    env: {
      ...process.env,
      FORENOD_DATA: data,
      PORT: '4799',
      DATABASE_URL: '',
      RESEND_API_KEY: '',
      APP_URL: '',
    },
  });
  return { code: r.status, out: r.stdout + r.stderr };
};

describe('a sealed poll', () => {
  it('fits in a post, is sealed once, and opens to a line anybody can check', () => {
    const data = scratch();
    const list = run('poll.ts', data);
    expect(list.out).toContain('storm.table');
    expect(list.out).not.toContain('cabin.hard');
    const a = run('poll.ts', data, 'storm.table');
    const hash = /sealed: ([0-9a-f]{64})/.exec(a.out)![1]!;
    const kept = JSON.parse(readFileSync(join(data, 'polls/storm.table.json'), 'utf8'));
    expect(a.out).not.toContain(kept.line);
    expect(createHash('sha256').update(kept.line).digest('hex')).toBe(hash);
    expect(run('poll.ts', data, 'storm.table').out).toContain(hash);
    expect(a.out.slice(a.out.indexOf('\n') + 1, a.out.indexOf(hash) + 64).length).toBeLessThanOrEqual(280);
    expect(run('poll.ts', data, 'open', 'storm.table', '41').code).toBe(1);
    const o = run('poll.ts', data, 'open', 'storm.table', '41', '59');
    expect(o.out).toContain(kept.line);
    expect(o.out).toContain('you said 41%');
  }, 30_000);
});
describe('letting people in from the command line', () => {
  it('asks before it writes to anybody, and keeps to the order of the list', async () => {
    const data = scratch();
    const env = { ...readEnv({ FORENOD_DATA: data, PORT: '4799' }) };
    let c = await createCtx({ env, key: keyPair() });
    for (const e of ['ada', 'bo', 'cy'])
      await c.db.run(
        (await import('@forenod/db')).sql`insert into waitlist (email) values (${`${e}@example.com`})`,
      );
    await c.db.close();
    expect(run('invite.ts', data).out).toContain('3 people waiting');
    const no = run('invite.ts', data, '2');
    expect(no.code).toBe(1);
    expect(no.out).toContain('Add --yes');
    expect(run('invite.ts', data, '2', '--yes').out).toContain(
      'Group 1: 2 codes, 2 letters. 1 person still waiting.',
    );
    expect(run('invite.ts', data, '--by-hand', '2').out).toMatch(/[A-Z]{4}-[A-Z]{4} {3}http/);
    c = await createCtx({ env, key: keyPair() });
    const { sql } = await import('@forenod/db');
    expect(
      (await c.db.all(sql`select recipient from outbox order by recipient`)).map((r) => r.recipient),
    ).toEqual(['ada@example.com', 'bo@example.com']);
    expect(await cohorts.groups(c)).toMatchObject([
      { cohort: 0, made: 2 },
      { cohort: 1, made: 2, sent: 2 },
    ]);
    await c.db.close();
  }, 90_000);
});

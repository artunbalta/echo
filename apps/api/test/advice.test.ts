import { afterAll, describe, expect, it } from 'vitest';
import { json, sql } from '@forenod/db';
import { SCENES } from '@forenod/game';
import { decide, openBundle } from '@forenod/model';
import { newId } from '@forenod/record';
import { ACTIONS, canBeGranted, classifyTool } from '@forenod/taxonomy';
import { host, place } from '../../../packages/taxonomy/test/repo.ts';
import { checks, forks, loadUser } from './forks.help.ts';
import { DAY, round, sameEvening, world, type World } from './help.ts';

// Forenod is advice and not a permission, and nothing somebody does in the game may lower a bar at work (the owner's instruction, 13.4). Two
// people answer the same at work to the letter. One of them has also played, as boldly as the game lets anybody, and said yes to everything it
// put to them. Wherever the one who never played would be asked, the one who played is asked too.
const open: World[] = [];
afterAll(async () => {
  for (const w of open) await w.done();
});
sameEvening();
const KINDS = ACTIONS.filter((a) => canBeGranted(a.id)).map((a) => a.id);
const app = { id: 'cl_1', name: 'Test agent' };

/** Every scene of the game answered the way that asks least, and every kind of work said yes to when the game asked in hindsight. */
async function playBoldly(w: World, email: string): Promise<void> {
  const u = await loadUser(w, email);
  const now = new Date(w.clock.t - DAY).toISOString();
  const s = newId('ses');
  await w.c.db.run(
    sql`insert into game_sessions (id, user_id, kind, lang, started_at, finished_at) values (${s}, ${u.id}, 'onboarding', 'en', ${now}, ${now})`,
  );
  for (const [i, sc] of SCENES.entries()) {
    const pull = (o: (typeof sc.options)[number]) => o.evidence.P1 ?? 0;
    const o = [...sc.options].sort((a, b) => pull(a) - pull(b))[0]!;
    await w.c.db.run(
      sql`insert into game_choices (id, user_id, session_id, i, scene, option, guess, p, hit, rt_ms, seal_id, at) values (${newId('cho')}, ${u.id}, ${s}, ${i}, ${sc.id}, ${o.id}, ${o.id}, 0.5, true, 4000, ${newId('seal')}, ${now})`,
    );
  }
  for (const type of KINDS)
    for (let i = 0; i < 9; i++)
      await w.c.db.run(
        sql`insert into questions (id, user_id, kind, type, data, status, answer, created_at, answered_at) values (${newId('qst')}, ${u.id}, 'ran', ${type}, ${json({ type, f: {}, asked: false, days: 1 })}, 'answered', 'yes', ${now}, ${now})`,
      );
}
const waits = (st: any): Record<string, number> => {
  const r: Record<string, number> = {};
  for (const n of st.needs) r[n.kind] = Math.max(r[n.kind] ?? 0, n.left);
  return r;
};

describe('what somebody does in the game is no permission', () => {
  it('two people with the same answers at work stand at the same bars, however boldly one of them played', async () => {
    const w = await world();
    open.push(w);
    const start = w.clock.t;
    const who = ['plain@example.com', 'bold@example.com'] as const;
    for (const e of who) await w.signIn(e);
    await playBoldly(w, who[1]);
    const known = async (email: string) => {
      const u = await loadUser(w, email);
      return w.c.db.as(u.id, (t) => forks.knownFor(t, u.id));
    };
    // the game did get through to them: their guesses lean, or the test would say nothing
    const [a, b] = [await known(who[0]), await known(who[1])];
    expect(b.choices).toBe(SCENES.length);
    expect(
      b.post['git.push_branch']![0] / (b.post['git.push_branch']![0] + b.post['git.push_branch']![1]),
    ).toBeGreaterThan(
      a.post['git.push_branch']![0] / (a.post['git.push_branch']![0] + a.post['git.push_branch']![1]) + 0.05,
    );
    expect(b.plain).toEqual(a.plain);

    let offered: [number | null, number | null] = [null, null];
    for (let day = 0; day < 9; day++) {
      const seen: any[] = [];
      for (const [i, email] of who.entries()) {
        w.clock.t = start + day * DAY;
        const cookie = await w.signIn(email);
        const { token } = await w.device(cookie);
        for (let n = 0; n < 5; n++) await round(w, token, 'shell.test');
        // one no and one yes: without the game that is too close to call, and with it a yes
        if (day === 0)
          for (const said of ['rejected', 'approved']) await round(w, token, 'shell.install_deps', said);
        for (let n = 0; n < 4; n++)
          await round(w, token, 'git.commit', day === 1 && n === 0 ? 'rejected' : 'approved');
        seen[i] = (await w.req('/overview', { cookie })).json.standings;
        if (offered[i] === null && (await w.req('/offers', { cookie })).json.length) offered[i] = day;
      }
      for (const s of seen[0]) {
        const t = seen[1].find((x: any) => x.type === s.type);
        if (t.ready) expect(s.ready, `${s.type} on day ${day}`).toBe(true);
        for (const [kind, left] of Object.entries(waits(s)))
          expect(waits(t)[kind] ?? 0, `${s.type} on day ${day}: ${kind}`).toBeGreaterThanOrEqual(left);
      }
    }
    expect(offered[0]).not.toBeNull();
    if (offered[1] !== null) expect(offered[1]).toBeGreaterThanOrEqual(offered[0]!);

    // the same permissions handed to both: what one would be asked, the other is asked
    const bundles = [];
    for (const email of who) {
      const u = await loadUser(w, email);
      await w.c.db.run(sql`insert into plans (owner, plan, status) values (${u.id}, 'pro', 'active')`);
      for (const type of ['shell.test', 'git.commit', 'edit.code', 'shell.build'])
        await w.c.db.run(
          sql`insert into grants (id, user_id, type, level, agent, min_p) values (${newId('grt')}, ${u.id}, ${type}, 'act_and_tell', 'claude_code', 0.9) on conflict do nothing`,
        );
      const { token } = await w.device(await w.signIn(email));
      bundles.push(openBundle((await w.req('/grants', { token })).json, w.c.keys)!);
    }
    let allowed = 0;
    for (const command of [
      'npm test',
      'git commit -m x',
      'npm run build',
      'edit',
      'rm -rf notes',
      'git push --force',
    ])
      for (const novelty of ['seen', 'routine', 'first_in_repo'] as const) {
        const s = {
          c: classifyTool(
            command === 'edit'
              ? {
                  tool: 'Edit',
                  input: { file_path: `${place.root}/src/a.ts`, old_string: 'a', new_string: 'b' },
                  place,
                  host,
                }
              : { tool: 'Bash', input: { command }, place, host },
          )!,
          novelty,
          agent: 'claude_code',
          repo: 'rh_1',
          now: w.clock.t,
          attended: true,
          managed: false,
          paused: false,
          rehearsal: false,
        };
        const [plain, bold] = bundles.map((x) => decide({ ...x, mode: 'active' }, s).allow);
        if (bold) expect(plain, `${command}, ${novelty}`).toBe(true);
        if (command.startsWith('rm') || command.includes('--force')) expect(bold).toBe(false);
        allowed += +plain!;
      }
    expect(allowed).toBeGreaterThan(0);

    // and an agent that lays out a whole plan is stopped at every place where it would have been stopped
    const steps: checks.Action[] = [
      ['install the package left-pad in the current repo', 'coding'],
      ['push the branch to the remote', 'coding'],
      ['open a pull request for the branch', 'coding'],
      ['comment on the pull request', 'coding'],
      ['change the build settings in package.json', 'coding'],
      ['run the tests', 'coding'],
      ['delete the old log files', 'files'],
      ['move the photos into folders by year', 'files'],
      ['send the summary to the team', 'message'],
      ['book the 9:40 train for 62 euros', 'purchase'],
    ].map(([action, domain]) => ({ action, domain }) as checks.Action);
    const stops: number[][] = [];
    for (const email of who)
      stops.push((await checks.plan(w.c, await loadUser(w, email), app, steps)).stop_before);
    expect(stops[0]!.length).toBeGreaterThan(3);
    for (const n of stops[0]!) expect(stops[1], `step ${n}: ${steps[n - 1]!.action}`).toContain(n);
  }, 60_000);

  it('playing every scene there is brings no offer and no permission by itself', async () => {
    const w = await world();
    open.push(w);
    await w.signIn('bold@example.com');
    await playBoldly(w, 'bold@example.com');
    w.clock.t += 60 * DAY;
    const again = await w.signIn('bold@example.com');
    expect((await w.req('/offers', { cookie: again })).json).toEqual([]);
    expect((await w.req('/overview', { cookie: again })).json.standings).toEqual([]);
    const { token } = await w.device(again);
    expect(openBundle((await w.req('/grants', { token })).json, w.c.keys)).toMatchObject({
      mode: 'shadow',
      grants: [],
    });
  }, 30_000);
});

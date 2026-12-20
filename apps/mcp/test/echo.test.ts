import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from '@forenod/db';
import { LAYOUT, TEST_NOW, lend, team, type Team } from '../../api/test/lend.help.ts';
import { sameEvening } from '../../api/test/help.ts';
import { data, house, type House } from './client.help.ts';

// A teammate's agent asks a lent echo, through the same door as any other app.
let h: House, t: Team;
beforeAll(async () => {
  h = await house();
  t = await team(h.w);
}, 30_000);
afterAll(() => h.done());
sameEvening();
const ask = async (c: any, x: object = {}) =>
  c.callTool({ name: 'forenod_decide', arguments: { ...TEST_NOW, ...x } });

describe('a lent echo, over MCP', () => {
  it('is named to the agents it was lent to, and to nobody else’s', async () => {
    const before = await h.client(t.ece.cookie);
    expect(before.c.getInstructions()).not.toMatch(/Echoes lent/);
    const no = await ask(before.c);
    expect(no.isError).toBe(true);
    expect(no.content[0].text).toMatch(
      /^No echo called “bora” is lent to the person you work for\. None is\./,
    );

    expect((await lend(h.w, t.bora, { people: [t.ece.u.id] })).status).toBe(200);
    const ece = await h.client(t.ece.cookie);
    expect(ece.c.getInstructions()).toMatch(/Echoes lent to this person by teammates: bora\./);
    // only the name it is asked by: not who they are, nor anything they wrote
    expect(ece.c.getInstructions()).not.toMatch(/Şen|acme\.test/);
    const can = await h.client(t.can.cookie);
    expect(can.c.getInstructions()).not.toMatch(/bora/);
    expect((await ask(can.c)).content[0].text).toMatch(/^No echo called “bora”/);
    // the tool says whom it can ask in general, also when nobody has lent anything: what is asked of somebody else is never answered by one's own
    const tool = (await can.c.listTools()).tools.find((x) => x.name === 'forenod_decide')!;
    expect(Object.keys((tool.inputSchema as any).properties)).toContain('as');
  });
  it('answers one, passes one on, and tells how it went', async () => {
    const { c, token } = await h.client(t.ece.cookie);
    const one = data(await ask(c));
    expect(one).toMatchObject({ as: 'bora', answer: 'take', take: 'Write the test first', settled: [] });
    const two = data(await ask(c, LAYOUT));
    expect(two).toMatchObject({ as: 'bora', answer: 'wait' });
    expect(two.take).toBeUndefined();

    // the same over plain HTTP
    const r = await fetch(`${h.base}/v1/decide`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(LAYOUT),
    });
    expect(await r.json()).toMatchObject({ as: 'bora', answer: 'wait' });
    const bad = await fetch(`${h.base}/v1/decide`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ ...LAYOUT, as: 'deniz' }),
    });
    expect(bad.status).toBe(404);
    expect((await bad.json()).error).toBe('no_echo');

    const q = (await h.w.c.db.one(
      sql`select id from questions where kind = 'lent' and data->>'title' = ${LAYOUT.title}`,
    ))!;
    await h.w.req(`/echo/asked/${q.id}`, { cookie: t.bora.cookie, body: { option: 'b' } });
    const later = data(await c.callTool({ name: 'forenod_ask_later', arguments: {} }));
    expect(later.settled).toEqual([{ as: 'bora', title: LAYOUT.title, they_chose: 'One long list' }]);
  });
  it('gives no way to report for them, and nothing about them', async () => {
    const { c } = await h.client(t.ece.cookie);
    const one = data(await ask(c, { title: 'Cover the discount with a test now?' }));
    const r = await c.callTool({
      name: 'forenod_report_outcome',
      arguments: { seal_id: one.seal_id, chose: 'Write the test first' },
    });
    expect(r.isError).toBe(true);
    expect(
      (await h.w.c.db.one(sql`select opened_at from seals where id = ${one.seal_id}`))!.opened_at,
    ).toBeNull();
    const me = await c.callTool({ name: 'forenod_profile', arguments: {} });
    expect(JSON.stringify(me)).not.toMatch(/test|bora/i);
  });
  it('is gone from the next question on when its owner ends it', async () => {
    const { c } = await h.client(t.ece.cookie);
    expect(data(await ask(c, { title: 'Cover the tax with a test now?' })).as).toBe('bora');
    await h.w.req('/echo', { cookie: t.bora.cookie, method: 'DELETE' });
    expect((await ask(c, { title: 'Cover the basket with a test now?' })).isError).toBe(true);
    // without “as” it is their own echo, as it always was
    expect(data(await ask(c, { as: undefined })).as).toBeUndefined();
  });
});

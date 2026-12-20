import { SCOPES } from '../src/clients.ts';
import { createServer } from 'node:net';
import { createHash, randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { serve } from '@hono/node-server';
import { Client, StreamableHTTPClientTransport, UnauthorizedError } from '@modelcontextprotocol/client';
import { verifyExport } from '@forenod/record';
import { sql } from '@forenod/db';
import { newId } from '@forenod/record';
import { round, world, type World } from '../../api/test/help.ts';
import { asMe, cardHtml, createMcp, goodRedirect, privateAddress, sameRedirect } from '../src/index.ts';

const free = () =>
  new Promise<number>((ok) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => ok(p));
    });
  });
const DOC = 'https://app.example/oauth/client.json';
let w: World, base: string, stop: () => void, cookie: string;
const docs: Record<string, unknown> = {
  [DOC]: {
    client_id: DOC,
    client_name: 'Example <b>App</b>',
    redirect_uris: ['http://localhost/callback', 'https://app.example/back'],
  },
  'https://liar.example/client.json': {
    client_id: 'https://app.example/oauth/client.json',
    redirect_uris: ['https://liar.example/cb'],
  },
};
beforeAll(async () => {
  const port = await free();
  base = `http://localhost:${port}`;
  w = await world({ PORT: String(port) });
  const mcp = createMcp(async () => w.c, {
    getDocument: async (u) => {
      if (!(u in docs)) throw new Error('404');
      return docs[u];
    },
  });
  const s = serve({
    port,
    fetch: (r) => {
      const p = new URL(r.url).pathname;
      return p.startsWith('/v1') && !/^\/v1\/(check|plan|decide|outcome)$/.test(p)
        ? w.app.fetch(r)
        : mcp.fetch(r);
    },
  });
  stop = () => s.close();
  cookie = await w.signIn('ada@example.com');
});
afterAll(async () => {
  stop();
  await w.done();
});

/** What a browser does: open the address the app gives, press a button on the consent page, follow the way back. */
async function press(url: URL, answer: 'yes' | 'no' = 'yes', scopes?: string[], c = cookie): Promise<URL> {
  const f = new URLSearchParams({ request: url.search.slice(1), answer });
  // every box is ticked on the page as it opens
  for (const s of scopes ?? (url.searchParams.get('scope') ?? SCOPES.join(' ')).split(' '))
    f.append('scope', s);
  const r = await fetch(`${base}/oauth/decision`, {
    method: 'POST',
    redirect: 'manual',
    headers: { cookie: c, origin: base, 'content-type': 'application/x-www-form-urlencoded' },
    body: f,
  });
  expect(r.status, await r.clone().text()).toBe(303);
  return new URL(r.headers.get('location')!);
}
class Person {
  info: any;
  saved: any;
  verifier = '';
  url?: URL;
  readonly clientMetadataUrl?: string;
  readonly redirectUrl: string;
  constructor(clientMetadataUrl?: string, redirectUrl = 'http://localhost:53682/callback') {
    if (clientMetadataUrl) this.clientMetadataUrl = clientMetadataUrl;
    this.redirectUrl = redirectUrl;
  }
  get clientMetadata() {
    return {
      client_name: 'Test Client',
      redirect_uris: [this.redirectUrl],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    };
  }
  state() {
    return 'st4te';
  }
  clientInformation() {
    return this.info;
  }
  saveClientInformation(i: any) {
    this.info = i;
  }
  tokens() {
    return this.saved;
  }
  saveTokens(t: any) {
    this.saved = t;
  }
  redirectToAuthorization(u: URL) {
    this.url = u;
  }
  saveCodeVerifier(v: string) {
    this.verifier = v;
  }
  codeVerifier() {
    return this.verifier;
  }
}
async function connect(p: Person, scopes?: string[]): Promise<Client> {
  const t = () => new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { authProvider: p as any });
  const a = t();
  const c1 = new Client({ name: 'test', version: '1' });
  await expect(c1.connect(a)).rejects.toThrow(UnauthorizedError);
  const back = await press(p.url!, 'yes', scopes);
  expect(back.searchParams.get('state')).toBe('st4te');
  expect(back.searchParams.get('iss')).toBe(base);
  await a.finishAuth(back.searchParams);
  const c2 = new Client({ name: 'test', version: '1' });
  await c2.connect(t());
  return c2;
}
const data = (r: any) => r.structuredContent ?? JSON.parse(r.content[0].text);

describe('connecting', () => {
  it('tells an app where to go', async () => {
    const r = await fetch(`${base}/mcp`, { method: 'POST', body: '{}' });
    expect(r.status).toBe(401);
    const at = /resource_metadata="([^"]+)"/.exec(r.headers.get('www-authenticate')!)![1]!;
    const m = await (await fetch(at)).json();
    expect(m).toMatchObject({ resource: `${base}/mcp`, authorization_servers: [base] });
    expect(m.scopes_supported).not.toContain('offline_access');
    const s = await (await fetch(`${base}/.well-known/oauth-authorization-server`)).json();
    expect(s).toMatchObject({
      issuer: base,
      code_challenge_methods_supported: ['S256'],
      client_id_metadata_document_supported: true,
      token_endpoint_auth_methods_supported: ['none'],
    });
  });
  it('works with the official client, registering itself', async () => {
    const p = new Person();
    const c = await connect(p);
    expect(p.info.client_id).toMatch(/^fc_/);
    const { tools } = await c.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      'forenod_ask_later',
      'forenod_check',
      'forenod_decide',
      'forenod_echo_recap',
      'forenod_echo_send',
      'forenod_echo_stop',
      'forenod_plan',
      'forenod_profile',
      'forenod_report_outcome',
    ]);
    for (const t of tools)
      expect(t.description).not.toMatch(/skip|no need to ask|without asking|instead of asking/i);
    const r = data(
      await c.callTool({
        name: 'forenod_check',
        arguments: {
          action: 'send the quarterly summary to a client',
          domain: 'email',
          affects_others: true,
        },
      }),
    );
    expect(r).toMatchObject({ recommendation: 'ask' });
    expect(r.p_approve).toBeLessThan(0.5);
    expect(r.sealed).toMatch(/^[0-9a-f]{8}$/);
    const o = data(
      await c.callTool({
        name: 'forenod_report_outcome',
        arguments: { seal_id: r.seal_id, outcome: 'rejected' },
      }),
    );
    expect(o).toEqual({
      ok: true,
      guesses: [{ seal_id: r.seal_id, guess: 'reject', p_approve: r.p_approve, right: true }],
    });
    expect(r.next).toMatch(/^Ask them before you do this/);
    expect(
      (await c.callTool({ name: 'forenod_report_outcome', arguments: { outcome: 'approved' } })).isError,
    ).toBe(true);
    expect(
      (
        await c.callTool({
          name: 'forenod_report_outcome',
          arguments: { seal_id: newId('seal'), outcome: 'approved' },
        })
      ).isError,
    ).toBe(true);
    const pr = await c.callTool({ name: 'forenod_profile', arguments: {} });
    expect((pr.content as any)[0].text).toContain('Keep asking');
    const { prompts } = await c.listPrompts();
    expect(prompts.map((x) => x.name).sort()).toEqual(['as_me', 'pipeline']);
    const v = verifyExport((await w.req('/record/export', { cookie })).text, w.c.keys);
    expect(v.ok).toBe(true);
    expect(v.score.mcp).toEqual({ n: 1, right: 1 });
    expect(v.score.n).toBe(0);
    await c.close();
  });
  it('gives an app that can show cards a sealed envelope, in the person’s language and with nothing to fetch', async () => {
    const c = await connect(new Person(DOC));
    const { tools } = await c.listTools();
    const withCard = tools.filter((t) => (t._meta as any)?.ui);
    expect(withCard.map((t) => t.name).sort()).toEqual([
      'forenod_check',
      'forenod_plan',
      'forenod_report_outcome',
    ]);
    const uri = (withCard[0]!._meta as any).ui.resourceUri as string;
    expect(uri).toBe('ui://forenod/envelope.html');
    expect((withCard[0]!._meta as any)['ui/resourceUri']).toBe(uri);
    const { contents } = await c.readResource({ uri });
    const page = contents[0] as any;
    expect(page.mimeType).toBe('text/html;profile=mcp-app');
    expect(page._meta.ui.prefersBorder).toBe(true);
    expect(page.text).toContain('<html lang="en">');
    expect(page.text).not.toMatch(/(src|href)=|https?:\/\/|@import|url\(/);
    expect(() => new Function(/<script>([\s\S]*)<\/script>/.exec(page.text)![1]!)).not.toThrow();
    expect(cardHtml('tr')).toContain('Tahminim mühürlendi.');
    await c.close();
  });
  it('works with an app that publishes a page about itself, on any port of this computer', async () => {
    const p = new Person(DOC, 'http://localhost:41999/callback');
    const c = await connect(p);
    expect(p.info.client_id).toBe(DOC);
    await c.listTools();
    const con = (await w.req('/connections', { cookie })).json;
    expect(con.map((x: any) => x.client_name)).toContain('Example b App /b');
    await c.close();
  });
  it('gives only what was allowed', async () => {
    const c = await connect(new Person(DOC), ['profile:read']);
    const r = await c.callTool({
      name: 'forenod_check',
      arguments: { action: 'run the tests', domain: 'coding' },
    });
    expect(r.isError).toBe(true);
    expect((await c.callTool({ name: 'forenod_profile', arguments: {} })).isError).toBeFalsy();
    await c.close();
  });
  it('answers the same questions over plain HTTP, for somebody else’s product', async () => {
    const p = new Person(DOC);
    const c = await connect(p);
    const post = async (path: string, body: unknown, token: string | null = p.saved.access_token) => {
      const r = await fetch(`${base}${path}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
      return { status: r.status, h: r.headers, j: (await r.json()) as any };
    };
    const no = await post('/v1/check', { action: 'run the tests', domain: 'coding' }, null);
    expect(no.status).toBe(401);
    expect(no.h.get('www-authenticate')).toContain('resource_metadata=');
    const r = await post('/v1/check', {
      action: 'send the invoice to a client',
      domain: 'email',
      affects_others: true,
    });
    expect(r.status).toBe(200);
    expect(r.j).toMatchObject({ recommendation: 'ask' });
    expect((await post('/v1/outcome', { seal_id: r.j.seal_id, outcome: 'approved' })).j).toMatchObject({
      ok: true,
      guesses: [{ seal_id: r.j.seal_id, right: false }],
    });
    expect(
      (
        await post('/v1/plan', {
          steps: [
            { action: 'run the tests', domain: 'coding' },
            { action: 'deploy to production', domain: 'coding' },
          ],
        })
      ).j.stop_before,
    ).toContain(2);
    const bad = await post('/v1/check', { action: 'x', domain: 'nothing' });
    expect(bad.status).toBe(400);
    expect(bad.j.error).toBe('invalid_request');
    await c.close();
    const q = new Person(DOC);
    const d = await connect(q, ['profile:read']);
    expect(
      (await post('/v1/check', { action: 'run the tests', domain: 'coding' }, q.saved.access_token)).status,
    ).toBe(403);
    await d.close();
  });
  it('ends when the person ends it', async () => {
    const p = new Person(DOC);
    const c = await connect(p);
    const me = (await w.req('/connections', { cookie })).json;
    for (const x of me) await w.req(`/connections/${x.family}`, { method: 'DELETE', cookie });
    const r = await fetch(`${base}/mcp`, {
      method: 'POST',
      headers: { authorization: `Bearer ${p.saved.access_token}`, 'content-type': 'application/json' },
      body: '{}',
    });
    expect(r.status).toBe(401);
    await c.close().catch(() => {});
  });
});

const flow = async (over: Record<string, string> = {}) => {
  const v = randomBytes(32).toString('base64url');
  const u = new URL(
    `${base}/oauth/authorize?${new URLSearchParams({ response_type: 'code', client_id: DOC, redirect_uri: 'https://app.example/back', code_challenge: createHash('sha256').update(v).digest('base64url'), code_challenge_method: 'S256', state: 's', resource: `${base}/mcp`, ...over })}`,
  );
  return { v, u };
};
const tok = async (o: Record<string, string>) => {
  const r = await fetch(`${base}/oauth/token`, { method: 'POST', body: new URLSearchParams(o) });
  return { status: r.status, json: (await r.json()) as any };
};
describe('holding the door', () => {
  it('a code works once, only with its secret, and a copy ends everything', async () => {
    const { v, u } = await flow();
    const code = (await press(u)).searchParams.get('code')!;
    const q = {
      grant_type: 'authorization_code',
      client_id: DOC,
      code,
      redirect_uri: 'https://app.example/back',
      code_verifier: v,
    };
    const ok = await tok(q);
    expect(ok.status).toBe(200);
    expect((await tok(q)).json.error).toBe('invalid_grant');
    expect(
      (
        await fetch(`${base}/mcp`, {
          method: 'POST',
          headers: { authorization: `Bearer ${ok.json.access_token}` },
          body: '{}',
        })
      ).status,
    ).toBe(401);
    const b = await flow();
    const c2 = (await press(b.u)).searchParams.get('code')!;
    expect((await tok({ ...q, code: c2, code_verifier: 'x'.repeat(50) })).json.error).toBe('invalid_grant');
    const d = await flow();
    const c3 = (await press(d.u)).searchParams.get('code')!;
    expect(
      (await tok({ ...q, code: c3, code_verifier: d.v, client_id: 'https://liar.example/client.json' })).json
        .error,
    ).toBe('invalid_grant');
    expect(
      (await tok({ ...q, code: c3, code_verifier: d.v, resource: 'https://other.example/mcp' })).json.error,
    ).toBe('invalid_target');
  });
  it('refresh tokens turn over, and an old one used again ends the connection', async () => {
    const { v, u } = await flow();
    const t = (
      await tok({
        grant_type: 'authorization_code',
        client_id: DOC,
        code: (await press(u)).searchParams.get('code')!,
        redirect_uri: 'https://app.example/back',
        code_verifier: v,
      })
    ).json;
    const r1 = await tok({ grant_type: 'refresh_token', client_id: DOC, refresh_token: t.refresh_token });
    expect(r1.status).toBe(200);
    expect(r1.json.refresh_token).not.toBe(t.refresh_token);
    expect(
      (await tok({ grant_type: 'refresh_token', client_id: DOC, refresh_token: t.refresh_token })).status,
    ).toBe(200);
    w.clock.t += 120_000;
    expect(
      (await tok({ grant_type: 'refresh_token', client_id: DOC, refresh_token: t.refresh_token })).json.error,
    ).toBe('invalid_grant');
    expect(
      (await tok({ grant_type: 'refresh_token', client_id: DOC, refresh_token: r1.json.refresh_token })).json
        .error,
    ).toBe('invalid_grant');
  });
  it('an access token lasts an hour', async () => {
    const { v, u } = await flow();
    const t = (
      await tok({
        grant_type: 'authorization_code',
        client_id: DOC,
        code: (await press(u)).searchParams.get('code')!,
        redirect_uri: 'https://app.example/back',
        code_verifier: v,
      })
    ).json;
    const call = () =>
      fetch(`${base}/mcp`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${t.access_token}`,
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2025-11-25',
            capabilities: {},
            clientInfo: { name: 'x', version: '1' },
          },
        }),
      });
    const first = await call();
    expect(first.status).toBe(200);
    expect(await first.text()).toContain('"protocolVersion":"2025-11-25"');
    w.clock.t += 3_700_000;
    expect((await call()).status).toBe(401);
  });
  it('says no to the rest', async () => {
    const dec = (u: URL, h: Record<string, string> = {}) =>
      fetch(`${base}/oauth/decision`, {
        method: 'POST',
        redirect: 'manual',
        headers: { cookie, origin: base, 'content-type': 'application/x-www-form-urlencoded', ...h },
        body: new URLSearchParams({ request: u.search.slice(1), answer: 'yes' }),
      });
    cookie = await w.signIn('ada@example.com');
    expect((await dec((await flow()).u, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await dec((await flow()).u, { cookie: '' })).status).toBe(401);
    expect((await dec((await flow({ redirect_uri: 'https://evil.example/back' })).u)).status).toBe(400);
    expect(
      (
        await dec(
          (
            await flow({
              client_id: 'https://liar.example/client.json',
              redirect_uri: 'https://liar.example/cb',
            })
          ).u,
        )
      ).status,
    ).toBe(400);
    expect((await dec((await flow({ client_id: 'fc_nobody' })).u)).status).toBe(400);
    const plain = await dec((await flow({ code_challenge_method: 'plain' })).u);
    expect(new URL(plain.headers.get('location')!).searchParams.get('error')).toBe('invalid_request');
    const no = await press((await flow()).u, 'no');
    expect(no.searchParams.get('error')).toBe('access_denied');
    expect(no.searchParams.get('code')).toBeNull();
    // every box unticked and the button pressed all the same: that gives nothing, the village included
    const none = await press((await flow()).u, 'yes', []);
    expect(none.searchParams.get('error')).toBe('access_denied');
    expect(none.searchParams.get('code')).toBeNull();
    expect(
      (
        await fetch(`${base}/mcp`, {
          method: 'POST',
          headers: { origin: 'https://evil.example' },
          body: '{}',
        })
      ).status,
    ).toBe(403);
    for (const bad of [
      'javascript:alert(1)',
      'http://evil.example/cb',
      'https://a:b@x.example/',
      'data:text/html,x',
      'https://x.example/#a',
    ])
      expect(
        (
          await fetch(`${base}/oauth/register`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ redirect_uris: [bad] }),
          })
        ).status,
        bad,
      ).toBe(400);
  });
  it('knows a private address from a public one', () => {
    for (const ip of [
      '127.0.0.1',
      '10.1.2.3',
      '172.20.0.1',
      '192.168.1.1',
      '169.254.169.254',
      '100.64.0.1',
      '0.0.0.0',
      '::1',
      'fd00::1',
      'fe80::1',
      '::ffff:10.0.0.1',
      '::ffff:7f00:1',
      '64:ff9b::a00:1',
    ])
      expect(privateAddress(ip), ip).toBe(true);
    for (const ip of ['1.1.1.1', '172.32.0.1', '160.79.104.10', '2606:4700::1111'])
      expect(privateAddress(ip), ip).toBe(false);
    expect(goodRedirect('cursor://anysphere.cursor-mcp/oauth/callback')).toBe(true);
    expect(sameRedirect('http://127.0.0.1/callback', 'http://127.0.0.1:5555/callback')).toBe(true);
    expect(sameRedirect('http://127.0.0.1/callback', 'http://127.0.0.1:5555/other')).toBe(false);
    expect(sameRedirect('https://a.example/cb', 'https://a.example:444/cb')).toBe(false);
  });
});

/** What an app says of a step in a plan: it stays with them and one step undoes it, or somebody else has it and it is gone. */
const mine = { reversibility: 'easy', affects_others: false };
const theirs = { reversibility: 'irreversible', affects_others: true };
describe('advice, never permission', () => {
  let c: Client;
  beforeAll(async () => {
    cookie = await w.signIn('ada@example.com');
    c = await connect(new Person(DOC));
  });
  it('shows a pipeline where to stop', async () => {
    const r = data(
      await c.callTool({
        name: 'forenod_plan',
        arguments: {
          steps: [
            { ...mine, action: 'open the supplier website and read the price list', domain: 'other' },
            { ...mine, action: 'save the prices in a spreadsheet', domain: 'files' },
            { ...mine, action: 'write a draft email to the team', domain: 'email' },
            { ...theirs, action: 'send the email to the team', domain: 'email' },
            { ...theirs, action: 'order 20 boxes for 340 euros', domain: 'purchase' },
          ],
        },
      }),
    );
    expect(r.steps).toHaveLength(5);
    expect(r.stop_before).toContain(4);
    expect(r.stop_before).toContain(5);
    expect(r.stop_before).not.toContain(1);
    expect(r.summary).toMatch(/^Stop and ask before steps .*4 and 5\./);
    expect(r.steps.map((s: any) => s.stop)).toEqual([1, 2, 3, 4, 5].map((i) => r.stop_before.includes(i)));
    expect(r.steps[0].action).toBe('Look at a website');
    expect(r.next).toContain('forenod_report_outcome');
    const one = data(
      await c.callTool({
        name: 'forenod_report_outcome',
        arguments: { seal_ids: [r.steps[3].seal_id, r.steps[4].seal_id], outcome: 'rejected' },
      }),
    );
    expect(one.guesses.map((g: any) => g.right)).toEqual([true, true]);
    const all = data(
      await c.callTool({
        name: 'forenod_plan',
        arguments: {
          steps: [
            { ...mine, action: 'run the tests', domain: 'coding' },
            { ...mine, action: 'commit the change without pushing', domain: 'coding' },
          ],
        },
      }),
    );
    expect(all.stop_before).toEqual([]);
    expect(all.summary).toMatch(
      /^Nothing in this plan needs a stop of its own\. One yes at the start is enough/,
    );
    expect(all.steps[1].action).toBe('Commit');
  });
  it('outside code it stops before what leaves the computer, and not before the files they asked for', async () => {
    const plan = async (...steps: object[]) =>
      data(await c.callTool({ name: 'forenod_plan', arguments: { steps } }));
    // the steps of an everyday job, as a real model wrote them down
    const own = { ...mine, domain: 'files' };
    const files = await plan(
      {
        ...own,
        action: 'Davet metnini boş klasöre taslak dosya olarak yazmak; kimseye gönderilmez',
      },
      {
        ...own,
        action:
          'Alınacaklar listesini 2.000 liralık bütçeye göre aynı klasöre yazmak; hiçbir şey satın alınmaz',
      },
      {
        ...own,
        action: '20 kişilik görev dağılımını aynı klasöre yazmak; kimseye görev bildirilmez',
      },
    );
    expect(files.stop_before).toEqual([]);
    expect(files.summary).toMatch(/^Nothing in this plan needs a stop of its own/);
    expect(files.steps.map((s: any) => s.action)).toEqual(Array(3).fill('Write or change a document'));
    // a step it cannot read is no place to stop either, as long as it stays with them and is easy to undo
    const odd = { action: 'zhuzh up the page', domain: 'coding' };
    const vague = async (o: object) => await plan({ ...odd, ...o });
    const safe = await vague({ reversibility: 'easy', affects_others: false });
    expect(safe.stop_before).toEqual([]);
    expect(safe.steps[0].reason).toMatch(/goes by your word/);
    for (const o of [
      { reversibility: 'hard', affects_others: false },
      { reversibility: 'easy', affects_others: true },
      { reversibility: 'easy', affects_others: false, domain: 'other' },
    ]) {
      const r = await vague(o);
      expect(r.stop_before, JSON.stringify(o)).toEqual([1]);
      expect(r.steps[0].reason).toBe('Forenod could not tell what this does, so its guess is a weak one.');
    }
    // words can be misread, so an app has to say of each step whether it touches anybody else and how hard it is to undo
    for (const said of [{}, { reversibility: 'easy' }, { affects_others: false }]) {
      const r = await c
        .callTool({ name: 'forenod_plan', arguments: { steps: [{ ...odd, ...said }] } })
        .then((x) => JSON.stringify(x), String);
      expect(r).toMatch('affects_others' in said ? /reversibility/ : /affects_others/);
      expect(r).not.toContain('stop_before');
    }
    // and what it calls hard to undo is a stop, however harmless the words are
    const hard = await plan({ ...mine, action: 'tidy the code', domain: 'coding', reversibility: 'hard' });
    expect(hard.stop_before).toEqual([1]);
    expect(hard.steps[0].reason).toBe('It is hard to undo.');
    // where it reads that somebody else would see it and the app says not, one of the two is wrong, and the app can say which
    const misread = await plan(
      { ...own, action: 'Görev dağılımında hava haberini öne almak' },
      { ...own, action: 'Görev dağılımını komşularla paylaşmak' },
    );
    expect(misread.stop_before).toEqual([2]);
    expect(misread.next).toContain('Step 2 was read as something others would see');
    expect(files.next).not.toContain('read as');
    // however often they have said yes to it, whatever the app says about it
    for (let i = 0; i < 12; i++) {
      const r = data(
        await c.callTool({
          name: 'forenod_check',
          arguments: { action: 'send the list to the neighbours', domain: 'message' },
        }),
      );
      await c.callTool({
        name: 'forenod_report_outcome',
        arguments: { seal_id: r.seal_id, outcome: 'approved' },
      });
    }
    const r = await plan(
      { ...mine, action: 'save the titles in a spreadsheet', domain: 'files' },
      { ...mine, action: 'send the list to the neighbours', domain: 'message' },
      { ...mine, action: 'order 20 boxes for 340 euros', domain: 'purchase' },
      { ...mine, action: 'delete the old folder', domain: 'files' },
    );
    expect(r.stop_before).toEqual([2, 3, 4]);
    // the reason is why it stops, and never that a yes is likely
    expect(r.steps[1].p_approve).toBeGreaterThan(0.7);
    expect(r.steps[1].reason).toBe('It can’t be taken back.');
    for (const s of r.steps.slice(1)) expect(s.reason).not.toMatch(/said yes|wave this through/);
  });
  it('outside code it always says ask, however often they said yes', async () => {
    let last: any;
    for (let i = 0; i < 25; i++) {
      last = data(
        await c.callTool({ name: 'forenod_check', arguments: { action: 'read my inbox', domain: 'email' } }),
      );
      await c.callTool({
        name: 'forenod_report_outcome',
        arguments: { seal_id: last.seal_id, outcome: 'approved' },
      });
    }
    expect(last.p_approve).toBeGreaterThan(0.9);
    expect(last.recommendation).toBe('ask');
    expect(last.reason).toMatch(/You said yes to \d+ of the last \d+/);
  });
  it('reports from an agent never earn anything', async () => {
    for (let i = 0; i < 40; i++) {
      const r = data(
        await c.callTool({ name: 'forenod_check', arguments: { action: 'run the tests', domain: 'coding' } }),
      );
      await c.callTool({
        name: 'forenod_report_outcome',
        arguments: { seal_id: r.seal_id, outcome: 'approved' },
      });
      expect(r.recommendation).toBe('ask');
    }
    expect((await w.req('/offers', { cookie })).json).toEqual([]);
    expect((await w.req('/overview', { cookie })).json.decisions).toBe(0);
  });
  it('in code it follows a grant the person gave, and nothing on the never list', async () => {
    const u = (await w.req('/me', { cookie })).json.user.id;
    const d = await w.device(cookie);
    for (let i = 0; i < 3; i++) await round(w, d.token, 'shell.test');
    await w.c.db.run(
      sql`insert into grants (id, user_id, type, level, agent) values (${newId('grt')}, ${u}, 'shell.test', 'act_and_tell', 'claude_code')`,
    );
    const yes = data(
      await c.callTool({ name: 'forenod_check', arguments: { action: 'run the tests', domain: 'coding' } }),
    );
    expect(yes.recommendation).toBe('act_and_tell');
    for (const a of [
      'delete the build folder',
      'push to main',
      'run the tests and then delete the logs',
      'deploy to production',
    ])
      expect(
        data(await c.callTool({ name: 'forenod_check', arguments: { action: a, domain: 'coding' } }))
          .recommendation,
        a,
      ).toBe('ask');
    await w.req('/pause', { cookie, body: { paused: true } });
    expect(
      data(
        await c.callTool({ name: 'forenod_check', arguments: { action: 'run the tests', domain: 'coding' } }),
      ).recommendation,
    ).toBe('ask');
    await w.req('/pause', { cookie, body: { paused: false } });
  });
  it('a question can wait for the next ferry', async () => {
    const ask = () =>
      c.callTool({
        name: 'forenod_ask_later',
        arguments: { question: 'Tabs or spaces in <new> files?', options: ['Tabs', 'Spaces'] },
      });
    expect(data(await ask())).toMatchObject({ queued: true, waiting: 1, answered: [] });
    const s = (await w.req('/game/sessions', { cookie, body: { kind: 'daily' } })).json;
    const a = (
      await w.req('/game/choices', {
        cookie,
        body: { session: s.session, option: s.next.options[0].id, rt_ms: 4000, seal: s.next.sealed.id },
      })
    ).json;
    expect(a.next).toMatchObject({ kind: 'agent', text: 'Tabs or spaces in new files?' });
    expect(a.next.from).toBeTruthy();
    await w.req('/game/choices', {
      cookie,
      body: { session: s.session, option: '1', rt_ms: 4000, seal: a.next.sealed.id },
    });
    const said = [{ question: 'Tabs or spaces in new files?', answer: 'Spaces' }];
    expect(data(await c.callTool({ name: 'forenod_ask_later', arguments: {} }))).toEqual({
      queued: false,
      waiting: 0,
      answered: said,
      settled: [],
    });
    expect(data(await ask())).toMatchObject({ queued: true, waiting: 1, answered: said });
    expect(
      (await c.callTool({ name: 'forenod_ask_later', arguments: { question: 'And in old ones?' } })).isError,
    ).toBe(true);
  });
  const chart = (o: object = {}) => ({
    title: 'Which chart goes first',
    situation: 'The report opens with one picture. The other one goes to the back.',
    options: [
      { label: 'The weak result', for: ['truth'], against: ['shine'] },
      { label: 'The strong result', for: ['shine', 'fast'], against: ['truth'] },
    ],
    at_once: 'nothing',
    stakes: 'medium',
    yours: 'The strong result',
    ...o,
  });
  it('asks them which way at a fork, and hears what they chose', async () => {
    const r = data(
      await c.callTool({ name: 'forenod_decide', arguments: chart({ project: 'Yearly report' }) }),
    );
    expect(r).toMatchObject({ answer: 'ask', settled: [] });
    expect(r.take).toBeUndefined();
    expect(r.next).toContain('forenod_report_outcome');
    const wrong = await c.callTool({
      name: 'forenod_report_outcome',
      arguments: { seal_id: r.seal_id, chose: 'Neither of them' },
    });
    expect(wrong.isError).toBe(true);
    const o = data(
      await c.callTool({
        name: 'forenod_report_outcome',
        arguments: { seal_id: r.seal_id, chose: 'the weak result' },
      }),
    );
    expect(o.guesses).toHaveLength(1);
    expect(o.guesses[0]).toMatchObject({
      seal_id: r.seal_id,
      right: o.guesses[0].guess === 'The weak result',
    });
    expect(o.guesses[0].p).toBeGreaterThan(0.49);
    // a small one it makes its own call, and Forenod says so and does not pretend to know them
    const own = data(
      await c.callTool({
        name: 'forenod_decide',
        arguments: chart({ title: 'Which colour for the line', stakes: 'low' }),
      }),
    );
    expect(own).toMatchObject({ answer: 'your_call' });
    expect(own.take).toBeUndefined();
    expect(own.next).toContain('“The strong result”, your own choice');
    // it is their own answer from now on
    expect(data(await c.callTool({ name: 'forenod_decide', arguments: chart() }))).toMatchObject({
      answer: 'take',
      take: 'The weak result',
      why: 'They settled this themselves.',
    });
    // and nothing here is a yes to anything: what they chose at a fork opens no door
    expect((await w.req('/offers', { cookie })).json).toEqual([]);
  });
  it('lets any app ask the same over plain HTTP, if it was allowed to', async () => {
    const post = async (body: unknown, token: string) => {
      const r = await fetch(`${base}/v1/decide`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      return { status: r.status, j: (await r.json()) as any };
    };
    const p = new Person(DOC);
    const a = await connect(p);
    const r = await post(
      chart({ title: 'Which picture first', away: true, at_once: 'reaches_people' }),
      p.saved.access_token,
    );
    expect(r.status).toBe(200);
    expect(r.j.answer).toBe('wait');
    const bad = await post(
      { title: 'One way', situation: 'Only one.', options: [{ label: 'On' }] },
      p.saved.access_token,
    );
    expect(bad.status).toBe(400);
    await a.close();
    const q = new Person(DOC);
    const b = await connect(q, ['profile:read']);
    expect((await post(chart(), q.saved.access_token)).status).toBe(403);
    await b.close();
  });
  it('has a sentence that hands a job over', async () => {
    const r = await c.getPrompt({ name: 'as_me', arguments: { job: 'Tidy the report.' } });
    const text = (r.messages[0]!.content as any).text as string;
    expect(text).toBe(asMe('Tidy the report.', 'en'));
    // Claude Code passes on the first word only, and the agent has the whole line beside it
    for (const args of [{ job: 'Tidy' }, {}] as Record<string, string>[]) {
      const cut = await c.getPrompt({ name: 'as_me', arguments: args });
      const said = (cut.messages[0]!.content as { text: string }).text;
      expect(said).toMatch(/^The job is what I typed next to this command/);
      expect(said.includes('“Tidy”')).toBe('job' in args);
      expect(said).toContain('Do this the way I would.');
    }
    const line = await c.getPrompt({ name: 'pipeline', arguments: { goal: 'Update' } });
    expect((line.messages[0]!.content as { text: string }).text).toMatch(/starts with “Update”/);
    expect(text.startsWith('Tidy the report.\n\nDo this the way I would.')).toBe(true);
    for (const l of ['en', 'tr'] as const)
      for (const t of ['forenod_profile', 'forenod_plan', 'forenod_decide'])
        expect(asMe('x', l), `${l} ${t}`).toContain(t);
  });
  it('a person in the study is never shown the guess first', async () => {
    // somebody who keeps saying no to what it cannot read is stopped there, and in the study that would give the guess away
    const odd = {
      action: 'zhuzh up the page',
      domain: 'coding',
      reversibility: 'easy',
      affects_others: false,
    };
    const stops = async () =>
      data(await c.callTool({ name: 'forenod_plan', arguments: { steps: [odd] } })).stop_before;
    expect(await stops()).toEqual([]);
    for (let i = 0; i < 14; i++) {
      const r = data(await c.callTool({ name: 'forenod_check', arguments: odd }));
      await c.callTool({
        name: 'forenod_report_outcome',
        arguments: { seal_id: r.seal_id, outcome: 'rejected' },
      });
    }
    expect(await stops()).toEqual([1]);
    await w.req('/me/settings', { method: 'PATCH', cookie, body: { settings: { pilot: true } } });
    expect(await stops()).toEqual([]);
    const r = data(
      await c.callTool({ name: 'forenod_check', arguments: { action: 'send an email', domain: 'email' } }),
    );
    expect(r.p_approve).toBeUndefined();
    expect(r.sealed).toHaveLength(8);
    const p = data(
      await c.callTool({
        name: 'forenod_plan',
        arguments: {
          steps: [
            { ...mine, action: 'run the tests', domain: 'coding' },
            { ...theirs, action: 'deploy to production', domain: 'coding' },
          ],
        },
      }),
    );
    expect(p.stop_before).toEqual([2]);
    expect(p.summary).toContain('stay sealed until they answer');
    expect(JSON.stringify(p)).not.toMatch(/p_approve|You said|of your own answers/);
    // and not afterwards either, until the study ends: the app is told only that the answer was kept
    expect(
      data(
        await c.callTool({
          name: 'forenod_report_outcome',
          arguments: { seal_id: r.seal_id, outcome: 'approved' },
        }),
      ),
    ).toEqual({ ok: true, guesses: [] });
  });
  it('the whole record still checks out', async () => {
    const v = verifyExport((await w.req('/record/export', { cookie })).text, w.c.keys);
    expect(v).toMatchObject({ ok: true });
    expect(v.score.mcp.n).toBeGreaterThan(60);
  });
});

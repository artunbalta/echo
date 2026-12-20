import { SCOPES } from '../src/clients.ts';
import { createServer } from 'node:net';
import { serve } from '@hono/node-server';
import { Client, StreamableHTTPClientTransport, UnauthorizedError } from '@modelcontextprotocol/client';
import { world, type World } from '../../api/test/help.ts';
import { createMcp } from '../src/index.ts';

const free = () =>
  new Promise<number>((ok) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => ok(p));
    });
  });
export interface House {
  w: World;
  base: string;
  /** an app connected for whoever this cookie belongs to, over the real door: registering itself, the consent page, a token */
  client(cookie: string, name?: string): Promise<{ c: Client; token: string }>;
  done(): Promise<void>;
}
/** The whole server on a port of this computer, and the official client to knock on it with. */
export async function house(): Promise<House> {
  const port = await free();
  const base = `http://localhost:${port}`;
  const w = await world({ PORT: String(port) });
  const mcp = createMcp(async () => w.c);
  const s = serve({
    port,
    fetch: (r) => {
      const p = new URL(r.url).pathname;
      return p.startsWith('/v1') && !/^\/v1\/(check|plan|decide|outcome)$/.test(p)
        ? w.app.fetch(r)
        : mcp.fetch(r);
    },
  });
  const client: House['client'] = async (cookie, name = 'Claude Code') => {
    let url: URL | undefined, info: any, saved: any;
    let verifier = '';
    const who = {
      redirectUrl: 'http://localhost:53682/callback',
      clientMetadata: {
        client_name: name,
        redirect_uris: ['http://localhost:53682/callback'],
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
      },
      state: () => 'st4te',
      clientInformation: () => info,
      saveClientInformation: (i: any) => void (info = i),
      tokens: () => saved,
      saveTokens: (t: any) => void (saved = t),
      redirectToAuthorization: (u: URL) => void (url = u),
      saveCodeVerifier: (v: string) => void (verifier = v),
      codeVerifier: () => verifier,
    };
    const door = () =>
      new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { authProvider: who as any });
    const first = door();
    await new Client({ name: 'test', version: '1' }).connect(first).then(
      () => Promise.reject(new Error('let in without asking')),
      (e) => {
        if (!(e instanceof UnauthorizedError)) throw e;
      },
    );
    const f = new URLSearchParams({ request: url!.search.slice(1), answer: 'yes' });
    // every box is ticked on the page as it opens
    for (const s of (url!.searchParams.get('scope') ?? SCOPES.join(' ')).split(' ')) f.append('scope', s);
    const r = await fetch(`${base}/oauth/decision`, {
      method: 'POST',
      redirect: 'manual',
      headers: { cookie, origin: base, 'content-type': 'application/x-www-form-urlencoded' },
      body: f,
    });
    await first.finishAuth(new URL(r.headers.get('location')!).searchParams);
    const c = new Client({ name: 'test', version: '1' });
    await c.connect(door());
    return { c, token: saved.access_token as string };
  };
  return {
    w,
    base,
    client,
    async done() {
      s.close();
      await w.done();
    },
  };
}
export const data = (r: any): any => r.structuredContent ?? JSON.parse(r.content[0].text);

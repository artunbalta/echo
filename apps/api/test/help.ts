import { afterEach, beforeEach, vi } from 'vitest';
import { fresh } from '../../../packages/db/test/fresh.ts';
import { keyPair, newId } from '@forenod/record';
import { createApi, createCtx, readEnv, type Ctx } from '../src/index.ts';

/** The game takes one of its best scenes at random. In a test it is the same evening every time. */
export function sameEvening(seed = 11): void {
  beforeEach(() => {
    let n = seed;
    vi.spyOn(Math, 'random').mockImplementation(() => (n = (n * 48271) % 2147483647) / 2147483647);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });
}
export const DAY = 86_400_000;
export interface World {
  c: Ctx;
  app: ReturnType<typeof createApi>;
  clock: { t: number };
  req(
    path: string,
    o?: {
      method?: string;
      body?: unknown;
      cookie?: string;
      token?: string;
      headers?: Record<string, string>;
    },
  ): Promise<{ status: number; json: any; text: string; cookie?: string; headers: Headers }>;
  signIn(email: string, cookie?: string): Promise<string>;
  device(cookie: string): Promise<{ token: string; refresh: string; id: string }>;
  done(): Promise<void>;
}
export async function world(
  env: Record<string, string> = {},
  start = '2027-01-04T10:00:00Z',
): Promise<World> {
  const clock = { t: Date.parse(start) };
  const c = await createCtx({
    env: { ...readEnv({ PORT: '4747', FORENOD_DATA: '/nowhere', ...env }) },
    db: await fresh(),
    key: keyPair(),
    now: () => clock.t,
  });
  c.env.data = `${process.env.TMPDIR ?? '/tmp'}/forenod-test-${process.pid}`;
  const app = createApi(async () => c);
  const req: World['req'] = async (path, o = {}) => {
    const r = await app.request(`${c.env.app}/v1${path}`, {
      method: o.method ?? (o.body === undefined ? 'GET' : 'POST'),
      headers: {
        ...(o.body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(o.cookie ? { cookie: o.cookie } : {}),
        ...(o.token ? { authorization: `Bearer ${o.token}` } : { origin: c.env.app }),
        ...o.headers,
      },
      ...(o.body === undefined ? {} : { body: typeof o.body === 'string' ? o.body : JSON.stringify(o.body) }),
    });
    const text = await r.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* not json */
    }
    const sc = r.headers.getSetCookie().find((x) => x.startsWith('forenod='));
    return { status: r.status, json, text, headers: r.headers, ...(sc ? { cookie: sc.split(';')[0]! } : {}) };
  };
  const signIn = async (email: string, cookie?: string): Promise<string> => {
    const a = await req('/auth/email', { body: { email }, cookie });
    const t = new URL(a.json.url).searchParams.get('t')!;
    const b = await req('/auth/email/open', { body: { token: t }, cookie });
    if (!b.cookie) throw new Error('no cookie: ' + b.text);
    return b.cookie;
  };
  const device = async (cookie: string) => {
    const a = (await req('/device/code', { body: { name: 'Test Mac', os: 'darwin', version: '0.1.0' } }))
      .json;
    await req('/device/answer', { body: { code: a.user_code, yes: true }, cookie });
    const t = (await req('/device/token', { body: { device_code: a.device_code } })).json;
    return { token: t.access_token as string, refresh: t.refresh_token as string, id: t.device_id as string };
  };
  return {
    c,
    app,
    clock,
    req,
    signIn,
    device,
    async done() {
      await c.idle();
      await c.db.close();
    },
  };
}
export const features = (type: string, o: Record<string, unknown> = {}) => ({
  action_type: type,
  reversibility: 'easy',
  blast_radius: 'repo',
  scope: 'repo',
  novelty: 'seen',
  session_min: 5,
  prompts_before: 1,
  prompt_streak: 0,
  tod: 'morning',
  weekday: 'mon',
  repo: 'rh_0123456789abcdef',
  size: 's',
  ...o,
});
export const ask = (
  type: string,
  o: {
    agent?: string;
    rehearsal?: boolean;
    types?: string[];
    f?: Record<string, unknown>;
    id?: string;
    shape?: string;
  } = {},
) => ({
  id: o.id ?? newId('evt'),
  agent: o.agent ?? 'claude_code',
  session: 'sh_00ff',
  ...(o.rehearsal ? { rehearsal: true } : {}),
  request: {
    type,
    types: o.types ?? [type],
    never: null,
    shape: o.shape ?? 'npm test',
    features: features(type, o.f),
  },
});
/** one whole round: the agent asks, the guess is locked, the person answers */
export async function round(
  w: World,
  token: string,
  type: string,
  outcome = 'approved',
  o: Parameters<typeof ask>[1] = {},
) {
  const a = ask(type, o);
  const p = await w.req('/predict', { token, body: a });
  w.clock.t += 2000;
  const d = await w.req('/events', {
    token,
    body: {
      events: [
        {
          id: newId('evt'),
          type: 'agent.outcome',
          agent: a.agent,
          session: 'sh_00ff',
          data: { request: a.id, outcome, rt_ms: 1800, by: 'event' },
        },
      ],
    },
  });
  w.clock.t += 240_000;
  return { a, p: p.json, d: d.json, status: p.status };
}

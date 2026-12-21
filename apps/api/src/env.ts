import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { connect, type Db } from '@forenod/db';
import { keyPair, shaHex, utf8ToBytes, randomBytes, bytesToHex, type KeyPair } from '@forenod/record';
import { PRICES, type PriceId } from './prices.ts';

export interface Env {
  app: string;
  api: string;
  mcp: string;
  local: boolean;
  data: string;
  databaseUrl?: string;
  emailFrom: string;
  /** live, or on this computer with FORENOD_SEND=1 */ resend?: string;
  github?: { id: string; secret: string };
  stripe: {
    key?: string;
    webhook: string;
    prices: Partial<Record<PriceId, string>>;
  };
  posthog?: { key: string; host: string };
  anthropic?: string;
  baselineModel: string;
  cron?: string;
  signing?: string;
  oldKeys: string[];
  github_transparency?: { repo: string; token: string };
  support: string;
  admins: string[];
  /** a new account needs a code from us (cohorts.ts); never on somebody's own computer */ inviteOnly: boolean;
  /** this computer's copy, reachable from the internet for a while (`npm run tunnel`): nothing that trusts the keyboard may answer a stranger */ open: boolean;
  /** in an emergency: nobody's program answers anything, whatever was handed over (docs/INCIDENTS.md) */ hold: boolean;
}
const url = (v: string | undefined, d: string): string => (v || d).replace(/\/+$/, '');
export function readEnv(e: Record<string, string | undefined> = process.env): Env {
  // A host that was not told its address must not take itself for somebody's own computer, where signing in is easy on purpose.
  const hosted = e.VERCEL_PROJECT_PRODUCTION_URL || e.VERCEL_URL;
  const app = url(e.APP_URL, hosted ? `https://${hosted}` : `http://localhost:${e.PORT || 4747}`);
  const host = new URL(app).hostname;
  const local = e.FORENOD_LOCAL ? e.FORENOD_LOCAL === '1' : host === 'localhost' || host === '127.0.0.1';
  return {
    app,
    api: url(e.API_URL, app),
    mcp: url(e.MCP_URL, `${app}/mcp`),
    local,
    data: e.FORENOD_DATA || join(process.cwd(), '.data'),
    databaseUrl: e.DATABASE_URL || undefined,
    // for now letters go from the village's domain: it receives mail and Resend knows it, forenod.com does neither yet
    emailFrom: e.EMAIL_FROM || 'Forenod <info@echovirtualworld.com>',
    // on somebody's own computer nothing is posted unless they say so: the village's keys may well be lying in the same folder
    resend: !local || e.FORENOD_SEND === '1' ? e.RESEND_API_KEY || undefined : undefined,
    github:
      e.GITHUB_CLIENT_ID && e.GITHUB_CLIENT_SECRET
        ? { id: e.GITHUB_CLIENT_ID, secret: e.GITHUB_CLIENT_SECRET }
        : undefined,
    stripe: {
      key: e.STRIPE_SECRET_KEY || undefined,
      webhook: e.STRIPE_WEBHOOK_SECRET || '',
      // STRIPE_PRICE_PRO_MONTH, STRIPE_PRICE_TEAM_10 and so on; without them the price is found by its name in Stripe
      prices: Object.fromEntries(
        Object.keys(PRICES).flatMap((k) => {
          const id = e[`STRIPE_PRICE_${k.toUpperCase()}`];
          return id ? [[k, id]] : [];
        }),
      ),
    },
    posthog: e.POSTHOG_KEY
      ? { key: e.POSTHOG_KEY, host: e.POSTHOG_HOST || 'https://eu.i.posthog.com' }
      : undefined,
    anthropic: e.LLM_BASELINE === 'on' ? e.ANTHROPIC_API_KEY || undefined : undefined,
    baselineModel: e.LLM_BASELINE_MODEL || 'claude-opus-5-5',
    cron: e.CRON_SECRET || undefined,
    signing: e.SIGNING_KEY || undefined,
    oldKeys: (e.OLD_PUBLIC_KEYS || '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
    github_transparency:
      e.TRANSPARENCY_REPO && e.TRANSPARENCY_TOKEN
        ? { repo: e.TRANSPARENCY_REPO, token: e.TRANSPARENCY_TOKEN }
        : undefined,
    support: e.SUPPORT_EMAIL || 'info@echovirtualworld.com',
    open: e.FORENOD_OPEN === '1',
    hold: e.FORENOD_HOLD === '1',
    inviteOnly: !local && e.FORENOD_INVITE_ONLY === '1',
    admins: (e.ADMIN_EMAILS || '')
      .split(',')
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean),
  };
}
export type Live = { kind: string; at: string } & Record<string, unknown>;
export interface Bus {
  send(user: string, m: Omit<Live, 'at'> & { kind: string }): void;
  on(user: string, f: (m: Live) => void): () => void;
  count(): number;
}
function bus(): Bus {
  const m = new Map<string, Set<(m: Live) => void>>();
  return {
    send(u, x) {
      const msg = { at: new Date().toISOString(), ...x } as Live;
      for (const f of m.get(u) ?? [])
        try {
          f(msg);
        } catch {
          /* one reader less */
        }
    },
    on(u, f) {
      const s = m.get(u) ?? new Set();
      m.set(u, s);
      s.add(f);
      return () => {
        s.delete(f);
        if (!s.size) m.delete(u);
      };
    },
    count: () => [...m.values()].reduce((a, s) => a + s.size, 0),
  };
}
export interface Ctx {
  env: Env;
  db: Db;
  key: KeyPair;
  keys: string[];
  secret: string;
  bus: Bus;
  /** this browser asked not to be followed (DNT or GPC), so nothing it does is counted */ quiet?: boolean;
  now(): number;
  fetch: typeof fetch;
  after(p: Promise<unknown>): void;
  idle(): Promise<void>;
}
export class Fail extends Error {
  readonly status: number;
  readonly code: string;
  readonly extra: Record<string, unknown>;
  constructor(status: number, code: string, message?: string, extra: Record<string, unknown> = {}) {
    super(message ?? code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

/** The server's own key signs grants and daily roots. Locally it is made once and kept beside the database; live it must be given. */
function keys(env: Env): KeyPair {
  if (env.signing) return keyPair(env.signing);
  if (!env.local)
    throw new Fail(
      503,
      'not_set_up',
      'Forenod isn’t set up here yet. SIGNING_KEY is missing: `npm run key`.',
    );
  const f = join(env.data, 'keys.json');
  if (existsSync(f)) return keyPair(JSON.parse(readFileSync(f, 'utf8')).signing);
  const k = keyPair();
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify({ signing: k.secret, public: k.public }), { mode: 0o600 });
  return k;
}
export async function createCtx(
  o: { env?: Env; db?: Db; key?: KeyPair; now?: () => number; fetch?: typeof fetch } = {},
): Promise<Ctx> {
  const env = o.env ?? readEnv();
  if (!o.db && !env.databaseUrl) {
    if (!env.local)
      throw new Fail(503, 'not_set_up', 'Forenod isn’t set up here yet. DATABASE_URL is missing.');
    mkdirSync(env.data, { recursive: true });
  }
  const db =
    o.db ?? (await connect(env.databaseUrl ? { url: env.databaseUrl } : { dir: join(env.data, 'pg') }));
  await db.migrate();
  const key = o.key ?? keys(env);
  const open = new Set<Promise<unknown>>();
  return {
    env,
    db,
    key,
    keys: [key.public, ...env.oldKeys],
    secret: shaHex(utf8ToBytes('forenod-cookie'), utf8ToBytes(key.secret)),
    bus: bus(),
    now: o.now ?? Date.now,
    fetch: o.fetch ?? fetch,
    after(p) {
      const q = p.catch((e) =>
        console.error('[forenod] background work failed:', e instanceof Error ? e.message : e),
      );
      open.add(q);
      void q.finally(() => open.delete(q));
    },
    async idle() {
      while (open.size) await Promise.all(open);
    },
  };
}
/** One server per process, however many bundles of the web app ask for it. */
const G = globalThis as unknown as { __forenod?: Promise<Ctx> };
export const ctx = (): Promise<Ctx> =>
  (G.__forenod ??= createCtx().catch((e) => {
    G.__forenod = undefined;
    throw e;
  }));
export const token = (prefix: string, bytes = 32): string => `${prefix}_${bytesToHex(randomBytes(bytes))}`;
export const digest = (t: string): string => shaHex(utf8ToBytes(t));
export const iso = (n: number): string => new Date(n).toISOString();

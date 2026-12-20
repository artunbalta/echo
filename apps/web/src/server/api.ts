import 'server-only';
import { cookies, headers } from 'next/headers';
import { createApi, ctx, readEnv } from '@forenod/api';
import { createMcp } from '@forenod/mcp';

const G = globalThis as unknown as {
  __forenodApi?: ReturnType<typeof createApi>;
  __forenodMcp?: ReturnType<typeof createMcp>;
};
export const api = () => (G.__forenodApi ??= createApi(ctx));
export const mcp = () => (G.__forenodMcp ??= createMcp(ctx));

export interface Got<T> {
  ok: boolean;
  status: number;
  data: T;
  error?: string;
}
/** The same API the command line talks to, asked from inside the server with the visitor's own cookies. */
export async function load<T = any>(path: string): Promise<Got<T>> {
  const [h, jar, env] = [await headers(), await cookies(), await site()];
  const r = await api().request(`${env.app}/v1${path}`, {
    headers: {
      cookie: jar.toString(),
      'accept-language': h.get('accept-language') ?? '',
      'x-forwarded-for': h.get('x-forwarded-for') ?? '',
      host: h.get('host') ?? '',
      ...(h.get('dnt') === '1' ? { dnt: '1' } : {}),
      ...(h.get('sec-gpc') === '1' ? { 'sec-gpc': '1' } : {}),
    },
  });
  const data = (await r.json().catch(() => null)) as T & { error?: string };
  return { ok: r.ok, status: r.status, data, ...(r.ok ? {} : { error: data?.error }) };
}
/** What this site is. It asks no database, so the pages that only tell something open even when there is none. */
export const site = async () => readEnv();

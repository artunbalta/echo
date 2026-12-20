import 'server-only';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { site } from './api';
import type { Where } from '@/components/Connect';

/** The two commands, for wherever this page is being served from. */
export async function where(): Promise<Where> {
  const env = await site();
  if (!env.local)
    return {
      install: 'npm i -g forenod',
      server: env.api === 'https://api.forenod.com' ? '' : env.app,
      mcp: env.mcp,
      local: false,
    };
  const built = [process.env.FORENOD_ROOT, resolve(process.cwd(), '../..'), process.cwd()]
    .filter(Boolean)
    .map((r) => join(r!, 'release/forenod-0.1.0.tgz'))
    .find((p) => existsSync(/* turbopackIgnore: true */ p));
  return {
    install: `npm i -g ${built?.replace(homedir(), '~') ?? '~/Desktop/ECHO/release/forenod-0.1.0.tgz'}`,
    server: env.app,
    mcp: env.mcp,
    local: true,
  };
}

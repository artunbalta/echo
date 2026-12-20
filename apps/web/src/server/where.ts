import 'server-only';
import { site } from './api';
import type { Where } from '@/components/Connect';

/** What anybody runs on their own computer: the published program and the public addresses. */
export const PUBLIC: Where = {
  install: 'npm i -g forenod',
  server: '',
  mcp: 'https://mcp.forenod.com/mcp',
};

/** The two commands. A page served from a laptop shows what everybody else will run, never the laptop's own paths and ports. */
export async function where(): Promise<Where> {
  const env = await site();
  if (env.local) return PUBLIC;
  return {
    install: PUBLIC.install,
    server: env.api === 'https://api.forenod.com' ? '' : env.app,
    mcp: env.mcp,
  };
}

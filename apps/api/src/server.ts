// The API on its own, for a host that keeps the website somewhere else. On one machine the website carries it: see apps/web.
import { serve } from '@hono/node-server';
import { createApi } from './app.ts';
import { ctx } from './env.ts';
import { startClock } from './jobs.ts';
const port = Number(process.env.API_PORT ?? 4748);
await ctx();
startClock(ctx);
serve({ fetch: createApi(ctx).fetch, port }, () => console.log(`Forenod API on http://localhost:${port}/v1`));

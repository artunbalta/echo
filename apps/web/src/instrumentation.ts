/** On one machine the website also keeps the clock: digests, weekly letters, the daily root. A host with a scheduler calls /v1/cron/tick instead. */
export async function register() {
  if (
    process.env.NEXT_RUNTIME !== 'nodejs' ||
    process.env.FORENOD_NO_CLOCK ||
    process.env.NEXT_PHASE === 'phase-production-build'
  )
    return;
  const { ctx, startClock } = await import('@forenod/api');
  startClock(ctx);
}

/** A page that broke is counted in our own table: which page and what kind of error, without its words. */
export async function onRequestError(e: unknown, _req: unknown, at: { routePath: string }) {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { ctx, fault, kindOf } = await import('@forenod/api');
  try {
    await fault(await ctx(), { side: 'page', place: at.routePath, kind: kindOf(e) });
  } catch {
    /* the database may be what broke */
  }
}

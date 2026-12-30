import { back, type Back } from '@/lib/desk/back';
import { feed } from '@/lib/desk/feed';

export const dynamic = 'force-dynamic';
let cached: { until: number; check: Promise<boolean> } | undefined;

// No writes, accounts, personal identifiers or paid provider calls. Exercise the
// storage read and counter paths, then render an in-memory four-hour event.
async function check(db: Back | null, now: number) {
  if (!db) return false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const ok = await Promise.race([
      Promise.all([
        db.count('desk-status', 'synthetic', new Date(Math.floor(now / 864e5) * 864e5).toISOString()),
        db.read('_status/desk-check.json'),
      ]).then(() => true),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), 4500);
      }),
    ]);
    if (!ok) return false;
    const item = {
      id: 'example',
      title: 'Example',
      at: new Date(now).toISOString(),
      long: 240,
      kind: 'events' as const,
      src: 'El ile' as const,
      links: [],
      text: '',
    };
    const calendar = feed({ name: '', items: [item] }, 'example', now);
    return (
      calendar.includes('BEGIN:VEVENT') && calendar.includes('DTEND:') && calendar.includes('SUMMARY:Example')
    );
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET() {
  const now = Date.now();
  if (!cached || now >= cached.until) {
    cached = {
      until: now + 30000,
      check: Promise.resolve()
        .then(() => check(back(), now))
        .catch(() => false),
    };
  }
  const ok = await cached.check;
  return Response.json(
    { ok },
    {
      status: ok ? 200 : 503,
      headers: {
        'Cache-Control': 'no-store',
        'X-Forenod-Weekly': 'weekly-pilot-1',
        ...(process.env.VERCEL_GIT_COMMIT_SHA
          ? { 'X-Forenod-Release': process.env.VERCEL_GIT_COMMIT_SHA }
          : {}),
      },
    },
  );
}

import { readFile } from 'node:fs/promises';
import { NextResponse } from 'next/server';
import type { Source } from '@/app/(village)/dashboard/outside';

/**
 * What the watched pages said, the same for everybody who asks (C156). Nobody's name, limits or plans come here: who it matters to is worked out on
 * their own desk. Until a source with its permission looked over is being watched, there is nothing in it.
 */
export async function GET() {
  const at = process.env.FORENOD_DISARI, all = at ? ((await readFile(at, 'utf8').then(JSON.parse, () => [])) as Source[]) : [];
  return NextResponse.json(all.filter((s) => s.policy.may.show === 'allowed'), { headers: { 'cache-control': 'public, max-age=300' } });
}

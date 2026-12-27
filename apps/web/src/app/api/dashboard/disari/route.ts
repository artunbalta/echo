import { readFile } from 'node:fs/promises';
import { after, NextResponse } from 'next/server';
import type { Source } from '@/app/(village)/dashboard/outside';
import { mode, net } from '@/lib/disari/depo';
import { under } from '@/lib/disari/izin';
import { lean, look, none, waiting } from '@/lib/disari/nobet';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * What the watched pages said, the same for everybody who asks (C156, C160). Nobody's name, limits or plans come here: who it matters to is worked out on
 * their own desk. What is due is looked at after the answer has gone out; `looking` says so, and the desk asks once more.
 */
export async function GET() {
  const m = mode(), say = (sources: Source[], looking = false) => NextResponse.json({ sources, looking }, { headers: { 'cache-control': looking ? 'no-store' : 'private, max-age=300' } });
  if (m.kind === 'kapali') return say([]);
  if (m.kind === 'ornek') return say(((await readFile(m.file, 'utf8').then(JSON.parse, () => [])) as Source[]).filter((s) => s.policy.may.show === 'allowed'));
  const kept = await m.store.read().catch((e) => { console.error('[disari] okunamadı', String((e as Error)?.message ?? e).slice(0, 160)); return undefined; }); if (kept === undefined) return say([]);
  const now = Date.now(), all = under((kept ?? none()).sources), looking = waiting(all, now).length > 0;
  if (looking) after(async () => { await look(m.store, net, Date.now).catch((e) => console.error('[disari]', String((e as Error)?.message ?? e).slice(0, 160))); });
  return say(lean(all, now), looking);
}

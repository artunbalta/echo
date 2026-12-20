import type { Metadata } from 'next';
import { here } from '@/server/lang';
import { Paper } from '@/components/Site';
import Open from '@/components/door/Open';
import p from '@/components/Paper.module.css';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false }, referrer: 'same-origin' };
export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const [{ lang }, q] = [await here(), await searchParams];
  return (
    <Paper>
      <div className={p.main} style={{ width: '100%' }}>
        <Open lang={lang} token={q.t ?? ''} />
      </div>
    </Paper>
  );
}

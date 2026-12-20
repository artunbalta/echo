import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ACTIONS, isNever } from '@forenod/taxonomy';
import { here } from '@/server/lang';
import { load } from '@/server/api';
import { me, Paper } from '@/components/Site';
import Guard from '@/components/app/Guard';
import p from '@/components/Paper.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('Ask me first', 'Önce bana sor') };
}
/** For agents that no longer ask: the same record, turned round. */
export default async function Page() {
  const [{ lang, t }, who] = [await here(), await me()];
  if (!who.user) redirect('/signin?next=/app/ask-first');
  const o = (await load('/overview')).data;
  const asked: Record<string, number> = {};
  for (const x of o.standings) asked[x.type] = (asked[x.type] ?? 0) + x.n;
  return (
    <Paper app>
      <div className={`${p.main} ${p.door}`} style={{ width: '100%' }}>
        <div className={p.stays}>
          <h1>{t('Ask me first.', 'Önce bana sor.')}</h1>
          <p className={p.lead}>
            {t(
              'In auto mode your agent decides for itself what to ask. Switch on what it should always bring to you.',
              'Otomatik modda neyi soracağına ajanın kendi karar veriyor. Sana hep getirmesi gerekenleri aç.',
            )}
          </p>
          <p className={p.note} style={{ marginTop: 20 }}>
            {t(
              'Forenod can make your agent stop and ask. It cannot make it skip a question your settings already force.',
              'Forenod ajanını durdurup sordurabilir. Ayarlarının zaten zorunlu kıldığı bir soruyu atlatamaz.',
            )}
          </p>
        </div>
        <Guard
          guard={o.guard}
          ran={o.ran}
          lang={lang}
          asked={asked}
          all={ACTIONS.filter((a) => a.id !== 'unknown').map((a) => ({ type: a.id, hard: isNever(a.id) }))}
        />
      </div>
    </Paper>
  );
}

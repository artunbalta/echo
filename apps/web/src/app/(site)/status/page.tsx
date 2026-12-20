import type { Metadata } from 'next';
import { here } from '@/server/lang';
import Link from 'next/link';
import { load } from '@/server/api';
import { Paper } from '@/components/Site';
import Alive from '@/components/check/Alive';
import p from '@/components/Paper.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('Status', 'Durum') };
}
export default async function Page() {
  const { lang, t } = await here();
  const admin = !!(await load('/admin/me')).data?.admin;
  return (
    <Paper on="/status">
      <div className={`${p.main} ${p.door}`} style={{ width: '100%' }}>
        <div>
          <h1>{t('Is it up?', 'Çalışıyor mu?')}</h1>
          <p className={p.lead}>
            {t(
              'If Forenod goes quiet, your agent doesn’t. It asks you, the way it did before. What you already allowed is kept on your computer and goes on working.',
              'Forenod susarsa ajanın susmaz. Eskisi gibi sana sorar. Zaten izin verdiklerin bilgisayarında durur ve çalışmaya devam eder.',
            )}
          </p>
        </div>
        <div>
          <Alive lang={lang} />
          {admin && (
            <p className={p.note} style={{ marginTop: 22 }}>
              <Link href="/app/health">{t('How it is going', 'Nasıl gidiyor')}</Link>
            </p>
          )}
        </div>
      </div>
    </Paper>
  );
}

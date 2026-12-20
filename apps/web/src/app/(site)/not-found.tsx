import type { Metadata } from 'next';
import Link from 'next/link';
import { OPEN_VILLAGE_PATH } from '@/lib/openVillage';
import { here } from '@/server/lang';
import { Arrow, Paper } from '@/components/Site';
import Door from '@/components/ink/Door';
import p from '@/components/Paper.module.css';
import s from '@/components/check/Check.module.css';

export const metadata: Metadata = { title: '404' };
export default async function NotFound() {
  const { t } = await here();
  return (
    <Paper>
      <div className={p.main}>
        <div className={s.nobody}>
          <Door open empty />
          <div>
            <h1>{t('Nobody here.', 'Burada kimse yok.')}</h1>
            <p className={p.lead}>
              {t(
                'The page you knocked on has moved, or never was.',
                'Çaldığın sayfa taşınmış ya da hiç olmamış.',
              )}
            </p>
            <div className={p.actions}>
              <Link className="btn" href="/">
                {t('Back to the start', 'Başa dön')} <Arrow />
              </Link>
              <Link className="link" href={OPEN_VILLAGE_PATH} prefetch={false}>
                {t('Enter the world', 'Dünyaya gir')}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </Paper>
  );
}

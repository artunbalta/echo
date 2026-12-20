import type { Metadata } from 'next';
import Link from 'next/link';
import { here } from '@/server/lang';
import { load, site } from '@/server/api';
import { Paper } from '@/components/Site';
import { count, longDay } from '@/lib/work';
import p from '@/components/Paper.module.css';
import s from '@/components/check/Check.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('Transparency log', 'Açık kayıt') };
}
export default async function Page() {
  const [{ lang, t }, env] = [await here(), await site()];
  const { keys, roots } = (
    await load<{ keys: string[]; roots: { date: string; root: string; size: number; published: boolean }[] }>(
      '/transparency/roots',
    )
  ).data;
  return (
    <Paper on="/transparency">
      <div className={`${p.main} ${p.door}`} style={{ width: '100%' }}>
        <div className={p.stays}>
          <h1>{t('One line a day.', 'Günde bir satır.')}</h1>
          <p className={p.lead}>
            {t(
              'Every night all records are folded into one number and it is published here. Change a single guess later and the number no longer fits.',
              'Her gece bütün kayıtlar tek bir sayıya katlanır ve burada yayımlanır. Sonradan tek bir tahmin bile değişse sayı artık tutmaz.',
            )}
          </p>
          <p className={p.note} style={{ marginTop: 22 }}>
            {t('The number says nothing about anybody. ', 'Sayı kimse hakkında bir şey söylemez. ')}
            <Link href="/verify">{t('Check a record against it', 'Bir kaydı onunla denetle')}</Link>
            {env.github_transparency ? (
              <>
                {t(', or ', ' ya da ')}
                <a href={`https://github.com/${env.github_transparency.repo}`}>
                  {t('see the copy on GitHub', 'GitHub’daki kopyaya bak')}
                </a>
              </>
            ) : null}
            .
          </p>
          <p className={p.note} style={{ marginTop: 22 }}>
            {t('Signed with this key:', 'Bu anahtarla imzalı:')}
            <br />
            {keys.map((k) => (
              <code key={k} style={{ overflowWrap: 'anywhere' }}>
                {k}
              </code>
            ))}
          </p>
        </div>
        <div className={p.rows}>
          {roots.map((r) => (
            <a key={r.date} href={`/v1/transparency/roots/${r.date}`}>
              <span className={s.root} style={{ width: '100%' }}>
                <span>{longDay(`${r.date}T12:00:00Z`, lang, 'UTC')}</span>
                <code>{r.root}</code>
                <span>
                  {t(
                    `${count(r.size, lang)} ${r.size === 1 ? 'record' : 'records'}`,
                    `${count(r.size, lang)} kayıt`,
                  )}
                  {env.github_transparency && !r.published
                    ? t(', not on GitHub yet', ', henüz GitHub’da değil')
                    : ''}
                </span>
              </span>
            </a>
          ))}
          {!roots.length && (
            <div>
              <span>{t('The first line is written tonight.', 'İlk satır bu gece yazılacak.')}</span>
            </div>
          )}
        </div>
      </div>
    </Paper>
  );
}

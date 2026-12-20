import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { billing, ctx } from '@forenod/api';
import { here } from '@/server/lang';
import { me, Paper } from '@/components/Site';
import { Pay } from '@/components/money/Manage';
import p from '@/components/Paper.module.css';
import s from '@/components/money/Money.module.css';

export const metadata: Metadata = { title: 'Practice payment', robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const [{ lang, t }, { id }, who, c] = [await here(), await params, await me(), await ctx()];
  if (!who.user) redirect(`/signin?next=/practice/checkout/${id}`);
  const x = billing.practice(c) && c.env.local ? await billing.practiceGet(c, id) : null;
  if (!x || x.metadata?.user !== who.user.id) notFound();
  const price = billing.priceInfo(x.metadata.price);
  const $ = (n: number) => `$${(n / 100).toFixed(2)}`;
  return (
    <Paper>
      <div className={`${p.main} ${p.door}`} style={{ width: '100%' }}>
        <div>
          <h1>{t('A practice till.', 'Bir prova kasası.')}</h1>
          <p className={p.lead}>
            {t(
              'Once there is a Stripe key, Stripe’s own page opens here. Until then nothing is charged and no card is asked for.',
              'Stripe anahtarı girilince burada Stripe’ın kendi sayfası açılır. O zamana kadar para çekilmez, kart istenmez.',
            )}
          </p>
        </div>
        <div className={s.slip}>
          <p className={p.says}>Forenod {price.name}</p>
          <dl>
            <dt>
              {price.every === 'once'
                ? t('Once', 'Bir kez')
                : price.every === 'year'
                  ? t('Every year', 'Her yıl')
                  : t('Every month', 'Her ay')}
            </dt>
            <dd>{$(price.amount)}</dd>
            {x.total_details?.amount_discount > 0 && (
              <>
                <dt>{t('Already paid for the trial', 'Denemeye ödenen')}</dt>
                <dd>−{$(x.total_details.amount_discount)}</dd>
              </>
            )}
            <dt>{t('Today', 'Bugün')}</dt>
            <dd>{$(x.amount_total)}</dd>
          </dl>
          {x.status === 'open' ? (
            <Pay lang={lang} id={id} back={x.cancel_url} />
          ) : (
            <p className={p.note}>
              {t('This one is already paid.', 'Bu zaten ödendi.')}{' '}
              <a href={x.success_url}>{t('Back to your plan', 'Planına dön')}</a>
            </p>
          )}
        </div>
      </div>
    </Paper>
  );
}

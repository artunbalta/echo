import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { billing, ctx } from '@forenod/api';
import { here } from '@/server/lang';
import { load } from '@/server/api';
import { me, Paper } from '@/components/Site';
import { Acts } from '@/components/money/Manage';
import p from '@/components/Paper.module.css';

export const metadata: Metadata = { title: 'Practice portal', robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ customer: string }> }) {
  const [{ lang, t }, { customer }, who, c] = [await here(), await params, await me(), await ctx()];
  if (!who.user) redirect(`/signin?next=/practice/portal/${customer}`);
  const k = billing.practice(c) && c.env.local ? await billing.practiceGet(c, customer) : null;
  if (!k || k.user !== who.user.id) notFound();
  const b = (await load('/billing')).data;
  return (
    <Paper>
      <div className={`${p.main} ${p.door}`} style={{ width: '100%' }}>
        <div>
          <h1>{t('Try what can go wrong.', 'Ters gidebilecekleri dene.')}</h1>
          <p className={p.lead}>
            {t(
              'With a Stripe key this is Stripe’s own page for cards and cancelling. Here, each row sends the same message Stripe would send.',
              'Stripe anahtarı olunca burası Stripe’ın kart ve iptal sayfasıdır. Burada her satır, Stripe’ın yollayacağı mesajın aynısını yollar.',
            )}
          </p>
          <p style={{ marginTop: 24 }}>
            <a className="link" href="/app/billing">
              {t('Back to your plan', 'Planına dön')}
            </a>
          </p>
        </div>
        <Acts
          lang={lang}
          customer={customer}
          ending={b.plan.ending}
          late={!!b.plan.grace}
          over={b.plan.name === 'free'}
        />
      </div>
    </Paper>
  );
}

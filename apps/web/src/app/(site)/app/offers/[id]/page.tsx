import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { here } from '@/server/lang';
import { load } from '@/server/api';
import { me, Paper } from '@/components/Site';
import Log from '@/components/app/Log';
import Offer from '@/components/app/Offer';
import s from '@/components/app/App.module.css';
import p from '@/components/Paper.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('An offer', 'Bir teklif') };
}
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const [{ lang, t }, { id }, who] = [await here(), await params, await me()];
  if (!who.user) redirect(`/signin?next=/app/offers/${encodeURIComponent(id)}`);
  const [all, over] = await Promise.all([load<any[]>('/offers'), load('/overview')]);
  const waits = over.data.blind as boolean;
  const o = all.ok && !waits ? all.data.find((x) => x.id === id) : null; // an offer says how often the guesses were right
  const based = o
    ? over.data.recent
        .filter((r: any) => r.type === o.type && r.agent === o.agent && !r.rehearsal)
        .slice(0, 15)
    : [];
  return (
    <Paper app>
      {o ? (
        <div style={{ paddingTop: 20 }}>
          <Offer o={o} lang={lang} fresh={!!who.fresh} big />
          {based.length > 0 && (
            <section className={s.part}>
              <div className={s.partHead}>
                <h2>{t('What it rests on', 'Neye dayanıyor')}</h2>
              </div>
              <Log rows={based} now={over.data.now} lang={lang} tz={(who.user as any).tz} />
            </section>
          )}
        </div>
      ) : (
        <div className={p.main} style={{ width: '100%' }}>
          <h1>
            {waits
              ? t('It waits for now.', 'Şimdilik bekliyor.')
              : t('This offer has closed.', 'Bu teklif kapandı.')}
          </h1>
          <p className={p.lead}>
            {waits
              ? t(
                  'You asked not to see how I’m doing, and an offer would tell you.',
                  'Nasıl gittiğimi görmemeyi istedin. Bir teklif bunu söylerdi.',
                )
              : t(
                  'You may have answered it already, or something changed since.',
                  'Belki çoktan cevapladın, belki arada bir şey değişti.',
                )}
          </p>
          <div className={p.actions}>
            <Link className="btn" href="/app">
              {t('Back to today', 'Bugüne dön')}
            </Link>
          </div>
        </div>
      )}
    </Paper>
  );
}

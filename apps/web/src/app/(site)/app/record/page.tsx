import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { here } from '@/server/lang';
import { load } from '@/server/api';
import { me, Paper } from '@/components/Site';
import Timeline from '@/components/app/Timeline';
import Check from '@/components/check/Check';
import { count } from '@/lib/work';
import { askedOf, recordPath, recordUrl, type Line } from '@/lib/events';
import p from '@/components/Paper.module.css';
import s from '@/components/app/App.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('Your record', 'Kaydın') };
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ lang, t }, who, at] = [await here(), await me(), askedOf(await searchParams)];
  if (!who.user) redirect(`/signin?next=${encodeURIComponent(recordUrl(at))}`);
  const pilot = !!who.settings?.pilot || !!who.settings?.hide_p;
  const [rows, newest, facets] = await Promise.all([
    load<Line[]>(recordPath(at)),
    load<Line[]>('/record?before=0&limit=1'),
    load<{ agents: string[]; types: string[] }>('/record/facets'),
  ]);
  const total = newest.data[0]?.n ?? 0;
  return (
    <Paper app on="/app/record">
      <div className={`${p.main} ${p.door}`} style={{ width: '100%' }}>
        <div>
          <h1>{t(`${count(total, lang)} lines.`, `${count(total, lang)} satır.`)}</h1>
          <p className={p.lead}>
            {t(
              'Everything Forenod knows about you, in the order it happened. No line can be changed later without breaking every line after it.',
              'Forenod’un seninle ilgili bildiği her şey, olduğu sırayla. Hiçbir satır, kendinden sonrakileri bozmadan değiştirilemez.',
            )}
          </p>
        </div>
        <div>
          <Check lang={lang} pilot={pilot} />
          <div className={p.rows} style={{ marginTop: 26 }}>
            <a href="/v1/record/export" download>
              <span>
                {t('Export it', 'Dışa aktar')}
                <small>
                  {t(
                    'One file, yours to keep. Anyone can check it without us.',
                    'Tek dosya, sende kalır. Herkes onu bizsiz denetleyebilir.',
                  )}
                </small>
              </span>
            </a>
            <Link href="/verify">
              <span>{t('Check a file', 'Bir dosyayı denetle')}</span>
            </Link>
          </div>
        </div>
      </div>
      <section className={s.part}>
        <Timeline
          key={recordUrl(at)}
          lang={lang}
          tz={(who.user as any).tz}
          first={rows.data}
          at={at}
          facets={facets.data}
          pilot={pilot}
        />
      </section>
    </Paper>
  );
}

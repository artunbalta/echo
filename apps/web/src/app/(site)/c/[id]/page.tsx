import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { here } from '@/server/lang';
import { load } from '@/server/api';
import { OPEN_VILLAGE_PATH } from '@/lib/openVillage';
import { Arrow, Paper } from '@/components/Site';
import { Envelope } from '@/components/ink/Head';
import p from '@/components/Paper.module.css';
import s from '@/components/game/Called.module.css';

const read = cache((id: string) =>
  load<{ kind: string; called: number; of: number; lang: string }>(`/shares/${encodeURIComponent(id)}`),
);
const says = (k: number, n: number, lang: string) =>
  lang === 'tr'
    ? { title: `Forenod ${n} seçimimin ${k} tanesini bildi.`, description: 'Seninkileri bilebilir mi?' }
    : { title: `Forenod called ${k} of ${n} of my choices.`, description: 'Can it call yours?' };
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const [{ lang }, { id }] = [await here(), await params];
  const r = await read(id);
  if (!r.ok) return { title: 'Forenod' };
  const { called: k, of: n } = r.data;
  const mine = says(k, n, lang);
  // The link travels in the language of whoever shared it; the page is in the reader's.
  return {
    title: { absolute: mine.title },
    description: mine.description,
    robots: { index: false },
    openGraph: { siteName: 'Forenod', type: 'website', ...says(k, n, r.data.lang) },
    twitter: { card: 'summary_large_image', ...says(k, n, r.data.lang) },
  };
}
/** What somebody chose to show: a number, and nothing about them. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const [{ t }, { id }] = [await here(), await params];
  const r = await read(id);
  if (!r.ok) notFound();
  const { called: k, of: n } = r.data;
  return (
    <Paper>
      <div className={`${p.main} ${p.door}`} style={{ width: '100%' }}>
        <div>
          <h1>
            {t(`Forenod called ${k} of ${n} of my choices.`, `Forenod ${n} seçimimin ${k} tanesini bildi.`)}
          </h1>
          <p className={s.ask}>{t('Can it call yours?', 'Seninkileri bilebilir mi?')}</p>
          <div className={p.actions}>
            <Link className="btn" href={OPEN_VILLAGE_PATH} prefetch={false}>
              {t('Enter the world', 'Dünyaya gir')} <Arrow />
            </Link>
            <Link className="link" href="/games" prefetch={false}>
              {t('Or a game', 'Ya da bir oyun')}
            </Link>
          </div>
        </div>
        <div>
          <ul className={s.pile} aria-label={t(`${k} of ${n}`, `${n} içinde ${k}`)}>
            {Array.from({ length: n }, (_, i) => (
              <li key={i} data-hit={i < k || undefined} style={{ animationDelay: `${i * 55}ms` }}>
                <Envelope open={i < k} />
              </li>
            ))}
          </ul>
          <p className={p.note}>
            {t(
              'Each guess was sealed before its choice was made. A full envelope is one it got right.',
              'Her tahmin, seçimden önce mühürlendi. Dolu zarflar bildikleri.',
            )}
          </p>
        </div>
      </div>
    </Paper>
  );
}

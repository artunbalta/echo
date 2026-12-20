import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { here } from '@/server/lang';
import { load } from '@/server/api';
import { Paper } from '@/components/Site';
import { clock, longDay } from '@/lib/work';
import p from '@/components/Paper.module.css';
import s from '@/components/check/Check.module.css';

export const metadata: Metadata = { title: 'Outbox', robots: { index: false } };
const linked = (text: string) =>
  text.split(/(https?:\/\/[^\s)]+)/).map((x, i) =>
    i % 2 ? (
      <a key={i} href={x}>
        {x.length > 74 ? `${x.slice(0, 74)}…` : x}
      </a>
    ) : (
      x
    ),
  );
/** On your own computer no letter leaves. They wait here instead. */
export default async function Page() {
  const { lang, t } = await here();
  const r =
    await load<{ id: string; recipient: string; subject: string; body: string; created_at: string }[]>(
      '/outbox',
    );
  if (!r.ok) notFound();
  return (
    <Paper>
      <div className={`${p.main} ${p.door}`} style={{ width: '100%' }}>
        <div className={p.stays}>
          <h1>{t('Letters that never left.', 'Hiç gitmeyen mektuplar.')}</h1>
          <p className={p.lead}>
            {t(
              'On your own computer Forenod sends no mail. This is what it would have sent.',
              'Forenod kendi bilgisayarında posta göndermez. Bunlar göndereceği mektuplar.',
            )}
          </p>
        </div>
        <div style={{ borderTop: '1px solid #000' }}>
          {r.data.map((m) => (
            <article key={m.id} className={s.letter}>
              <p>
                {longDay(m.created_at, lang)}, {clock(m.created_at, lang)} · {m.recipient}
              </p>
              <h2>{m.subject}</h2>
              <pre>{linked(m.body.trim())}</pre>
            </article>
          ))}
          {!r.data.length && (
            <p className={p.note} style={{ padding: '22px 0' }}>
              {t('Nothing yet.', 'Henüz bir şey yok.')}
            </p>
          )}
        </div>
      </div>
    </Paper>
  );
}

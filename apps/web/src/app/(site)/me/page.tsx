import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { here } from '@/server/lang';
import { load } from '@/server/api';
import { agreed } from '@/lib/work';
import { Arrow, me, Paper } from '@/components/Site';
import { Directions, Whens, waysText } from '@/components/game/Known';
import Point from '@/components/game/Point';
import type { Portrait, Way } from '@/components/game/types';
import Note from '@/components/me/Note';
import Said from '@/components/me/Said';
import Work, { type Asked } from '@/components/me/Work';
import p from '@/components/Paper.module.css';
import s from '@/components/me/Me.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('You, so far', 'Şimdilik sen'), robots: { index: false } };
}
interface You {
  portrait: Portrait | null;
  trail: Way | null;
  note: { key: string; en: string; tr: string }[];
  counts: { scenes: number; forks: number; days: number };
  agent: { taken: number; settled: number; same: number; left: number };
  said: { seal: string; title: string; text: string }[];
  work: Asked[];
}
/** Everything the game has made of somebody, for nobody but them. */
export default async function Page() {
  const [{ lang, t }, who] = [await here(), await me()];
  const r = (await cookies()).has('forenod') ? await load<You>('/you') : null;
  const y = r?.ok ? r.data : null;
  const is = y?.portrait;
  if (!y || !is)
    return (
      <Paper on="/me" app={!!who.user}>
        <div className={`${p.main} ${s.none}`}>
          <h1>{t('I don’t know you yet.', 'Seni daha tanımıyorum.')}</h1>
          <p className={p.lead}>
            {t(
              'Play a little, the way you really would. What I see of you appears here, and nobody else sees it.',
              'Biraz oyna, gerçekte nasılsan öyle. Senden gördüğüm burada belirir, başka kimse görmez.',
            )}
          </p>
          <p className={p.actions}>
            <Link className="btn" href="/play">
              {t('Play', 'Oyna')} <Arrow />
            </Link>
          </p>
        </div>
      </Paper>
    );
  const a = y.agent;
  const seen = y.counts.scenes + y.counts.forks;
  return (
    <Paper on="/me" app={!!who.user}>
      <div className={p.main}>
        <div className={s.top}>
          <div>
            <h1>{waysText(is.ways, lang)}</h1>
            <p className={`${p.says} ${s.lines}`}>{is.lines.join(' ')}</p>
            <p className={p.note}>
              {t(
                `From ${seen} choices${y.counts.days > 1 ? ` on ${y.counts.days} days` : ''}${y.counts.forks ? `, ${y.counts.forks} of them in your own projects` : ''}. Every one you make moves the point.`,
                `${y.counts.days > 1 ? `${y.counts.days} günde ` : ''}${seen} seçimden${y.counts.forks ? `, ${y.counts.forks} tanesi kendi projelerinde` : ''}. Yaptığın her seçim noktayı kaydırır.`,
              )}
            </p>
            <div className={p.actions}>
              <a className="btn" href="/play?more=1">
                {t('Five more', 'Beş seçim daha')} <Arrow />
              </a>
              {who.user && a.left > 0 && (
                <a className="link" href="/play?turn=1">
                  {t(
                    a.left === 1 ? 'One question from your agent' : `${a.left} questions from your agent`,
                    a.left === 1 ? 'Ajanının bir kararı bekliyor' : `Ajanının ${a.left} kararı bekliyor`,
                  )}
                </a>
              )}
            </div>
          </div>
          {y.trail && <Point way={y.trail} lang={lang} />}
        </div>

        {is.rules.length > 0 && (
          <section className={`${p.part} ${s.pair}`} id="first">
            <div>
              <h2>{t('What comes first, and when.', 'Önce ne gelir, ne zaman.')}</h2>
              <p className={p.lead}>
                {t(
                  'Nobody puts the same thing first every time. This is how it turns with the situation.',
                  'Kimse her zaman aynı şeyi öne koymaz. Sende durum değişince böyle değişiyor.',
                )}
              </p>
            </div>
            <Whens is={is} lang={lang} />
          </section>
        )}

        <section className={`${p.part} ${s.pair}`} id="agent">
          <div>
            <h2>{t('What your agent reads.', 'Ajanın bunu okur.')}</h2>
            <p className={p.lead}>
              {a.settled
                ? agreed(a, lang)
                : t(
                    'A few lines, so that it goes the way you would. They are never a permission.',
                    'Senin gideceğin yoldan gitsin diye birkaç satır. Hiçbiri izin değildir.',
                  )}
            </p>
            <p className={`${p.note} ${s.under}`}>
              {who.user ? (
                <Link href="/app/settings#you">
                  {t('Change a line, take one out, add your own', 'Satır değiştir, çıkar, kendininkini ekle')}
                </Link>
              ) : (
                <Link href="/connect">{t('Connect your agent', 'Ajanını bağla')}</Link>
              )}
            </p>
          </div>
          <Note lang={lang} lines={y.note.map((x) => x[lang])} />
        </section>

        {y.work.length > 0 && (
          <section className={`${p.part} ${s.pair}`} id="work">
            <div>
              <h2>{t('In your projects.', 'Kendi projelerinde.')}</h2>
              <p className={p.lead}>
                {t(
                  'What your agent asked, and what you chose. It tells me more about you. It never gives the agent a permission.',
                  'Ajanının sordukları ve senin seçtiğin. Seni daha iyi tanıtır. Ajana izin vermez.',
                )}
              </p>
            </div>
            <Work lang={lang} rows={y.work} tz={(who.user as any)?.tz} />
          </section>
        )}

        {y.said.length > 0 && (
          <section className={`${p.part} ${s.pair}`} id="said">
            <div>
              <h2>{t('In your words.', 'Senin sözünle.')}</h2>
              <p className={p.lead}>
                {t(
                  'Your agent reads the last three, to write the way you do.',
                  'Ajanın son üçünü okur, senin gibi yazmak için.',
                )}
              </p>
            </div>
            <Said lang={lang} lines={y.said} />
          </section>
        )}

        <section className={`${p.part} ${s.pair}`} id="all">
          <div className={s.stays}>
            <h2>{t('Every direction so far.', 'Şimdiye kadarki bütün yönler.')}</h2>
            <p className={p.lead}>
              {t(
                'The surest first, with the choices that say so. The list grows with every new reason you act on.',
                'En emin olduğum başta, onu söyleyen seçimlerle. Her yeni nedenle uzar.',
              )}
            </p>
          </div>
          <div className={s.all}>
            <Directions known={is.known} lang={lang} />
          </div>
        </section>
      </div>
    </Paper>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { fridays } from '@forenod/api';
import { here } from '@/server/lang';
import { load } from '@/server/api';
import { Arrow, me, Paper } from '@/components/Site';
import { day, longDay, word } from '@/lib/work';
import p from '@/components/Paper.module.css';
import s from './Friday.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('Friday', 'Cuma') };
}
type View = Omit<fridays.Friday, 'echoes'> & {
  echoes: (fridays.FridayEcho & {
    rows: { name: string; note: string; week: string; all: string }[];
    words: string[];
  })[];
};
const big = (x: string): string => x.charAt(0).toUpperCase() + x.slice(1);
/** One page a week for the team: what the lent echoes were asked, how much of it they answered, and how often they were right. */
export default async function Page({ searchParams }: { searchParams: Promise<{ w?: string }> }) {
  const [{ lang, t }, who, q] = [await here(), await me(), await searchParams];
  const week = q.w && /^\d{4}-\d\d-\d\d$/.test(q.w) ? q.w : '';
  const self = `/app/team/friday${week ? `?w=${week}` : ''}`;
  if (!who.user) redirect(`/signin?next=${encodeURIComponent(self)}`);
  const got = await load<View>(`/team/friday?lang=${lang}${week ? `&w=${week}` : ''}`);
  if (!got.ok) {
    if (week) notFound();
    redirect('/app/team');
  }
  const f = got.data;
  const at = f.pages.indexOf(f.page.id),
    older = f.pages[at + 1],
    newer = at > 0 ? f.pages[at - 1] : null;
  const sum = (g: (e: View['echoes'][number]) => number) => f.echoes.reduce((a, e) => a + g(e), 0);
  const asked = sum((e) => e.week.asked),
    answered = sum((e) => e.week.guessed + e.week.own),
    off = sum((e) => e.week.off),
    quiet = sum((e) => e.week.quiet);
  const one = f.echoes.length === 1 ? f.echoes[0]! : null;
  const friday = longDay(f.page.to, lang, f.tz);
  const times = (n: number) => (n === 1 ? t('once', 'bir kez') : t(`${n} times`, `${n} kez`));
  return (
    <Paper app on="/app/team">
      <div className={p.main}>
        <h1>{lang === 'tr' ? `${friday}.` : `${friday.replace(' ', ', ')}.`}</h1>
        <p className={p.lead}>
          {!f.echoes.length
            ? t(
                'No echo is lent here, so there is nothing to count. Somebody whose judgement the others wait for can lend theirs.',
                'Burada ödünç verilen bir yankı yok, sayılacak bir şey de yok. Kararını herkesin beklediği biri kendininkini ödünç verebilir.',
              )
            : !asked
              ? f.page.open
                ? t('Nobody’s agent has asked yet this week.', 'Bu hafta henüz kimsenin ajanı sormadı.')
                : t('Nobody’s agent asked this week.', 'Bu hafta kimsenin ajanı sormadı.')
              : `${
                  one
                    ? one.mine
                      ? t(`Your echo was asked ${times(asked)}.`, `Yankına ${times(asked)} soruldu.`)
                      : t(
                          `The echo of ${one.name} was asked ${times(asked)}.`,
                          `@${one.handle} yankısına ${times(asked)} soruldu.`,
                        )
                    : t(
                        `${big(word(f.echoes.length, 'en'))} lent echoes were asked ${times(asked)}.`,
                        `Ödünç verilen ${word(f.echoes.length, 'tr')} yankıya ${times(asked)} soruldu.`,
                      )
                } ${
                  asked === quiet
                    ? one
                      ? one.mine
                        ? t(
                            'It only kept score, so all of it came to you.',
                            'Yalnız puan tuttu, hepsi sana geldi.',
                          )
                        : t(
                            'It only kept score, so all of it went to its owner.',
                            'Yalnız puan tuttu, hepsi sahibine gitti.',
                          )
                      : t(
                          'They only kept score, so all of it went to their owners.',
                          'Yalnız puan tuttular, hepsi sahiplerine gitti.',
                        )
                    : !answered
                      ? quiet
                        ? t('None of it got an answer.', 'Hiçbiri cevap almadı.')
                        : t(
                            'None of it was sure enough to answer.',
                            'Hiçbirine cevap verecek kadar emin olunmadı.',
                          )
                      : off
                        ? t(
                            `${answered} got an answer, and ${off} of those never had to reach a person.`,
                            `${answered} tanesi cevap aldı, ${off} tanesi hiç kimsenin önüne gelmedi.`,
                          )
                        : answered === 1
                          ? t(
                              'One got an answer. It also went to the owner, to see how good it was.',
                              'Biri cevap aldı. Ne kadar iyi olduğu görülsün diye o da sahibine gitti.',
                            )
                          : t(
                              `${answered} got an answer. Each of those also went to its owner, to see how good it was.`,
                              `${answered} tanesi cevap aldı. Ne kadar iyi olduğu görülsün diye her biri sahibine de gitti.`,
                            )
                }`}
        </p>
        {!f.echoes.length && (
          <div className={p.actions}>
            <Link className="btn" href="/app/echo">
              {t('Lend mine', 'Benimkini ver')} <Arrow />
            </Link>
          </div>
        )}
        <nav className={s.turn} aria-label={t('Other weeks', 'Diğer haftalar')}>
          {older && (
            <Link className="link" href={`/app/team/friday?w=${older}`}>
              {t('The week before', 'Önceki hafta')}
            </Link>
          )}
          {newer && (
            <Link className="link" href={`/app/team/friday?w=${newer}`}>
              {at === 1 ? t('This week, so far', 'Bu hafta, şimdilik') : t('The week after', 'Sonraki hafta')}
            </Link>
          )}
        </nav>

        {f.echoes.map((e) => (
          <section key={e.handle} className={s.echo}>
            <div className={p.stays}>
              <h2>{e.mine ? t('Your echo', 'Yankın') : e.name}</h2>
              <p>
                {`@${e.handle}, `}
                {t(
                  `lent since ${day(e.since, 'en', f.tz)}`,
                  `${day(e.since, 'tr', f.tz)} gününden beri ödünçte`,
                )}
                {e.paused && t('. Resting now', '. Şu an dinleniyor')}
              </p>
            </div>
            <div>
              <table className={s.count}>
                <thead>
                  <tr>
                    <th>
                      <span className="hush">{t('What', 'Ne')}</span>
                    </th>
                    <th>{t('This week', 'Bu hafta')}</th>
                    <th>{t('In all', 'Toplam')}</th>
                  </tr>
                </thead>
                <tbody>
                  {e.rows.map((r) => (
                    <tr key={r.name}>
                      <th scope="row">
                        {r.name}
                        <small>{r.note}</small>
                      </th>
                      <td>{r.week}</td>
                      <td>{r.all}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className={s.says}>
                {e.words.map((x) => (
                  <p key={x}>{x}</p>
                ))}
              </div>
              {e.wrongs > 0 && (
                <div className={s.wrong}>
                  <h3>{t('What it got wrong', 'Nerede yanıldı')}</h3>
                  {e.wrong ? (
                    <ul>
                      {e.wrong.map((x) => (
                        <li key={`${x.title}${x.at}`}>
                          <b>{x.title}</b>
                          {t(
                            `${x.would ? 'It would have said' : 'It said'}: ${x.said}. ${e.mine ? 'You' : e.name} chose: ${x.chose}.`,
                            `${x.would ? 'Diyeceği' : 'Dediği'}: ${x.said}. ${e.mine ? 'Senin' : 'Sahibinin'} seçtiği${e.mine ? 'n' : ''}: ${x.chose}.`,
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className={p.note} style={{ marginTop: 10 }}>
                      {t(
                        `It turned out wrong ${e.wrongs === 1 ? 'once' : `${e.wrongs} times`} this week. ${e.name} hasn’t opened which.`,
                        `Bu hafta ${e.wrongs} kez yanıldığı görüldü. Hangileri olduğunu sahibi açmadı.`,
                      )}
                    </p>
                  )}
                </div>
              )}
            </div>
          </section>
        ))}

        {f.echoes.length > 0 && (
          <div className={`${p.words} ${s.how}`}>
            <h2>{t('How this is counted', 'Bunlar nasıl sayıldı')}</h2>
            <ul>
              <li>
                {t(
                  `The page runs from Friday at three to Friday at three, and ${f.page.open ? 'is still open' : `closed on ${day(f.page.to, 'en', f.tz)}`}. What is settled later counts on a later page.`,
                  `Sayfa cuma üçten cuma üçe kadar sürer${f.page.open ? ' ve hâlâ açık' : ''}. Sonradan karar verilenler sonraki sayfada sayılır.`,
                )}
              </li>
              <li>
                {t(
                  'Every guess is sealed before it is given. So is what the agent would have picked by itself.',
                  'Her tahmin söylenmeden önce mühürlenir. Ajanın kendi seçeceği de öyle.',
                )}
              </li>
              <li>
                {t(
                  'For its first two weeks an echo only keeps score, unless its owner says otherwise: every question goes to them. After that, so do the first ten it is sure of and about one in five of the rest, picked by lot. They choose without knowing its guess. Only those count as right or wrong.',
                  'Sahibi başka türlü demedikçe yankı ilk iki hafta yalnız puan tutar: her soru sahibine gider. Ondan sonra emin olduklarının ilk onu ve kalanların kurayla seçilen yaklaşık beşte biri gider. Sahibi, tahmini bilmeden seçer. Yalnız bunlar doğru ya da yanlış sayılır.',
                )}
              </li>
              <li>
                {t(
                  'These numbers are about guesses, not about people. ',
                  'Bu sayılar tahminler hakkında, insanlar hakkında değil. ',
                )}
                <Link href="/terms#echo">
                  {t(
                    'The terms forbid using them to judge anybody',
                    'Koşullar bunlarla birini değerlendirmeyi yasaklar',
                  )}
                </Link>
                .
              </li>
            </ul>
          </div>
        )}
      </div>
    </Paper>
  );
}

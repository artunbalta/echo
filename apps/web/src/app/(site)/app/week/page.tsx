import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { closeText, missText, type WeekReport } from '@forenod/api';
import type { Metrics, Spread } from '@forenod/model';
import { here } from '@/server/lang';
import { load } from '@/server/api';
import { me, Paper } from '@/components/Site';
import { agentName, count, day, nameOf, percent } from '@/lib/work';
import s from '@/components/app/App.module.css';
import w from './Week.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('The week', 'Hafta') };
}
export default async function Page({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const [{ lang, t }, who, q] = [await here(), await me(), await searchParams];
  const week = q.week && /^\d{4}-\d\d-\d\d$/.test(q.week) ? q.week : '';
  const self = `/app/week${week ? `?week=${week}` : ''}`;
  if (!who.user) redirect(`/signin?next=${encodeURIComponent(self)}`);
  const v = (await load<WeekReport>(`/reports/weekly${week ? `?week=${week}` : ''}`)).data;
  const r = v.report;
  const tz = (who.user as any).tz as string;
  const n = (x: number) => count(x, lang);
  const pc = (x: number) => percent(x, lang);
  const at = v.weeks.indexOf(v.week);
  const older = v.weeks[at + 1],
    newer = at > 0 ? v.weeks[at - 1] : null;
  const span = `${day(v.from, lang, tz)} – ${day(Date.parse(v.to) - 1, lang, tz)}`;
  const nodded = v.allowed.reduce((a, x) => a + x.n, 0);
  const sharper = !!r.metrics.ci && r.metrics.ci[0] > 0;
  const off = v.skipped;
  const left = off.month + off.tools + off.other;
  const many = new Set([...v.close, ...v.news].map((x) => x.agent)).size > 1;
  const named = (x: { type: string; agent: string }) =>
    `${nameOf(x.type, lang)}${many ? ` (${agentName(x.agent)})` : ''}`;
  const changed = {
    given: (a: string) => t(`You allowed it: ${a}`, `İzin verdin: ${a}`),
    quiet: (a: string) => t(`It went quiet: ${a}`, `Sessizleşti: ${a}`),
    ended: (a: string) => t(`You ended it: ${a}`, `Bitirdin: ${a}`),
    back: (a: string) => t(`Taken back at once: ${a}`, `Hemen geri alındı: ${a}`),
  };
  const h =
    v.blind && r.sealed
      ? t(`${n(r.sealed)} guess${r.sealed === 1 ? '' : 'es'} sealed.`, `${n(r.sealed)} tahmin mühürlendi.`)
      : r.sealed
        ? t(
            `I called ${n(r.right)} of ${n(r.sealed)}.`,
            `${n(r.sealed)} kararın ${n(r.right)} tanesini bildim.`,
          )
        : r.decisions
          ? t(`${n(r.decisions)} decision${r.decisions === 1 ? '' : 's'}.`, `${n(r.decisions)} karar.`)
          : nodded
            ? t(
                `I nodded ${nodded === 1 ? 'once' : `${n(nodded)} times`} for you.`,
                `Senin yerine ${n(nodded)} kez baş salladım.`,
              )
            : t('A quiet week.', 'Sakin bir hafta.');
  const sealedAt = r.local
    ? r.server
      ? t(
          `${n(r.server)} sealed on our server, ${n(r.local)} on your computer while it was offline. Only the ones on our server go into any figure we publish.`,
          `${n(r.server)} tanesi sunucumuzda, ${n(r.local)} tanesi çevrimdışıyken bilgisayarında mühürlendi. Yayımladığımız rakamlara yalnız sunucudakiler girer.`,
        )
      : t(
          'All sealed on your computer, while it was offline. They go into no figure we publish.',
          'Hepsi çevrimdışıyken bilgisayarında mühürlendi. Yayımladığımız hiçbir rakama girmez.',
        )
    : t('All sealed on our server, before you answered.', 'Hepsi sen cevaplamadan, sunucumuzda mühürlendi.');
  return (
    <Paper app on="/app/week">
      <div className={w.top}>
        <p className={w.span}>{span}</p>
        <h1>{h}</h1>
        {v.blind ? (
          <p className={w.lead}>
            {t(
              'You asked not to see how I’m doing until the pilot ends.',
              'Pilot bitene kadar nasıl gittiğimi görmemeyi istedin.',
            )}
          </p>
        ) : (
          r.sealed > 0 && (
            <p className={w.lead}>
              {r.right === r.baseline
                ? t(
                    'Somebody who only sees the situation would have called just as many.',
                    'Yalnız durumu gören biri de tam bu kadarını bilirdi.',
                  )
                : t(
                    `Somebody who only sees the situation would have called ${n(r.baseline)}.`,
                    `Yalnız durumu gören biri ${n(r.baseline)} tanesini bilirdi.`,
                  )}
              {sharper
                ? t(
                    ' Knowing you made me surer in the right places.',
                    ' Seni tanımak beni doğru yerlerde daha emin yaptı.',
                  )
                : r.metrics.ci && r.sealed >= 30
                  ? t(' Knowing you has not helped yet.', ' Seni tanımak henüz işe yaramadı.')
                  : ''}
              {r.before &&
                r.change !== null &&
                (Math.round(r.before.accuracy * 100) === Math.round(r.metrics.accuracy * 100)
                  ? t(
                      ` The week before it was ${pc(r.before.accuracy)} as well.`,
                      ` Önceki hafta da ${pc(r.before.accuracy)} bilmiştim.`,
                    )
                  : t(
                      ` ${pc(r.metrics.accuracy)} this week, ${pc(r.before.accuracy)} the week before.`,
                      ` Bu hafta ${pc(r.metrics.accuracy)}, önceki hafta ${pc(r.before.accuracy)}.`,
                    ))}
            </p>
          )
        )}
        {r.sealed > 0 && <p className={w.where}>{sealedAt}</p>}
      </div>

      {r.rows.length > 0 && (
        <section className={s.part}>
          <table className={w.table}>
            <thead>
              <tr>
                <th>{t('Action', 'İş')}</th>
                <th>{t('Decisions', 'Karar')}</th>
                <th>{t('You said yes', 'Evet dedin')}</th>
                {!v.blind && (
                  <>
                    <th>{t('I was right', 'Bildim')}</th>
                    <th>{t('Situation alone', 'Yalnız durum')}</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {r.rows.map((x) => (
                <tr key={x.type}>
                  <th scope="row">{nameOf(x.type, lang)}</th>
                  <td>{n(x.n)}</td>
                  <td>{n(x.approved)}</td>
                  {!v.blind && (
                    <>
                      <td>{x.scored ? n(x.right) : '–'}</td>
                      <td>{x.scored ? n(x.baseline) : '–'}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {v.allowed.length > 0 && (
        <section className={s.part} id="allowed">
          <div className={s.partHead}>
            <h2>{t('What I allowed', 'İzin verdiklerim')}</h2>
          </div>
          <table className={w.table}>
            <thead>
              <tr>
                <th>{t('Action', 'İş')}</th>
                <th>{t('Allowed', 'İzin')}</th>
                <th>{t('Kept', 'Kaldı')}</th>
                <th>{t('You took back', 'Geri aldın')}</th>
              </tr>
            </thead>
            <tbody>
              {v.allowed.map((x) => (
                <tr key={x.type}>
                  <th scope="row">
                    {nameOf(x.type, lang)}
                    {x.quiet > 0 && (
                      <small>
                        {x.quiet === x.n
                          ? t('quietly', 'sessizce')
                          : t(`${n(x.quiet)} quietly`, `${n(x.quiet)} tanesi sessizce`)}
                      </small>
                    )}
                  </th>
                  <td>{n(x.n)}</td>
                  <td>{n(x.kept)}</td>
                  <td>{n(x.back)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={w.where}>
            {t(
              'Kept: you said it was fine, or said nothing for a day.',
              'Kaldı: sorun yok dedin ya da bir gün boyunca bir şey demedin.',
            )}
          </p>
        </section>
      )}

      {r.misses.length > 0 && (
        <section className={s.part}>
          <div className={s.partHead}>
            <h2>{t('Where I was wrong', 'Nerede yanıldım')}</h2>
          </div>
          <ul className={w.misses}>
            {r.misses.map((m) => {
              const x = missText(m, lang, tz);
              return (
                <li key={m.id}>
                  <Link href={`/app?line=${m.id}`}>
                    <em>{x.when}</em>
                  </Link>
                  : {x.what}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {!newer && v.close.length > 0 && (
        <section className={s.part} id="close">
          <div className={s.partHead}>
            <h2>{t('Close to an offer', 'Teklife yakın')}</h2>
          </div>
          <ul className={w.misses}>
            {v.close.map((x) => (
              <li key={`${x.agent}${x.type}`}>
                <em>{named(x)}</em>:{' '}
                {x.offer ? (
                  <Link href={`/app/offers/${x.offer}`}>
                    {t('the offer is waiting', 'teklif seni bekliyor')}
                  </Link>
                ) : (
                  closeText(x, lang)
                )}
                .
              </li>
            ))}
          </ul>
        </section>
      )}

      <dl className={`${s.part} ${w.facts}`}>
        {v.news.length > 0 && (
          <div>
            <dt>{t('What changed', 'Ne değişti')}</dt>
            <dd>
              {v.news.slice(-6).map((x, i) => (
                <span key={i}>
                  {changed[x.what](named(x))}, {day(x.at, lang, tz)}.
                </span>
              ))}
            </dd>
          </div>
        )}
        {r.calibration && (
          <div>
            <dt>{t('When I was 85 to 97% sure', '%85 ile %97 arası emin olduğumda')}</dt>
            <dd>
              {t(
                `I said ${pc(r.calibration.said)} on average, and you said yes ${pc(r.calibration.did)} of the time. ${n(r.calibration.n)} decisions.`,
                `Ortalama ${pc(r.calibration.said)} demiştim, ${pc(r.calibration.did)} oranında evet dedin. ${n(r.calibration.n)} karar.`,
              )}
            </dd>
          </div>
        )}
        {(r.llm || (v.late > 0 && who.settings?.llm_baseline)) && (
          <div>
            <dt>{t('Claude, from the situation alone', 'Claude, yalnız duruma bakarak')}</dt>
            <dd>
              {r.llm &&
                t(
                  `Called ${n(r.llm.right)} of ${n(r.llm.n)}. I called ${n(r.llm.forenod)} of the same ones.`,
                  `${n(r.llm.n)} karardan ${n(r.llm.right)} tanesini bildi. Aynılarından ben ${n(r.llm.forenod)} tanesini bildim.`,
                )}
              {v.late > 0 &&
                t(
                  ` ${n(v.late)} of its guesses came after your answer, so ${v.late === 1 ? 'it doesn’t' : 'they don’t'} count.`,
                  ` ${n(v.late)} tahmini cevabından sonra geldi, sayılmadı.`,
                )}
            </dd>
          </div>
        )}
        {r.game && (
          <div>
            <dt>{t('The game and your work', 'Oyun ve işin')}</dt>
            <dd>
              {t(
                `From your answers on the ferry alone I’d have called ${pc(r.game.game)} of your work. Knowing nothing about you, ${pc(r.game.population)}.`,
                `Yalnız vapurdaki cevaplarına bakarak işinin ${pc(r.game.game)} kadarını bilirdim. Seni hiç tanımadan ${pc(r.game.population)}.`,
              )}
            </dd>
          </div>
        )}
        {r.fatigue && r.fatigue.late > r.fatigue.early + 0.08 && (
          <div>
            <dt>{t('When many come in a row', 'Üst üste gelince')}</dt>
            <dd>
              {t(
                `You say no to ${pc(r.fatigue.early)} of the first questions, and to ${pc(r.fatigue.late)} of the later ones.`,
                `İlk soruların ${pc(r.fatigue.early)} kadarına hayır diyorsun, sonrakilerin ${pc(r.fatigue.late)} kadarına.`,
              )}
            </dd>
          </div>
        )}
        {v.ran.length > 0 && (
          <div>
            <dt>{t('Without asking you', 'Sana sormadan')}</dt>
            <dd>
              {v.ran
                .slice(0, 4)
                .map((x) => `${nameOf(x.type, lang)} ${n(x.n)}`)
                .join(', ')}
              .
            </dd>
          </div>
        )}
        {left > 0 && (
          <div>
            <dt>{t('Not sealed', 'Mühürlenmeyen')}</dt>
            <dd>
              {[
                off.month
                  ? t(
                      `${n(off.month)} came after the month’s 300 were used.`,
                      `${n(off.month)} tanesi ayın 300 mührü bittikten sonra geldi.`,
                    )
                  : '',
                off.tools
                  ? t(
                      `${n(off.tools)} came from a second agent, and the free plan covers one.`,
                      `${n(off.tools)} tanesi ikinci bir ajandan geldi, ücretsiz plan tek ajanı kapsıyor.`,
                    )
                  : '',
                off.other
                  ? t(
                      `${n(off.other)} had no guess before your answer.`,
                      `${n(off.other)} tanesinde sen cevaplamadan tahmin yoktu.`,
                    )
                  : '',
              ]
                .filter(Boolean)
                .join(' ')}{' '}
              {off.month + off.tools > 0 && (
                <>
                  <Link href="/pricing">Pro</Link>
                  {t(' has neither limit.', '’da bu sınırlar yok.')}
                </>
              )}
            </dd>
          </div>
        )}
        {!v.full && (
          <div>
            <dt>{t('The rest of the report', 'Raporun kalanı')}</dt>
            <dd>
              {t(
                'Each kind of action, how sure I was, every miss, and the game against your work are part of ',
                'Her iş türü, ne kadar emin olduğum, bütün yanılmalar ve oyunla işinin karşılaştırması ',
              )}
              <Link href="/pricing">Pro</Link>
              {t('.', '’da.')}
            </dd>
          </div>
        )}
      </dl>

      {r.kinds.length > 0 && (
        <details className={`${s.never} ${w.every}`}>
          <summary>{t('Every measure', 'Bütün ölçüler')}</summary>
          <div>
            <table className={`${w.table} ${w.wide}`}>
              <thead>
                <tr>
                  <th>{t('Action', 'İş')}</th>
                  {measured(lang).map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[{ type: '', ...r.metrics, spread: r.spread }, ...r.kinds].map((x) => (
                  <Measures
                    key={x.type}
                    name={x.type ? nameOf(x.type, lang) : t('All of them', 'Hepsi')}
                    m={x}
                    spread={x.spread}
                    lang={lang}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <p className={w.where}>
            {t(
              'For log loss, Brier and calibration error, less is better. The small numbers are the range 95 of 100 redraws fall in. Whole stretches of four hours are drawn, since questions asked together depend on each other. A number has no range when there are too few stretches, or when every draw gives the same. Kinds with under ten guesses are left out.',
              'Log kaybı, Brier ve ayar hatasında az olan iyidir. Küçük sayılar, 100 yeniden çekilişin 95 tanesinin düştüğü aralık. Dört saatlik dilimler bütün olarak çekilir, çünkü birlikte gelen sorular birbirine bağlıdır. Dilim azsa ya da her çekiliş aynı sonucu veriyorsa aralık yazılmaz. Ondan az tahmini olan türler burada yok.',
            )}
          </p>
        </details>
      )}

      <nav className={w.turn} aria-label={t('Other weeks', 'Diğer haftalar')}>
        {older ? (
          <Link className="link" href={`/app/week?week=${older}`}>
            {t('The week before', 'Önceki hafta')}
          </Link>
        ) : (
          <span />
        )}
        {newer ? (
          <Link className="link" href={`/app/week?week=${newer}`}>
            {t('The week after', 'Sonraki hafta')}
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </Paper>
  );
}

const measured = (lang: 'en' | 'tr') =>
  (lang === 'tr'
    ? ['Tahmin', 'Doğru', 'Log kaybı, bit', 'Brier', 'Ayar hatası']
    : ['Guesses', 'Right', 'Log loss, bits', 'Brier', 'Calibration error']) as [
    string,
    string,
    string,
    string,
    string,
  ];
/** One row of numbers, each with the range under it. On a phone every number carries its own name. */
function Measures({
  name,
  m,
  spread,
  lang,
}: {
  name: string;
  m: Metrics;
  spread: Spread | null;
  lang: 'en' | 'tr';
}) {
  const two = (x: number) =>
    x.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-GB', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const pc = (x: number) => percent(x, lang);
  const cell = (name: string, v: number, r: [number, number] | undefined, f: (x: number) => string) => (
    <td data-name={name}>
      {f(v)}
      <small>{r && f(r[0]) !== f(r[1]) ? `${f(r[0])} – ${f(r[1])}` : ''}</small>
    </td>
  );
  const [n, right, loss, brier, off] = measured(lang);
  return (
    <tr>
      <th scope="row">{name}</th>
      <td data-name={n}>{count(m.n, lang)}</td>
      {cell(right, m.accuracy, spread?.accuracy, pc)}
      {cell(loss, m.logLoss, spread?.logLoss, two)}
      {cell(brier, m.brier, spread?.brier, two)}
      {cell(off, m.calibration, spread?.calibration, two)}
    </tr>
  );
}

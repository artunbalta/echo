import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import type { Health } from '@forenod/api';
import { here } from '@/server/lang';
import { load, site } from '@/server/api';
import { me, Paper } from '@/components/Site';
import Doors from '@/components/ops/Doors';
import { count, day, nameOf } from '@/lib/work';
import a from '@/components/app/App.module.css';
import s from '@/components/ops/Ops.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('How it is going', 'Nasıl gidiyor'), robots: { index: false } };
}
/** The numbers of the specification's section 19, for the people who run Forenod. Nobody else learns that this page exists. */
export default async function Page() {
  const [{ lang, t }, who, env] = [await here(), await me(), await site()];
  if (!who.user) redirect('/signin?next=/app/health');
  const r = await load<Health & { inviteOnly: boolean }>('/admin/health');
  if (!r.ok) notFound();
  const h = r.data;
  const num = (x: number, d = 1) =>
    x.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-GB', { maximumFractionDigits: d });
  const pc = (x: number) => (lang === 'tr' ? `%${num(x * 100, 0)}` : `${num(x * 100, 0)}%`);
  const points = (x: number) => t(`${num(x * 100)} points`, `${num(x * 100)} puan`);
  const under = (x: string) => t(`under ${x}`, `${x} altı`),
    over = (x: string) => t(`over ${x}`, `${x} üstü`);
  const aims: {
    name: string;
    small?: string;
    now: number | null;
    show: (x: number) => string;
    aim: string;
    ok: (x: number) => boolean;
  }[] = [
    {
      name: t('Taken back, in every 500 done alone', 'Kendi yaptığı her 500 işte geri alınan'),
      now: h.rollbacksPer500,
      show: num,
      aim: under('1'),
      ok: (x) => x < 1,
    },
    {
      name: t('Permissions ended within a week', 'Bir hafta içinde biten izinler'),
      now: h.grantsBack,
      show: pc,
      aim: under(pc(0.1)),
      ok: (x) => x < 0.1,
    },
    {
      name: t('Offers accepted', 'Kabul edilen teklifler'),
      now: h.offersAccepted,
      show: pc,
      aim: over(pc(0.5)),
      ok: (x) => x > 0.5,
    },
    {
      name: t('How far off it is about how sure it is', 'Ne kadar emin olduğunda ne kadar yanıldığı'),
      now: h.calibration,
      show: points,
      aim: under(points(0.05)),
      ok: (x) => x < 0.05,
    },
    {
      name: t('Players who keep their game', 'Oyununu saklayan oyuncular'),
      now: h.gameToAccount,
      show: pc,
      aim: over(pc(0.25)),
      ok: (x) => x > 0.25,
    },
    {
      name: t('New people who really start', 'Gerçekten başlayan yeni kişiler'),
      small: t('twenty sealed guesses in the first week', 'ilk haftada yirmi mühürlü tahmin'),
      now: h.activatedShare,
      show: pc,
      aim: over(pc(0.35)),
      ok: (x) => x > 0.35,
    },
    {
      name: t('Of those, who pay within ninety days', 'Onlardan doksan günde ödeyenler'),
      now: h.proShare,
      show: pc,
      aim: over(pc(0.05)),
      ok: (x) => x > 0.05,
    },
  ];
  const steps: [string, string][] = [
    ['landing_view', t('Opened the front page', 'Ön sayfayı açtı')],
    ['game_start', t('Began the game', 'Oyuna başladı')],
    ['game_complete', t('Played to the end', 'Sonuna kadar oynadı')],
    ['record_saved', t('Made an account', 'Hesap açtı')],
    ['tool_connected', t('Connected an agent', 'Ajanını bağladı')],
    ['first_sealed_prediction', t('Had a guess sealed', 'İlk tahmini mühürlendi')],
    ['offer_accepted', t('Handed something over', 'Bir şeyi devretti')],
    ['subscription_active', t('Began to pay', 'Ödemeye başladı')],
  ];
  const way = steps.map(([k, name]) => ({
    name,
    n: (k === 'landing_view' ? h.names[k]?.n : h.names[k]?.people) ?? 0,
  }));
  const most = Math.max(1, ...way.map((x) => x.n));
  const of = (n: number, all: number) => (all && n ? `${count(n, lang)} · ${pc(n / all)}` : count(n, lang));
  const bits = (x: number) =>
    `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return (
    <Paper app on="/app/health">
      <div className={s.top}>
        <h1>{t('How it is going.', 'Nasıl gidiyor.')}</h1>
        <p className={s.lead}>
          {h.activeThisWeek === 1
            ? t(
                `${count(h.savedThisWeek, lang)} questions saved this week, for the one person who worked with it.`,
                `Bu hafta ${count(h.savedThisWeek, lang)} soru sorulmadan geçti. Onunla bir kişi çalıştı.`,
              )
            : h.activeThisWeek
              ? t(
                  `${count(h.savedThisWeek, lang)} questions saved this week. That is ${num(h.perActive ?? 0)} for each of the ${count(h.activeThisWeek, lang)} people who worked with it.`,
                  `Bu hafta ${count(h.savedThisWeek, lang)} soru sorulmadan geçti. Onunla çalışan ${count(h.activeThisWeek, lang)} kişi için kişi başına ${num(h.perActive ?? 0)}.`,
                )
              : t('Nobody has worked with it this week.', 'Bu hafta onunla çalışan olmadı.')}
        </p>
        <dl className={a.numbers}>
          {(
            [
              [h.people, t('people', 'kişi')],
              [h.connected, t('with an agent', 'ajanı bağlı')],
              [h.activated, t('really started', 'gerçekten başladı')],
              [h.paying, t('pay', 'ödüyor')],
              [h.sealed, t('sealed guesses', 'mühürlü tahmin')],
              [h.waiting, t('on the list', 'listede')],
            ] as [number, string][]
          ).map(([n, w]) => (
            <div key={w}>
              <dt>{w}</dt>
              <dd>{count(n, lang)}</dd>
            </div>
          ))}
        </dl>
      </div>

      <section className={a.part}>
        <div className={a.partHead}>
          <h2>{t('What we aim for.', 'Neyi hedefliyoruz.')}</h2>
        </div>
        <table className={s.table}>
          <thead>
            <tr>
              <th>{t('Number', 'Sayı')}</th>
              <th>{t('Now', 'Şimdi')}</th>
              <th>{t('Aim', 'Hedef')}</th>
              <th>
                <span className="hush">{t('Met?', 'Tuttu mu?')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {aims.map((x) => (
              <tr key={x.name}>
                <th scope="row">
                  {x.name}
                  {x.small && <small>{x.small}</small>}
                </th>
                <td>{x.now === null ? '–' : x.show(x.now)}</td>
                <td>{x.aim}</td>
                <td>
                  <em>
                    {x.now === null
                      ? t('too early', 'daha erken')
                      : x.ok(x.now)
                        ? t('met', 'tuttu')
                        : t('not yet', 'henüz değil')}
                  </em>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className={a.part}>
        <div className={a.partHead}>
          <h2>{t('Letting people in.', 'İçeri almak.')}</h2>
        </div>
        {h.groups.length > 0 && (
          <table className={s.table}>
            <thead>
              <tr>
                <th>
                  <span className="hush">{t('Group', 'Grup')}</span>
                </th>
                <th>{t('Codes', 'Kod')}</th>
                <th>{t('Came', 'Geldi')}</th>
                <th>{t('Started', 'Başladı')}</th>
                <th>{t('Pay', 'Ödüyor')}</th>
              </tr>
            </thead>
            <tbody>
              {h.groups.map((g) => (
                <tr key={String(g.cohort)}>
                  <th scope="row">
                    {g.cohort === null
                      ? t('Open doors', 'Kapı açıkken')
                      : g.cohort === 0
                        ? t('By hand', 'Elden')
                        : t(`Group ${g.cohort}`, `${g.cohort}. grup`)}
                    {g.at && <small>{day(g.at, lang)}</small>}
                  </th>
                  <td>
                    {g.cohort === null ? '–' : count(g.made, lang)}
                    {!!g.cohort && g.sent < g.made && (
                      <small>
                        {t(
                          `${count(g.made - g.sent, lang)} letters to go`,
                          `${count(g.made - g.sent, lang)} mektup gidecek`,
                        )}
                      </small>
                    )}
                  </td>
                  <td>{g.cohort === null ? count(g.came, lang) : of(g.came, g.made)}</td>
                  <td>{of(g.active, g.people)}</td>
                  <td>{of(g.paying, g.people)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className={s.after}>
          {h.inviteOnly
            ? h.waiting
              ? t(
                  `New accounts need a code. ${h.waiting === 1 ? 'One person is' : `${count(h.waiting, lang)} people are`} waiting.`,
                  `Yeni hesap için kod gerekiyor. ${count(h.waiting, lang)} kişi bekliyor.`,
                )
              : t(
                  'New accounts need a code. Nobody is waiting.',
                  'Yeni hesap için kod gerekiyor. Bekleyen yok.',
                )
            : env.local
              ? t('On this computer the doors are always open.', 'Bu bilgisayarda kapı hep açık.')
              : t(
                  'The doors are open: anybody can make an account. FORENOD_INVITE_ONLY=1 closes them.',
                  'Kapı açık: herkes hesap açabilir. FORENOD_INVITE_ONLY=1 kapatır.',
                )}
        </p>
        <Doors lang={lang} waiting={h.waiting} />
      </section>

      <section className={a.part}>
        <div className={a.partHead}>
          <h2>{t('Thirty days, from the door in.', 'Kapıdan içeri, otuz gün.')}</h2>
        </div>
        <ol className={s.steps}>
          {way.map((x) => (
            <li key={x.name}>
              <span>{x.name}</span>
              <i aria-hidden="true" style={{ width: `max(${x.n ? 2 : 0}px, ${(x.n / most) * 100}%)` }} />
              <b>{count(x.n, lang)}</b>
            </li>
          ))}
        </ol>
        {h.from.length > 0 && (
          <p className={s.after}>
            {t('They came from: ', 'Geldikleri yer: ')}
            {h.from.map((x) => `${x.ref} ${count(x.n, lang)}`).join(', ')}.
          </p>
        )}
      </section>

      {(h.lift || h.blind > 0) && (
        <section className={a.part}>
          <div className={a.partHead}>
            <h2>{t('Does knowing somebody help?', 'Birini tanımak işe yarıyor mu?')}</h2>
          </div>
          {h.lift && (
            <p className={s.after} style={{ marginTop: 0, marginBottom: 18 }}>
              {t(
                `Right in ${pc(h.lift.right)} of ${count(h.lift.n, lang)} sealed guesses. The situation alone: ${pc(h.lift.baseline)}. Knowing the person is worth ${bits(h.lift.bits)} bits a question${h.lift.ci ? `, most likely between ${bits(h.lift.ci[0])} and ${bits(h.lift.ci[1])}` : ', too few to be sure'}.`,
                `${count(h.lift.n, lang)} mühürlü tahminin ${pc(h.lift.right)} kadarı doğru. Yalnız duruma bakınca: ${pc(h.lift.baseline)}. Kişiyi tanımak soru başına ${bits(h.lift.bits)} bit kazandırıyor${h.lift.ci ? `; büyük ihtimalle ${bits(h.lift.ci[0])} ile ${bits(h.lift.ci[1])} arası` : '; emin olmak için henüz az'}.`,
              )}
            </p>
          )}
          {h.byType.length > 0 && (
            <table className={s.table}>
              <thead>
                <tr>
                  <th>{t('Kind', 'Tür')}</th>
                  <th>{t('Guesses', 'Tahmin')}</th>
                  <th>{t('Right', 'Doğru')}</th>
                  <th>{t('Situation alone', 'Yalnız durum')}</th>
                  <th>{t('Bits gained', 'Kazanılan bit')}</th>
                </tr>
              </thead>
              <tbody>
                {h.byType.map((x) => (
                  <tr key={x.type}>
                    <th scope="row">{nameOf(x.type, lang)}</th>
                    <td>{count(x.n, lang)}</td>
                    <td>{pc(x.right)}</td>
                    <td>{pc(x.baseline)}</td>
                    <td>
                      {bits(x.lift)}
                      {x.ci && (
                        <small>
                          {bits(x.ci[0])} … {bits(x.ci[1])}
                        </small>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {h.blind > 0 && (
            <p className={s.after}>
              {t(
                `${count(h.blind, lang)} ${h.blind === 1 ? 'person is' : 'people are'} in a sealed pilot and left out here, so that nobody learns how well they are being guessed.`,
                `Mühürlü denemedeki ${count(h.blind, lang)} kişi burada sayılmadı; ne kadar iyi tahmin edildiğini kimse öğrenmesin diye.`,
              )}
            </p>
          )}
        </section>
      )}

      <section className={a.part}>
        <div className={a.partHead}>
          <h2>{t('What broke.', 'Ne bozuldu.')}</h2>
        </div>
        {h.faults.list.length ? (
          <table className={s.table}>
            <thead>
              <tr>
                <th>{t('Where', 'Nerede')}</th>
                <th>{t('What', 'Ne')}</th>
                <th>{t('In seven days', 'Yedi günde')}</th>
                <th>{t('Last', 'Son')}</th>
              </tr>
            </thead>
            <tbody>
              {h.faults.list.map((f) => (
                <tr key={`${f.side}${f.place}${f.kind}`}>
                  <th scope="row">
                    <code>{f.place}</code>
                    <small>
                      {f.side === 'api'
                        ? t('the server', 'sunucu')
                        : f.side === 'page'
                          ? t('a page, on the server', 'sunucuda bir sayfa')
                          : t('a page, in somebody’s browser', 'birinin tarayıcısında bir sayfa')}
                    </small>
                  </th>
                  <td>
                    <code>{f.kind}</code>
                  </td>
                  <td>{count(f.n, lang)}</td>
                  <td>{day(f.last, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className={s.after} style={{ marginTop: 0 }}>
            {t('Nothing in seven days.', 'Yedi gündür hiçbir şey.')}
          </p>
        )}
      </section>
    </Paper>
  );
}

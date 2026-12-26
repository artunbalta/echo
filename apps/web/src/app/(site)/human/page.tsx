import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { HUMAN, seatsOf } from '@echo/shared';
import { here } from '@/server/lang';
import { site } from '@/server/api';
import { Paper } from '@/components/Site';
import { HUMAN_COOKIE, HUMAN_PASS_COOKIE, PRICE, passNow, playable, sales, ticketOf } from '@/lib/human';
import { Back, Buy, Enter, Open, PassLink, Until } from '@/components/human/Open';
import p from '@/components/Paper.module.css';
import s from '@/components/human/Human.module.css';

/** What a game of "Who's human?" is, a way into one, and what a larger one costs (docs/DECISIONS.md C140). */
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  const title = t('Who’s human?', 'Kim insan?');
  const description = t(
    'A game for friends in one small village. Everyone looks alike. Some are your friends, and a computer moves the rest. Free for up to four, in a browser.',
    'Küçük bir köyde, arkadaşlar için bir oyun. Herkes birbirine benziyor. Bir kısmı arkadaşın, gerisini bilgisayar yürütüyor. Dört kişiye kadar ücretsiz, tarayıcıda.',
  );
  const images = [{ url: '/social/human.jpg', width: 1200, height: 630 }];
  return {
    title,
    description,
    alternates: { canonical: '/human' },
    openGraph: { title, description, type: 'website', url: '/human', siteName: 'Forenod', images },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  const [{ lang, t }, q, jar, env] = [await here(), await searchParams, await cookies(), await site()];
  const now = Date.now(),
    raw = jar.get(HUMAN_PASS_COOKIE)?.value,
    pass = (await passNow(raw, now))?.pass ?? null,
    how = sales();
  const mine = ticketOf(jar.get(HUMAN_COOKIE)?.value, now);
  const dollars = (c: number) => `$${c / 100}`;
  const write = (what: string) => `mailto:${env.support}?subject=${encodeURIComponent(what)}`;
  const minutes = Math.round((HUMAN.rounds * (HUMAN.roundS + HUMAN.readyS + HUMAN.tableS)) / 60);
  return (
    <Paper>
      <div className={p.main} style={{ width: '100%' }}>
        <div className={s.top}>
          <div>
            <h1>{t('Who’s human?', 'Kim insan?')}</h1>
            <p className={p.lead}>
              {t(
                'You and your friends walk into a village where everyone looks alike. A computer moves the rest. Find your friends, and do not be found.',
                'Arkadaşlarınla, herkesin birbirine benzediği bir köye giriyorsun. Gerisini bilgisayar yürütüyor. Arkadaşlarını bul, sen bulunma.',
              )}
            </p>
          </div>
          <div className={s.ways}>
            {playable() ? (
              <>
                {mine && <Back lang={lang} code={mine.code} host={mine.host} />}
                <Open lang={lang} seats={seatsOf(pass)} />
                <Enter lang={lang} />
              </>
            ) : (
              <p className={p.lead} data-human-shut>
                {t('Not open yet.', 'Henüz açık değil.')}
              </p>
            )}
          </div>
        </div>
        <img
          className={s.picture}
          src="/assets/human-wide.webp"
          alt={t(
            'The village in the morning. A dozen people are about, and nothing tells which of them are played by somebody.',
            'Sabah köyü. Ortalıkta bir düzine insan var, hangilerini birinin oynattığı belli değil.',
          )}
          width={2000}
          height={900}
        />
        <section className={p.part}>
          <h2>{t(`Three rounds, ${minutes} minutes.`, `Üç tur, ${minutes} dakika.`)}</h2>
          <div className={p.rows} style={{ marginTop: 26 }}>
            <div>
              <span>{t('Point at a friend, and it is one', 'Birini gösterdin, arkadaşınmış')}</span>
              <b>+{HUMAN.found}</b>
            </div>
            <div>
              <span>{t('Point at somebody, and it is not', 'Birini gösterdin, değilmiş')}</span>
              <b>−{-HUMAN.wrong}</b>
            </div>
            <div>
              <span>{t('A friend finds you', 'Arkadaşın seni buldu')}</span>
              <b>−{-HUMAN.caught}</b>
            </div>
            <div>
              <span>{t('Run an errand, as the others do', 'Ötekiler gibi bir iş gördün')}</span>
              <b>+{HUMAN.errand}</b>
            </div>
            <div>
              <span>{t('Be at the well when the bell stops', 'Çan susunca kuyudaydın')}</span>
              <b>+{HUMAN.bell}</b>
            </div>
          </div>
          <p className={p.note}>
            {t(
              'Every round you are somebody else. Nobody can talk in the village, so be on a call or in one room. A phone will do.',
              'Her turda başka birisin. Köyde konuşulmaz; telefonda ya da aynı odada olun. Telefondan da oynanır.',
            )}
          </p>
        </section>
        {playable() && (
          <section className={p.part} id="passes">
            <h2>{t('Four play free.', 'Dört kişi ücretsiz.')}</h2>
            {q.paid === 'yes' && pass && (
              <p className={p.lead}>
                {t('Yours. Open a game, and it is a large one.', 'Senin. Oyun aç, büyük açılır.')}
              </p>
            )}
            {q.paid === 'no' && !pass && (
              <p className={p.bad} role="alert">
                {t(
                  'No pass came of that. Nothing was opened here.',
                  'Bundan bir geçiş çıkmadı. Burada bir şey açılmadı.',
                )}
              </p>
            )}
            {q.paid === 'later' && (
              <p className={p.bad} role="alert">
                {t(
                  'The till did not answer. If you paid, your pass is safe: load this page’s last address again in a minute.',
                  'Kasa cevap vermedi. Ödediysen geçişin duruyor: bir dakika sonra son adresi yeniden aç.',
                )}
              </p>
            )}
            <div className={p.rows} style={{ marginTop: 26 }}>
              {pass && raw && (
                <div data-pass={pass.kind}>
                  <span>
                    {pass.kind === 'team'
                      ? t(
                          `Your team’s pass: up to ${HUMAN.most} in a game`,
                          `Takımının geçişi: oyun başına ${HUMAN.most} kişiye kadar`,
                        )
                      : t(
                          `Your evening: up to ${HUMAN.evening} of you`,
                          `Akşamın: ${HUMAN.evening} kişiye kadar`,
                        )}
                    <small>
                      <Until at={pass.exp} lang={lang} />
                      {pass.by === 'practice' &&
                        ` ${t('Practice: no money was taken.', 'Deneme: para alınmadı.')}`}
                    </small>
                  </span>
                  <span className={s.pass}>
                    {pass.sub && (
                      <a className="link" href="/api/human/manage">
                        {t('Card and bills', 'Kart ve faturalar')}
                      </a>
                    )}
                    <PassLink lang={lang} token={raw} />
                  </span>
                </div>
              )}
              <div>
                <span>
                  {t('An evening', 'Bir akşam')}
                  <small>
                    {t(
                      `Up to ${HUMAN.evening} of you, as many games as you like, for ${HUMAN.eveningH} hours from when you buy it. Only you pay.`,
                      `${HUMAN.evening} kişiye kadar, istediğin kadar oyun, aldığın andan sonra ${HUMAN.eveningH} saat. Yalnız sen ödersin.`,
                    )}
                  </small>
                </span>
                <Buy
                  lang={lang}
                  kind="evening"
                  how={how}
                  price={t(`${dollars(PRICE.evening)} once`, `bir kez ${dollars(PRICE.evening)}`)}
                  write={write('Who’s human? An evening')}
                />
              </div>
              <div>
                <span>
                  {t('A team', 'Bir takım')}
                  <small>
                    {t(
                      `Up to ${HUMAN.most} in a game and ${HUMAN.teamRooms} games at once, whenever you like. Anyone in the team can hold the pass. Stop any month.`,
                      `Oyun başına ${HUMAN.most} kişiye kadar, aynı anda ${HUMAN.teamRooms} oyun, ne zaman istersen. Geçişi takımdan herkes taşıyabilir. İstediğin ay bırak.`,
                    )}
                  </small>
                </span>
                <Buy
                  lang={lang}
                  kind="team"
                  how={how}
                  price={t(`${dollars(PRICE.team)} a month`, `ayda ${dollars(PRICE.team)}`)}
                  write={write('Who’s human? For a team')}
                />
              </div>
            </div>
            <p className={p.note}>
              {t(
                'Whoever you invite opens a link and types a name. No account, nothing to install. Nothing you do in the game is kept or learned from, and names are forgotten when it is over.',
                'Çağırdığın kişi bir bağlantı açar ve adını yazar. Hesap yok, kurulum yok. Oyunda yaptıkların saklanmaz, kimse onlardan bir şey öğrenmez; oyun bitince adlar unutulur.',
              )}
            </p>
          </section>
        )}
      </div>
    </Paper>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ACTIONS, NEVER } from '@forenod/taxonomy';
import { here } from '@/server/lang';
import { load } from '@/server/api';
import { where } from '@/server/where';
import { Arrow, me, Paper } from '@/components/Site';
import Connect from '@/components/Connect';
import Guard from '@/components/app/Guard';
import Log from '@/components/app/Log';
import Map from '@/components/app/Map';
import Offer from '@/components/app/Offer';
import Pause from '@/components/app/Pause';
import Yours from '@/components/app/Yours';
import { clock, count, word } from '@/lib/work';
import s from '@/components/app/App.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return { title: t('Today', 'Bugün') };
}
const cap = (x: string) => x.charAt(0).toLocaleUpperCase('tr-TR') + x.slice(1);
const never = ACTIONS.filter((a) => a.grantable === 'never').map((a) => a.id);

export default async function Page({ searchParams }: { searchParams: Promise<{ line?: string }> }) {
  const [{ lang, t }, who, q] = [await here(), await me(), await searchParams];
  const line = /^evt_[\w-]{4,40}$/.test(q.line ?? '') ? q.line! : null;
  if (!who.user) redirect(`/signin?next=${encodeURIComponent(line ? `/app?line=${line}` : '/app')}`);
  const [over, offers, one] = await Promise.all([
    load('/overview'),
    load<any[]>('/offers'),
    line ? load(`/decisions/${line}`) : null,
  ]);
  const o = over.data;
  const tz = (who.user as any).tz as string;
  const pilot = !!who.settings?.pilot || !!who.settings?.hide_p;
  const agents = o.devices.flatMap((d: any) => d.agents as any[]);
  const connected = agents.length > 0;
  const granted = o.standings.filter((x: any) => x.grant && x.level !== 'paused');
  const n = o.decisions as number;
  const shadow = !granted.length && (o.day < 8 || n < 50);
  // an agent in auto mode: plenty done, nothing asked
  const quiet = !n && !granted.length && o.unasked > 1;
  const trust = agents.some((a: any) => a.id === 'codex') && !o.recent.some((r: any) => r.agent === 'codex');
  const managed = agents.some((a: any) => a.managed);
  const seen = o.devices[0]?.seen_at ? Date.parse(o.devices[0].seen_at) : 0;
  const stale = connected && granted.length > 0 && Date.parse(o.now) - seen > 24 * 3_600_000;
  const open = offers.ok && !pilot ? offers.data : [];
  // choices in their own projects they have not said a word about yet
  const { took, alone, waits } = o.forks as { took: number; alone: number; waits: number };
  const forks = took + alone + waits;
  const team = o.forks.lent as { n: number; titles: string[] };
  const [h, lead] = o.hold
    ? [
        t('Automatic answers are off for everybody.', 'Otomatik cevaplar herkes için kapalı.'),
        t(
          'We switched them off ourselves while we look into something. Your agents ask you everything. What you handed over is kept.',
          'Bir şeye bakarken biz kapattık. Ajanların her şeyi sana soruyor. Devrettiklerin duruyor.',
        ),
      ]
    : o.paused
      ? o.paused.why === 'breaker'
        ? [
            t('I’ve paused everything.', 'Her şeyi durdurdum.'),
            t(
              'Two things went wrong this week, so I’ve paused all grants. Review them and resume when you’re ready.',
              'Bu hafta iki şey yanlış gitti, o yüzden bütün izinleri durdurdum. Bak, hazır olunca sürdür.',
            ),
          ]
        : [
            o.paused.until
              ? t(
                  `Paused until ${clock(o.paused.until, lang, tz)}.`,
                  `${clock(o.paused.until, lang, tz)} saatine kadar durdu.`,
                )
              : t('Paused.', 'Durdu.'),
            t('Agents ask as usual.', 'Ajanlar her zamanki gibi soruyor.'),
          ]
      : !connected && forks > 0
        ? [
            t('It asks what you would do.', 'Sen ne yapardın, onu soruyor.'),
            t(
              'Your agent does that without the terminal. With two commands I also learn what you approve there.',
              'Ajanın bunu terminal bağlı olmadan da yapar. İki komutla orada neye evet dediğini de öğrenirim.',
            ),
          ]
        : !connected
          ? [
              t('Play, then connect your agent.', 'Oyna, sonra ajanını bağla.'),
              t(
                'Thirty seconds of play and it starts learning you.',
                'Otuz saniye oyna, seni öğrenmeye başlasın.',
              ),
            ]
          : who.settings?.pilot
            ? [
                t('Only watching.', 'Yalnız izliyorum.'),
                t(
                  `A sealed pilot is running. ${count(o.sealed, lang)} guess${o.sealed === 1 ? '' : 'es'} sealed so far. You’ll see how they went when it ends.`,
                  `Mühürlü bir pilot sürüyor. Şimdiye kadar ${count(o.sealed, lang)} tahmin mühürlendi. Nasıl gittiklerini bitince göreceksin.`,
                ),
              ]
            : open.length
              ? [
                  open.length === 1
                    ? t('I have a question for you.', 'Sana bir sorum var.')
                    : t(
                        `I have ${word(open.length, 'en')} questions for you.`,
                        `Sana ${word(open.length, 'tr')} sorum var.`,
                      ),
                  granted.length
                    ? t(
                        `${cap(word(granted.length, 'en'))} kind${granted.length === 1 ? '' : 's'} of action already run${granted.length === 1 ? 's on its' : ' on their'} own.`,
                        `${cap(word(granted.length, 'tr'))} iş türü zaten kendi başına çalışıyor.`,
                      )
                    : t(
                        'Something is ready to run without asking, if you say so.',
                        'Sen dersen, sormadan çalışmaya hazır bir şey var.',
                      ),
                ]
              : granted.length
                ? [
                    o.autoToday
                      ? t(
                          `I nodded ${o.autoToday} time${o.autoToday === 1 ? '' : 's'} today.`,
                          `Bugün ${o.autoToday} kez baş salladım.`,
                        )
                      : t('Nothing to nod at yet today.', 'Bugün henüz baş sallamadım.'),
                    t(
                      `${cap(word(granted.length, 'en'))} kind${granted.length === 1 ? '' : 's'} of action run${granted.length === 1 ? 's on its' : ' on their'} own. Everything else still asks you.`,
                      `${cap(word(granted.length, 'tr'))} iş türü kendi başına çalışıyor. Gerisi hâlâ sana soruyor.`,
                    ),
                  ]
                : o.practice?.nodded
                  ? [
                      t('I nodded for you.', 'Senin yerine baş salladım.'),
                      t(
                        'In the practice folder only. In your own projects I’m still only watching.',
                        'Yalnız prova klasöründe. Kendi projelerinde hâlâ yalnız izliyorum.',
                      ),
                    ]
                  : quiet
                    ? [
                        t('It hasn’t asked you a thing.', 'Sana hiçbir şey sormadı.'),
                        t(
                          'Your agent rarely asks, so there is little to learn from. Answer the questions it never asked instead. It takes a minute.',
                          'Ajanın pek sormuyor, o yüzden öğrenecek az şey var. Onun yerine sormadığı soruları cevapla. Bir dakika sürer.',
                        ),
                      ]
                    : shadow
                      ? [
                          t('Only watching.', 'Yalnız izliyorum.'),
                          t(
                            `Shadow mode, day ${Math.max(1, Math.min(o.day, 7))} of 7. ${count(o.sealed, lang)} decision${o.sealed === 1 ? '' : 's'} sealed. It approves nothing yet.`,
                            `Gölge modu, 7 günün ${Math.max(1, Math.min(o.day, 7))}. günü. ${count(o.sealed, lang)} karar mühürlü. Henüz hiçbir şeye evet demiyor.`,
                          ),
                        ]
                      : [
                          t('Still asking you.', 'Hâlâ sana soruyorum.'),
                          t(
                            'No action has earned a nod yet. Below is what each one still needs.',
                            'Henüz hiçbir iş baş sallamayı hak etmedi. Her birinin neye ihtiyacı olduğu aşağıda.',
                          ),
                        ];
  // a letter points at one line: if it is no longer among the latest, it is put under them
  const rows = o.recent.slice(0, 5);
  if (one?.ok && !rows.some((r: any) => r.id === line)) rows.push(one.data);
  const d = o.today;
  return (
    <Paper app on="/app">
      <div className={s.guide} data-one-column="">
        <div className={s.top}>
          <h1>{h}</h1>
          <p className={s.lead}>{lead}</p>
          {stale && (
            <p className={s.lead}>
              {t(
                'Your grants have expired on this computer until it reconnects. Agents ask as usual.',
                'Bu bilgisayar yeniden bağlanana kadar izinlerin geçersiz. Ajanlar her zamanki gibi sorar.',
              )}
            </p>
          )}
          {managed && (
            <p className={s.lead}>
              {t(
                'This computer’s agent settings are managed by your organisation. Forenod stays in shadow mode here.',
                'Bu bilgisayardaki ajan ayarlarını kurumun yönetiyor. Forenod burada gölge modunda kalır.',
              )}
            </p>
          )}
          {trust && (
            <p className={s.lead}>
              {t(
                'Codex hasn’t trusted Forenod’s hooks yet. Open Codex and choose “Trust all and continue”.',
                'Codex, Forenod’un kancalarına henüz güvenmedi. Codex’i aç ve “Trust all and continue” seç.',
              )}
            </p>
          )}
        </div>

        <section className={s.step} id="echo" aria-labelledby="echo-title">
          <h2 id="echo-title">
            <span aria-hidden="true">1</span>
            {t('Your echo', 'Yankın')}
          </h2>
          <Yours lang={lang} arrow={<Arrow />} />
        </section>

        <section className={s.step} id="agent" aria-labelledby="agent-title">
          <h2 id="agent-title">
            <span aria-hidden="true">2</span>
            {t('Your agent', 'Ajanın')}
          </h2>
          {!connected ? (
            <Connect lang={lang} where={await where()} />
          ) : (
            <>
              <dl className={s.numbers}>
                <div>
                  <dt>{t(d.decisions === 1 ? 'decision today' : 'decisions today', 'bugünkü karar')}</dt>
                  <dd>{count(d.decisions, lang)}</dd>
                </div>
                {pilot ? (
                  <div>
                    <dt>{t('sealed', 'mühürlü')}</dt>
                    <dd>{count(d.sealed, lang)}</dd>
                  </div>
                ) : (
                  <div>
                    <dt>
                      {d.of
                        ? t(`called right, of ${count(d.of, lang)}`, `bildim, ${count(d.of, lang)} tahminden`)
                        : t('called right', 'bildim')}
                    </dt>
                    <dd>{d.of ? count(d.right, lang) : '–'}</dd>
                  </div>
                )}
                <div>
                  <dt>{t('nodded for you', 'senin yerine')}</dt>
                  <dd>{count(d.nodded, lang)}</dd>
                </div>
                <div>
                  <dt>{t('taken back', 'geri alınan')}</dt>
                  <dd>{count(d.back, lang)}</dd>
                </div>
              </dl>
              <div className={s.acts}>
                <Pause lang={lang} paused={!!o.paused} breaker={o.paused?.why === 'breaker'} />
                {o.unasked > 1 && (
                  <Link className="link" href="/play?back=1">
                    {t('The questions it never asked', 'Sormadığı sorular')}
                  </Link>
                )}
              </div>
            </>
          )}

          {forks > 0 && (
            <p className={s.waits} id="as-you">
              {took + alone
                ? t(
                    `It chose ${took + alone} time${took + alone === 1 ? '' : 's'} as you would${waits ? `; ${waits} wait for you` : ''}.`,
                    `${took + alone} kez senin seçeceğin gibi seçti${waits ? `; ${waits} karar seni bekliyor` : ''}.`,
                  )
                : t(
                    `${cap(word(waits, 'en'))} choice${waits === 1 ? ' waits' : 's wait'} for you.`,
                    `${cap(word(waits, 'tr'))} karar seni bekliyor.`,
                  )}{' '}
              <Link href="/play?turn=1">
                {t('What would you have done?', 'Sen ne yapardın?')} <Arrow />
              </Link>
            </p>
          )}

          {team.n > 0 && (
            <p className={s.waits} id="for-your-team">
              {t(
                `${cap(word(team.n, 'en'))} question${team.n === 1 ? '' : 's'} from your team ${team.n === 1 ? 'waits' : 'wait'} for you.`,
                `Takımından ${word(team.n, 'tr')} soru seni bekliyor.`,
              )}{' '}
              <Link href="/play?turn=1">
                {t('Which way would you go?', 'Sen hangisini seçerdin?')} <Arrow />
              </Link>{' '}
              <Link href="/app/echo">{t('All it was asked', 'Sorulan her şey')}</Link>
            </p>
          )}

          {open.length > 0 && (
            <div className={s.sub} id="offers">
              {open.map((x) => (
                <Offer key={x.id} o={x} lang={lang} fresh={!!who.fresh} />
              ))}
            </div>
          )}

          {connected && (
            <div className={s.sub} id="map">
              <h3>{t('What it may do without asking', 'Sormadan neyi yapabilir')}</h3>
              {o.standings.length ? (
                <Map
                  rows={o.standings}
                  lang={lang}
                  tz={tz}
                  never={never}
                  mute={who.settings?.never_offer ?? []}
                  pilot={pilot}
                  many={new Set(o.standings.map((x: any) => x.agent)).size > 1}
                />
              ) : (
                <p className={s.quiet}>
                  {t(
                    'Nothing yet. In auto mode Claude Code rarely asks: press Shift+Tab until it says manual mode.',
                    'Henüz bir şey yok. Otomatik modda Claude Code pek sormaz: manual mode yazana kadar Shift+Tab’a bas.',
                  )}
                </p>
              )}
              <details className={s.never}>
                <summary>
                  {t('Forenod never automates this', 'Forenod bunları asla kendi başına yaptırmaz')}
                </summary>
                <ul>
                  {Object.values(NEVER).map((r) => (
                    <li key={r.n}>{r[lang]}</li>
                  ))}
                </ul>
              </details>
            </div>
          )}

          {o.ran.length > 0 && (
            <div className={s.sub} id="ran">
              <h3>{t('Done without asking you', 'Sana sormadan yapılanlar')}</h3>
              <Guard guard={o.guard} ran={o.ran.slice(0, 5)} lang={lang} />
            </div>
          )}

          {rows.length > 0 && (
            <div className={s.sub} id="recent">
              <h3>{t('Lately', 'Son kararlar')}</h3>
              <Log
                rows={rows}
                now={o.now}
                lang={lang}
                tz={tz}
                pilot={pilot}
                show={one?.ok ? line! : undefined}
              />
            </div>
          )}

          {o.practice && (
            <p className={s.quiet} id="practice">
              {t('In the practice folder: ', 'Prova klasöründe: ')}
              {[
                t(
                  `${o.practice.asked} question${o.practice.asked === 1 ? '' : 's'}`,
                  `${o.practice.asked} soru`,
                ),
                o.practice.of &&
                  t(
                    `${o.practice.right} of ${o.practice.of} called right`,
                    `${o.practice.of} tahminden ${o.practice.right} doğru`,
                  ),
              ]
                .filter(Boolean)
                .join(', ')}
              {t('. None of it counts outside that folder.', '. Hiçbiri o klasörün dışında sayılmaz.')}
            </p>
          )}
        </section>

        <nav className={s.more} aria-label={t('The rest', 'Gerisi')}>
          <Link href="/app/record">{t('The record', 'Kayıt')}</Link>
          {connected && <Link href="/app/week">{t('The week', 'Bu hafta')}</Link>}
          {connected && <Link href="/app/ask-first">{t('What may ask first', 'Önce sorabilecekler')}</Link>}
          <Link href="/me">{t('You, so far', 'Şimdilik sen')}</Link>
          <Link href="/app/settings">{t('Settings', 'Ayarlar')}</Link>
          <Link href="/app/billing">{t('Billing', 'Ödeme')}</Link>
        </nav>
      </div>
    </Paper>
  );
}

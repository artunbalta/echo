import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ACTIONS, NEVER } from '@forenod/taxonomy';
import { here } from '@/server/lang';
import { load } from '@/server/api';
import { where } from '@/server/where';
import { Arrow, me, Paper } from '@/components/Site';
import Connect from '@/components/Connect';
import Curve from '@/components/app/Curve';
import Desk from '@/components/app/Desk';
import Guard from '@/components/app/Guard';
import Log from '@/components/app/Log';
import Map from '@/components/app/Map';
import Offer from '@/components/app/Offer';
import Pause from '@/components/app/Pause';
import { clock, count, day, word } from '@/lib/work';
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
              t('Connect your agent.', 'Ajanını bağla.'),
              t(
                'Two commands in your terminal. This page notices by itself.',
                'Terminalinde iki komut. Bu sayfa kendiliğinden fark eder.',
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
  const rows = o.recent.slice(0, 12);
  if (one?.ok && !rows.some((r: any) => r.id === line)) rows.push(one.data);
  const d = o.today;
  const all = [
    t(
      `${count(o.decisions, lang)} decision${o.decisions === 1 ? '' : 's'}`,
      `${count(o.decisions, lang)} karar`,
    ),
    pilot
      ? t(`${count(o.sealed, lang)} sealed`, `${count(o.sealed, lang)} mühürlü`)
      : o.accuracy.n
        ? t(
            `${count(o.accuracy.right, lang)} of ${count(o.accuracy.n, lang)} called right`,
            `${count(o.accuracy.n, lang)} tahminden ${count(o.accuracy.right, lang)} doğru`,
          )
        : '',
    o.nodded ? t(`${count(o.nodded, lang)} nodded for you`, `${count(o.nodded, lang)} kez senin yerine`) : '',
    o.back ? t(`${count(o.back, lang)} taken back`, `${count(o.back, lang)} geri alınan`) : '',
  ]
    .filter(Boolean)
    .join(', ');
  const last =
    o.recent.find((r: any) => r.status === 'open' && Date.parse(o.now) - Date.parse(r.at) < 3_600_000) ??
    o.recent[0] ??
    null;
  return (
    <Paper app on="/app">
      <div className={s.head}>
        <div>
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
          {connected && (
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
              {o.firstAt && o.day > 1 && (
                <p className={s.since}>
                  {t(
                    `Since ${day(o.firstAt, lang, tz)}: ${all}.`,
                    `${day(o.firstAt, lang, tz)} gününden beri: ${all}.`,
                  )}{' '}
                  <Link href="/app/week">{t('The week', 'Bu hafta')}</Link>
                </p>
              )}
              <div className={s.acts}>
                {quiet && (
                  <Link className="btn" href="/play?back=1">
                    {t('The questions it never asked', 'Sormadığı sorular')}
                  </Link>
                )}
                <Pause lang={lang} paused={!!o.paused} breaker={o.paused?.why === 'breaker'} />
                {!quiet && o.unasked > 1 && (
                  <Link className="link" href="/play?back=1">
                    {t('The questions it never asked', 'Sormadığı sorular')}
                  </Link>
                )}
                <Link className="link" href="/play?daily=1">
                  {t('Today’s three scenes', 'Bugünün üç sahnesi')}
                </Link>
              </div>
            </>
          )}
        </div>
        <Desk lang={lang} last={last} tz={tz} waiting={connected} pilot={pilot} />
      </div>

      {forks > 0 && (
        <section className={s.part} id="as-you">
          <div className={s.offer}>
            <div>
              <h3>
                {took + alone
                  ? t(
                      `Your agent made ${[
                        took && `${word(took, 'en')} choice${took === 1 ? '' : 's'} for you`,
                        alone &&
                          `${word(alone, 'en')}${took ? '' : ` choice${alone === 1 ? '' : 's'}`} by itself`,
                      ]
                        .filter(Boolean)
                        .join(
                          waits ? ', ' : ' and ',
                        )}${waits ? `${took && alone ? ',' : ''} and left ${word(waits, 'en')} to you` : ''}.`,
                      `Ajanın ${[
                        took && `senin yerine ${word(took, 'tr')}`,
                        alone && `kendi başına ${word(alone, 'tr')}`,
                      ]
                        .filter(Boolean)
                        .join(
                          ', ',
                        )} karar verdi${waits ? `, ${word(waits, 'tr')} kararı sana bıraktı` : ''}.`,
                    )
                  : t(
                      `${cap(word(waits, 'en'))} choice${waits === 1 ? ' is' : 's are'} waiting for you.`,
                      `${cap(word(waits, 'tr'))} karar seni bekliyor.`,
                    )}
              </h3>
              <p>
                {o.forks.titles.map((x: string) => `“${x}”`).join(', ')}
                {forks > o.forks.titles.length &&
                  t(
                    ` and ${word(forks - o.forks.titles.length, 'en')} more`,
                    ` ve ${word(forks - o.forks.titles.length, 'tr')} tane daha`,
                  )}
              </p>
            </div>
            <div className={s.choices}>
              <Link href="/play?turn=1">
                {t('What would you have done?', 'Sen ne yapardın?')} <Arrow />
              </Link>
              <Link href="/me#work">{t('All it has asked', 'Bütün sordukları')}</Link>
            </div>
          </div>
        </section>
      )}

      {team.n > 0 && (
        <section className={s.part} id="for-your-team">
          <div className={s.offer}>
            <div>
              <h3>
                {t(
                  `${cap(word(team.n, 'en'))} question${team.n === 1 ? '' : 's'} from your team ${team.n === 1 ? 'is' : 'are'} waiting for you.`,
                  `Takımından ${word(team.n, 'tr')} soru seni bekliyor.`,
                )}
              </h3>
              <p>
                {team.titles.map((x) => `“${x}”`).join(', ')}
                {team.n > team.titles.length &&
                  t(
                    ` and ${word(team.n - team.titles.length, 'en')} more`,
                    ` ve ${word(team.n - team.titles.length, 'tr')} tane daha`,
                  )}
              </p>
            </div>
            <div className={s.choices}>
              <Link href="/play?turn=1">
                {t('Which way would you go?', 'Sen hangisini seçerdin?')} <Arrow />
              </Link>
              <Link href="/app/echo">{t('All your echo was asked', 'Yankına sorulan her şey')}</Link>
            </div>
          </div>
        </section>
      )}

      {!connected && (
        <section className={s.part}>
          <Connect lang={lang} where={await where()} />
        </section>
      )}

      {open.length > 0 && (
        <section className={s.part} id="offers">
          {open.map((x) => (
            <Offer key={x.id} o={x} lang={lang} fresh={!!who.fresh} />
          ))}
        </section>
      )}

      {o.practice && (
        <section className={s.part} id="practice">
          <div className={s.partHead}>
            <h2>{t('In the practice folder', 'Prova klasöründe')}</h2>
          </div>
          <p className={s.quiet} style={{ marginBottom: 18 }}>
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
              o.practice.nodded &&
                t(`${o.practice.nodded} nodded for you`, `${o.practice.nodded} kez senin yerine`),
            ]
              .filter(Boolean)
              .join(', ')}
            {t('. None of it counts outside that folder.', '. Hiçbiri o klasörün dışında sayılmaz.')}
          </p>
          {o.practice.rows.length > 0 && (
            <Map
              rows={o.practice.rows}
              lang={lang}
              tz={tz}
              never={never}
              mute={[]}
              pilot={pilot}
              many={new Set(o.practice.rows.map((x: any) => x.agent)).size > 1}
              practice
            />
          )}
        </section>
      )}

      {connected && (
        <section className={s.part} id="map">
          <div className={s.partHead}>
            <h2>{t('What it may do', 'Neyi yapabilir')}</h2>
          </div>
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
                'Nothing has been asked yet. Claude Code in auto mode rarely asks, so Forenod sees little to learn from. Press Shift+Tab in Claude Code until it says manual mode.',
                'Henüz bir şey sorulmadı. Claude Code otomatik modda çok az sorar, o yüzden Forenod’un öğreneceği az şey olur. Claude Code’da manual mode yazana kadar Shift+Tab’a bas.',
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
        </section>
      )}

      {o.ran.length > 0 && (
        <section className={s.part} id="ran">
          <div className={s.partHead}>
            <h2>{t('Without asking you', 'Sana sormadan')}</h2>
            <span className={s.links}>
              {o.unasked > 1 && (
                <Link href="/play?back=1">{t('The questions it never asked', 'Sormadığı sorular')}</Link>
              )}
              <Link href="/app/ask-first">{t('All of them', 'Hepsi')}</Link>
            </span>
          </div>
          <p className={s.quiet} style={{ marginBottom: 18 }}>
            {t(
              'Your agent did these by its own settings. Forenod can make it ask.',
              'Ajanın bunları kendi ayarlarına göre yaptı. Forenod sormasını sağlayabilir.',
            )}
            {o.refused > 0 &&
              t(
                ` Auto mode itself said no ${o.refused === 1 ? 'once' : `${count(o.refused, lang)} times`} this month.`,
                ` Otomatik mod bu ay ${count(o.refused, lang)} kez kendisi hayır dedi.`,
              )}
          </p>
          <Guard guard={o.guard} ran={o.ran.slice(0, 5)} lang={lang} />
        </section>
      )}

      {!pilot && o.days.length > 1 && (
        <section className={s.part} id="curve">
          <div className={s.partHead}>
            <h2>{t('How often I’m right', 'Ne kadar doğru biliyorum')}</h2>
            <Link href="/app/week">{t('This week’s report', 'Bu haftanın raporu')}</Link>
          </div>
          <Curve days={o.days} lang={lang} />
        </section>
      )}

      {rows.length > 0 && (
        <section className={s.part} id="recent">
          <div className={s.partHead}>
            <h2>{t('Lately', 'Son kararlar')}</h2>
            <Link href="/app/record">{t('The whole record', 'Kaydın tamamı')}</Link>
          </div>
          <Log rows={rows} now={o.now} lang={lang} tz={tz} pilot={pilot} show={one?.ok ? line! : undefined} />
        </section>
      )}
    </Paper>
  );
}

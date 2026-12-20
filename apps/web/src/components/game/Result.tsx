'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ask, Refused } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { word } from '@/lib/work';
import { Icon } from './Shell';
import { Directions, Whens, waysText } from './Known';
import Point from './Point';
import { Send } from './Send';
import type { Asked, Mark, Result as R, Who } from './types';
import s from './Game.module.css';

const list = (xs: string[], l: Lang) => new Intl.ListFormat(l, { type: 'conjunction' }).format(xs);

/** An address, and what was played belongs to somebody. */
function Save({ lang, github }: { lang: Lang; github: boolean }) {
  const t = sayIn(lang);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const [sent, setSent] = useState<{
    url?: string;
    sent?: boolean;
    /** accounts open by turns */ gate?: boolean;
  } | null>(null);
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setBad('');
    try {
      setSent(await ask('/game/claim', { email, next: '/connect' }));
    } catch (x) {
      setBad(oops((x as Refused).code, lang, (x as Refused).message));
    } finally {
      setBusy(false);
    }
  };
  if (sent)
    return (
      <div className={`${s.save} rise`} role="status">
        <p className={s.says}>
          {sent.sent === false && !sent.gate
            ? t('No mail leaves this computer.', 'Bu bilgisayardan posta çıkmaz.')
            : t('Look in your inbox.', 'Gelen kutuna bak.')}
        </p>
        <p className={s.small}>
          {sent.gate
            ? t(
                `We wrote to ${email}. If your place is open, the letter saves this game. If not, it says so, and what you played is kept for thirty days.`,
                `${email} adresine yazdık. Yerin açıksa mektup bu oyunu saklar. Değilse bunu söyler; oynadığın da otuz gün durur.`,
              )
            : sent.sent === false && !sent.url
              ? t(
                  'The link is in the window where Forenod is running.',
                  'Bağlantı, Forenod’un çalıştığı pencerede yazıyor.',
                )
              : sent.url
                ? t('So here is the link we would have sent.', 'O yüzden göndereceğimiz bağlantı burada.')
                : t(
                    `We sent a link to ${email}. It works once, for twenty minutes.`,
                    `${email} adresine bir bağlantı gönderdik. Bir kez ve yirmi dakika boyunca çalışır.`,
                  )}
        </p>
        {sent.url && (
          <a className="btn" href={sent.url}>
            {t('Open the link', 'Bağlantıyı aç')} <Icon />
          </a>
        )}
      </div>
    );
  return (
    <form className={s.save} onSubmit={go}>
      <div className="mail">
        <label className="hush" htmlFor="keep">
          {t('Your email', 'E-posta adresin')}
        </label>
        <input
          id="keep"
          type="email"
          required
          autoComplete="email"
          placeholder={t('Your email', 'E-posta adresin')}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button disabled={busy}>{t('Save my record', 'Kaydımı sakla')}</button>
      </div>
      <p className={s.small}>
        {bad ||
          t(
            'You get a sign-in link. What you just played becomes yours.',
            'Sana bir giriş bağlantısı gelir. Az önce oynadığın senin olur.',
          )}
        {github && !bad && (
          <>
            {' '}
            <a href="/v1/auth/github/start?next=/connect">{t('Or use GitHub', 'Ya da GitHub kullan')}</a>
          </>
        )}
      </p>
    </form>
  );
}

/** Would you have said so yourself? Kept apart from what was played, to compare the two. */
function Self({ lang, asked }: { lang: Lang; asked: Asked[] }) {
  const t = sayIn(lang);
  const [said, setSaid] = useState<Record<string, string>>({});
  const [bad, setBad] = useState('');
  const say = async (q: string, v: string) => {
    const all = { ...said, [q]: v };
    setSaid(all);
    setBad('');
    try {
      await ask('/game/self', {
        ...(all.q1 ? { q1: all.q1 } : {}),
        ...(all.q2 ? { q2: +all.q2 } : {}),
        ...(all.q3 ? { q3: +all.q3 } : {}),
      });
    } catch (e) {
      setBad(oops((e as Refused).code, lang));
    }
  };
  const done = asked.every((q) => said[q.id]);
  return (
    <details className={s.more}>
      <summary>{t('What would you have said about yourself?', 'Sen kendin için ne derdin?')}</summary>
      <div>
        {asked.map((q) => {
          const scale = q.id !== 'q1';
          return (
            <fieldset key={q.id} className={scale ? s.scale : s.three}>
              <legend>
                {q.text[lang]}
                {!scale && lang === 'en' ? ' …' : ''}
              </legend>
              <div>
                {q.options.map((o) => (
                  <label key={o.id}>
                    <input
                      className="hush"
                      type="radio"
                      name={q.id}
                      value={o.id}
                      checked={said[q.id] === o.id}
                      onChange={() => void say(q.id, o.id)}
                    />
                    <span>{scale ? o.id : o.label[lang]}</span>
                  </label>
                ))}
              </div>
              {scale && (
                <p aria-hidden="true">
                  <i>{q.options[0]!.label[lang]}</i>
                  <i>{q.options.at(-1)!.label[lang]}</i>
                </p>
              )}
            </fieldset>
          );
        })}
        <p className={s.small} role="status">
          {bad ||
            (done
              ? t(
                  'Thank you. I go by what you did, and keep this beside it.',
                  'Teşekkürler. Ben yaptığına bakıyorum, bunu da yanında saklıyorum.',
                )
              : t(
                  'Optional. I go by what you did, not by what you say here.',
                  'İstersen. Ben yaptığına bakarım, burada söylediğine değil.',
                ))}
        </p>
      </div>
    </details>
  );
}

const big = (x: string): string => x.charAt(0).toLocaleUpperCase('tr') + x.slice(1);
/** The line at the top: who they are, what became clearer, or what the agent did for them. */
function headline(r: R, lang: Lang): string[] {
  const t = sayIn(lang);
  // nothing of their own agents this time, only what teammates had brought to their echo
  if (r.turn?.lent && !r.turn.asked) {
    const { asked, said, same, would } = r.turn.lent;
    return [
      t(
        `You settled ${word(asked, 'en')} ${asked === 1 ? 'question' : 'questions'} for your team.`,
        `Takımın için ${word(asked, 'tr')} soruya karar verdin.`,
      ),
      !said
        ? t(
            'Your echo didn’t know. Now it knows a little more.',
            'Yankın bilmiyordu. Şimdi biraz daha biliyor.',
          )
        : would
          ? // some of it was never said to anybody: it only kept score
            same === said
            ? t(
                said === 1
                  ? 'Your echo would have said the same.'
                  : 'Your echo would have said the same each time.',
                said === 1 ? 'Yankın da öyle derdi.' : 'Yankın her seferinde aynısını derdi.',
              )
            : t(
                `Of the ${word(said, 'en')} it was sure of, your echo got ${same ? word(same, 'en') : 'none'} right.`,
                same
                  ? `Yankın emin olduğu ${word(said, 'tr')} sorunun ${word(same, 'tr')} tanesini bildi.`
                  : `Yankın emin olduğu ${word(said, 'tr')} sorunun hiçbirini bilemedi.`,
              )
          : same === said
            ? t(
                said === 1 ? 'Your echo had said the same.' : 'Your echo had said the same each time.',
                said === 1 ? 'Yankın da öyle demişti.' : 'Yankın her seferinde aynısını demişti.',
              )
            : same
              ? t(
                  `Of the ${word(said, 'en')} it had answered, your echo got ${word(same, 'en')} right.`,
                  `Yankın cevapladığı ${word(said, 'tr')} sorunun ${word(same, 'tr')} tanesini bildi.`,
                )
              : t('Your echo had said otherwise.', 'Yankın başka türlü demişti.'),
    ];
  }
  if (r.turn)
    return r.turn.taken
      ? [
          t(
            `It made ${word(r.turn.taken, 'en')} ${r.turn.taken === 1 ? 'decision' : 'decisions'} for you.`,
            `Senin yerine ${word(r.turn.taken, 'tr')} karar verdi.`,
          ),
          r.turn.same === r.turn.taken
            ? t(
                r.turn.taken === 1 ? 'You would have done the same.' : 'You would have made them all.',
                r.turn.taken === 1 ? 'Sen de öyle yapardın.' : 'Hepsi senin yapacağındı.',
              )
            : r.turn.same
              ? t(
                  `You would have made ${word(r.turn.same, 'en')} of them.`,
                  `${big(word(r.turn.same, 'tr'))} tanesini sen de öyle verirdin.`,
                )
              : t('You would have gone another way.', 'Sen başka yoldan giderdin.'),
        ]
      : r.turn.alone
        ? [
            t(
              `It made ${word(r.turn.alone, 'en')} ${r.turn.alone === 1 ? 'choice' : 'choices'} by itself.`,
              `Kendi başına ${word(r.turn.alone, 'tr')} karar verdi.`,
            ),
            t('Now I know you a little better there.', 'Artık orada seni biraz daha tanıyorum.'),
          ]
        : [
            t(
              `You made ${r.turn.asked === 1 ? 'the choice' : `all ${word(r.turn.asked, 'en')}`} yourself.`,
              r.turn.asked === 1
                ? 'Kararı sen verdin.'
                : `${big(word(r.turn.asked, 'tr'))} kararı da sen verdin.`,
            ),
            t('Your agent can go on.', 'Ajanın devam edebilir.'),
          ];
  if (r.kind !== 'onboarding')
    return [
      r.cleared.length
        ? t(`Clearer now: ${r.cleared[0]}.`, `Şimdi daha net: ${r.cleared[0]}.`)
        : t('That was you, as I know you.', 'Bu, bildiğim sendin.'),
    ];
  return r.portrait?.lines.length
    ? r.portrait.lines
    : [t('You are hard to read. I like that.', 'Seni okumak zor. Bunu sevdim.')];
}

export default function Result({
  lang,
  r,
  marks,
  who,
  github,
}: {
  lang: Lang;
  r: R;
  marks: Mark[];
  who: Who | null;
  github: boolean;
}) {
  const t = sayIn(lang);
  const first = r.kind === 'onboarding';
  const turn = r.turn;
  const k = r.called,
    n = r.of,
    b = r.baseline;
  const p = r.portrait;
  const plain =
    k > b
      ? t(
          `Naming what I expect most people to choose would have called ${b}.`,
          `Çoğu insanın seçeceğini düşündüğüm şeyi söyleseydim ${b} tane bilirdim.`,
        )
      : t(
          `Naming what I expect most people to choose would have called ${b}${k === b ? ' too' : ''}. The more you play, the better I do.`,
          `Çoğu insanın seçeceğini düşündüğüm şeyi söyleseydim ${k === b ? 'de ' : ''}${b} tane bilirdim. Oynadıkça daha iyi bilirim.`,
        );
  const brag = t(
    `Forenod called ${k} of ${n} of my choices. Can it call yours?`,
    `Forenod ${n} seçimimin ${k} tanesini bildi. Seninkileri bilebilir mi?`,
  );
  const share = async () => (await ask<{ url: string }>('/game/share', { session: r.session })).url;
  const [was, now] = r.ways;
  const more = (
    <a className="btn" href="/play?more=1">
      {t('Five more', 'Beş seçim daha')} <Icon />
    </a>
  );
  return (
    <div className={s.stage}>
      <section className={s.result} data-result={`${k}/${n}`} data-kind={r.kind}>
        <div className={s.verdict}>
          <div className={s.who}>
            <div className={s.time}>
              {turn && !turn.asked
                ? t('For your team', 'Takımın için')
                : turn
                  ? t('What your agent decided', 'Ajanının kararları')
                  : first
                    ? t('The far shore', 'Karşı kıyı')
                    : r.kind === 'daily'
                      ? t('Today’s ferry', 'Bugünkü vapur')
                      : t('You, so far', 'Şimdilik sen')}
              {r.kind === 'daily' && r.streak > 1 && (
                <>
                  <span />
                  {t(`${r.streak} days in a row`, `${r.streak} gündür üst üste`)}
                </>
              )}
            </div>
            <h1>
              {headline(r, lang).map((x) => (
                <span key={x}>{x} </span>
              ))}
            </h1>
            {!first && !!p?.lines.length && <p className={s.says}>{p.lines.join(' ')}</p>}
          </div>
          {!!p?.rules.length && (
            <div className={s.first}>
              <h2>{t('What you put first, and when', 'Neyi ne zaman öne koyuyorsun')}</h2>
              <Whens is={p} lang={lang} />
            </div>
          )}
          <div className={s.onto}>
            {who ? (
              <div className={s.onward}>
                {turn?.left ? (
                  <a className="btn" href="/play?turn=1">
                    {t(`The other ${turn.left}`, `Kalan ${turn.left} karar`)} <Icon />
                  </a>
                ) : turn || (first && who.linked) || r.kind === 'daily' ? (
                  <Link className="btn" href="/app" prefetch={false}>
                    {t('Back to today', 'Bugüne dön')} <Icon />
                  </Link>
                ) : first ? (
                  <Link className="btn" href="/connect" prefetch={false}>
                    {t('Connect my agent', 'Ajanımı bağla')} <Icon />
                  </Link>
                ) : (
                  more
                )}
                <p className={s.links}>
                  {(turn || first || r.kind === 'daily') && (
                    <a className="link" href="/play?more=1">
                      {t('Five more', 'Beş seçim daha')}
                    </a>
                  )}
                  <Link className="link" href="/me" prefetch={false}>
                    {t('See all of you', 'Hepsini gör')}
                  </Link>
                </p>
              </div>
            ) : (
              <>
                <Save lang={lang} github={github} />
                <p className={s.links}>
                  <a className="link" href="/play?more=1">
                    {t('Five more first', 'Önce beş seçim daha')}
                  </a>
                  <Link className="link" href="/me" prefetch={false}>
                    {t('See all of you', 'Hepsini gör')}
                  </Link>
                </p>
              </>
            )}
          </div>
          {!turn && (n >= 3 || r.total >= 6) && (
            <div className={s.sends}>
              {n >= 3 && (
                <Send lang={lang} label={t('Share the number', 'Sayıyı paylaş')} text={brag} make={share} />
              )}
              {r.total >= 6 && (
                <Send
                  lang={lang}
                  label={t('Dare a friend to guess you', 'Bir arkadaşına meydan oku')}
                  text={t(
                    'Six choices I made on the last ferry. Can you guess me better than Forenod did?',
                    'Son vapurda altı seçim yaptım. Beni Forenod’dan iyi tahmin edebilir misin?',
                  )}
                  make={async () => (await ask<{ url: string }>('/duels', {})).url}
                  pass
                  note={t(
                    'They see six of the questions you answered, guess you, and then see what you chose.',
                    'Cevapladığın altı soruyu görür, seni tahmin eder, sonra ne seçtiğini görür.',
                  )}
                />
              )}
            </div>
          )}
        </div>
        <div className={s.details}>
          {r.trail && p && (
            <div className={s.map}>
              <Point way={r.trail} lang={lang} />
              <p className={s.says}>{waysText(p.ways, lang)}</p>
              <p className={s.small}>
                {first
                  ? t(
                      'Your point began where everybody stands, and each choice pushed it a little. Paper has room for two directions at a time, so turn it.',
                      'Noktan herkesin durduğu yerden başladı, her seçimin onu biraz itti. Kâğıda aynı anda iki yön sığıyor. Çevir, ötekiler çıksın.',
                    )
                  : now > was
                    ? t(
                        `It was ${was} before this. The ring is where you stood then.`,
                        `Bundan önce ${was} idi. Halka, o zaman durduğun yer.`,
                      )
                    : t('The ring is where you stood before this.', 'Halka, bundan önce durduğun yer.')}
              </p>
            </div>
          )}
          <div className={s.score}>
            <h2>
              {turn
                ? t(`I called ${k} of ${n}`, `${n} kararın ${k} tanesini bildim`)
                : t(`I called ${k} of your ${n} choices`, `${n} seçiminin ${k} tanesini bildim`)}
            </h2>
            {marks.length > 0 && (
              <div className={s.strip} aria-hidden="true">
                {marks.map((m, i) => (
                  <i
                    key={i}
                    data-m={m === null ? 'none' : m ? 'yes' : 'no'}
                    style={{ animationDelay: `${i * 45}ms` }}
                  />
                ))}
              </div>
            )}
            <p className={s.small}>
              {first
                ? plain
                : turn
                  ? t(
                      'Each guess was sealed the moment an agent asked.',
                      'Her tahmin, bir ajan sorduğu anda mühürlendi.',
                    )
                  : t('Each one was sealed before you chose.', 'Her biri sen seçmeden önce mühürlendi.')}
            </p>
            {!!turn?.lent && !!turn.asked && (
              <p className={s.small}>
                {t(
                  `${big(word(turn.lent.asked, 'en'))} of them ${turn.lent.asked === 1 ? 'was' : 'were'} for your team. They will hear what you chose.`,
                  `${big(word(turn.lent.asked, 'tr'))} tanesi takımın içindi. Ne seçtiğini öğrenecekler.`,
                )}
              </p>
            )}
            {!!turn?.alone && !!turn.taken && (
              <p className={s.small}>
                {t(
                  `It made ${word(turn.alone, 'en')} by itself, where I did not know you yet. Now I know a little more.`,
                  `${big(word(turn.alone, 'tr'))} kararı kendi başına verdi, orada seni henüz tanımıyordum. Şimdi biraz daha tanıyorum.`,
                )}
              </p>
            )}
            {!!r.daily?.closer.length && (
              <p className={s.small}>
                {t(
                  `Closest to an offer: ${list(r.daily.closer, 'en')}.`,
                  `Teklife en yakın olanlar: ${list(r.daily.closer, 'tr')}.`,
                )}
              </p>
            )}
          </div>
          <div className={s.folds}>
            {r.surprises.length > 0 && (
              <details className={s.more}>
                <summary>{t('Where you surprised me', 'Beni şaşırttığın yer')}</summary>
                <ul className={s.receipts}>
                  {r.surprises.map((x) => (
                    <li key={x.title}>
                      <b>{x.title}</b>
                      <p>
                        {t(
                          `I guessed ${x.said}.`,
                          `${x.said.charAt(0).toLocaleUpperCase('tr-TR')}${x.said.slice(1)} bekliyordum.`,
                        )}
                      </p>
                      <p>
                        {t('You chose: ', 'Sen seçtin: ')}
                        <em>{x.did}</em>
                      </p>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {!!p?.known.length && (
              <details className={s.more}>
                <summary>
                  {t('Every direction, and where I got it', 'Bütün yönler ve nereden bildiğim')}
                </summary>
                <Directions known={p.known} lang={lang} />
              </details>
            )}
            {r.self && <Self lang={lang} asked={r.self} />}
          </div>
        </div>
      </section>
    </div>
  );
}

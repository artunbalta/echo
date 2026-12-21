'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ask, Refused } from '@/lib/api';
import { oops } from '@/lib/oops';
import { OPEN_VILLAGE_PATH } from '@/lib/openVillage';
import { sayIn, type Lang } from '@/lib/say';
import { Head } from '../ink/Head';
import Plate from '../ink/Plate';
import { Icon, Shell } from './Shell';
import Scene, { type Told } from './Scene';
import { Pass, Ways } from './Send';
import s from './Game.module.css';

interface Round extends Omit<Told, 'id'> {
  i: number;
  chose?: string;
  forenod?: string;
  friend?: string;
}
export interface DuelOf {
  id: string;
  name: string | null;
  mine: boolean;
  friend: string | null;
  done: boolean;
  scenes: Round[];
  score?: { friend: number; forenod: number; of: number };
}

/** A friend guesses six choices that Forenod guessed too. Who knows them better? */
export default function Duel({
  lang,
  duel,
  url,
  here = false,
}: {
  lang: Lang;
  duel: DuelOf;
  url: string;
  /** the phone was passed to the friend, so this is the friend now, whoever the browser belongs to */ here?: boolean;
}) {
  const t = sayIn(lang);
  const [d, setD] = useState(duel);
  const [i, setI] = useState(-1);
  const [answers, setAnswers] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [bad, setBad] = useState('');
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => setD(duel), [duel]);
  const them = d.name ?? t('your friend', 'arkadaşın');
  const n = d.scenes.length;
  const sc = d.scenes[i];
  const pick = useCallback((o: string) => {
    setPicked(o);
    timer.current = setTimeout(() => {
      setAnswers((a) => [...a, o]);
      setPicked(null);
      setI((x) => x + 1);
      document.getElementById('deck')?.scrollTo(0, 0);
    }, 420);
  }, []);
  useEffect(() => {
    if (!sc || picked) return;
    const press = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const k = '123'.includes(e.key) ? '123'.indexOf(e.key) : 'abc'.indexOf(e.key.toLowerCase());
      if (e.key.length === 1 && k >= 0 && sc.options[k]) {
        e.preventDefault();
        pick(sc.options[k]!.id);
      }
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [sc, picked, pick]);
  const open = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setBad('');
    try {
      setD(await ask<DuelOf>(`/duels/${d.id}`, { name, answers }));
    } catch (x) {
      setBad(oops((x as Refused).code, lang, (x as Refused).message));
    } finally {
      setBusy(false);
    }
  };

  if (d.done && d.score) {
    const { friend, forenod, of } = d.score;
    const who = d.friend ?? (d.mine ? t('Your friend', 'Arkadaşın') : t('You', 'Sen'));
    const label = (r: Round, id?: string) => r.options.find((o) => o.id === id)?.label ?? '';
    const title =
      friend === forenod
        ? t(`A draw, ${friend} all.`, `Berabere: ${friend} – ${forenod}.`)
        : friend > forenod
          ? t(`${who} won.`, `${who} ${who === 'Sen' ? 'kazandın' : 'kazandı'}.`)
          : t('Forenod won.', 'Forenod kazandı.');
    return (
      <Shell lang={lang} home="/" over>
        <div className={s.stage}>
          <section className={s.result} data-duel={`${friend}/${forenod}`}>
            <div className={s.verdict}>
              <div className={s.time}>
                {d.mine
                  ? t('Who knows you better', 'Seni kim daha iyi tanıyor')
                  : t('Who knows them better', 'Onu kim daha iyi tanıyor')}
                <span />
                {t(`${of} choices`, `${of} seçim`)}
              </div>
              <h1>{title}</h1>
              <div className={s.versus}>
                <div>
                  <span>{who}</span>
                  <b>{friend}</b>
                </div>
                <div>
                  <span>Forenod</span>
                  <b>{forenod}</b>
                </div>
              </div>
              <div className={s.onward}>
                <Link className="btn" href={OPEN_VILLAGE_PATH} prefetch={false}>
                  {d.mine
                    ? t('Enter the world', 'Dünyaya gir')
                    : t('Can it call yours?', 'Seninkini bilir mi?')}{' '}
                  <Icon />
                </Link>
              </div>
            </div>
            <div className={s.details}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th scope="col" />
                    <th scope="col">{d.mine ? t('You chose', 'Sen seçtin') : t('The choice', 'Seçim')}</th>
                    <th scope="col">{who}</th>
                    <th scope="col">Forenod</th>
                  </tr>
                </thead>
                <tbody>
                  {d.scenes.map((r) => (
                    <tr key={r.i}>
                      <th scope="row">{r.title}</th>
                      <td>{label(r, r.chose)}</td>
                      <td data-hit={r.friend === r.chose || undefined}>{label(r, r.friend)}</td>
                      <td data-hit={r.forenod === r.chose || undefined}>{label(r, r.forenod)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </Shell>
    );
  }
  if (d.mine && !here)
    return (
      <Shell lang={lang} home="/app">
        <div className={s.stage}>
          <section className={s.scene}>
            <div className={s.art}>
              <div className={s.drawing}>
                <Plate name="bottle" lang={lang} />
              </div>
            </div>
            <div className={s.prompt}>
              <div className={s.time}>{t('Waiting for your friend', 'Arkadaşını bekliyor')}</div>
              <h1>{t('Nobody has guessed you yet.', 'Seni henüz kimse tahmin etmedi.')}</h1>
              <p className={s.body}>
                {t(
                  'Send them this. They see six of your questions, guess you, and then this page shows who knows you better.',
                  'Bunu ona gönder. Altı soruyu görür, seni tahmin eder, sonra bu sayfa seni kimin daha iyi tanıdığını gösterir.',
                )}
              </p>
              <div className={s.sends}>
                <div className={s.send}>
                  <Pass url={url} lang={lang} />
                  <h3 className={s.by}>{t('Send a private link', 'Bağlantıyla davet et')}</h3>
                  <Ways
                    url={url}
                    lang={lang}
                    text={t(
                      'Six choices I made on the last ferry. Can you guess me better than Forenod did?',
                      'Son vapurda altı seçim yaptım. Beni Forenod’dan iyi tahmin edebilir misin?',
                    )}
                  />
                </div>
              </div>
            </div>
          </section>
        </div>
      </Shell>
    );
  return (
    <Shell lang={lang} home="/" marks={answers.map(() => null)} of={n}>
      <div className={s.stage}>
        {sc ? (
          <Scene
            key={sc.i}
            lang={lang}
            scene={{ ...sc, id: `duel-${sc.i}` }}
            picked={picked}
            pick={pick}
            meta={
              <>
                {t(`What did ${them} say?`, `${d.name ?? 'Arkadaşın'} ne dedi?`)}
                <span />
                {i + 1} / {n}
              </>
            }
          >
            <div className={s.sealed}>
              <p className={s.line}>
                <Head className={s.head} does="yes" />
                <span>
                  {t('I guessed this one too. Mine is sealed.', 'Bunu ben de tahmin ettim. Benimki mühürlü.')}
                </span>
              </p>
            </div>
          </Scene>
        ) : (
          <section className={s.scene}>
            <div className={s.art}>
              <div className={s.drawing}>
                <Plate name={i < 0 ? 'letters' : 'envelope'} id={i < 0 ? '' : 'letter.easy'} lang={lang} />
              </div>
            </div>
            <div className={s.prompt}>
              {i < 0 ? (
                <>
                  <div className={s.time}>
                    {t('The Last Ferry', 'Son Vapur')}
                    <span />
                    {t('a dare', 'bir meydan okuma')}
                  </div>
                  <h1>
                    {d.name
                      ? t(`How well do you know ${d.name}?`, `${d.name} adlı arkadaşını ne kadar tanıyorsun?`)
                      : t('How well do you know your friend?', 'Arkadaşını ne kadar tanıyorsun?')}
                  </h1>
                  <p className={s.body}>
                    {t(
                      `Six small decisions. Say what ${them} said. I guessed them too, before they were made. Then we count.`,
                      'Altı küçük karar. Arkadaşının ne dediğini söyle. Ben de seçilmeden önce tahmin etmiştim. Sonra sayarız.',
                    )}
                  </p>
                  <div className={s.onward}>
                    <button type="button" className="btn" onClick={() => setI(0)}>
                      {t('Guess', 'Tahmin et')} <Icon />
                    </button>
                  </div>
                </>
              ) : (
                <form onSubmit={open}>
                  <div className={s.time}>{t('Six guesses in', 'Altı tahmin tamam')}</div>
                  <h1>{t('Open both envelopes.', 'İki zarfı da aç.')}</h1>
                  <p className={s.body}>
                    {t(
                      'Your friend will see what you guessed. A name is optional.',
                      'Arkadaşın tahminlerini görecek. Adını yazmak zorunda değilsin.',
                    )}
                  </p>
                  <div className={`mail ${s.name}`}>
                    <label className="hush" htmlFor="name">
                      {t('Your first name', 'Adın')}
                    </label>
                    <input
                      id="name"
                      maxLength={24}
                      autoComplete="given-name"
                      placeholder={t('Your first name', 'Adın')}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                    <button disabled={busy}>{t('Open them', 'Aç')}</button>
                  </div>
                  {bad && (
                    <p className={s.warn} role="alert">
                      {bad}
                    </p>
                  )}
                </form>
              )}
            </div>
          </section>
        )}
      </div>
    </Shell>
  );
}

'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { opens } from '@forenod/record';
import { ask, Refused } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { Head } from '../ink/Head';
import { Icon, Sheet, Shell } from './Shell';
import Scene from './Scene';
import Result from './Result';
import Back from './Back';
import Unasked from '../ink/Unasked';
import type { Kind, Mark, Opened, Result as R, Shown, Started, Who } from './types';
import s from './Game.module.css';

const up = (x: string, l: Lang) => x.charAt(0).toLocaleUpperCase(l === 'tr' ? 'tr-TR' : 'en') + x.slice(1);
const two = (n: number) => String(n).padStart(2, '0');
const LONG: Record<Kind, number> = { onboarding: 16, daily: 3, more: 5, turn: 5, back: 7 };
/** Sittings that are not about the ferry. */
const ASHORE = new Set<Kind>(['back', 'turn']);

/** One more way to answer: in their own words. It is never asked for, only made room for, and it is sent with the next press. */
function Own({
  lang,
  text,
  say,
  next,
}: {
  lang: Lang;
  text: string;
  say: (x: string) => void;
  next: () => void;
}) {
  const t = sayIn(lang);
  return (
    <label className={s.own}>
      <span>“</span>
      <input
        value={text}
        maxLength={400}
        enterKeyHint="next"
        autoComplete="off"
        placeholder={t('Or in your words, for your agent', 'Ya da kendi sözünle, ajanına')}
        aria-label={t(
          'How would you put it yourself? Your agent reads this.',
          'Sen kendin nasıl derdin? Bunu ajanın okur.',
        )}
        onChange={(e) => say(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
          e.preventDefault();
          next();
        }}
      />
      {text && <small>{t('Your agent reads this.', 'Bunu ajanın okur.')}</small>}
    </label>
  );
}

/** The Last Ferry. My guess is locked before the buttons can be pressed, and opened the moment one is. */
export default function Game({
  lang,
  kind,
  who,
  github,
  finished,
}: {
  lang: Lang;
  kind: Kind;
  who: Who | null;
  github: boolean;
  /** a crossing that is already over, for a page that is opened again */ finished: R | null;
}) {
  const t = sayIn(lang);
  const home = who ? '/app' : '/';
  const [session, setSession] = useState('');
  const [now, setNow] = useState<Shown | null>(null);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [result, setResult] = useState<R | null>(finished);
  const [bad, setBad] = useState('');
  const [none, setNone] = useState(false);
  const [sheet, setSheet] = useState<'seal' | 'kept' | null>(null);
  /** how they would put it themselves, after a scene about talking */ const [mine, setMine] = useState('');
  const started = useRef(false),
    at = useRef(0),
    away = useRef(false),
    first = useRef(true),
    go = useRef<HTMLButtonElement>(null);
  const speaks = useRef(lang);

  const begin = useCallback(async () => {
    setBad('');
    try {
      const r = await ask<Started>('/game/sessions', { kind });
      setSession(r.session);
      setMarks(r.marks);
      setPicked(null);
      setOpened(null);
      if (r.next) setNow(r.next);
      else if (r.done) setResult(r.done);
    } catch (e) {
      const x = e as Refused;
      setNone(x.code === 'nothing_unasked' || x.code === 'nothing_left');
      setBad(oops(x.code, lang, x.message));
    }
  }, [kind, lang]);
  useEffect(() => {
    if (finished || started.current) return;
    started.current = true;
    void begin();
  }, [begin, finished]);
  // the same question in the other language: the guess in the envelope stays as it was
  useEffect(() => {
    if (speaks.current === lang) return;
    speaks.current = lang;
    if (result) void ask<R>(`/game/result?session=${result.session}`).then(setResult, () => {});
    else if (!opened && session)
      void ask<Started>(`/game/next?kind=${kind}`).then(
        (r) => r.next && setNow(r.next),
        () => {},
      );
  }, [lang, kind, opened, result, session]);

  // a new question: the clock starts when it can be read, and the page starts at its top
  useEffect(() => {
    if (!now) return;
    document.getElementById('deck')?.scrollTo(0, 0);
    away.current = document.hidden;
    const frame = requestAnimationFrame(() => {
      at.current = performance.now();
      if (!first.current)
        document.getElementById(now.again ? 'story' : 'question')?.focus({ preventScroll: true });
      first.current = false;
    });
    const hid = () => {
      if (document.hidden) away.current = true;
    };
    document.addEventListener('visibilitychange', hid);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', hid);
    };
  }, [now?.sealed.id]);
  // on a small phone the opened guess can lie below the fold: bring it up to the button
  useEffect(() => {
    if (!opened) return;
    go.current?.focus({ preventScroll: true });
    const deck = document.getElementById('deck');
    if (deck && deck.scrollHeight > deck.clientHeight)
      deck.scrollTo({
        top: deck.scrollHeight,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
  }, [opened]);

  const pick = useCallback(
    async (option: string) => {
      if (!now || picked || opened) return;
      setPicked(option);
      setBad('');
      try {
        const r = await ask<Opened>('/game/choices', {
          session,
          option,
          rt_ms: away.current ? null : Math.min(3_600_000, Math.round(performance.now() - at.current)),
          seal: now.sealed.id,
        });
        setOpened(r);
        setMarks((m) => [...m, now.kind === 'agent' ? null : r.hit]);
      } catch (e) {
        const x = e as Refused;
        setPicked(null);
        if (x.code === 'not_waiting' || x.code === 'no_session') void begin();
        else setBad(oops(x.code, lang, x.message));
      }
    },
    [now, picked, opened, session, begin, lang],
  );
  const next = useCallback(() => {
    if (!opened) return;
    const text = mine.trim();
    if (text && now)
      ask('/game/say', { seal: now.sealed.id, text }).catch((e: Refused) =>
        setBad(oops(e.code, lang, e.message)),
      );
    setMine('');
    if (opened.done) {
      setResult(opened.done);
      setNow(null);
      history.replaceState(
        null,
        '',
        `/play?${kind === 'onboarding' ? '' : `${kind}=1&`}r=${opened.done.session}`,
      );
      document.getElementById('deck')?.scrollTo(0, 0);
    } else setNow(opened.next);
    setOpened(null);
    setPicked(null);
  }, [opened, kind, mine, now, lang]);

  // 1, 2, 3 or A, B, C to choose, Enter to go on
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (
        sheet ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.repeat ||
        (e.target as HTMLElement).closest('input, textarea, select')
      )
        return;
      const i = '1234'.includes(e.key) ? '1234'.indexOf(e.key) : 'abcd'.indexOf(e.key.toLowerCase());
      if (now && !opened && e.key.length === 1 && i >= 0 && now.options[i]) {
        e.preventDefault();
        void pick(now.options[i]!.id);
      } else if (
        opened &&
        (e.key === 'Enter' || e.key === 'ArrowRight') &&
        !(e.target as HTMLElement).closest('a, button')
      ) {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [now, opened, pick, next, sheet]);

  const kept = sheet === 'kept' && (
    <Sheet title={t('What is kept', 'Ne saklanıyor')} lang={lang} close={() => setSheet(null)}>
      <p>
        {t(
          'Your choices, how long each one took, and my sealed guesses. They make the next guess better.',
          'Seçimlerin, her birinin ne kadar sürdüğü ve mühürlü tahminlerim. Bir sonraki tahmini daha iyi yaparlar.',
        )}
      </p>
      <p>
        {t(
          'Lines you write in your own words, if you write any. An agent you connect can read the last three, to write the way you do. You can take each of them back.',
          'Kendi sözünle yazdığın cümleler, yazarsan. Bağladığın ajan son üçünü okuyabilir, senin gibi yazmak için. Her birini geri alabilirsin.',
        )}
      </p>
      {who && (
        <p>
          {t(
            'What an agent you connected asked about, in its words, and what you said. Each of them can be deleted on your own page.',
            'Bağladığın ajanın sana sordukları, onun sözleriyle, ve senin cevapların. Her birini kendi sayfandan silebilirsin.',
          )}
        </p>
      )}
      <p>
        {who
          ? t(
              'They are part of your record. You can download it, check it or delete it in Settings.',
              'Kaydının bir parçasıdır. Ayarlar’dan indirebilir, denetleyebilir ya da silebilirsin.',
            )
          : t(
              'They sit behind a random number in this browser’s cookie. There is no name and no email until you save your record. If you never do, all of it is deleted after thirty days.',
              'Bu tarayıcının çerezindeki rastgele bir numaranın arkasında dururlar. Kaydını saklayana kadar ne bir isim var ne de bir e-posta. Hiç saklamazsan otuz gün sonra hepsi silinir.',
            )}
      </p>
      <p>
        {t(
          'A shared result says how many I called, and nothing about you.',
          'Paylaşılan bir sonuç yalnız kaç tanesini bildiğimi söyler, senin hakkında bir şey söylemez.',
        )}
      </p>
      <div className={s.sheetEnd}>
        <button type="button" className="btn" onClick={() => setSheet(null)}>
          {t('Back', 'Geri dön')}
        </button>
        {!who && (
          <button
            type="button"
            className="link"
            onClick={async () => {
              try {
                await ask('/game', undefined, 'DELETE');
                location.assign('/');
              } catch (e) {
                setSheet(null);
                setBad(oops((e as Refused).code, lang));
              }
            }}
          >
            {t('Delete it now', 'Şimdi sil')}
          </button>
        )}
      </div>
    </Sheet>
  );
  if (result)
    return (
      <Shell lang={lang} home={home} marks={marks} of={marks.length} over kept={() => setSheet('kept')}>
        {result.back ? (
          <Back lang={lang} r={result} marks={marks} />
        ) : (
          <Result lang={lang} r={result} marks={marks} who={who} github={github} />
        )}
        {kept}
      </Shell>
    );
  const own = opened?.seal;
  const true_ = own
    ? opens(own.commitment, own.salt, own.payload as never) && own.commitment === now?.sealed.commitment
    : true;
  const agent = now?.kind === 'agent';
  const fork = now?.kind === 'fork';
  const meta = (): ReactNode => {
    if (!now) return null;
    const count = `${now.i + 1} / ${now.of}`;
    const line = (a: ReactNode, b: ReactNode = count) => (
      <>
        {a}
        <span />
        {b}
      </>
    );
    if (now.again) return line(<b>{t('One thing changes', 'Tek bir şey değişti')}</b>);
    if (kind === 'back') return line(t('The questions it never asked', 'Sormadığı sorular'));
    if (fork && now.lent)
      return line(
        // whose agent it was comes first: what is chosen here goes back to them
        <b>{[now.lent.by ?? t('A teammate', 'Takımından biri'), now.project].filter(Boolean).join(', ')}</b>,
        now.of > 1 ? count : t('asks your echo', 'yankına soruyor'),
      );
    if (fork)
      return line(
        <b>{now.project ?? t('Your own project', 'Senin projen')}</b>,
        now.of > 1 ? count : t(`${now.from} asks`, `${now.from} soruyor`),
      );
    if (agent && now.from) return line(t(`${now.from} asks`, `${now.from} soruyor`));
    if (now.work) return line(t('At work', 'İşte'));
    if (kind === 'onboarding')
      return now.i === 0
        ? line(
            now.time ? <b>{now.time}</b> : t('The Last Ferry', 'Son Vapur'),
            t('up to 16 choices', 'en fazla 16 seçim'),
          )
        : now.time
          ? line(<b>{now.time}</b>, `${t('Choice', 'Karar')} ${two(now.i + 1)}`)
          : line(two(now.i + 1), t('up to 16', 'en fazla 16'));
    if (kind === 'daily') return line(now.i ? t('Today', 'Bugün') : t('Today’s ferry', 'Bugünkü vapur'));
    return line(t('The ferry', 'Vapur'));
  };
  return (
    <Shell
      lang={lang}
      home={home}
      marks={marks}
      of={now?.of ?? LONG[kind]}
      opened={!!opened}
      ashore={ASHORE.has(kind)}
      kept={() => setSheet('kept')}
    >
      <div className={s.stage}>
        {now ? (
          <Scene
            // the same story with one thing changed keeps its page: only the line is new
            key={now.id.split('~')[0]}
            lang={lang}
            scene={now}
            picked={picked}
            guessed={opened && !agent ? opened.guessed.id : null}
            pick={pick}
            after={opened?.result}
            art={kind === 'back' ? <Unasked i={now.i} /> : undefined}
            meta={meta()}
            own={opened && now.talk ? <Own lang={lang} text={mine} say={setMine} next={next} /> : undefined}
          >
            <div className={s.sealed}>
              {agent ? (
                <p className={s.line}>
                  {opened
                    ? t('Kept for your agent.', 'Ajanın için saklandı.')
                    : t(
                        'I can’t guess this one. Your agent wants to know.',
                        'Bunu tahmin edemem. Bilmek isteyen ajanın.',
                      )}
                </p>
              ) : (
                <button
                  type="button"
                  className={s.line}
                  onClick={() => setSheet('seal')}
                  aria-haspopup="dialog"
                  key={opened ? 'open' : 'shut'}
                >
                  <Head className={s.head} does={opened ? (opened.hit ? 'yes' : 'no') : 'yes'} />
                  {opened ? (
                    <span className={s.called}>
                      <b>
                        {kind === 'back'
                          ? {
                              yes: t('I guessed yes.', 'Evet diyeceğini sanıyordum.'),
                              no: t('I guessed no.', 'Hayır diyeceğini sanıyordum.'),
                              ask: t(
                                'I guessed you’d want to be asked.',
                                'Sorulmasını isteyeceğini sanıyordum.',
                              ),
                            }[opened.guessed.id]
                          : now.kind === 'scene'
                            ? t(
                                `I guessed ${opened.guessed.text}.`,
                                `${up(opened.guessed.text, 'tr')} bekliyordum.`,
                              )
                            : t(
                                `I guessed ${opened.guessed.text}.`,
                                `${opened.guessed.text} diyeceğini sanıyordum.`,
                              )}
                      </b>{' '}
                      <em>
                        {opened.hit ? t('Right.', 'Bildim.') : t('You surprised me.', 'Beni şaşırttın.')}
                      </em>
                    </span>
                  ) : (
                    <span>
                      {fork && now.lent
                        ? now.taken
                          ? t(
                              'Your echo has answered this one. What it said is in the envelope.',
                              'Yankın buna cevap verdi. Ne dediği, zarfın içinde.',
                            )
                          : now.lent.quiet
                            ? t(
                                'Your echo only keeps score for now. My guess is sealed.',
                                'Yankın şimdilik yalnız puan tutuyor. Tahminim mühürlü.',
                              )
                            : now.alone
                              ? t(
                                  'Your echo didn’t know, so they went on by themselves. My guess is sealed.',
                                  'Yankın bilmiyordu, onlar da kendileri devam etti. Tahminim mühürlü.',
                                )
                              : t(
                                  'Your echo didn’t know this one. My guess is sealed.',
                                  'Yankın bunu bilmiyordu. Tahminim mühürlü.',
                                )
                        : fork
                          ? now.taken
                            ? t(
                                'It has already gone one way. That is in the envelope.',
                                'Ajanın bir yolu seçti bile. Hangisi, zarfın içinde.',
                              )
                            : now.alone
                              ? t(
                                  'It chose this one by itself. My guess is sealed.',
                                  'Ajanın bunu kendi seçti. Tahminim mühürlü.',
                                )
                              : t(
                                  'It is waiting for you. My guess is sealed.',
                                  'Ajanın seni bekliyor. Tahminim mühürlü.',
                                )
                          : t('My guess is sealed.', 'Tahminim mühürlendi.')}{' '}
                      <code>{now.sealed.short}</code>
                    </span>
                  )}
                </button>
              )}
              {opened && (
                <button ref={go} type="button" className={`btn ${s.next}`} onClick={next}>
                  {!opened.done
                    ? t('Next', 'Devam')
                    : ASHORE.has(kind)
                      ? t('Finish', 'Bitir')
                      : t('The far shore', 'Karşı kıyı')}{' '}
                  <Icon />
                </button>
              )}
            </div>
            {opened?.because && (
              <p className={s.why}>
                {t('I went by this: ', 'Şuna dayandım: ')}
                {opened.because.line}
                {opened.because.title && (
                  <>
                    {' '}
                    <i>{opened.because.title}</i>: {opened.because.chose}
                  </>
                )}
              </p>
            )}
            {!true_ && (
              <p className={s.warn} role="alert">
                {t(
                  'This envelope does not match the one I sealed. Please tell us.',
                  'Bu zarf, mühürlediğim zarf değil. Lütfen bize haber ver.',
                )}
              </p>
            )}
          </Scene>
        ) : (
          !bad && (
            <p className="hush" role="status">
              {kind === 'back'
                ? t('Looking back', 'Geriye bakıyorum')
                : kind === 'turn'
                  ? t('Asking your agent', 'Ajanına soruyorum')
                  : t('The ferry is coming in', 'Vapur yanaşıyor')}
            </p>
          )
        )}
        {bad && (
          <div className={s.stuck} role="alert">
            <p>{bad}</p>
            {none ? (
              <Link className="btn" href={who ? '/app' : '/me'} prefetch={false}>
                {who ? t('Back to today', 'Bugüne dön') : t('See yourself', 'Kendine bak')}
              </Link>
            ) : (
              <button type="button" className="btn" onClick={() => (now ? setBad('') : void begin())}>
                {now ? t('Go on', 'Devam et') : t('Try again', 'Yeniden dene')}
              </button>
            )}
          </div>
        )}
      </div>
      {kept}
      {sheet === 'seal' && now && (
        <Sheet
          title={opened ? t('The open envelope', 'Açık zarf') : t('The sealed envelope', 'Kapalı zarf')}
          lang={lang}
          close={() => setSheet(null)}
        >
          {opened ? (
            <>
              <p>
                {true_
                  ? t(
                      'This is what was inside. This browser has just worked out its fingerprint again, and it is the one you saw before you chose.',
                      'İçinde bu vardı. Bu tarayıcı parmak izini az önce yeniden hesapladı: seçmeden önce gördüğünün aynısı.',
                    )
                  : t(
                      'The contents do not match the fingerprint you saw.',
                      'İçindekiler gördüğün parmak izine uymuyor.',
                    )}
              </p>
              <pre className={s.contents}>
                {JSON.stringify({ ...opened.seal.payload, salt: opened.seal.salt }, null, 2)}
              </pre>
            </>
          ) : (
            <>
              <p>
                {t(
                  'I had to write my guess down before I could show you the question. This is its fingerprint.',
                  'Soruyu göstermeden önce tahminimi yazmak zorundaydım. Bu onun parmak izi.',
                )}
              </p>
              <p>
                {t(
                  'If I changed one letter of the guess now, the fingerprint would change too. When you choose, the envelope opens and your own browser checks it.',
                  'Tahminin bir harfini şimdi değiştirsem parmak izi de değişir. Sen seçince zarf açılır ve bunu kendi tarayıcın denetler.',
                )}
              </p>
            </>
          )}
          <p className={s.print}>
            <code>{now.sealed.commitment}</code>
          </p>
          <div className={s.sheetEnd}>
            <button type="button" className="btn" onClick={() => setSheet(null)}>
              {t('Back', 'Geri dön')}
            </button>
          </div>
        </Sheet>
      )}
    </Shell>
  );
}

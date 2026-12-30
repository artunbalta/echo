import { useEffect, useRef, useState } from 'react';
import { CalendarCheck2, Mail, Mic, Square, LoaderCircle, PenLine, UserRoundPlus, X, Undo2 } from 'lucide-react';
import type { Plan } from './agenda';
import type { Item } from './memory';
import { TOPICS, type Past, type Topic } from './past';
import { online } from './account';
import { saying, type Half } from './place';
import { useVoice } from './useVoice';
import { asks, during, why } from './far';
import type { End } from './Now';
import { holds, type Weighed } from './worlds';
import { either, locale } from './tongue';

/** What of it went where, in a line. */
function wrote(plans: Plan[]): string {
  const n = (k: Plan['sort'][]) => plans.filter((p) => k.includes(p.sort)).length, all: [number, string][] = [[n(['gorusme', 'takvim']), either('your calendar', 'takvimine')], [n(['hedef']), either('your goals', 'hedeflerine')], [n(['karar']), either('your decisions', 'kararlarına')], [n(['fikir']), either('your ideas', 'fikirlerine')]], some = all.filter(([k]) => k), s = either('I wrote ' + some.map(([k, w]) => k + (k === 1 ? ' thing in ' : ' things in ') + w).join(', ') + '.', some.map(([k, w]) => w + ' ' + k + ' şey').join(', ') + ' yazdım.');
  return s[0].toLocaleUpperCase(locale()) + s.slice(1);
}
export function Diary({
  save,
  undo,
  show,
  entry,
  opens,
  more,
  visible,
  first,
  tell,
  untell,
  telling,
  setTelling,
  past,
  building,
  example,
  middle,
  quiet,
  card,
  work,
  compare,
  planWeek,
  people,
  names,
  talking,
  half,
  name,
  sent = false,
  left,
  wall,
  guest,
}: {
  /** What they are greeted by, where they have an account. */
  name?: string;
  /** What they tell goes to be read elsewhere; said before the first word. */
  sent?: boolean;
  /** Free listenings left, where they are counted. */
  left?: number;
  /** None is. */
  wall?: End;
  /** Only looking: the way to a desk of their own. */
  guest?: () => void;
  save: (s: string, by: Item['src']) => boolean;
  undo: () => void;
  show: (n: Item) => void;
  entry?: Item;
  /** What was heard in this entry and already lived: it is said here, not asked about. */
  /** What is open in their life by this very page. */
  opens: Weighed[];
  more: () => void;
  visible: boolean;
  /** Nothing has been said here yet: it begins with who they are. */
  first: boolean;
  /** Everything so far of the story being told; `done` when they have finished. */
  tell?: (text: string, by: Item['src'], done: boolean) => boolean;
  untell: () => void;
  telling: boolean;
  setTelling: (on: boolean) => void;
  past?: Past;
  /** Their worlds are being made of it. */
  building: boolean;
  example: () => void;
  /** On the map, where there is room to be asked in. */
  middle: boolean;
  /** A scene has the whole of a small screen. */
  quiet?: boolean;
  /** What of the day is about work, for the company they are in: shown there first, told only by their press. */
  compare?: () => void;
  planWeek?: () => void;
  work?: { label: string; go: () => void };
  /** Everything of them on one page, where it is put right and added to. */
  card: () => void;
  people: number;
  /** The names a careful listener should expect. */
  names: () => string[];
  talking: (on: boolean) => void;
  /** What was half said when the page was opened afresh. */
  half?: Half;
}) {
  const [writing, pen] = useState(!!half),
    [words, write] = useState(half?.words ?? ''),
    [failed, fail] = useState(''),
    [dismissed, hide] = useState(''),
    [skipped, skip] = useState(false);
  const open = !!tell && (telling || (first && !skipped)),
    // What is being told is settled when they begin: a story exists from its first sentence on.
    mode = useRef<'gecmis' | 'gun'>('gun'),
    teller = useRef(tell);
  teller.current = tell;
  const current = useRef(save);
  current.current = save;
  const voice = useVoice(
    (text, by) => {
      if (!(mode.current === 'gecmis' ? teller.current?.(text, by, true) : current.current(text, by))) return false;
      if (mode.current === 'gecmis') setTelling(false);
      hide('');
      return true;
    },
    (text) => {
      if (mode.current === 'gecmis') teller.current?.(text, 'Ses', false);
    },
    { names, slot: () => mode.current },
  );
  function speak() {
    if (state === 'idle' || state === 'error') mode.current = open ? 'gecmis' : 'gun';
    void voice.start();
  }
  /** To the main card, from anywhere: what is said now is about them, and not about today. */
  function add() {
    setTelling(true);
    // It is only opened; nothing is listened to before the microphone is pressed.
    if (mute) type();
  }
  function drop() {
    voice.cancel();
    if (mode.current === 'gecmis') untell();
    setTelling(false);
  }
  const { state, seconds, active, busy } = voice;
  useEffect(() => talking(active || busy), [active || busy]);
  // A scene is opened: what was said of the last telling does not stand over it.
  useEffect(() => {
    if (quiet && entry) hide(entry.id);
  }, [quiet]); // eslint-disable-line react-hooks/exhaustive-deps
  const saved = entry && entry.analysis !== 'pending' && !opens.length && !building ? entry.id : '';
  useEffect(() => {
    if (!saved) return;
    const timeout = window.setTimeout(() => hide(saved), 20000);
    return () => clearTimeout(timeout);
  }, [saved]);
  function type() {
    voice.cancel();
    fail('');
    pen(true);
  }
  function keep() {
    const s = words.trim();
    if (!s) return;
    if (!(open ? teller.current?.(s, 'El ile', true) : current.current(s, 'El ile'))) return fail(either('Could not save. Check your storage space.', 'Kaydedilemedi. Depolama alanını kontrol et.'));
    write('');
    fail('');
    pen(false);
    saying('', '');
    setTelling(false);
    hide('');
  }
  // A browser that cannot hear still has the keyboard, and a phone's keyboard has a microphone of its own.
  const mute = voice.way === 'none';
  const story = active || busy ? mode.current === 'gecmis' : open;
  if (guest)
    return visible ? (
      <div className="diaryDock">
        <button type="button" className="diaryMic" onClick={guest}>
          <Mic />
          <span>{either('Open your own desk', 'Kendi masanı aç')}</span>
        </button>
      </div>
    ) : null;
  const title = active ? (story ? either('Finish', 'Bitir') : either('Finish and save to the diary', 'Bitir ve günlüğe kaydet')) : state === 'error' ? either('Try again', 'Tekrar dene') : story ? (mute ? either('Write about yourself', 'Kendini yaz') : either('Tell about yourself', 'Kendini anlat')) : mute ? either('Write in the diary', 'Günlüğü yaz') : either('Tell about your day', 'Günlüğünü anlat');
  if (!visible && state === 'idle' && !writing) return null;
  if (open && middle && state === 'idle' && !writing)
    return (
      <section className="begin" aria-label={either('Tell about yourself', "Kendini anlat")}>
        <h1>{past ? either('Add to your card.', 'Kartına ekle.') : name ? either('Hello ', 'Merhaba ') + name.split(' ')[0] + either('. Tell me about yourself.', '. Kendini anlat.') : either('Tell me about yourself.', 'Kendini anlat.')}</h1>
        <p>
          {!past
            ? either('Who are you, where do you come from, what do you do, who is in your life, what do you want? Five or six minutes, the way you would tell a friend. You will not fill in anything else.', 'Kimsin, nereden geldin, ne yapıyorsun, kimler var, ne istiyorsun? Beş altı dakika, arkadaşına anlatır gibi. Başka hiçbir şey doldurmayacaksın.')
            : either('Not today, but what is yours: people, school, work, what you want.', 'Bugüne değil sana ait olanlar: insanlar, okul, iş, ne istediğin.')}
        </p>
        {!past && (
          <ol className="beginSteps">
            <li>{either('You tell', 'Sen anlat')}</li>
            <li>{either('Your map is made', 'Haritan kurulsun')}</li>
            <li>{either('The months ahead are lived', 'Önündeki aylar yaşansın')}</li>
          </ol>
        )}
        <button className="beginMic" onClick={mute ? type : speak} aria-label={title} title={title}>
          {mute ? <PenLine /> : <Mic />}
        </button>
        <div className="beginWays">
          {!mute && <button onClick={type}>{either('Tell it in writing', 'Yazarak anlat')}</button>}
          {first ? <button onClick={() => skip(true)}>{either('Start from today', 'Bugünden başla')}</button> : <button onClick={() => setTelling(false)}>{either('Cancel', 'Vazgeç')}</button>}
          {first && planWeek && <button onClick={() => { skip(true); planWeek(); }}>{either('Start with a decision', 'Bir kararla başla')}</button>}
          {first && <button onClick={example}>{either('See an example', 'Örneğe bak')}</button>}
        </div>
        {first && sent && (
          <small className="beginNote">
            {either('What you tell is kept in your account. To be understood, it is sent to an AI service.', 'Anlattıkların hesabında durur, anlaşılması için bir yapay zekâ hizmetine gönderilir.')}{left !== undefined && either(' Your first ', ' İlk ') + left + either(left === 1 ? ' telling is free.' : ' tellings are free.', ' anlatışın ücretsiz.')} <a href="/privacy" target="_blank">{either('Privacy', 'Gizlilik')}</a>
          </small>
        )}
      </section>
    );
  const entryShown = !!entry && (middle || !entry.story) && entry.id !== dismissed;
  const lamps = (Object.keys(TOPICS) as Topic[]).map((k) => (
    <span key={k} className={past?.heard[k] ? 'lit' : ''}>
      {TOPICS[k]}
    </span>
  ));
  return (
    <div className={'diaryDock ' + (active ? 'recording' : '') + (story && (active || writing) ? ' telling' : '')}>
      {writing ? (
        <form
          className="diaryMessage diaryWrite"
          onSubmit={(e) => {
            e.preventDefault();
            keep();
          }}
        >
          <textarea
            autoFocus
            rows={open ? 9 : 4}
            maxLength={open ? 60000 : 16000}
            value={words}
            onChange={(e) => {
              write(e.target.value);
              saying(open ? 'gecmis' : 'gun', e.target.value, true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) keep();
              if (e.key === 'Escape') pen(false);
            }}
            aria-label={open ? either('Your past', 'Geçmişin') : either('Your diary', 'Günlüğün')}
            placeholder={open ? either('Who are you, where do you come from, what do you do, who is in your life, what do you want?', 'Kimsin, nereden geldin, ne yapıyorsun, kimler var, ne istiyorsun?') : either('What happened today?', 'Bugün ne oldu?')}
          />
          {failed && <p>{failed}</p>}
          <div className="flexLine">
            <button type="button" className="subtle" onClick={() => pen(false)}>
              {either('Cancel', 'Vazgeç')}
            </button>
            <button className="solid end" disabled={!words.trim()}>
              {either('Save', 'Kaydet')}
            </button>
          </div>
        </form>
      ) : state !== 'idle' ? (
        <div className="diaryMessage" role="status">
          <div>
            <strong>
              {active
                ? either('Listening · ', 'Dinliyorum · ') + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
                : state === 'working'
                  ? either('Listening again from the start, carefully…', 'Baştan, dikkatle dinliyorum…')
                  : state === 'waiting'
                    ? voice.way === 'pack'
                      ? either('The language pack is downloading. This is needed once.', 'Türkçe ses paketi iniyor. Bir kez gerekiyor.')
                      : either('Opening the microphone…', 'Mikrofon açılıyor…')
                    : state === 'asking'
                      ? asks(voice.way)
                      : voice.error}
            </strong>
            {active && (
              <small>
                {during(voice.way, online() ? either('The text is going to your account.', 'Yazısı hesabına yazılıyor.') : either('The text stays in this browser.', 'Yazısı bu tarayıcıda kalıyor.'))}
              </small>
            )}
            {active && story && (
              <p className="topics">
                {lamps}
              </p>
            )}
            {active && voice.said && (
              <p className="hearing">
                <span>{voice.said}</span>
              </p>
            )}
            {state === 'asking' && (
              <>
                <small>{why(voice.way, online() ? either('The text goes to your account.', 'Yazısı hesabına yazılır.') : either('The text stays in this browser only.', 'Yazısı yalnız bu tarayıcıda kalır.'))} <a href="/privacy#voice" target="_blank">{either('Privacy', 'Gizlilik')}</a></small>
                <div className="flexLine">
                  <button onClick={voice.agree}>{either('Speak', 'Konuş')}</button>
                  <button onClick={type}>{either('Write', 'Yaz')}</button>
                </div>
              </>
            )}
            {(state === 'error' || (state === 'waiting' && voice.way === 'pack')) && (
              <div className="flexLine">
                {state === 'error' && <button onClick={speak}>{either('Try again', 'Tekrar dene')}</button>}
                <button onClick={type}>{either('Write', 'Yaz')}</button>
              </div>
            )}
          </div>
          {!busy && (
            <button aria-label={either('Cancel', "Vazgeç")} onClick={drop}>
              <X />
            </button>
          )}
        </div>
      ) : (
        entry &&
        (middle || !entry.story) &&
        entry.id !== dismissed && (
          <div className="diaryMessage" role="status">
            <div>
              <strong>
                {entry.waits
                  ? either('I wrote it down but have not read it.', 'Yazdım, ama okumadım.')
                  : entry.story
                  ? past?.line || either('Your past is saved.', 'Geçmişin kaydedildi.')
                  : entry.analysis === 'pending'
                  ? either('Your diary is saved. Making the connections…', 'Günlüğün kaydedildi. Bağlantıları kuruyorum…')
                  : entry.analysis === 'failed'
                    ? either('Your diary is saved. The connections are waiting.', 'Günlüğün kaydedildi. Bağlantılar bekliyor.')
                    : entry.title}
              </strong>
              {entry.waits && <small>{wall?.plan === 'free' ? either('Your free tellings are used up. I will read it once you move to Pro.', 'Ücretsiz anlatışların bitti. Pro’ya geçince okurum.') : either('This month’s credit is used up. I will read it on the first of the month.', 'Bu ayki kredin bitti. Ayın birinde okurum.')}</small>}
              {entry.story && !entry.waits && past && (
                <small>
                  {[entry.analysis === 'pending' && either('Reading it from start to end', 'Baştan sona okuyorum'), entry.analysis !== 'pending' && people > 0 && people + either(people === 1 ? ' person' : ' people', ' insan'), entry.analysis !== 'pending' && (building ? either('your world is being made…', 'dünyan kuruluyor…') : opens.length > 0 && opens.length + either(opens.length === 1 ? ' thing still open' : ' things still open', ' şeyin ucu açık'))]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              )}
              {!entry.story && entry.analysis === 'done' && (
                <small>
                  {either('Added to your diary', 'Günlüğüne eklendi')}{entry.ties?.length ? ' · ' + entry.ties.length + either(entry.ties.length === 1 ? ' connection to people' : ' connections to people', ' kişi bağlantısı') : ''}
                </small>
              )}
              {opens.slice(0, 2).map((h) => {
                const v = holds(h, h.odds);
                return (
                  <p key={h.id}>
                    <b>{h.ask}</b> {v.sure}: {v.name}.
                  </p>
                );
              })}
              {!!entry.plans?.length && (
                <p className="closed">
                  <CalendarCheck2 /> {wrote(entry.plans)}
                </p>
              )}
              {!!entry.seals?.length && (
                <p className="closed">
                  <Mail /> {either(entry.seals.length === 1 ? 'You said “' + entry.seals[0].text + '”. I sealed my guess.' : 'You said ' + entry.seals.length + ' things you will do. I sealed my guess for each.', entry.seals.length === 1 ? '“' + entry.seals[0].text + '” dedin. Tahminimi mühürledim.' : entry.seals.length + ' sözün için tahminimi mühürledim.')}
                </p>
              )}
              <div className="flexLine">
                {entry.waits && wall && (wall.plan === 'free' || (wall.plan === 'pro' && wall.sells)) && <button onClick={wall.go}>{either('Move to ' + (wall.plan === 'free' ? 'Pro' : 'Ultra'), (wall.plan === 'free' ? 'Pro' : 'Ultra') + '’ya geç')}</button>}
                {!entry.waits && compare && <button onClick={() => { hide(entry.id); compare(); }}>{either('Compare this week', 'Bu haftayı karşılaştır')}</button>}
                {!entry.waits && (opens.length > 0 || entry.story) && <button onClick={more}>{either('What did I see?', 'Ne gördüm?')}</button>}
                {entry.story && <button onClick={card}>{either('Open your card', 'Kartını aç')}</button>}
                {work && <button onClick={() => { hide(entry.id); work.go(); }}>{work.label}</button>}
                {!entry.story && <button onClick={() => show(entry)}>{either('Open the diary', 'Günlüğü aç')}</button>}
                {!entry.story && (
                  <button onClick={undo}>
                    <Undo2 />
                    {either('Undo', 'Geri al')}
                  </button>
                )}
              </div>
            </div>
            <button title={either('Hide', "Gizle")} onClick={() => hide(entry.id)}>
              <X />
            </button>
          </div>
        )
      )}
      {state === 'idle' && !writing && !entryShown && left !== undefined && left > 0 && left <= 3 && <small className="diaryLeft">{either('You have ', 'Ücretsiz ')}{left}{either(left === 1 ? ' free telling left' : ' free tellings left', ' anlatışın kaldı')}</small>}
      {state === 'idle' && !writing && !open && tell && (
        <button type="button" className="diaryAdd" title={either('Add to your main card: people, school, work, what you want', "Ana kartına ekle: insanlar, okul, iş, ne istediğin")} onClick={add}>
          <UserRoundPlus />
          <span>{either('Add to your card', 'Kartına ekle')}</span>
        </button>
      )}
      {state === 'idle' && !writing && !mute && (
        <button type="button" className="diaryPen" title={either('Write', "Yaz")} aria-label={either('Write in the diary', "Günlüğü yaz")} onClick={type}>
          <PenLine />
        </button>
      )}
      {!writing && state !== 'asking' && <button
        type="button"
        className="diaryMic"
        onClick={mute ? type : speak}
        title={title}
        aria-label={title}
        aria-pressed={active}
        disabled={busy}
      >
        {active ? <Square fill="currentColor" /> : busy ? <LoaderCircle className="spinner" /> : mute ? <PenLine /> : <Mic />}
        {state === 'idle' && <span>{open ? either('Tell about yourself', 'Kendini anlat') : either('What happened today?', 'Bugün ne oldu?')}</span>}
        {active && story && <span>{either('Finish', 'Bitir')}</span>}
      </button>}
    </div>
  );
}

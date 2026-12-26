import { useEffect, useRef, useState } from 'react';
import { Mic, Square, LoaderCircle, PenLine, X, Undo2 } from 'lucide-react';
import type { Item } from './memory';
import { useVoice } from './useVoice';
import { whose } from './voice';
import type { Card } from './ahead';

export function Diary({
  save,
  undo,
  show,
  entry,
  cards,
  more,
  visible,
}: {
  save: (s: string, by: Item['src']) => boolean;
  undo: () => void;
  show: (n: Item) => void;
  entry?: Item;
  /** What was heard in this entry and already lived: it is said here, not asked about. */
  cards: Card[];
  more: () => void;
  visible: boolean;
}) {
  const [writing, pen] = useState(false),
    [words, write] = useState(''),
    [failed, fail] = useState(''),
    [dismissed, hide] = useState('');
  const current = useRef(save);
  current.current = save;
  const voice = useVoice((text, by) => {
    if (!current.current(text, by)) return false;
    hide('');
    return true;
  });
  const { state, seconds, active, busy } = voice;
  const saved = entry && entry.analysis !== 'pending' && !cards.length ? entry.id : '';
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
    if (!current.current(s, 'El ile')) return fail('Kaydedilemedi. Depolama alanını kontrol et.');
    write('');
    fail('');
    pen(false);
    hide('');
  }
  // A browser that cannot hear still has the keyboard, and a phone's keyboard has a microphone of its own.
  const mute = voice.way === 'none';
  const title = active ? 'Bitir ve günlüğe kaydet' : state === 'error' ? 'Tekrar dene' : mute ? 'Günlüğü yaz' : 'Günlüğünü anlat';
  if (!visible && state === 'idle' && !writing) return null;
  return (
    <div className={'diaryDock ' + (active ? 'recording' : '')}>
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
            rows={4}
            maxLength={16000}
            value={words}
            onChange={(e) => write(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) keep();
              if (e.key === 'Escape') pen(false);
            }}
            aria-label="Günlüğün"
            placeholder="Bugün ne oldu?"
          />
          {failed && <p>{failed}</p>}
          <div className="flexLine">
            <button type="button" className="subtle" onClick={() => pen(false)}>
              Vazgeç
            </button>
            <button className="solid end" disabled={!words.trim()}>
              Kaydet
            </button>
          </div>
        </form>
      ) : state !== 'idle' ? (
        <div className="diaryMessage" role="status">
          <div>
            <strong>
              {active
                ? 'Dinliyorum · ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
                : state === 'working'
                  ? 'Sesin yazıya çevriliyor…'
                  : state === 'waiting'
                    ? voice.way === 'pack'
                      ? 'Türkçe ses paketi iniyor. Bir kez gerekiyor.'
                      : 'Mikrofon açılıyor…'
                    : state === 'asking'
                      ? 'Sesini ' + whose() + ' yazıya çevirecek'
                      : voice.error}
            </strong>
            {active && (
              <small>
                {voice.way === 'near' && seconds >= 265
                  ? 'Son ' + (295 - seconds) + ' saniye. Süre dolunca kaydedeceğim.'
                  : voice.way === 'browser'
                    ? 'Sesini ' + whose() + ' yazıya çeviriyor. Yazısı bu tarayıcıda kalıyor.'
                    : 'Sesin bu cihazdan çıkmıyor.'}
              </small>
            )}
            {active && voice.said && (
              <p className="hearing">
                <span>{voice.said}</span>
              </p>
            )}
            {state === 'asking' && (
              <>
                <small>Bu tarayıcı bunu cihazın içinde yapamıyor. Yazısı yalnız bu tarayıcıda kalır. Bir kez soruyorum.</small>
                <div className="flexLine">
                  <button onClick={voice.agree}>Konuş</button>
                  <button onClick={type}>Yaz</button>
                </div>
              </>
            )}
            {(state === 'error' || (state === 'waiting' && voice.way === 'pack')) && (
              <div className="flexLine">
                {state === 'error' && <button onClick={voice.start}>Tekrar dene</button>}
                <button onClick={type}>Yaz</button>
              </div>
            )}
          </div>
          {!busy && (
            <button aria-label="Vazgeç" onClick={voice.cancel}>
              <X />
            </button>
          )}
        </div>
      ) : (
        entry &&
        entry.id !== dismissed && (
          <div className="diaryMessage" role="status">
            <div>
              <strong>
                {entry.analysis === 'pending'
                  ? 'Günlüğün kaydedildi. Bağlantıları kuruyorum…'
                  : entry.analysis === 'failed'
                    ? 'Günlüğün kaydedildi. Bağlantılar bekliyor.'
                    : entry.title}
              </strong>
              {entry.analysis === 'done' && (
                <small>
                  Günlüğüne eklendi{entry.ties?.length ? ' · ' + entry.ties.length + ' kişi bağlantısı' : ''}
                </small>
              )}
              {cards.slice(0, 2).map((c) => (
                <p key={c.wish}>
                  <b>{c.name}.</b> {c.head}
                </p>
              ))}
              <div className="flexLine">
                {cards.length > 0 && <button onClick={more}>Ne olur?</button>}
                <button onClick={() => show(entry)}>Günlüğü aç</button>
                <button onClick={undo}>
                  <Undo2 />
                  Geri al
                </button>
              </div>
            </div>
            <button title="Gizle" onClick={() => hide(entry.id)}>
              <X />
            </button>
          </div>
        )
      )}
      {state === 'idle' && !writing && !mute && (
        <button type="button" className="diaryPen" title="Yaz" aria-label="Günlüğü yaz" onClick={type}>
          <PenLine />
        </button>
      )}
      {!writing && state !== 'asking' && <button
        type="button"
        className="diaryMic"
        onClick={mute ? type : voice.start}
        title={title}
        aria-label={title}
        aria-pressed={active}
        disabled={busy}
      >
        {active ? <Square fill="currentColor" /> : busy ? <LoaderCircle className="spinner" /> : mute ? <PenLine /> : <Mic />}
        {state === 'idle' && <span>Bugün ne oldu?</span>}
      </button>}
    </div>
  );
}

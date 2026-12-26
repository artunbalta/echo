import { useEffect, useRef, useState } from 'react';
import { Mic, Square, LoaderCircle, X, Undo2 } from 'lucide-react';
import { transcribe } from './imports';
import type { Item } from './memory';
import { LOCAL_ONLY, nearby } from './nearby';

export function Diary({
  save,
  undo,
  show,
  entry,
  visible,
}: {
  save: (s: string) => boolean;
  undo: () => void;
  show: (n: Item) => void;
  entry?: Item;
  visible: boolean;
}) {
  const [state, set] = useState<'idle' | 'waiting' | 'recording' | 'working' | 'error'>('idle'),
    [seconds, time] = useState(0),
    [error, fail] = useState(''),
    [dismissed, hide] = useState('');
  const mic = useRef<MediaRecorder | null>(null),
    live = useRef(false),
    payload = useRef<Blob | null>(null),
    current = useRef(save);
  current.current = save;
  const clock = useRef(0);
  const saved = entry?.analysis === 'done' ? entry.id : '';
  useEffect(() => {
    if (!saved) return;
    const timeout = window.setTimeout(() => hide(saved), 20000);
    return () => clearTimeout(timeout);
  }, [saved]);
  function cancel() {
    clearInterval(clock.current);
    const r = mic.current;
    if (r) {
      r.onstop = null;
      r.stream.getTracks().forEach((t) => t.stop());
      mic.current = null;
    }
    payload.current = null;
    if (live.current) set('idle');
  }
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      cancel();
    };
  }, []);
  async function listen(blob: Blob) {
    payload.current = blob;
    set('working');
    try {
      const s = await transcribe(blob, true);
      if (!live.current) return;
      if (!current.current(s)) throw Error('Günlük kaydedilemedi. Depolama alanını kontrol et.');
      payload.current = null;
      set('idle');
      hide('');
    } catch (e) {
      if (live.current) {
        fail(e instanceof Error ? e.message : 'Ses çözülemedi.');
        set('error');
      }
    }
  }
  async function begin() {
    if (state === 'recording') {
      if (mic.current?.state === 'recording') mic.current.stop();
      return;
    }
    if (state === 'error' && payload.current) return listen(payload.current);
    if (!nearby()) {
      fail(LOCAL_ONLY);
      set('error');
      return;
    }
    set('waiting');
    time(0);
    let input: MediaStream | undefined;
    try {
      const stream = (input = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      }));
      if (!live.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const r = (mic.current = new MediaRecorder(stream)),
        parts: Blob[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data);
      };
      r.onstop = () => {
        clearInterval(clock.current);
        stream.getTracks().forEach((t) => t.stop());
        mic.current = null;
        if (live.current) void listen(new Blob(parts, { type: r.mimeType }));
      };
      r.start(1000);
      set('recording');
      const at = Date.now();
      clock.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - at) / 1000);
        time(elapsed);
        if (elapsed >= 295 && r.state === 'recording') r.stop();
      }, 300);
    } catch {
      input?.getTracks().forEach((t) => t.stop());
      fail('Mikrofon açılamadı. Tarayıcıdan mikrofon izni ver.');
      set('error');
    }
  }
  const active = state === 'recording',
    busy = state === 'waiting' || state === 'working';
  const title = active ? 'Bitir ve günlüğe kaydet' : state === 'error' ? 'Tekrar dene' : 'Sesli günlük';
  if (!visible && state === 'idle') return null;
  return (
    <div className={'diaryDock ' + (active ? 'recording' : '')}>
      {state !== 'idle' ? (
        <div className="diaryMessage" role="status">
          <div>
            <strong>
              {active
                ? 'Dinliyorum · ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
                : state === 'working'
                  ? 'Sesin yazıya çevriliyor…'
                  : state === 'waiting'
                    ? 'Mikrofon açılıyor…'
                    : error}
            </strong>
            {active && (
              <small>
                {seconds >= 265
                  ? 'Son ' + (295 - seconds) + ' saniye. Süre dolunca kaydedeceğim.'
                  : 'Bitirince metni bu tarayıcıda saklayacağım. Ses dosyası silinir.'}
              </small>
            )}
            {state === 'error' && <button onClick={begin}>Tekrar dene</button>}
          </div>
          {!busy && (
            <button aria-label="Vazgeç" onClick={cancel}>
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
              <div className="flexLine">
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
      <button
        type="button"
        className="diaryMic"
        onClick={begin}
        title={title}
        aria-label={title}
        aria-pressed={active}
        disabled={busy}
      >
        {active ? <Square fill="currentColor" /> : busy ? <LoaderCircle className="spinner" /> : <Mic />}
      </button>
    </div>
  );
}

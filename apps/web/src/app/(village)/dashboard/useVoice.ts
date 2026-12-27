import { useEffect, useRef, useState } from 'react';
import { listenLong, parroted, type Ear } from './ear';
import { transcribe, transcribeAll } from './imports';
import { saying } from './place';
import { dictate, fetchPack, wayHere, wayNow, type Way } from './voice';

const YES = 'forenod.voice.1';
export type Voice = ReturnType<typeof useVoice>;
/** One press to speak, one to finish. `done` is given the words and answers whether they could be kept; `piece` is given what there is of them so far, while they are still being said. */
export function useVoice(done: (text: string, by: 'Whisper' | 'Ses') => boolean, piece?: (text: string) => void, careful?: { names: () => string[]; /** Where it is going: what is half said is there again when the page is opened afresh. */ slot?: () => string }) {
  const [state, set] = useState<'idle' | 'asking' | 'waiting' | 'recording' | 'working' | 'error'>('idle'), [said, hear] = useState(''), [seconds, time] = useState(0), [error, fail] = useState(''), [way, find] = useState<Way>('none');
  const live = useRef(false), turn = useRef(0), clock = useRef(0), ear = useRef<Ear | null>(null), part = useRef(piece), talk = useRef<ReturnType<typeof dictate> | null>(null), keep = useRef(done); keep.current = done; part.current = piece;
  const slot = careful?.slot, lost = (s: string) => { if (!live.current) return; clearInterval(clock.current); fail(s); set('error'); };
  function cancel() {
    turn.current++;
    clearInterval(clock.current); talk.current?.cancel(); talk.current = null; ear.current?.cancel(); ear.current = null;
    if (live.current) { hear(''); set('idle'); if (slot) saying('', ''); }
  }
  useEffect(() => { live.current = true; find(wayNow()); return () => { live.current = false; cancel(); }; }, []);
  function count(limit: number, stop: () => void) { const at = Date.now(); time(0); clock.current = window.setInterval(() => { const s = Math.floor((Date.now() - at) / 1000); time(s); if (s >= limit) stop(); }, 300); }
  function put(text: string, by: 'Whisper' | 'Ses') {
    if (!live.current) return; if (!text.trim()) return lost('Bir şey duymadım.');
    if (!keep.current(text.trim().slice(0, 60000), by)) return lost('Kaydedilemedi. Depolama alanını kontrol et.');
    hear(''); set('idle'); if (slot) saying('', '');
  }
  const more = (s: string) => { if (!live.current) return; hear(s); if (s) { part.current?.(s); if (slot) saying(slot(), s); } };
  async function near() {
    set('waiting'); let input: MediaStream | undefined; const mine = turn.current;
    try {
      const stream = (input = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })); if (!live.current || mine !== turn.current) return stream.getTracks().forEach((t) => t.stop());
      hear(''); ear.current = listenLong(stream, (b) => transcribe(b, true, careful?.names()).then((s) => (parroted(s, careful?.names() ?? []) ? '' : s)), more, careful && ((all) => transcribeAll(all, careful.names()))); set('recording'); count(3600, () => void hush());
    } catch { input?.getTracks().forEach((t) => t.stop()); lost('Mikrofon açılamadı. Tarayıcıdan mikrofon izni ver.'); }
  }
  /** What could be written is kept even where a part of it could not. */
  async function hush() { const e = ear.current; if (!e) return; ear.current = null; clearInterval(clock.current); set('working'); try { put(await e.stop(), 'Whisper'); } catch (x) { const had = (x as { text?: string }).text; if (had) put(had, 'Whisper'); else lost(x instanceof Error ? x.message : 'Ses çözülemedi.'); } }
  function listen(local: boolean) {
    hear(''); set('recording'); count(3600, () => void finish());
    talk.current = dictate({ local, say: more, fail: (t, s) => { talk.current = null; clearInterval(clock.current); if (s) return put(s, 'Ses'); lost(t === 'izin' ? 'Mikrofon açılamadı. Tarayıcıdan mikrofon izni ver.' : 'Bu tarayıcı sesi yazıya çeviremedi. Yazabilirsin.'); } });
  }
  async function finish() { const t = talk.current; if (!t) return; talk.current = null; clearInterval(clock.current); set('working'); put(await t.stop(), 'Ses'); }
  const told = () => { try { return localStorage.getItem(YES) === 'yes'; } catch { return false; } };
  async function start() {
    if (state === 'recording') { if (ear.current) void hush(); else void finish(); return; }
    let w = way; const mine = ++turn.current; if (w === 'ask') { set('waiting'); w = await wayHere(); if (!live.current || mine !== turn.current) return; find(w); }
    if (w === 'near') return near(); if (w === 'device') return listen(true);
    if (w === 'pack') { set('waiting'); const ok = await fetchPack(); if (!live.current || mine !== turn.current) return; find(ok ? 'device' : 'browser'); if (ok) return listen(true); }
    if (told()) listen(false); else set('asking');
  }
  /** They have read where their voice goes, once. */
  function agree() { try { localStorage.setItem(YES, 'yes'); } catch { /* asked again next time */ } listen(false); }
  return { state, said, seconds, error, way, start, agree, cancel, active: state === 'recording', busy: state === 'waiting' || state === 'working' };
}

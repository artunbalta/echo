import { useEffect, useRef, useState } from 'react';
import { transcribe } from './imports';
import { dictate, fetchPack, wayHere, wayNow, type Way } from './voice';

const YES = 'forenod.voice.1';
export type Voice = ReturnType<typeof useVoice>;
/** One press to speak, one to finish. `done` is given the words and answers whether they could be kept. */
export function useVoice(done: (text: string, by: 'Whisper' | 'Ses') => boolean) {
  const [state, set] = useState<'idle' | 'asking' | 'waiting' | 'recording' | 'working' | 'error'>('idle'), [said, hear] = useState(''), [seconds, time] = useState(0), [error, fail] = useState(''), [way, find] = useState<Way>('none');
  const live = useRef(false), turn = useRef(0), clock = useRef(0), mic = useRef<MediaRecorder | null>(null), blob = useRef<Blob | null>(null), talk = useRef<ReturnType<typeof dictate> | null>(null), keep = useRef(done); keep.current = done;
  const lost = (s: string) => { if (!live.current) return; clearInterval(clock.current); fail(s); set('error'); };
  function cancel() {
    turn.current++;
    clearInterval(clock.current); talk.current?.cancel(); talk.current = null; blob.current = null;
    if (mic.current) { mic.current.onstop = null; mic.current.stream.getTracks().forEach((t) => t.stop()); mic.current = null; }
    if (live.current) { hear(''); set('idle'); }
  }
  useEffect(() => { live.current = true; find(wayNow()); return () => { live.current = false; cancel(); }; }, []);
  function count(limit: number, stop: () => void) { const at = Date.now(); time(0); clock.current = window.setInterval(() => { const s = Math.floor((Date.now() - at) / 1000); time(s); if (s >= limit) stop(); }, 300); }
  function put(text: string, by: 'Whisper' | 'Ses') {
    if (!live.current) return; if (!text.trim()) return lost('Bir şey duymadım.');
    if (!keep.current(text.trim().slice(0, 16000), by)) return lost('Kaydedilemedi. Depolama alanını kontrol et.');
    blob.current = null; hear(''); set('idle');
  }
  async function write(b: Blob) { blob.current = b; set('working'); try { put(await transcribe(b, true), 'Whisper'); } catch (e) { lost(e instanceof Error ? e.message : 'Ses çözülemedi.'); } }
  async function near() {
    set('waiting'); let input: MediaStream | undefined;
    try {
      const stream = (input = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })); if (!live.current) return stream.getTracks().forEach((t) => t.stop());
      const r = (mic.current = new MediaRecorder(stream)), parts: Blob[] = []; r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      r.onstop = () => { clearInterval(clock.current); stream.getTracks().forEach((t) => t.stop()); mic.current = null; if (live.current) void write(new Blob(parts, { type: r.mimeType })); };
      r.start(1000); set('recording'); count(295, () => r.state === 'recording' && r.stop());
    } catch { input?.getTracks().forEach((t) => t.stop()); lost('Mikrofon açılamadı. Tarayıcıdan mikrofon izni ver.'); }
  }
  function listen(local: boolean) {
    hear(''); set('recording'); count(900, () => void finish());
    talk.current = dictate({ local, say: (s) => live.current && hear(s), fail: (t, s) => { talk.current = null; clearInterval(clock.current); if (s) return put(s, 'Ses'); lost(t === 'izin' ? 'Mikrofon açılamadı. Tarayıcıdan mikrofon izni ver.' : 'Bu tarayıcı sesi yazıya çeviremedi. Yazabilirsin.'); } });
  }
  async function finish() { const t = talk.current; if (!t) return; talk.current = null; clearInterval(clock.current); set('working'); put(await t.stop(), 'Ses'); }
  const told = () => { try { return localStorage.getItem(YES) === 'yes'; } catch { return false; } };
  async function start() {
    if (state === 'recording') { if (mic.current?.state === 'recording') mic.current.stop(); else void finish(); return; }
    if (state === 'error' && blob.current) return write(blob.current);
    let w = way; const mine = ++turn.current; if (w === 'ask') { set('waiting'); w = await wayHere(); if (!live.current || mine !== turn.current) return; find(w); }
    if (w === 'near') return near(); if (w === 'device') return listen(true);
    if (w === 'pack') { set('waiting'); const ok = await fetchPack(); if (!live.current || mine !== turn.current) return; find(ok ? 'device' : 'browser'); if (ok) return listen(true); }
    if (told()) listen(false); else set('asking');
  }
  /** They have read where their voice goes, once. */
  function agree() { try { localStorage.setItem(YES, 'yes'); } catch { /* asked again next time */ } listen(false); }
  return { state, said, seconds, error, way, start, agree, cancel, active: state === 'recording', busy: state === 'waiting' || state === 'working' };
}

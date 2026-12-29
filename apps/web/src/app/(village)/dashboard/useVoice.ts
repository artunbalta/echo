import { useEffect, useRef, useState } from 'react';
import { hollow, listenLong, LONG, once, parroted, type Ear } from './ear';
import { choice, choose, far, fuller, room, writeFar } from './far';
import { transcribe, transcribeAll } from './imports';
import { saying } from './place';
import { dictate, fetchPack, shows, wayHere, wayNow, type Way } from './voice';
import { either } from './tongue';

const YES = 'forenod.voice.1', /** What was written down, unless it is what a listener writes where nobody spoke. */ heard = (s: string, names: string[], seconds: number) => (parroted(s, names) || hollow(s, names, seconds) ? '' : s);
export type Voice = ReturnType<typeof useVoice>;
/** One press to speak, one to finish. `done` is given the words and answers whether they could be kept; `piece` is given what there is of them so far, while they are still being said. */
export function useVoice(done: (text: string, by: 'Whisper' | 'Ses') => boolean, piece?: (text: string) => void, careful?: { names: () => string[]; /** Where it is going: what is half said is there again when the page is opened afresh. */ slot?: () => string }) {
  const [state, set] = useState<'idle' | 'asking' | 'waiting' | 'recording' | 'working' | 'error'>('idle'), [said, hear] = useState(''), [seconds, time] = useState(0), [error, fail] = useState(''), [way, find] = useState<Way>('none'), [by, turnTo] = useState<Way | null>(null);
  const live = useRef(false), turn = useRef(0), clock = useRef(0), ear = useRef<Ear | null>(null), part = useRef(piece), talk = useRef<ReturnType<typeof dictate> | null>(null), along = useRef<string | null>(null), held = useRef<Ear | null>(null), keep = useRef(done); keep.current = done; part.current = piece;
  const slot = careful?.slot, lost = (s: string) => { if (!live.current) return; clearInterval(clock.current); fail(s); set('error'); };
  function cancel() {
    turn.current++;
    clearInterval(clock.current); talk.current?.cancel(); talk.current = null; ear.current?.cancel(); ear.current = null; held.current = null; along.current = null;
    if (live.current) { hear(''); set('idle'); turnTo(null); if (slot) saying('', ''); }
  }
  useEffect(() => { live.current = true; find(wayNow()); return () => { live.current = false; cancel(); }; }, []);
  function count(limit: number, stop: () => void) { const at = Date.now(); time(0); clock.current = window.setInterval(() => { const s = Math.floor((Date.now() - at) / 1000); time(s); if (s >= limit) stop(); }, 300); }
  function put(text: string, by: 'Whisper' | 'Ses') {
    if (!live.current) return; if (!text.trim()) return lost(either('I did not hear anything.', 'Bir şey duymadım.'));
    if (!keep.current(text.trim().slice(0, 60000), by)) return lost(either('It could not be saved. Check your storage space.', 'Kaydedilemedi. Depolama alanını kontrol et.'));
    hear(''); set('idle'); turnTo(null); if (slot) saying('', '');
  }
  const more = (s: string) => { if (!live.current) return; hear(s); if (s) { part.current?.(s); if (slot) saying(slot(), s); } };
  async function near() {
    set('waiting'); let input: MediaStream | undefined; const mine = turn.current;
    try {
      const stream = (input = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })); if (!live.current || mine !== turn.current) return stream.getTracks().forEach((t) => t.stop());
      hear(''); ear.current = listenLong(stream, (b, n) => transcribe(b, true, careful?.names()).then((s) => heard(s, careful?.names() ?? [], n)), more, careful && ((all, n) => transcribeAll(all, careful.names()).then((s) => heard(s, careful.names(), n)))); set('recording'); count(3600, () => void hush());
    } catch { input?.getTracks().forEach((t) => t.stop()); lost(either('The microphone could not be opened. Allow it in your browser.', 'Mikrofon açılamadı. Tarayıcıdan mikrofon izni ver.')); }
  }
  /** What could be written is kept even where a part of it could not. */
  async function hush() { const e = ear.current; if (!e) return; ear.current = null; clearInterval(clock.current); set('working'); if (along.current !== null) return settle(e, e.stop()); try { put(await e.stop(), 'Whisper'); } catch (x) { const had = (x as { text?: string }).text; if (had) put(had, 'Whisper'); else lost(x instanceof Error ? x.message : either('The recording could not be read.', 'Ses çözülemedi.')); } }
  /** On the live site (C168): one recording of all of it, written down when they finish. Where the browser can, it shows the words meanwhile; they stand if the recording cannot be written. */
  async function distant(mine: number) {
    const stale = () => !live.current || mine !== turn.current; set('waiting'); if (!(await room(!slot))) return stale() ? undefined : here(mine, true);
    const w = way === 'ask' ? await wayHere() : way; if (stale()) return; find(w); let input: MediaStream | undefined;
    try {
      const stream = (input = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })); if (stale()) return stream.getTracks().forEach((t) => t.stop());
      hear(''); along.current = ''; const names = careful?.names() ?? [];
      ear.current = listenLong(stream, (b, n) => writeFar(b, names).then((s) => once(heard(s, names, n))), (s) => { if (!talk.current && !along.current) more(s); }, undefined, LONG);
      if (w === 'device' || shows()) talk.current = dictate({ local: w === 'device', track: stream.getAudioTracks()[0], say: (s) => { along.current = s; more(s); }, fail: () => { talk.current = null; along.current = ''; } });
      set('recording'); count(3600, () => void hush());
    } catch { input?.getTracks().forEach((t) => t.stop()); lost(either('The microphone could not be opened. Allow it in your browser.', 'Mikrofon açılamadı. Tarayıcıdan mikrofon izni ver.')); }
  }
  /** Words that ran along to the end stand where the recording could not be written; otherwise it is kept and tried again when they press, and then what there is of it is enough. */
  async function settle(e: Ear, written: Promise<string>, second = false) {
    const mine = turn.current, t = talk.current, words = t?.stop(); talk.current = null;
    try { const s = await written; t?.cancel(); if (mine === turn.current) put(fuller(along.current ?? '', s), 'Ses'); }
    catch (x) { const s = (await words) || along.current || (second && (x as { text?: string }).text) || ''; if (!live.current || mine !== turn.current) return; if (s) return put(s, 'Ses'); held.current = e; lost(either('I could not turn it into text. Your recording is safe.', 'Yazıya çeviremedim. Kaydın duruyor.')); }
  }
  function listen(local: boolean) {
    hear(''); set('recording'); count(3600, () => void finish());
    talk.current = dictate({ local, say: more, fail: (t, s) => { talk.current = null; clearInterval(clock.current); if (s) return put(s, 'Ses'); lost(t === 'izin' ? either('The microphone could not be opened. Allow it in your browser.', 'Mikrofon açılamadı. Tarayıcıdan mikrofon izni ver.') : either('This browser could not turn speech into text. You can type.', 'Bu tarayıcı sesi yazıya çeviremedi. Yazabilirsin.')); } });
  }
  async function finish() { const t = talk.current; if (!t) return; talk.current = null; clearInterval(clock.current); set('working'); put(await t.stop(), 'Ses'); }
  const told = () => { try { return localStorage.getItem(YES) === 'yes'; } catch { return false; } };
  async function start() {
    if (state === 'recording') { if (ear.current) void hush(); else void finish(); return; }
    const e = held.current, mine = ++turn.current; if (e) { held.current = null; set('working'); return settle(e, e.retry(), true); }
    if (!far()) return here(mine); turnTo('cloud'); if (choice()) return distant(mine); set('asking');
  }
  /** The browser's own hearing, or the program beside the page. */
  async function here(mine: number, instead = false) {
    let w = way; turnTo(null); if (w === 'none') return lost(either('I cannot listen right now. You can type.', 'Şu an dinleyemiyorum. Yazabilirsin.')); if (w === 'ask') { set('waiting'); w = await wayHere(); if (!live.current || mine !== turn.current) return; find(w); }
    if (w === 'near') return near(); if (w === 'device') return listen(true);
    // Nobody who pressed to speak is kept waiting for a download, where they have said yes to the other way.
    if (w === 'pack' && !(instead && told())) { set('waiting'); const ok = await fetchPack(); if (!live.current || mine !== turn.current) return; find(ok ? 'device' : 'browser'); if (ok) return listen(true); }
    // The screen says whose ear it is: from here on it is the browser's maker, whatever the browser could have done.
    turnTo('browser'); if (told()) listen(false); else set('asking');
  }
  /** They have read where their voice goes, once. */
  function agree() {
    const ok = () => { try { localStorage.setItem(YES, 'yes'); } catch { /* asked again next time */ } };
    if (by === 'cloud') { choose('groq'); if (shows()) ok(); return void distant(turn.current); } ok(); listen(false);
  }
  return { state, said, seconds, error, way: by ?? (state === 'idle' && far() ? 'cloud' : way), start, agree, cancel, active: state === 'recording', busy: state === 'waiting' || state === 'working' };
}

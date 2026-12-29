/**
 * Listening for as long as somebody has something to tell (C146). The program beside the page writes down one recording at a time, so
 * a long telling used to be written only when it ended, and could last five minutes. Now it is cut where they draw breath, each piece
 * is written while the next is being said, and what is understood of it can already be lived.
 */
import { either } from './tongue';
export type Cut = { spoke: boolean; since: number; loud: number; /** For how long there was something to hear. */ sound?: number };
/** Where to cut: at a breath, once there is enough to understand; and at the latest before the piece gets too long to wait for. */
export const LEAST = 5000, BREATH = 550, MOST = 24000;
/** How long a piece may be. Beside the page it is short, so that the words come while they are said; what is sent away is one piece for a telling, or a few for a very long one (C168). */
export type Pace = { least: number; most: number; /** No heavier than this. */ bytes?: number };
export const LONG: Pace = { least: 240_000, most: 540_000, bytes: 3_600_000 };
export const due = (c: Cut, now: number, p: Pace = { least: LEAST, most: MOST }, heavy = 0) => (now - c.since > p.least && now - c.loud > BREATH) || now - c.since > p.most || heavy > (p.bytes ?? Infinity);
/** What the program hears in a silence: the last lines of the films it learned from. */
export const honest = (s: string) => s.replace(/\s*([Aa]ltyaz[ıi]\s*:?\s*m\.? ?k\.?|\[[^\]]*\]|\([^)]*müzi[^)]*\)|[iİ]zlediğiniz için teşekkür(ler| ederim| ederiz)?|(?:videoyu )?beğen(?:ip|meyi|i)?(?: butonuna| tuşuna)?[^.!?]{0,40}(?:unutmayın|basın|tıklayın)|abone olmayı unutmayın|bir sonraki videoda görüşmek üzere)[.!…]*\s*/gi, ' ').replace(/\s+/g, ' ').trim();

/** Where nothing can be made out, a listener who was told the names says the names: three or more of them, in the order they were given, and nothing else. */
export function parroted(s: string, names: string[]): boolean {
  const flat = (x: string) => ' ' + x.toLocaleLowerCase('tr-TR').replace(/[^\p{L}\d]+/gu, ' ').trim() + ' ', said = flat(s); return said.trim() !== '' && flat(names.join(' ')).includes(said) && names.filter((n) => said.includes(flat(n))).length > 2;
}
/** Many seconds of sound and, for all of it, only a word such as "Müzik" or a few of the names it was told: a street, a fan or a song was heard, and nobody (C169). Said quickly the same words are an answer. */
export function hollow(s: string, names: string[], seconds: number): boolean {
  const words = (x: string) => x.toLocaleLowerCase('tr-TR').split(/[^\p{L}\d]+/u).filter(Boolean), said = words(s), told = new Set([...names.flatMap(words), 'müzik', 'müziği', 'çalıyor', 'alkış', 'alkışlar', 'amin']); return seconds > 4 && said.length > 0 && said.length < seconds * 0.4 && said.every((w) => told.has(w));
}
/** Pieces put side by side. A piece that begins with a capital begins a sentence, even where the one before was left without its stop: otherwise its first word looks like a name. */
export const sew = (pieces: string[]) => pieces.filter(Boolean).reduce((a, b) => (!a ? b : a + (/[.!?…,;:]$/.test(a) || !/^\p{Lu}/u.test(b) ? ' ' : '. ') + b), '');

/** A program that lost the thread says the same thing over and over: it is said once. */
export const once = (s: string) => s.replace(/(\S[^.!?…]{2,90}?[.!?…,]?)(?:\s+\1){2,}/giu, '$1');
/** The second hearing is believed unless it lost a good part of what was said, or made up more than was. */
export const better = (live: string, again: string) => { const a = live.length, b = again.length; return b > 0 && (a < 40 || (b > a * 0.6 && b < a * 1.6)) ? again : live; };
export type Ear = { stop: () => Promise<string>; /** What could not be written is tried once more; the recording is still there. */ retry: () => Promise<string>; cancel: () => void };
/** `write` turns one piece into words; `say` is given everything so far whenever there is more of it. */
export function listenLong(stream: MediaStream, write: (b: Blob, /** Seconds of it in which something could be heard. */ sound: number) => Promise<string>, say: (text: string) => void, again?: (all: Blob[], sound: number) => Promise<string>, pace?: Pace): Ear {
  type Piece = { blob: Blob; sound: number; text?: string };
  const pieces: Piece[] = [], ctx = new AudioContext(), heard = ctx.createAnalyser(), wave = new Float32Array(1024); heard.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(heard); void ctx.resume();
  let queue: Promise<void> = Promise.resolve(), over = false, floor = 0.01, rec: MediaRecorder, cut: Cut, parts: Blob[];
  const text = () => sew(pieces.map((p) => p.text ?? ''));
  const put = async (p: Piece) => { try { p.text = honest(await write(p.blob, p.sound)); } catch (e) { if (e instanceof Error && /konuşma algılanmadı/.test(e.message)) p.text = ''; } if (!over || p.text) say(text()); };
  const begin = () => { const mine: Blob[] = (parts = []), r = (rec = new MediaRecorder(stream, pace?.bytes ? { audioBitsPerSecond: 32000 } : undefined)); r.ondataavailable = (e) => { if (e.data.size) mine.push(e.data); }; if (pace?.bytes) r.start(5000); else r.start(); cut = { spoke: false, since: performance.now(), loud: performance.now() }; };
  const end = (r: MediaRecorder, c: Cut, mine: Blob[]) => new Promise<void>((ok) => { r.onstop = () => { if (c.spoke) { const p: Piece = { blob: new Blob(mine, { type: r.mimeType }), sound: (c.sound ?? 0) / 1000 }; pieces.push(p); queue = queue.then(() => put(p)); } ok(); }; if (r.state === 'recording') r.stop(); else ok(); });
  begin();
  const clock = setInterval(() => {
    heard.getFloatTimeDomainData(wave); let s = 0; for (const x of wave) s += x * x; const loud = Math.sqrt(s / wave.length), now = performance.now(); floor = Math.min(floor * 1.003 + 1e-6, Math.max(0.0008, loud));
    if (loud > Math.max(0.006, floor * 3)) { cut.loud = now; cut.spoke = true; cut.sound = (cut.sound ?? 0) + 60; }
    // Some browsers do not let the page measure what the microphone hears. Then it counts as said.
    if (ctx.state !== 'running') { cut.loud = now; cut.spoke = true; }
    // The next one is started before this one ends, so that no syllable falls between them.
    if (due(cut, now, pace, pace?.bytes ? parts.reduce((n, b) => n + b.size, 0) : 0)) { const r = rec, c = cut, mine = parts; begin(); void end(r, c, mine); }
  }, 60);
  const close = () => { over = true; clearInterval(clock); stream.getTracks().forEach((t) => t.stop()); void ctx.close(); };
  const rest = async () => { for (const p of pieces) if (p.text === undefined) await put(p); if (pieces.some((p) => p.text === undefined)) throw Object.assign(Error(either('A part of what you said could not be written down.', 'Sesinin bir bölümü yazıya çevrilemedi.')), { text: text() }); return text(); };
  return {
    retry: rest,
    stop: async () => { clearInterval(clock); await end(rec, cut, parts); close(); await queue; await rest();
      // All of it once more, by the one that takes its time: a name cut in the middle is whole again.
      if (!again || !pieces.length) return text(); try { return better(text(), once(honest(await again(pieces.map((p) => p.blob), pieces.reduce((n, p) => n + p.sound, 0))))); } catch { return text(); } },
    cancel: () => { rec.onstop = null; close(); },
  };
}

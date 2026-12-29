/**
 * Speaking instead of writing (C144). On one's own computer a program beside the page writes it down. Everywhere else the
 * browser does: on the device itself where it can, and where it can only do so at its maker's, that is said first and once.
 */
import { ENDS } from './hear';
import { plain } from './life';
import { nearby } from './nearby';
import { either, locale } from './tongue';

type Result = { isFinal: boolean; 0: { transcript: string } };
export interface Recogniser {
  lang: string; continuous: boolean; interimResults: boolean; processLocally?: boolean; start(track?: MediaStreamTrack): void; stop(): void; abort(): void;
  onresult: ((e: { results: ArrayLike<Result> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
}
type Options = { langs: string[]; processLocally: boolean; quality?: string };
type Maker = { new (): Recogniser; available?: (o: Options) => Promise<string>; install?: (o: Options) => Promise<boolean> };
/** `cloud` the listener of the live site (`far.ts`), `near` the program on this computer, `device` the browser without sending it, `pack` the same after one download, `browser` its maker's service, `none` only the keyboard, `ask` not known until somebody speaks. */
export type Way = 'cloud' | 'near' | 'device' | 'pack' | 'browser' | 'none' | 'ask';

const maker = (): Maker | undefined => { const w = globalThis as unknown as { SpeechRecognition?: Maker; webkitSpeechRecognition?: Maker }; return w.SpeechRecognition ?? w.webkitSpeechRecognition; };
/** The desk's own language; of the Englishes, theirs. */
export const spoke = (mine: readonly string[] = globalThis.navigator?.languages ?? []): string => either(mine.find((l) => /^en-[A-Z]{2}$/.test(l)) ?? 'en-US', 'tr-TR');
const LOCAL = (): Options => ({ langs: [spoke()], processLocally: true });
/** What can be told without asking the browser anything: the asking waits for the first press, so that opening the page never depends on it. */
export const wayNow = (): Way => { const m = maker(); return nearby() ? 'near' : !m ? 'none' : m.available ? 'ask' : 'browser'; };
export async function wayHere(): Promise<Way> {
  const now = wayNow(), m = maker(); if (now !== 'ask' || !m) return now;
  try { const s = await m.available?.(LOCAL()); if (s === 'available') return 'device'; if (s === 'downloadable' || s === 'downloading') return 'pack'; } catch { /* an older browser: it only has the other way */ }
  return 'browser';
}
/** Nobody is kept waiting for a download that does not come: it goes on by itself, and they speak the other way meanwhile. */
export const fetchPack = async (wait = 40000) => { try { return !!(await Promise.race([maker()?.install?.(LOCAL()), new Promise<boolean>((ok) => setTimeout(() => ok(false), wait))])); } catch { return false; } };
const agent = () => globalThis.navigator?.userAgent ?? '';
/** Whose service hears it when it is not the device. */
export const whose = (ua = agent()) => (/iPhone|iPad|iPod/.test(ua) || (/Safari/.test(ua) && !/Chrom|Android/.test(ua)) ? 'Apple' : /Edg\//.test(ua) ? 'Microsoft' : 'Google');

/** Whether the browser can show the words while a recording is made of them. On a phone, and in Safari, only one of the two is given the microphone. */
export const shows = (ua = agent()) => !!maker() && /Chrom(e|ium)\//.test(ua) && !/Android|Mobile|iPhone|iPad/.test(ua);

/** Nouns that end like a verb, and words after which the thought is still going on. */
const NOUN = /^(adim|yardim|tum|kadim|\w*(et|it)im|hayatim|saatim|sanatim|kanatim)$/, ON = /^(ve|ama|fakat|cunku|ki|diye|gibi|da|de|mi|belki|galiba|sanirim|herhalde|ya|yani|icin|zaman)$/;
/** What came in pieces, as sentences. Speech arrives without full stops, and the reader needs them: a thought ends at its verb. */
export function sentences(parts: string[]): string {
  const words = parts.flatMap((p) => p.trim().split(/\s+/)).filter(Boolean); let fresh = true;
  return words.map((w, i) => {
    const s = fresh ? w[0].toLocaleUpperCase(locale()) + w.slice(1) : w, k = plain(w), next = words[i + 1]; fresh = /[.!?…]$/.test(w); if (fresh || /,$/.test(w) || !ENDS.test(k) || NOUN.test(k) || (next && ON.test(plain(next)))) return s;
    fresh = true; return s + '.';
  }).join(' ');
}
export type Trouble = 'izin' | 'hizmet';
/** Listens until told to stop. Browsers end it by themselves after a silence, so it is started again; what was heard is kept. */
export function dictate(o: { local: boolean; /** The microphone that is open already, where one is (C168): both hear the same. An older browser opens its own. */ track?: MediaStreamTrack; say: (text: string) => void; /** What was heard until then comes with it. */ fail: (t: Trouble, heard: string) => void }, make: () => Recogniser = () => new (maker()!)(), android = /Android/.test(agent())) {
  const kept: string[] = []; let over = false, dead = false, empty = 0, last = 0, now: string[] = [], loose = '', r: Recogniser, done: ((s: string) => void) | null = null;
  const text = () => sentences([...kept, ...now, loose]), close = () => { if (dead) return; dead = true; done?.(text()); };
  const lose = (t: Trouble) => { if (dead) return; const s = text(); if (done) return close(); dead = true; o.fail(t, s); };
  const run = () => {
    r = make(); r.lang = spoke(); r.interimResults = true; if (o.local) r.processLocally = true;
    // Chrome on Android gives every result again with the next when it is left running.
    r.continuous = !android; const began = Date.now(); let any = false;
    r.onresult = (e) => { any = true; empty = 0; last = Date.now(); now = []; loose = ''; for (let i = 0; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal) now.push(x[0].transcript); else loose += x[0].transcript; } o.say(text()); };
    r.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'audio-capture') lose('izin'); else if (e.error !== 'no-speech' && e.error !== 'aborted') lose('hizmet'); };
    r.onend = () => {
      kept.push(...now, ...(loose ? [loose] : [])); now = []; loose = ''; if (over) return close(); if (dead) return;
      if (!any && Date.now() - began < 500 && ++empty > 3) return lose('hizmet'); run();
    };
    try { if (o.track) r.start(o.track); else r.start(); } catch { lose('hizmet'); }
  };
  run();
  return {
    /** The words come a little after the voice, and a recogniser that is told to stop drops what it has not got to: it is let finish first. */
    stop: async () => {
      for (let i = 0; i < 50 && !dead && Date.now() - last < 900; i++) await new Promise((ok) => setTimeout(ok, 100));
      const s = dead ? text() : await new Promise<string>((ok) => { over = true; done = ok; try { r.stop(); } catch { /* it had ended */ } setTimeout(close, 2500); }); return s && !/[.!?…]$/.test(s) ? s + '.' : s;
    },
    cancel: () => { over = dead = true; try { r.abort(); } catch { /* it had ended */ } },
  };
}

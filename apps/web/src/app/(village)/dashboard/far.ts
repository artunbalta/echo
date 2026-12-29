/**
 * The listener of the live site (C168): the recording goes through our server to Groq, whose model writes it down, with the names it may meet. Nobody's voice goes
 * there before they have said yes to it, and they can leave it to their browser instead. On one's own computer none of this is ever on.
 */
import { nearby } from './nearby';
import { shows, whose, type Way } from './voice';
import { either } from './tongue';

let open = false;
/** Whether there is such a listener, for the one who is signed in. */
export const hearBy = (on: boolean) => { open = on; };
const KEY = 'forenod.voice.2';
export type Choice = 'groq' | 'tarayici';
let said: Choice | null = null;
/** What they answered, in this browser; nothing where they were never asked. */
export const choice = (): Choice | null => { try { const v = localStorage.getItem(KEY); return v === 'groq' || v === 'tarayici' ? v : said; } catch { return said; } };
export function choose(c: Choice) { said = c; try { localStorage.setItem(KEY, c); } catch { /* asked again next time */ } }
export const far = (): boolean => open && !nearby() && choice() !== 'tarayici' && typeof MediaRecorder !== 'undefined';

/** Is there room for one more today? Nobody waits long to be told: without an answer the browser listens. */
export async function room(short: boolean, wait = 2500): Promise<boolean> {
  try {
    const r = await fetch('/api/masa/dinle', { method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', body: JSON.stringify({ op: 'yer', kisa: short }), signal: AbortSignal.timeout(wait) });
    return r.ok && ((await r.json()) as { room?: boolean }).room === true;
  } catch { return false; }
}
const rest = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
/** One recording, as words. A minute that is full is waited out, twice at the most; a line that dropped is tried once more; a day that is full is not tried again. */
export async function writeFar(sound: Blob, names: string[], pause: (ms: number) => Promise<unknown> = rest): Promise<string> {
  for (let i = 0; ; i++) {
    let r: Response | null = null;
    try { r = await fetch('/api/masa/dinle' + either('?dil=en', ''), { method: 'POST', headers: { 'Content-Type': sound.type.split(';')[0] || 'audio/webm', ...(names.length ? { 'x-forenod-names': encodeURIComponent(names.join(', ').slice(0, 600)) } : {}) }, cache: 'no-store', body: sound }); } catch { if (i) throw Error('baglanti'); }
    if (r?.ok) return String(((await r.json()) as { text?: string }).text ?? '');
    if (r && r.status !== 429 && (i || r.status < 500 || ((await r.json().catch(() => null)) as { error?: string } | null)?.error === 'dolu')) throw Error('duyulmadi');
    if (i > 1) throw Error('duyulmadi');
    await pause(r?.status === 429 ? Math.min(60, Number(r.headers.get('Retry-After')) || 6) * 1000 : 1500);
  }
}
/** The recording is believed over the words that ran along, unless most of it is missing. */
export const fuller = (along: string, sound: string) => (sound.length > along.length * 0.5 ? sound : along);

/** Whose ear it is, said before the first time and while it listens. */
export const asks = (w: Way) => either((w === 'cloud' ? 'Groq' : whose()) + ' will turn your voice into text', 'Sesini ' + (w === 'cloud' ? 'Groq' : whose()) + ' yazıya çevirecek');
export const why = (w: Way, kept: string) => (w === 'cloud' ? either('We do not keep the recording, only its text stays in your account. The names of people and places you know go too, so that they are spelled right.' + (shows() ? ' The words you see while speaking are written by ' + whose() + '.' : ''), 'Kaydı saklamıyoruz, yalnız yazısı hesabında kalır. Adlar doğru yazılsın diye tanıdığın kişi ve yer adları da gider.' + (shows() ? ' Konuşurken gördüğün sözleri ' + whose() + ' yazar.' : '')) : either('This browser cannot do it on the device itself. ', 'Bu tarayıcı bunu cihazın içinde yapamıyor. ') + kept) + either(' I ask only once.', ' Bir kez soruyorum.');
export const during = (w: Way, kept: string) => (w === 'cloud' ? (shows() ? either('Groq writes the real text when you finish.', 'Asıl yazısını bitirince Groq çıkarır.') : either('Groq turns it into text when you finish.', 'Bitirince Groq yazıya çevirir.')) : w === 'browser' ? either(whose() + ' is turning your voice into text. ', 'Sesini ' + whose() + ' yazıya çeviriyor. ') + kept : either('Your voice does not leave this device.', 'Sesin bu cihazdan çıkmıyor.'));

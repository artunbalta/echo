import { useEffect, useState } from 'react';
import { Copy, Smartphone, X } from 'lucide-react';
import { HOURS, type Me } from '@/lib/desk/plans';
import { tell } from './account';
import { said } from './Settings';
import { either } from './tongue';

/**
 * WHAT THE DESK DOES WHILE IT IS CLOSED (C190): a letter in the morning of a day that has something in it, their days in the calendar of their phone, and the desk itself
 * among the apps of the phone. None of it is on until it is asked for, and each is ended where it was begun.
 */
const clock = (h: number) => either(h + ':00', String(h).padStart(2, '0') + '.00');
/** The desk can be laid among the apps: some browsers offer it once, early, and the offer is kept until it is asked for. */
type Offer = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let offer: Offer | null = null; const heard = new Set<() => void>();
if (typeof window !== 'undefined') window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as Offer; heard.forEach((f) => f()); });
const apart = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export function OnPhone() {
  const [way, set] = useState<'' | 'sor' | 'elle'>('');
  useEffect(() => { const look = () => set(apart() ? '' : offer ? 'sor' : apple() ? 'elle' : ''); look(); heard.add(look); return () => { heard.delete(look); }; }, []);
  if (!way) return null;
  return (
    <>
      <h3>{either('Among your apps', 'Uygulamaların arasında')}</h3>
      {way === 'sor' ? <button className="subtle" onClick={async () => { const o = offer; if (!o) return; offer = null; await o.prompt(); await o.userChoice.catch(() => null); heard.forEach((f) => f()); }}><Smartphone />{either('Install Forenod', 'Forenod’u kur')}</button> : <p>{either('In Safari press Share, then “Add to Home Screen”. You sign in once more the first time it opens.', 'Safari’de Paylaş’a bas, “Ana Ekrana Ekle”yi seç. İlk açılışta bir kez daha giriş yaparsın.')}</p>}
    </>
  );
}
/** `ready`: the desk as it stands is in their account, with where they are, before anything is made of it there. */
export function Closed({ me, know, ready }: { me: Me; know: (me: Me) => void; ready: () => Promise<unknown> }) {
  const [note, say] = useState<{ at: string; text: string } | null>(null), [busy, work] = useState(false);
  const line = (at: string) => note?.at === at && <small role="status">{note.text}</small>, url = me.feed && typeof location !== 'undefined' ? location.origin + me.feed : '';
  async function turn(at: string, body: object, done: string) { if (busy) return; work(true); say(null); await ready(); const r = await tell(body); work(false); if (!r.ok) return say({ at, text: said(r.error) }); if (r.data.me) know(r.data.me); say({ at, text: done }); }
  const copy = async () => { try { await navigator.clipboard.writeText(url); return true; } catch { return false; } };
  return (
    <>
      <h2 id="kapaliyken">{either('When the desk is closed', 'Masan kapalıyken')}</h2>
      {me.letters && (
        <>
          <h3>{either('A letter in the morning', 'Sabah mektubu')}</h3>
          <p>{either('On a day that has something in it I write to ', 'O günün bir işi varsa sabah ')}{me.mail}{either('. If you tell nothing for three days I write once, and no more.', ' adresine yazarım. Üç gün anlatmazsan bir kez hatırlatırım, o kadar.')}</p>
          <div className="flexLine">{[0, ...HOURS].map((h) => <button key={h} disabled={busy} aria-pressed={me.morning === h} className={me.morning === h ? 'solid' : 'subtle'} onClick={() => me.morning !== h && void turn('mektup', { op: 'mektup', hour: h }, h ? either(`Set. I write at ${clock(h)}.`, `Tamam, ${clock(h)} gibi yazarım.`) : either('No more letters.', 'Artık yazmıyorum.'))}>{h ? clock(h) : either('Off', 'Kapalı')}</button>)}</div>
          {line('mektup')}
        </>
      )}
      <h3>{either('Your days in your phone’s calendar', 'Günlerin telefonunun takviminde')}</h3>
      {!me.feed ? <button className="subtle" disabled={busy} onClick={() => void turn('takvim', { op: 'takvim', on: true }, '')}>{either('Connect my calendar', 'Takvimime bağla')}</button> : (
        <>
          <div className="flexLine">
            <a className="button solid" href={url.replace(/^https?:/, 'webcal:')}>{either('iPhone or Mac', 'iPhone ya da Mac')}</a>
            <button className="subtle" onClick={async () => { window.open('https://calendar.google.com/calendar/u/0/r/settings/addbyurl', '_blank', 'noopener'); say({ at: 'takvim', text: (await copy()) ? either('The address is copied. Paste it on the page that opened, on a computer.', 'Adres kopyalandı. Açılan sayfaya yapıştır, bilgisayardan.') : url }); }}>{either('Google Calendar', 'Google Takvim')}</button>
            <button className="subtle" onClick={async () => say({ at: 'takvim', text: (await copy()) ? either('Copied.', 'Kopyalandı.') : url })}><Copy />{either('Copy the address', 'Adresi kopyala')}</button>
            <button className="subtle" disabled={busy} onClick={() => void turn('takvim', { op: 'takvim', on: false }, either('Turned off. The old address is dead.', 'Kapattım. Eski adres artık çalışmaz.'))}>{either('Turn off', 'Kapat')}</button>
          </div>
          <p>{either('It holds names, days and hours, nothing else you told. Whoever has the address sees them, so give it to nobody. Google takes a few hours to renew it.', 'İçinde yalnız ad, gün ve saat var. Adresi bilen görür, kimseye verme. Google birkaç saatte bir yeniler.')}</p>
        </>
      )}
      {line('takvim')}
      <OnPhone />
    </>
  );
}
/** Asked once, when there is a first day to write of. */
export function Morning({ yes, no }: { yes: () => void; no: () => void }) {
  return (
    <article className="thought hang">
      <header><h3>{either('Shall I write to you in the morning when the day has something in it?', 'Günün bir işi varsa sabah sana yazayım mı?')}</h3><button title={either('Close', 'Kapat')} aria-label={either('Close', 'Kapat')} onClick={no}><X /></button></header>
      <div className="youPick"><button className="solid" onClick={yes}>{either('Yes, at ' + clock(8), 'Evet, ' + clock(8) + '’de')}</button><button className="subtle" onClick={no}>{either('No', 'Hayır')}</button></div>
    </article>
  );
}

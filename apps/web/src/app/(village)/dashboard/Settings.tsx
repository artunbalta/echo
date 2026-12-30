import { useEffect, useState, type FormEvent } from 'react';
import { Check, Download, LogOut, Trash2 } from 'lucide-react';
import { COMPANIES, DESK, dollars, renews, share, type Buy, type Me } from '@/lib/desk/plans';
import { tell, toStripe } from './account';
import { choice, choose, type Choice } from './far';
import { Closed } from './Closed';
import { either, locale, tongue } from './tongue';
import { worded } from './words';

/** What went wrong, in a sentence somebody can do something with. */
export const WRONG: Record<string, string> = {
  yanlis: either('Your password is not right.', 'Şifren doğru değil.'),
  kisa: either('The new password must be at least 8 characters.', 'Yeni şifre en az 8 karakter olmalı.'),
  yavas: either('Too many tries. Try again in an hour.', 'Çok denedin. Bir saat sonra yeniden dene.'),
  ad: either('Write a name.', 'Bir ad yaz.'),
  giris: either('You are signed out. Sign in again.', 'Oturumun kapanmış. Yeniden giriş yap.'),
  baglanti: either('Could not connect. Try again.', 'Bağlantı kurulamadı. Yeniden dene.'),
  posta: either('Check your email address.', 'E-posta adresini kontrol et.'),
  kapali: either('Accounts are closed right now.', 'Hesaplar şu an kapalı.'),
  davet: either('This invitation no longer works. Ask for a new one.', 'Bu davet artık geçerli değil. Yenisini iste.'),
  plan: either('Your plan does not include setting up a company.', 'Planında şirket kurmak yok.'),
  var: either('You are already in a company.', 'Zaten bir şirkettesin.'),
  dolu: either('This company is full.', 'Bu şirket dolu.'),
  yok: either('You are no longer in this company. Reload the page.', 'Artık bu şirkette değilsin. Sayfayı yenile.'),
  izin: either('Only whoever runs the company can do this.', 'Bunu şirketi yöneten yapabilir.'),
  eksik: either('Write something.', 'Bir şey yaz.'),
  buyuk: either('This is too long. Shorten it and try again.', 'Bu çok uzun. Kısaltıp yeniden dene.'),
  evet: either('First say yes under “What is most your own”.', 'Önce “En özel olanlar”a evet de.'),
  postasiz: either('Letters cannot be sent right now. Try again later.', 'Şu an mektup gönderilemiyor. Sonra yeniden dene.'),
  satis: either('Paying is not open yet.', 'Ödeme henüz açık değil.'),
  odeme: either('The payment page did not open. Try again in a moment.', 'Ödeme sayfası açılmadı. Birazdan yeniden dene.'),
  durmadi: either('I have to stop your subscription first, and could not just now. Your account is still there. Try again in a moment.', 'Önce aboneliğini durdurmam gerek, şu an yapamadım. Hesabın duruyor. Birazdan yeniden dene.'),
};
/** Dollars and cents, as they are written in Turkish. */
const money = (x: number) => '$' + x.toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const said = (e: string) => WRONG[e] ?? either('That did not work. Try again.', 'Olmadı. Yeniden dene.');
/** What Pro adds, in the words of the desk. Only what is there. */
export const PRO = [either('All of your worlds, and playing any of them', 'Dünyalarının hepsi, istediğine girip oynamak'), either('Ten years of people who chose the same roads, in numbers', 'Aynı yolları seçenlerin on yılı, sayılarıyla'), either('Your LinkedIn, calendar and note files', 'LinkedIn, takvim ve not dosyaların'), either(`${DESK.pro.credits} tellings a month`, `Ayda ${DESK.pro.credits} anlatış`)];
/** What Ultra adds: only how much can be told, and the number is said. */
export const ULTRA = [either('Everything in Pro', 'Pro’daki her şey'), either(`${DESK.ultra.credits!.toLocaleString(locale())} tellings a month, ten times Pro`, `Ayda ${DESK.ultra.credits!.toLocaleString(locale())} anlatış, Pro’nun on katı`), either('Enough to talk all day', 'Gün boyu konuşsan yeter')];
export const FREE = [either('Your main card, your diary and your map', 'Ana kartın, günlüğün ve haritan'), either('Your calendar, meetings and goals write themselves', 'Takvim, görüşme ve hedeflerin kendiliğinden yazılır'), either('Suggestions, sealed guesses and what it will ask you', 'Öneriler, mühürlü tahminler ve sana soracakları'), either('Three of your worlds, and playing the first', 'Üç dünyan, birincisine girip oynamak'), either(`${DESK.free.credits} tellings, once`, `Bir kereye mahsus ${DESK.free.credits} anlatış`)];

const dayOf = (t: number) => new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'long' });

export function Settings({ me, know, ready, local, sample, switchTo, name, rename, speak, exportAll, reset, leave, move, firm }: {
  me: Me | null;
  know: (me: Me) => void;
  /** What the desk does while it is closed is made from what is in their account (C190). */
  ready: () => Promise<unknown>;
  /** The desk is on their own computer. */
  local: boolean;
  sample: boolean;
  switchTo: (sample: boolean) => void;
  name: string;
  rename: (name: string) => boolean;
/** In the other language: the desk is made again. */
  speak: (t: 'en' | 'tr') => void;
  exportAll: () => void;
  reset: () => void;
  /** Out of the account: everything of it goes from this browser. */
  leave: (closed?: boolean) => Promise<void>;
  /** From this computer into their account, by their own press. */
  move: (mail: string, password: string) => Promise<string>;
  /** The company they are in. */
  firm?: { name: string; open: () => void };
}) {
  const [note, say] = useState<{ at: string; text: string } | null>(null), [busy, work] = useState(false), [sure, ask] = useState(false);
  const plan = me ? DESK[me.plan] : null, left = plan?.credits === null ? null : plan ? Math.max(0, plan.credits - me!.used) : null, back = renews(locale()), up: Buy[] = me?.plan === 'free' ? ['pro', 'ultra'] : me?.plan === 'pro' && !me.paid?.ending ? ['ultra'] : [];
  // Coming back from Stripe with the browser's own arrow finds the page as it was left: in the middle of going.
  useEffect(() => { const here = () => work(false); window.addEventListener('pageshow', here); return () => window.removeEventListener('pageshow', here); }, []);
  async function toPay(at: string, body: Parameters<typeof toStripe>[0]) {
    if (busy) return; work(true); say(null);
    const r = await toStripe(body); if (!r) return; work(false);
    if ('me' in r) know(r.me); else say({ at, text: said(r.error) });
  }
  async function send(e: FormEvent<HTMLFormElement>, at: string, make: (f: FormData) => object, done: string) {
    e.preventDefault(); if (busy) return; const form = e.currentTarget; work(true);
    const r = await tell(make(new FormData(form))); work(false);
    if (!r.ok) return say({ at, text: said(r.error) }); if (r.data.me) know(r.data.me); say({ at, text: done }); if (at === 'sifre') form.reset();
  }
  const [ear, turnTo] = useState<Choice | null>(null); useEffect(() => turnTo(choice()), []);
  const line = (at: string) => note?.at === at && <small role="status">{note.text}</small>;
  return (
    <div className="sheet settings">
      <h1>{either('Settings', 'Ayarlar')}</h1>
      {(local || sample) && (
        <div className="flexLine">
          {[false, true].map((d) => <button key={String(d)} className={sample === d ? 'solid' : 'subtle'} onClick={() => sample !== d && switchTo(d)}>{d ? either('Example profile', 'Örnek profil') : either('My own desk', 'Kendi masam')}</button>)}
        </div>
      )}
<h2>{either('Language', 'Dil')}</h2>
      <div className="flexLine">{([['en', 'English'], ['tr', 'Türkçe']] as const).map(([k, n]) => <button key={k} lang={k} aria-pressed={tongue() === k} className={tongue() === k ? 'solid' : 'subtle'} onClick={() => speak(k)}>{n}</button>)}</div>
      {!sample && (
        <>
          <h2>{either('Profile', 'Profil')}</h2>
          <form key={name} onSubmit={(e) => { const next = String(new FormData(e.currentTarget).get('name')).trim(); if (!next || !rename(next)) return e.preventDefault(); if (me) return void send(e, 'ad', () => ({ op: 'ad', name: next }), either('Saved.', 'Kaydedildi.')); e.preventDefault(); say({ at: 'ad', text: either('Saved.', 'Kaydedildi.') }); }}>
            <label>{either('Your name', 'Adın')}<input name="name" maxLength={48} defaultValue={name} required /></label>
            {me && <label>{either('Your email', 'E-postan')}<input value={me.mail} readOnly /></label>}
            <button className="solid" disabled={busy}>{either('Save', 'Kaydet')}</button> {line('ad')}
          </form>
          {me && !sample && <Closed me={me} know={know} ready={ready} />}
          {me && plan && (
            <>
              <h2>{either('Plan', 'Plan')}</h2>
              <div className="plan">
                <strong>{worded(plan.name)}{plan.month > 0 && <small> · {either(dollars(plan.month) + ' a month', 'ayda ' + dollars(plan.month))}</small>}</strong>
                {left === null ? <><span>{either('You have no credit limit.', 'Kredi sınırın yok.')}</span>{me.spent && <span>{either('What reading and listening cost us this month. Yours: ', 'Bu ay okumanın ve dinlemenin bize tuttuğu: seninki ')}{money(me.spent.mine)}{either(', everybody’s: ', ', herkesinki ')}{money(me.spent.all)}.</span>}</> : (
                  <>
                    <span>{plan.once ? (left ? either(`You have ${left} free tellings left.`, `Ücretsiz ${left} anlatışın kaldı.`) : either('Your free tellings are used up.', 'Ücretsiz anlatışların bitti.')) : either(`You have ${left.toLocaleString(locale())} tellings left this month. On ${back} it goes back to ${plan.credits!.toLocaleString(locale())}.`, `Bu ay ${left.toLocaleString(locale())} anlatışın kaldı. ${back} günü ${plan.credits!.toLocaleString(locale())} olur.`)}</span>
                    <i className="meter"><i style={{ width: share(me) + '%' }} /></i>
                    <small>{either('A telling is up to three and a half minutes of speech, a longer one counts as two. When they run out, what you write is kept, and I read it ', 'Bir anlatış üç buçuk dakikaya kadar konuşmadır, daha uzunu iki sayılır. Bitince yazdıkların saklanır, ')}{plan.once ? either('once you move to Pro', 'Pro’ya geçince') : either('on the first of the month', 'ayın birinde')}{either('.', ' okurum.')}</small>
                  </>
                )}
                {me.paid && (
                  <>
                    <span>{me.paid.late ? either('The last payment could not be taken from your card. Renew your card.', 'Son ödeme kartından çekilemedi. Kartını yenile.') : me.paid.ending ? either(`Your subscription ends on ${dayOf(me.paid.until)}. You can use it until then.`, `Aboneliğin ${dayOf(me.paid.until)} günü bitiyor. O güne kadar kullanırsın.`) : either(`Your subscription renews on ${dayOf(me.paid.until)}.`, `Aboneliğin ${dayOf(me.paid.until)} günü yenilenir.`)}</span>
                    <button className={me.paid.late ? 'solid' : 'subtle'} disabled={busy} onClick={() => void toPay('kart', { op: 'kart' })}>{either('Card and invoices', 'Kart ve faturalar')}</button>
                    {!me.paid.ending && <button className="subtle" disabled={busy} onClick={() => void toPay('kart', { op: 'bitir' })}>{either('End the subscription', 'Aboneliği bitir')}</button>}
                  </>
                )}
                {line('kart')}
              </div>
              {me.company && me.paid && <p>{either('Your company’s plan covers you too. If you want to end your own payment, press “Card and invoices”.', 'Şirketinin planı seni de kapsıyor. Kendi ödemeni bitirmek istersen “Kart ve faturalar”a bas.')}</p>}
              {up.map((k) => (
                <div className="plan pro" key={k}>
                  <strong>{DESK[k].name}<small> · {either(dollars(DESK[k].month) + ' a month', 'ayda ' + dollars(DESK[k].month))}</small></strong>
                  <ul>{(k === 'pro' ? PRO : ULTRA).map((x) => <li key={x}><Check />{x}</li>)}</ul>
                  {me.sells && <button className={k === up[0] ? 'solid' : 'subtle'} disabled={busy} onClick={() => void toPay(k, { op: 'ode', plan: k })}>{either('Move to ' + DESK[k].name, DESK[k].name + '’ya geç')}</button>}
                  {line(k)}
                </div>
              ))}
              {up.length > 0 && (me.sells ? <small className="under">{either('You pay on Stripe’s page, tax included, in dollars or in your own currency at Stripe’s rate. You can end it whenever you like and use it until the end of the month you paid for.', 'Ödeme Stripe’ın sayfasında yapılır, fiyata vergi dahil. Dolarla ya da Stripe’ın kuruyla kendi paranla ödersin. İstediğin an bitirirsin, ödediğin ayın sonuna kadar kullanırsın.')}</small> : (
                <div className="under">
                  {me.asked ? <span role="status">{either('Noted. When paying opens I will write to ', 'Not aldım. Ödeme açılınca ')}{me.mail}{either('.', ' adresine yazacağım.')}</span> : <><span>{either('Paying is not open yet.', 'Ödeme henüz açık değil.')}</span> <button className="solid" disabled={busy} onClick={async () => { work(true); const r = await tell({ op: 'pro' }); work(false); if (r.ok) know(r.data.me); else say({ at: 'haber', text: said(r.error) }); }}>{either('Tell me when it opens', 'Açılınca haber ver')}</button></>}
                  {line('haber')}
                </div>
              ))}
              {firm ? (
                <>
                  <h2>{either('Company', 'Şirket')}</h2>
                  <div className="plan"><strong>{firm.name}</strong><span>{either('The company does not see your personal desk. It knows only what you tell it.', 'Şirket kişisel masanı görmez, yalnız oraya söylediklerini bilir.')}</span><button className="subtle" onClick={firm.open}>{either('Open the company', 'Şirketi aç')}</button></div>
                </>
              ) : COMPANIES && me.plan !== 'company' && me.plan !== 'unlimited' && (
                <div className="plan">
                  <strong>{either('Company', 'Şirket')}<small>{either(' · per person a month ', ' · kişi başı ayda ')}{dollars(DESK.company.month)}</small></strong>
                  <span>{either('Your company gets one memory of its own. Your team knows who is doing what, and personal desks stay closed.', 'Şirketin tek bir hafızası olur. Ekibin kim ne yapıyor bilir, kişisel masalar kapalı kalır.')}</span>
                  <a href={'mailto:info@echovirtualworld.com?subject=' + encodeURIComponent(either('Forenod for a company', 'Forenod şirket'))}>{either('Write to us for your company', 'Şirketin için yaz')}</a>
                </div>
              )}
              <h2>{either('Password', 'Şifre')}</h2>
              <form onSubmit={(e) => void send(e, 'sifre', (f) => ({ op: 'sifre', password: String(f.get('old')), fresh: String(f.get('fresh')) }), either('Changed. You are signed out on your other devices.', 'Değişti. Öbür cihazlardaki oturumların kapandı.'))}>
                <label>{either('The current one', 'Şu anki')}<input name="old" type="password" autoComplete="current-password" required /></label>
                <label>{either('The new one', 'Yenisi')}<input name="fresh" type="password" autoComplete="new-password" minLength={8} required /></label>
                <button className="subtle" disabled={busy}>{either('Change the password', 'Şifreyi değiştir')}</button> {line('sifre')}
              </form>
            </>
          )}
          {local && (
            <>
              <h2>{either('Your online account', 'Çevrim içi hesabın')}</h2>
              <p>{either('Your desk is on this computer. If you press, a copy is written to your online account too, and you can open it from your phone. If you have no account, make one on the site first.', 'Masan bu bilgisayarda. Basarsan bir kopyası çevrim içi hesabına da yazılır, telefonundan da açarsın. Hesabın yoksa önce sitede aç.')}</p>
              <form onSubmit={async (e) => { e.preventDefault(); if (busy) return; const f = new FormData(e.currentTarget); work(true); const r = await move(String(f.get('mail')), String(f.get('password'))); work(false); say({ at: 'tasi', text: r ? said(r) : either('Written. The same desk is on the site now.', 'Yazıldı. Artık sitede de aynı masan var.') }); }}>
                <label>{either('Your email', 'E-postan')}<input name="mail" type="email" autoComplete="username" required /></label>
                <label>{either('Your password', 'Şifren')}<input name="password" type="password" autoComplete="current-password" required /></label>
                <button className="subtle" disabled={busy}>{busy ? either('Writing…', 'Yazılıyor…') : either('Write my desk to my account', 'Masamı hesabıma yaz')}</button> {line('tasi')}
              </form>
            </>
          )}
        </>
      )}
      {me?.ear && !sample && (
        <>
          <h2>{either('Your voice', 'Sesin')}</h2>
          <p>{ear === 'tarayici' ? either('Only your browser turns your voice into text. It mishears more.', 'Sesini yalnız tarayıcın yazıya çeviriyor. Daha çok yanlış duyar.') : either('Groq turns your voice into text. We do not keep the recording.', 'Sesini Groq yazıya çeviriyor. Kaydını saklamıyoruz.')} <a href="/privacy#voice" target="_blank">{either('Privacy', 'Gizlilik')}</a></p>
          <div className="flexLine">
            {(['groq', 'tarayici'] as const).map((c) => <button key={c} className={(ear === 'tarayici') === (c === 'tarayici') ? 'solid' : 'subtle'} aria-pressed={(ear === 'tarayici') === (c === 'tarayici')} onClick={() => { choose(c); turnTo(c); }}>{c === 'groq' ? 'Groq' : either('Only my browser', 'Yalnız tarayıcım')}</button>)}
          </div>
        </>
      )}
      {me && !sample && (
        <>
          <h2>{either('What is most your own', 'En özel olanlar')}</h2>
          <p>{me.yes ? either('You said yes: what you tell of your health, beliefs, politics and love life is kept and read by AI, only for your desk.', 'Evet dedin: sağlığın, inancın, siyasi görüşün ve aşk hayatın hakkında anlattıkların saklanıyor ve yapay zekâ okuyor, yalnız senin masan için.') : either('There is no yes from you, so nothing you tell is read. If you don’t want it kept either, delete it below.', 'Evetin yok, o yüzden anlattığın hiçbir şey okunmuyor. Saklanmasını da istemiyorsan aşağıdan sil.')}</p>
          <button className={me.yes ? 'subtle' : 'solid'} disabled={busy} onClick={async () => { work(true); const r = await tell({ op: 'evet', yes: !me.yes }); work(false); if (r.ok) { if (me.yes) know(r.data.me); else location.reload(); } else say({ at: 'evet', text: said(r.error) }); }}>{me.yes ? either('Take it back', 'Geri al') : either('Yes, that is all right', 'Evet, olur')}</button> {line('evet')}
        </>
      )}
      <h2>{either('Your data', 'Verilerin')}</h2>
      <p>{sample ? either('This is a made-up life. What you try stays in this browser only.', 'Bu kurgusal bir hayat. Denemelerin yalnız bu tarayıcıda kalır.') : local ? either('Your account is on this computer. It goes nowhere else.', 'Hesabın bu bilgisayarda. Başka bir yere gitmiyor.') : either('What you tell is kept in your account and sent to an AI service to be read. It is sold to nobody and not used for advertising.', 'Anlattıkların hesabında durur ve okunmak için bir yapay zekâ hizmetine gönderilir. Kimseye satılmaz, reklam için kullanılmaz.')} {!local && <a href="/privacy" target="_blank">{either('Privacy', 'Gizlilik')}</a>}</p>
      <div className="flexLine">
        <button className="subtle" onClick={exportAll}><Download />{either('Export', 'Dışa aktar')}</button>
        <button className="subtle" onClick={reset}><Trash2 />{sample ? either('Reset the example', 'Örneği sıfırla') : either('Delete what I told', 'Anlattıklarımı sil')}</button>
        {me && !sample && <button className="subtle" onClick={() => void leave()}><LogOut />{either('Sign out', 'Çıkış yap')}</button>}
      </div>
      {me && !sample && (
        <>
          <h2>{either('Close the account', 'Hesabı kapat')}</h2>
          {!sure ? <button className="subtle" onClick={() => ask(true)}>{either('Delete my account', 'Hesabımı sil')}</button> : (
            <form onSubmit={async (e) => { e.preventDefault(); if (busy) return; const f = new FormData(e.currentTarget); work(true); const r = await tell({ op: 'sil', password: String(f.get('password')) }); work(false); if (!r.ok) return say({ at: 'sil', text: said(r.error) }); await leave(true); }}>
              <p>{either('Your account and everything you told will be deleted. I cannot bring it back.', 'Hesabın ve anlattığın her şey silinir. Geri getiremem.')}{me.paid && either(' Your subscription ends at once too, and no more money is taken.', ' Aboneliğin de hemen biter, bir daha para çekilmez.')}</p>
              <label>{either('Your password', 'Şifren')}<input name="password" type="password" autoComplete="current-password" required /></label>
              <button type="button" className="subtle" onClick={() => ask(false)}>{either('Cancel', 'Vazgeç')}</button> <button className="solid" disabled={busy}>{either('Delete all of it', 'Hepsini sil')}</button> {line('sil')}
            </form>
          )}
        </>
      )}
    </div>
  );
}

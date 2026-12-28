import { useEffect, useState, type FormEvent } from 'react';
import { Check, Download, LogOut, Trash2 } from 'lucide-react';
import { COMPANIES, DESK, dollars, renews, share, type Buy, type Me } from '@/lib/desk/plans';
import { tell, toStripe } from './account';
import { choice, choose, type Choice } from './far';

/** What went wrong, in a sentence somebody can do something with. */
export const WRONG: Record<string, string> = {
  yanlis: 'Şifren doğru değil.',
  kisa: 'Yeni şifre en az 8 karakter olmalı.',
  yavas: 'Çok denedin. Bir saat sonra yeniden dene.',
  ad: 'Bir ad yaz.',
  giris: 'Oturumun kapanmış. Yeniden giriş yap.',
  baglanti: 'Bağlantı kurulamadı. Yeniden dene.',
  posta: 'E-posta adresini kontrol et.',
  kapali: 'Hesaplar şu an kapalı.',
  davet: 'Bu davet artık geçerli değil. Yenisini iste.',
  plan: 'Planında şirket kurmak yok.',
  var: 'Zaten bir şirkettesin.',
  dolu: 'Bu şirket dolu.',
  yok: 'Artık bu şirkette değilsin. Sayfayı yenile.',
  izin: 'Bunu şirketi yöneten yapabilir.',
  eksik: 'Bir şey yaz.',
  buyuk: 'Bu çok uzun. Kısaltıp yeniden dene.',
  satis: 'Ödeme henüz açık değil.',
  odeme: 'Ödeme sayfası açılmadı. Birazdan yeniden dene.',
  durmadi: 'Önce aboneliğini durdurmam gerek, şu an yapamadım. Hesabın duruyor. Birazdan yeniden dene.',
};
/** Dollars and cents, as they are written in Turkish. */
const money = (x: number) => '$' + x.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const said = (e: string) => WRONG[e] ?? 'Olmadı. Yeniden dene.';
/** What Pro adds, in the words of the desk. Only what is there. */
export const PRO = ['Dünyalarının hepsi, istediğine girip oynamak', 'Aynı yolları seçenlerin on yılı, sayılarıyla', 'LinkedIn, takvim ve not dosyaların', `Ayda ${DESK.pro.credits} anlatış`];
/** What Ultra adds: only how much can be told, and the number is said. */
export const ULTRA = ['Pro’daki her şey', `Ayda ${DESK.ultra.credits!.toLocaleString('tr-TR')} anlatış, Pro’nun on katı`, 'Gün boyu konuşsan yeter'];
export const FREE = ['Ana kartın, günlüğün ve haritan', 'Takvim, görüşme ve hedeflerin kendiliğinden yazılır', 'Öneriler, mühürlü tahminler ve sana soracakları', 'En olası üç dünyan, birincisine girip oynamak', `Bir kereye mahsus ${DESK.free.credits} anlatış`];

const dayOf = (t: number) => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });

export function Settings({ me, know, local, sample, switchTo, name, rename, exportAll, reset, leave, move, firm }: {
  me: Me | null;
  know: (me: Me) => void;
  /** The desk is on their own computer. */
  local: boolean;
  sample: boolean;
  switchTo: (sample: boolean) => void;
  name: string;
  rename: (name: string) => boolean;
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
  const plan = me ? DESK[me.plan] : null, left = plan?.credits === null ? null : plan ? Math.max(0, plan.credits - me!.used) : null, back = renews(), up: Buy[] = me?.plan === 'free' ? ['pro', 'ultra'] : me?.plan === 'pro' && !me.paid?.ending ? ['ultra'] : [];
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
      <h1>Ayarlar</h1>
      {(local || sample) && (
        <div className="flexLine">
          {[false, true].map((d) => <button key={String(d)} className={sample === d ? 'solid' : 'subtle'} onClick={() => sample !== d && switchTo(d)}>{d ? 'Örnek profil' : 'Kendi masam'}</button>)}
        </div>
      )}
      {!sample && (
        <>
          <h2>Profil</h2>
          <form key={name} onSubmit={(e) => { const next = String(new FormData(e.currentTarget).get('name')).trim(); if (!next || !rename(next)) return e.preventDefault(); if (me) return void send(e, 'ad', () => ({ op: 'ad', name: next }), 'Kaydedildi.'); e.preventDefault(); say({ at: 'ad', text: 'Kaydedildi.' }); }}>
            <label>Adın<input name="name" maxLength={48} defaultValue={name} required /></label>
            {me && <label>E-postan<input value={me.mail} readOnly /></label>}
            <button className="solid" disabled={busy}>Kaydet</button> {line('ad')}
          </form>
          {me && plan && (
            <>
              <h2>Plan</h2>
              <div className="plan">
                <strong>{plan.name}{plan.month > 0 && <small> · ayda {dollars(plan.month)}</small>}</strong>
                {left === null ? <><span>Kredi sınırın yok.</span>{me.spent && <span>Bu ay okumanın ve dinlemenin bize tuttuğu: seninki {money(me.spent.mine)}, herkesinki {money(me.spent.all)}.</span>}</> : (
                  <>
                    <span>{plan.once ? (left ? `Ücretsiz ${left} anlatışın kaldı.` : 'Ücretsiz anlatışların bitti.') : `Bu ay ${left} anlatışın kaldı. ${back} günü ${plan.credits} olur.`}</span>
                    <i className="meter"><i style={{ width: share(me) + '%' }} /></i>
                    <small>Bir anlatış üç buçuk dakikaya kadar konuşmadır, daha uzunu iki sayılır. Bitince yazdıkların saklanır, {plan.once ? 'Pro’ya geçince' : 'ayın birinde'} okurum.</small>
                  </>
                )}
                {me.paid && (
                  <>
                    <span>{me.paid.late ? 'Son ödeme kartından çekilemedi. Kartını yenile.' : me.paid.ending ? `Aboneliğin ${dayOf(me.paid.until)} günü bitiyor. O güne kadar kullanırsın.` : `Aboneliğin ${dayOf(me.paid.until)} günü yenilenir.`}</span>
                    <button className={me.paid.late ? 'solid' : 'subtle'} disabled={busy} onClick={() => void toPay('kart', { op: 'kart' })}>Kart ve faturalar</button>
                    <small>Bitirmek ve plan değiştirmek de orada.</small>
                  </>
                )}
                {line('kart')}
              </div>
              {me.company && me.paid && <p>Şirketinin planı seni de kapsıyor. Kendi ödemeni bitirmek istersen “Kart ve faturalar”a bas.</p>}
              {up.map((k) => (
                <div className="plan pro" key={k}>
                  <strong>{DESK[k].name}<small> · ayda {dollars(DESK[k].month)}</small></strong>
                  <ul>{(k === 'pro' ? PRO : ULTRA).map((x) => <li key={x}><Check />{x}</li>)}</ul>
                  {me.sells && <button className={k === up[0] ? 'solid' : 'subtle'} disabled={busy} onClick={() => void toPay(k, { op: 'ode', plan: k })}>{DESK[k].name}’ya geç</button>}
                  {line(k)}
                </div>
              ))}
              {up.length > 0 && (me.sells ? <small className="under">Ödeme Stripe’ın sayfasında yapılır, fiyata vergi dahil. İstediğin an bitirirsin, ödediğin ayın sonuna kadar kullanırsın.</small> : (
                <div className="under">
                  {me.asked ? <span role="status">Not aldım. Ödeme açılınca {me.mail} adresine yazacağım.</span> : <><span>Ödeme henüz açık değil.</span> <button className="solid" disabled={busy} onClick={async () => { work(true); const r = await tell({ op: 'pro' }); work(false); if (r.ok) know(r.data.me); else say({ at: 'haber', text: said(r.error) }); }}>Açılınca haber ver</button></>}
                  {line('haber')}
                </div>
              ))}
              {firm ? (
                <>
                  <h2>Şirket</h2>
                  <div className="plan"><strong>{firm.name}</strong><span>Şirket kişisel masanı görmez, yalnız oraya söylediklerini bilir.</span><button className="subtle" onClick={firm.open}>Şirketi aç</button></div>
                </>
              ) : COMPANIES && me.plan !== 'company' && me.plan !== 'unlimited' && (
                <div className="plan">
                  <strong>Şirket<small> · kişi başı ayda {dollars(DESK.company.month)}</small></strong>
                  <span>Şirketin tek bir hafızası olur. Ekibin kim ne yapıyor bilir, kişisel masalar kapalı kalır.</span>
                  <a href={'mailto:info@echovirtualworld.com?subject=' + encodeURIComponent('Forenod şirket')}>Şirketin için yaz</a>
                </div>
              )}
              <h2>Şifre</h2>
              <form onSubmit={(e) => void send(e, 'sifre', (f) => ({ op: 'sifre', password: String(f.get('old')), fresh: String(f.get('fresh')) }), 'Değişti. Öbür cihazlardaki oturumların kapandı.')}>
                <label>Şu anki<input name="old" type="password" autoComplete="current-password" required /></label>
                <label>Yenisi<input name="fresh" type="password" autoComplete="new-password" minLength={8} required /></label>
                <button className="subtle" disabled={busy}>Şifreyi değiştir</button> {line('sifre')}
              </form>
            </>
          )}
          {local && (
            <>
              <h2>Çevrim içi hesabın</h2>
              <p>Masan bu bilgisayarda. Basarsan bir kopyası çevrim içi hesabına da yazılır, telefonundan da açarsın. Hesabın yoksa önce sitede aç.</p>
              <form onSubmit={async (e) => { e.preventDefault(); if (busy) return; const f = new FormData(e.currentTarget); work(true); const r = await move(String(f.get('mail')), String(f.get('password'))); work(false); say({ at: 'tasi', text: r ? said(r) : 'Yazıldı. Artık sitede de aynı masan var.' }); }}>
                <label>E-postan<input name="mail" type="email" autoComplete="username" required /></label>
                <label>Şifren<input name="password" type="password" autoComplete="current-password" required /></label>
                <button className="subtle" disabled={busy}>{busy ? 'Yazılıyor…' : 'Masamı hesabıma yaz'}</button> {line('tasi')}
              </form>
            </>
          )}
        </>
      )}
      {me?.ear && !sample && (
        <>
          <h2>Sesin</h2>
          <p>{ear === 'tarayici' ? 'Sesini yalnız tarayıcın yazıya çeviriyor. Daha çok yanlış duyar.' : 'Sesini Groq yazıya çeviriyor. Kaydını saklamıyoruz.'} <a href="/privacy#voice" target="_blank">Gizlilik</a></p>
          <div className="flexLine">
            {(['groq', 'tarayici'] as const).map((c) => <button key={c} className={(ear === 'tarayici') === (c === 'tarayici') ? 'solid' : 'subtle'} aria-pressed={(ear === 'tarayici') === (c === 'tarayici')} onClick={() => { choose(c); turnTo(c); }}>{c === 'groq' ? 'Groq' : 'Yalnız tarayıcım'}</button>)}
          </div>
        </>
      )}
      <h2>Verilerin</h2>
      <p>{sample ? 'Bu kurgusal bir hayat. Denemelerin yalnız bu tarayıcıda kalır.' : local ? 'Hesabın bu bilgisayarda. Başka bir yere gitmiyor.' : 'Anlattıkların hesabında durur ve okunmak için bir yapay zekâ hizmetine gönderilir. Kimseye satılmaz, reklam için kullanılmaz.'} {!local && <a href="/privacy" target="_blank">Gizlilik</a>}</p>
      <div className="flexLine">
        <button className="subtle" onClick={exportAll}><Download />Dışa aktar</button>
        <button className="subtle" onClick={reset}><Trash2 />{sample ? 'Örneği sıfırla' : 'Anlattıklarımı sil'}</button>
        {me && !sample && <button className="subtle" onClick={() => void leave()}><LogOut />Çıkış yap</button>}
      </div>
      {me && !sample && (
        <>
          <h2>Hesabı kapat</h2>
          {!sure ? <button className="subtle" onClick={() => ask(true)}>Hesabımı sil</button> : (
            <form onSubmit={async (e) => { e.preventDefault(); if (busy) return; const f = new FormData(e.currentTarget); work(true); const r = await tell({ op: 'sil', password: String(f.get('password')) }); work(false); if (!r.ok) return say({ at: 'sil', text: said(r.error) }); await leave(true); }}>
              <p>Hesabın ve anlattığın her şey silinir. Geri getiremem.{me.paid && ' Aboneliğin de hemen biter, bir daha para çekilmez.'}</p>
              <label>Şifren<input name="password" type="password" autoComplete="current-password" required /></label>
              <button type="button" className="subtle" onClick={() => ask(false)}>Vazgeç</button> <button className="solid" disabled={busy}>Hepsini sil</button> {line('sil')}
            </form>
          )}
        </>
      )}
    </div>
  );
}

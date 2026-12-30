'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { sayIn, type Lang } from '@/lib/say';
import { Right } from '@/components/landing/Past';
import { usd } from '@/lib/money';
import { asksPlan, DESK, type Buy, type Me } from '@/lib/desk/plans';
import { toPayAtTheDoor, useFresh } from './Plan';
import p from '@/components/Paper.module.css';

export type Way = 'up' | 'in' | 'lost' | 'new';
/**
 * The door to a desk (C151): a name, an address, a password, and they are at it. The same place for coming back, and for a password that was
 * forgotten. `token` is what the letter brought. Which plan they want is asked right after, unless it was chosen on the way here (C191).
 */
export default function Start({ lang, way, token, invite, plan }: { lang: Lang; way: Way; token?: string; /** The company an invitation is for. */ invite?: { code: string; name: string }; /** What they pressed on the pricing page. */ plan?: Buy | 'free' }) {
  const t = sayIn(lang), [busy, work] = useState(false), [bad, setBad] = useState(''), [sent, send] = useState(''), buys = plan === 'free' ? undefined : plan;
  useFresh();
  const why: Record<string, string> = {
    ad: t('What shall we call you?', 'Sana ne diyelim?'),
    posta: t('That address doesn’t look right.', 'Bu adres doğru görünmüyor.'),
    kisa: t('Take at least 8 characters for the password.', 'Şifre en az 8 karakter olsun.'),
    kayitli: t('There is an account with this address. Sign in instead.', 'Bu adresle bir hesap var. Giriş yap.'),
    yanlis: t('The address or the password is not right.', 'Adres ya da şifre doğru değil.'),
    yavas: t('Too many tries. Come back in an hour.', 'Çok denendi. Bir saat sonra yeniden dene.'),
    eski: t('This link has been used, or its hour is over. Ask for a new one.', 'Bu bağlantı kullanılmış ya da süresi dolmuş. Yenisini iste.'),
    postasiz: t('We can’t send letters right now. Write to info@echovirtualworld.com.', 'Şu an posta gönderemiyoruz. info@echovirtualworld.com adresine yaz.'),
    kapali: t('Accounts are closed for the moment.', 'Hesaplar şu an kapalı.'),
    ag: t('No connection. Try again.', 'Bağlantı yok. Yeniden dene.'),
  };
  /** Coming back and coming for the first time are two addresses, and an invitation goes with them. */
  const at = (to: 'up' | 'in' | 'lost') => { const q = [to === 'in' ? 'in' : to === 'lost' ? 'unuttum' : '', plan && 'plan=' + plan, invite && 'davet=' + encodeURIComponent(invite.code)].filter(Boolean).join('&'); return '/start' + (q && '?' + q); };
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (busy) return;
    const f = new FormData(e.currentTarget), of = (k: string) => String(f.get(k) ?? '');
    const body = way === 'up' ? { op: 'kayit', name: of('name'), mail: of('mail'), password: of('password'), davet: invite?.code, yes: of('yes') === 'on' } : way === 'in' ? { op: 'gir', mail: of('mail'), password: of('password') } : way === 'lost' ? { op: 'unuttum', mail: of('mail') } : { op: 'yenile', token, password: of('password') };
    work(true); setBad('');
    try {
      const r = await fetch('/api/masa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), data = (await r.json().catch(() => ({}))) as { error?: string; me?: Me };
      if (!r.ok) { setBad(why[data.error ?? ''] ?? t('That didn’t work. Try again.', 'Olmadı. Yeniden dene.')); return work(false); }
      if (way === 'lost') { send(of('mail')); return work(false); }
      // Chosen already: from the account straight to paying. Where that page does not open, the question is asked and says so when it is pressed again.
      const asks = !!data.me && asksPlan(data.me, plan ?? null, !!invite) && (way === 'up' || !!buys);
      if (asks && way === 'up' && buys && !(await toPayAtTheDoor(buys, lang))) return;
      if (asks) return location.assign('/start?plan' + (buys ? '=' + buys : ''));
      // The whole page anew: it is another half of the site.
      location.assign(invite ? '/dashboard?davet=' + encodeURIComponent(invite.code) : '/dashboard');
    } catch { setBad(why.ag); work(false); }
  }
  if (sent)
    return (
      <div className="rise" role="status">
        <p className={p.says}>{t('Look in your inbox.', 'Gelen kutuna bak.')}</p>
        <p className={p.note} style={{ marginTop: 14 }}>{t(`If ${sent} has an account, a link is on its way. It works for an hour.`, `${sent} adresinin bir hesabı varsa bağlantı yolda. Bir saat geçerli.`)}</p>
        <div className={p.actions}><Link className="link" href={at('in')}>{t('Back to signing in', 'Girişe dön')}</Link></div>
      </div>
    );
  return (
    <div>
      <form className={p.start} onSubmit={submit}>
        {way === 'up' && <label className={p.field}><span>{t('Your name', 'Adın')}</span><input name="name" required maxLength={48} autoComplete="name" autoFocus /></label>}
        {way !== 'new' && <label className={p.field}><span>{t('Your email', 'E-postan')}</span><input name="mail" type="email" required autoComplete={way === 'up' ? 'email' : 'username'} autoFocus={way !== 'up'} /></label>}
        {way !== 'lost' && <label className={p.field}><span>{way === 'new' ? t('New password', 'Yeni şifren') : t('Password', 'Şifre')}{way !== 'in' && <small> · {t('at least 8 characters', 'en az 8 karakter')}</small>}</span><input name="password" type="password" required minLength={way === 'in' ? 1 : 8} autoComplete={way === 'in' ? 'current-password' : 'new-password'} /></label>}
        {way === 'up' && <label className={p.yes}><input name="yes" type="checkbox" required /><span>{t('I am 18 or over. What I tell may hold my health, beliefs, politics or love life; I agree that it is kept and read by AI for my desk.', '18 yaşından büyüğüm. Anlattıklarımda sağlığım, inancım, siyasi görüşüm ya da aşk hayatım olabilir; bunların saklanmasına ve masam için yapay zekâ tarafından okunmasına evet diyorum.')}</span></label>}
        {way === 'up' && buys && <p>{t(`${DESK[buys].name}, ${usd(DESK[buys].month, lang)} a month. You pay in the next step.`, `${DESK[buys].name}, ayda ${usd(DESK[buys].month, lang)}. Ödeme bir sonraki adımda.`)}</p>}
        {bad && <p role="alert" className={p.bad}>{bad}</p>}
        <button className="btn" disabled={busy}>
          {busy ? t('One moment…', 'Bir saniye…') : way === 'up' ? (buys ? t('Go on', 'Devam et') : t('Start telling', 'Anlatmaya başla')) : way === 'in' ? t('Sign in', 'Giriş yap') : way === 'lost' ? t('Send me a link', 'Bağlantı gönder') : t('Save and go in', 'Kaydet ve gir')} <Right />
        </button>
      </form>
      <div className={p.startWays}>
        {way === 'up' ? <Link className="link" href={at('in')}>{t('I have an account', 'Hesabım var')}</Link> : <Link className="link" href={at('up')}>{t('I’m new here', 'Yeniyim')}</Link>}
        {way === 'in' && <Link className="link" href={at('lost')}>{t('I forgot my password', 'Şifremi unuttum')}</Link>}
      </div>
      {way === 'up' && <p className="note" style={{ marginTop: 18 }}>{!invite && !buys && t(`Your first ${DESK.free.credits} tellings are free. `, `İlk ${DESK.free.credits} anlatışın ücretsiz. `)}{t('What you tell is kept in your account and sent to an AI service to be understood. You can take it all with you or delete it, any time. ', 'Anlattıkların hesabında durur, anlaşılması için bir yapay zekâ hizmetine gönderilir. İstediğin an hepsini alabilir ya da silebilirsin. ')}{t('By starting you accept the ', 'Başlayınca ')}<a href="/terms">{t('terms', 'koşulları')}</a>{t('. How your data is kept: ', ' kabul etmiş olursun. Verinin nasıl saklandığı: ')}<a href="/privacy">{t('privacy', 'gizlilik')}</a>.</p>}
    </div>
  );
}

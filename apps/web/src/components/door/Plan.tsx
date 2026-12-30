'use client';

import { useEffect, useState } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import { usd } from '@/lib/money';
import { DESK, type Buy } from '@/lib/desk/plans';
import { Right } from '@/components/landing/Past';
import p from '@/components/Paper.module.css';

/** To Stripe's page for a plan, from the door. What went wrong, or nothing: then the page is on its way. */
export async function toPayAtTheDoor(plan: Buy, lang: Lang): Promise<string | null> {
  try {
    const r = await fetch('/api/masa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'ode', plan, lang, door: true }) }), data = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!r.ok) return data.error ?? 'odeme';
    location.assign(data.url ?? '/dashboard');
    return null;
  } catch { return 'ag'; }
}
/** The arrow of the browser brings a page back as it was left, in the middle of going: it is read anew, and says what is so now. */
export const useFresh = () => useEffect(() => { const back = (e: PageTransitionEvent) => { if (e.persisted) location.reload(); }; window.addEventListener('pageshow', back); return () => window.removeEventListener('pageshow', back); }, []);

/** HOW THEY WANT TO BEGIN (C191): asked once, when there is an account and before the first word is told. Free stands first, and one press is enough for any of them. */
export default function Plan({ lang }: { lang: Lang }) {
  const t = sayIn(lang), [busy, work] = useState<Buy | 'free' | null>(null), [bad, setBad] = useState('');
  useFresh();
  const why: Record<string, string> = {
    yavas: t('Too many tries. Come back in an hour.', 'Çok denendi. Bir saat sonra yeniden dene.'),
    giris: t('You are signed out. Sign in again.', 'Oturumun kapanmış. Yeniden gir.'),
    ag: t('No connection. Try again.', 'Bağlantı yok. Yeniden dene.'),
  };
  async function go(plan: Buy | 'free') {
    if (busy) return; work(plan); setBad('');
    if (plan === 'free') return location.assign('/dashboard');
    const no = await toPayAtTheDoor(plan, lang);
    if (no) { setBad(why[no] ?? t('The payment page didn’t open. Try again, or start free and move later.', 'Ödeme sayfası açılmadı. Yeniden dene ya da ücretsiz başla, sonra geçersin.')); work(null); }
  }
  const rows: [Buy | 'free', string, string, string][] = [
    ['free', t('Free', 'Ücretsiz'), usd(0, lang), t(`${DESK.free.credits} tellings, about a week. No card.`, `${DESK.free.credits} anlatış, bir hafta kadar. Kart istemez.`)],
    ['pro', 'Pro', usd(DESK.pro.month, lang), t(`${DESK.pro.credits} tellings a month, all of your worlds, your files.`, `Ayda ${DESK.pro.credits} anlatış, dünyalarının hepsi, dosyaların.`)],
    ['ultra', 'Ultra', usd(DESK.ultra.month, lang), t(`${DESK.ultra.credits!.toLocaleString('en-US')} tellings a month, for talking all day long.`, `Ayda ${DESK.ultra.credits!.toLocaleString('tr-TR')} anlatış, gün boyu konuşsan yeter.`)],
  ];
  return (
    <div>
      <div className={p.rows}>
        {rows.map(([k, name, price, holds]) => (
          <button key={k} type="button" disabled={!!busy} onClick={() => void go(k)}>
            <span>{name} · {k === 'free' ? price : t(`${price} a month`, `ayda ${price}`)}<small>{busy === k && k !== 'free' ? t('Opening the payment page…', 'Ödeme sayfası açılıyor…') : holds}</small></span>
            <Right />
          </button>
        ))}
      </div>
      {bad && <p role="alert" className={p.bad} style={{ marginTop: 18 }}>{bad}</p>}
      <p className="note" style={{ marginTop: 18 }}>{t('You pay for Pro and Ultra on Stripe’s page, tax included. They renew each month until you end them, in Settings.', 'Pro ve Ultra’nın ödemesi Stripe’ın sayfasında yapılır, vergi dahil. Sen Ayarlar’dan bitirene kadar her ay yenilenir.')}</p>
    </div>
  );
}

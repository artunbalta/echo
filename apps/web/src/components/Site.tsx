import Link from 'next/link';
import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { here } from '@/server/lang';
import { load } from '@/server/api';
import { COOKIE } from '@/lib/desk/session';
import { OPEN_VILLAGE_PATH } from '@/lib/openVillage';
import { Language } from './Language';
import s from './Site.module.css';

export const Arrow = () => (
  <svg data-arrow="" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M2 12h19M13 4l8 8-8 8" stroke="currentColor" strokeWidth="1.7" />
  </svg>
);

export interface Me {
  user: { id: string; email: string | null; name: string | null } | null;
  fresh?: boolean;
  /** a computer is connected */ linked?: boolean;
  plan?: any;
  settings?: any;
}
/** Who is here? A guest who has only played does not count as signed in. */
export async function me(): Promise<Me> {
  const r = await load<any>('/me');
  return r.ok && r.data?.user?.email ? r.data : { user: null };
}

export async function Header({
  on,
  app,
  wide,
}: {
  on?: string;
  app?: boolean;
  /** the page already has its own margins */ wide?: boolean;
}) {
  const [{ t }, who, jar] = [await here(), await me(), await cookies()],
    played = jar.has('forenod'),
    desk = jar.has(COOKIE);
  const to = (href: string, text: string, className?: string) => (
    <Link className={className} href={href} prefetch={false} aria-current={on === href ? 'page' : undefined}>
      {text}
    </Link>
  );
  return (
    <header className={s.header} data-wide={wide || undefined}>
      <Link className={s.logo} href={app ? '/app' : '/'}>
        Forenod
      </Link>
      {/* signed in, there is no bar: /app leads the way, and the name goes back to it from every page */}
      {!app && (
        <nav aria-label={t('Main', 'Ana menü')}>
          {to(OPEN_VILLAGE_PATH, t('World', 'Dünya'))}
          {to('/games', t('Games', 'Oyunlar'))}
          {/* somebody who has played has a page about them, also before they sign in */}
          {!who.user && played && to('/me', t('You', 'Sen'))}
          {to('/pricing', t('Pricing', 'Fiyat'))}
          {who.user ? to('/app', t('Account', 'Hesap')) : !desk && to('/start?in', t('Sign in', 'Giriş'))}
        </nav>
      )}
      {/* a person's own desk; before there is one, the way to it */}
      {!app && (desk ? to('/dashboard', t('My desk', 'Masam'), s.desk) : to('/start', t('Start', 'Başla'), s.desk))}
    </header>
  );
}

export async function Footer({ note }: { note?: ReactNode } = {}) {
  const { lang, t } = await here();
  return (
    <footer className={s.footer}>
      <nav aria-label={t('More', 'Diğer sayfalar')}>
        <Link href="/" prefetch={false}>
          Forenod
        </Link>
        <Link href="/agents" prefetch={false}>
          {t('For coding agents', 'Kodlama ajanları için')}
        </Link>
        <Link href="/verify" prefetch={false}>
          {t('Check a record', 'Kayıt denetle')}
        </Link>
        <Link href="/transparency" prefetch={false}>
          {t('Transparency log', 'Açık kayıt')}
        </Link>
        <Link href="/privacy" prefetch={false}>
          {t('Privacy', 'Gizlilik')}
        </Link>
        <Link href="/terms" prefetch={false}>
          {t('Terms', 'Koşullar')}
        </Link>
        <Link href="/status" prefetch={false}>
          {t('Status', 'Durum')}
        </Link>
        <Language lang={lang} />
      </nav>
      {note}
    </footer>
  );
}

/** A page of words, or of rows. */
export async function Paper({
  children,
  on,
  app,
  sample,
}: {
  children: ReactNode;
  on?: string;
  app?: boolean;
  sample?: boolean;
}) {
  const { t } = await here();
  return (
    <div className={s.paper}>
      {(sample ?? process.env.FORENOD_SAMPLE === '1') && app && (
        <aside className={s.sample}>
          {t('Sample. Everything here is invented.', 'Örnek. Buradaki her şey uydurma.')}
        </aside>
      )}
      <Header on={on} app={app} />
      <main>{children}</main>
      <Footer />
    </div>
  );
}

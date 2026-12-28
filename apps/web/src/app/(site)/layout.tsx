import type { Metadata, Viewport } from 'next';
import { StrictMode, type ReactNode } from 'react';
import { here } from '@/server/lang';
import { site } from '@/server/api';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  const env = await site();
  const title = t('Forenod. Your life is now simulated. You just talk.', 'Forenod. Hayatın artık simüle oluyor. Sen sadece anlat.');
  const description = t(
    'Say who you are, once. Forenod draws your people, writes your calendar and your goals, and lives the months ahead of you, every way they can go.',
    'Kim olduğunu bir kez anlat. Forenod insanlarını haritana, işlerini takvimine yazar, önündeki ayları gidebilecekleri her yoldan yaşar.',
  );
  return {
    metadataBase: new URL(env.app),
    title: { default: title, template: '%s · Forenod' },
    description,
    applicationName: 'Forenod',
    /* each page's own title and description are taken for the link; a title given here would win over them */ openGraph:
      { siteName: 'Forenod', type: 'website' },
    twitter: { card: 'summary_large_image' },
    ...(env.local ? { robots: { index: false, follow: false } } : {}),
  };
}
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#ffffff',
  colorScheme: 'light',
};

export default async function Root({ children }: { children: ReactNode }) {
  const { lang } = await here();
  return (
    <html lang={lang}>
      <body>
        <StrictMode>{children}</StrictMode>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from 'next';
import { StrictMode, type ReactNode } from 'react';
import { here } from '@/server/lang';
import { site } from '@/server/api';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  const env = await site();
  const title = t('Forenod. It nods before you do.', 'Forenod. Senden önce baş sallar.');
  const description = t(
    'Your agents ask too much. Forenod learns when they don’t need to: it seals a guess before every decision you make, and earns your agents permission one action at a time.',
    'Ajanların çok soru soruyor. Forenod, sormalarına ne zaman gerek olmadığını öğrenir: her kararından önce bir tahmin mühürler ve ajanlarına her seferinde tek bir iş için izin kazandırır.',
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

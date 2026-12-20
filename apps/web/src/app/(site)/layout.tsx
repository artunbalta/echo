import type { Metadata, Viewport } from 'next';
import { StrictMode, type ReactNode } from 'react';
import { here } from '@/server/lang';
import { site } from '@/server/api';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  const env = await site();
  const title = t('Forenod. It learns you, then it acts like you.', 'Forenod. Seni öğrenir, sonra senin gibi davranır.');
  const description = t(
    'Walk into a living village. A small neural network in your browser learns how you move, look, stop and talk, ten times a second. Then your echo plays like you, and your agents ask it what you would choose.',
    'Yaşayan bir köye gir. Tarayıcındaki küçük bir sinir ağı nasıl yürüdüğünü, baktığını, durduğunu ve konuştuğunu saniyede on kez öğrenir. Sonra yankın senin gibi oynar, ajanların da neyi seçeceğini ona sorar.',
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

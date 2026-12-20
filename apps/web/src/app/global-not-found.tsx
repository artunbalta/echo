import type { Metadata } from 'next';
import { site } from '@/server/api';
import { here } from '@/server/lang';
import NotFound from './(site)/not-found';
import './(site)/globals.css';

export const generateMetadata = async (): Promise<Metadata> => ({
  metadataBase: new URL((await site()).app),
  title: '404 · Forenod',
  robots: { index: false },
});

/** An address nobody lives at. The site has two frames (its own, and the village's), so this page brings its own. */
export default async function Nowhere() {
  const { lang } = await here();
  return (
    <html lang={lang}>
      <body>
        <NotFound />
      </body>
    </html>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import type { Lang } from '@/lib/say';

/** The site is English until somebody chooses Turkish. */
export function Language({ lang }: { lang: Lang }) {
  const router = useRouter();
  const other = lang === 'tr' ? 'en' : 'tr';
  return (
    <button
      type="button"
      lang={other}
      onClick={() => {
        // the second name is the village's, which also looks in the browser's storage
        for (const k of ['lang', 'echo.lang'])
          document.cookie = `${k}=${other}; path=/; max-age=31536000; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`;
        try {
          localStorage.setItem('echo.lang', other);
        } catch {
          /* kept in the cookie */
        }
        router.refresh();
      }}
    >
      {other === 'tr' ? 'Türkçe' : 'English'}
    </button>
  );
}

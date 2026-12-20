import 'server-only';
import { cookies } from 'next/headers';
import { pick, sayIn, type Lang, type Say } from '@/lib/say';

/** The reader's choice, made here or, earlier, in the village. */
export async function here(): Promise<{ lang: Lang; t: Say }> {
  const kept = await cookies();
  const lang = pick(kept.get('lang')?.value ?? kept.get('echo.lang')?.value);
  return { lang, t: sayIn(lang) };
}

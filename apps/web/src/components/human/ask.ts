import type { Say } from '@/lib/say';

/** One of the game's own questions (`/api/human/*`): where to go next, or why not. */
export async function ask(
  what: 'open' | 'enter' | 'buy',
  body: unknown,
): Promise<{ to?: string; error?: string }> {
  try {
    const r = await fetch(`/api/human/${what}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const d = (await r.json().catch(() => null)) as { path?: string; url?: string; error?: string } | null;
    return r.ok ? { to: d?.path ?? d?.url } : { error: d?.error ?? 'offline' };
  } catch {
    return { error: 'offline' };
  }
}

export function why(error: string, t: Say): string {
  if (error === 'name') return t('Type a name first.', 'Önce bir ad yaz.');
  if (error === 'code')
    return t(
      'That is not a code. It has five letters or numbers.',
      'Bu bir kod değil. Kod beş harf ya da rakamdır.',
    );
  if (error === 'identity_unconfigured') return t('Games are not open yet.', 'Oyunlar henüz açık değil.');
  if (error === 'closed') return t('Passes are not on sale yet.', 'Geçişler henüz satışta değil.');
  return t('That did not go through. Try again.', 'Olmadı. Tekrar dene.');
}
/** The name somebody typed last, in this browser alone. */
const KEPT = 'human.name';
export const nameKept = (): string => {
  try {
    return localStorage.getItem(KEPT) ?? '';
  } catch {
    return '';
  }
};
export const keepName = (name: string): void => {
  try {
    localStorage.setItem(KEPT, name);
  } catch {
    // typed again next time
  }
};

'use client';

/** The door of a friend's game (DECISIONS C140): what it is in three lines, a name, and in. */
import { useEffect, useState } from 'react';

import { HUMAN } from '@echo/shared';

import { sayIn, type Lang } from '@/lib/say';
import { ask, keepName, nameKept, why } from './ask';
import s from './HumanDoor.module.css';

export default function HumanDoor({ code, lang }: { code: string; lang: Lang }) {
  const t = sayIn(lang);
  const [name, setName] = useState(''),
    [busy, setBusy] = useState(false),
    [bad, setBad] = useState<string | null>(null);
  useEffect(() => setName(nameKept()), []);
  const enter = async () => {
    if (busy) return;
    setBusy(true);
    const r = await ask('enter', { code, name });
    if (r.to) {
      keepName(name.trim());
      window.location.assign(r.to);
    } else {
      setBad(why(r.error!, t));
      setBusy(false);
    }
  };
  return (
    <main data-village data-human-door className={s.door}>
      <a className={s.logo} href="/">
        Forenod
      </a>
      <div>
        <h1>{t('Who’s human?', 'Kim insan?')}</h1>
        <p>
          {t(
            'Your friends are in a village where everyone looks alike. A computer moves the rest.',
            'Arkadaşların, herkesin birbirine benzediği bir köyde. Gerisini bilgisayar yürütüyor.',
          )}
        </p>
        <p>{t('Find them. Do not be found.', 'Onları bul. Sen bulunma.')}</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void enter();
          }}
        >
          <label htmlFor="human-name">{t('Your name', 'Adın')}</label>
          <div>
            <input
              id="human-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={HUMAN.nameMax}
              autoComplete="given-name"
              autoFocus
              required
            />
            <button type="submit" disabled={busy}>
              {busy ? t('Coming in…', 'Giriliyor…') : t('Come in', 'İçeri gir')}
            </button>
          </div>
        </form>
        {bad ? <p role="alert">{bad}</p> : null}
        <small>
          {t(
            `Game ${code}. No account. Your name is forgotten when the game is over.`,
            `Oyun ${code}. Hesap gerekmez. Oyun bitince adın unutulur.`,
          )}
        </small>
      </div>
    </main>
  );
}

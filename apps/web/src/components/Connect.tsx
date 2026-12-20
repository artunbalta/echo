'use client';

import { useId, useState } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import { Copy } from './Copy';
import s from './Connect.module.css';

export interface Where {
  /** how the program is installed */ install: string;
  /** what `forenod init` needs to know */ server: string;
  mcp: string;
  /** this page is open on the reader's own computer */ local: boolean;
}
export const TOOLS = ['claude', 'codex', 'cursor', 'chat'] as const;
export type Tool = (typeof TOOLS)[number];
const NAMES: Record<Tool, string> = {
  claude: 'Claude Code',
  codex: 'Codex',
  cursor: 'Cursor',
  chat: 'Claude',
};

/** Two commands, whichever agent it is. */
export default function Connect({
  lang,
  where,
  first = 'claude',
}: {
  lang: Lang;
  where: Where;
  first?: Tool;
}) {
  const t = sayIn(lang);
  const [on, setOn] = useState<Tool>(first);
  const id = useId();
  const init = `forenod init${where.server ? ` --server ${where.server}` : ''}`;
  const move = (e: React.KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = TOOLS[(TOOLS.indexOf(on) + d + TOOLS.length) % TOOLS.length]!;
    setOn(next);
    document.getElementById(`${id}-${next}`)?.focus();
  };
  return (
    <div className={s.connect}>
      <div role="tablist" aria-label={t('Your agent', 'Ajanın')} className={s.tabs} onKeyDown={move}>
        {TOOLS.map((k) => (
          <button
            key={k}
            id={`${id}-${k}`}
            role="tab"
            type="button"
            aria-selected={on === k}
            aria-controls={`${id}-panel`}
            tabIndex={on === k ? 0 : -1}
            onClick={() => setOn(k)}
          >
            {NAMES[k]}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${on}`} className={s.panel}>
        {on !== 'chat' && (
          <>
            <Copy lang={lang} text={where.install} />
            <Copy lang={lang} text={init} />
          </>
        )}
        {on === 'claude' && (
          <p>
            {t(
              'It shows you every change before it makes one: a few lines in one settings file. It watches, seals and approves nothing until you say so here.',
              'Her değişikliği yapmadan önce gösterir: tek bir ayar dosyasında birkaç satır. İzler, mühürler; sen burada izin verene kadar hiçbir şeye evet demez.',
            )}
          </p>
        )}
        {on === 'codex' && (
          <p>
            {t(
              'Then open Codex once. It asks “Hooks need review”. Choose “Trust all and continue”.',
              'Sonra Codex’i bir kez aç. “Hooks need review” diye sorar. “Trust all and continue” seç.',
            )}
          </p>
        )}
        {on === 'cursor' && (
          <p>
            {t(
              'Beta. In Cursor, Forenod watches and seals. It never answers for you there.',
              'Deneme sürümü. Cursor’da Forenod izler ve mühürler. Orada senin yerine asla cevap vermez.',
            )}
          </p>
        )}
        {on === 'chat' && (
          <>
            <Copy lang={lang} quiet text={where.mcp} />
            <p>
              {where.local
                ? t(
                    'Claude on the web can only reach an address on the internet, so this one works for agents on this computer. The readme shows how to open it for a while.',
                    'Web’deki Claude yalnız internetteki bir adrese ulaşabilir; bu adres bu bilgisayardaki ajanlar için çalışır. Bir süreliğine nasıl açılacağı README’de.',
                  )
                : t(
                    'In Claude, open Settings, then Connectors, then Add custom connector. Paste this address and sign in.',
                    'Claude’da Ayarlar, Bağlayıcılar, Özel bağlayıcı ekle’yi aç. Bu adresi yapıştır ve giriş yap.',
                  )}
            </p>
            <p>
              {t(
                'It can then read how you decide, and ask which way you would go before it acts. It never approves anything.',
                'Sonrasında nasıl karar verdiğini okuyabilir ve bir şey yapmadan önce sen olsan ne yapardın diye sorabilir. Hiçbir şeye onay vermez.',
              )}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

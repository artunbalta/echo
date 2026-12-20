'use client';

import { useId, useState } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import { Copy } from './Copy';
import s from './Connect.module.css';

export interface Where {
  /** how the program is installed */ install: string;
  /** what `forenod init` needs to know */ server: string;
  mcp: string;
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
        {TOOLS.map((k) => (
          // Every pane stays in the same place, so choosing another agent moves nothing below it.
          <div key={k} className={s.pane} data-on={on === k || undefined} inert={on !== k}>
            {k !== 'chat' && (
              <>
                <Copy lang={lang} text={where.install} />
                <Copy lang={lang} text={init} />
              </>
            )}
            {k === 'claude' && (
              <p>
                {t(
                  'It shows every change first, and approves nothing until you say so.',
                  'Her değişikliği önce gösterir; sen demeden hiçbir şeye evet demez.',
                )}
              </p>
            )}
            {k === 'codex' && (
              <p>
                {t(
                  'Then open Codex once. It asks “Hooks need review”. Choose “Trust all and continue”.',
                  'Sonra Codex’i bir kez aç. “Hooks need review” diye sorar. “Trust all and continue” seç.',
                )}
              </p>
            )}
            {k === 'cursor' && (
              <p>
                {t(
                  'Beta. In Cursor, Forenod watches and seals. It never answers for you there.',
                  'Deneme sürümü. Cursor’da Forenod izler ve mühürler. Orada senin yerine asla cevap vermez.',
                )}
              </p>
            )}
            {k === 'chat' && (
              <>
                <Copy lang={lang} quiet text={where.mcp} />
                <p>
                  {t(
                    'In Claude: Settings, Connectors, Add custom connector. Paste this address and sign in. Then it can ask which way you would go. It never approves anything.',
                    'Claude’da: Ayarlar, Bağlayıcılar, Özel bağlayıcı ekle. Bu adresi yapıştır ve giriş yap. Sonra sen olsan ne yapardın diye sorabilir. Hiçbir şeye onay vermez.',
                  )}
                </p>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

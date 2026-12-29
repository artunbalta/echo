import { useState } from 'react';
import { tell } from './account';
import { either } from './tongue';

/**
 * Asked once, of whoever opened a desk before the door asked it, and of whoever took it back (C189): what is told holds the most private things there
 * are, and those are kept and read only for somebody who said yes to it. Settings stay within reach, to take everything along or to close the account.
 */
export function Yours({ leave, settings }: { leave: () => void; settings: () => void }) {
  const [busy, work] = useState(false), [bad, say] = useState(false);
  return (
    <div className="shade modalBg">
      <div className="pop modal yours" role="dialog" aria-modal="true" aria-labelledby="yours">
        <h2 id="yours">{either('Before you go on', 'Devam etmeden önce')}</h2>
        <p>{either('What you tell may hold your health, your beliefs, your politics or your love life. I keep it and have it read by AI, only for your desk. Is that all right?', 'Anlattıklarında sağlığın, inancın, siyasi görüşün ya da aşk hayatın olabilir. Bunları saklarım ve yapay zekâya okuturum, yalnız senin masan için. Olur mu?')} <a href="/privacy#yes" target="_blank">{either('Privacy', 'Gizlilik')}</a></p>
        <div className="flexLine">
          <button className="solid" disabled={busy} autoFocus onClick={async () => { work(true); say(false); const r = await tell({ op: 'evet', yes: true }); /* What waited for it is read as the page opens. */ if (r.ok) location.reload(); else { work(false); say(true); } }}>{either('Yes, that is all right', 'Evet, olur')}</button>
          <button className="subtle" onClick={settings}>{either('Settings', 'Ayarlar')}</button>
          <button className="subtle" onClick={leave}>{either('Sign out', 'Çıkış yap')}</button>
        </div>
        {bad && <small role="alert">{either('That did not work. Try again.', 'Olmadı. Yeniden dene.')}</small>}
      </div>
    </div>
  );
}

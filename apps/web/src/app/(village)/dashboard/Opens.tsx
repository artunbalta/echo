import { Play, X } from 'lucide-react';
import type { Hinge } from './hinges';
import { piece } from './memory';
import { holds, whenOf, type Weighed } from './worlds';
import { either } from './tongue';

const WHOSE: Record<Hinge['by'], string> = { ben: either('yours to decide', 'karar senin'), baska: '', kismet: '' };
/**
 * What is open in their life (C174): the question, what the echo holds likelier and why, and their own words under it. No number is
 * said: it is not measured on them, it is what was made of what they told.
 */
export function Opens({ list, show, watch, deaf, few }: { list: Weighed[]; /** Opens the page the words are on. */ show: (page: string) => void; watch?: (id: string) => void; /** It is not so. */ deaf: (id: string) => void; few?: number }) {
  return (
    <>
      {list.slice(0, few).map((h) => {
        const v = holds(h, h.odds), q = h.on[0];
        return (
          <article className="thought opens" key={h.id}>
            <header>
              <h3>{h.ask}</h3>
              <button title={either('This is not so, remove it', "Bu böyle değil, kaldır")} aria-label={h.ask + either(' This is not so, remove it', ' Bu böyle değil, kaldır')} onClick={() => deaf(h.id)}><X /></button>
            </header>
            <small>{[whenOf(h.when), h.whose ? either(h.whose + ' will decide', 'kararı ' + h.whose + ' verecek') : WHOSE[h.by]].filter(Boolean).join(' · ')}</small>
            <strong>{v.sure}: {v.name}</strong>
            {h.why && <p>{h.why}</p>}
            {q && <button className="heard" onClick={() => show(q.page)} title={either('Open the page', "Yazıyı aç")}>“{piece(q.quote, h.ask + ' ' + h.a.name + ' ' + h.b.name, 120)}”</button>}
            {h.first && <dl><dt>{either('Before', 'Önce')}</dt><dd>{h.first}</dd></dl>}
            {watch && <button className="nLink" onClick={() => watch(h.id)}><Play />{either(' Watch it in your world', ' Dünyanda izle')}</button>}
          </article>
        );
      })}
    </>
  );
}

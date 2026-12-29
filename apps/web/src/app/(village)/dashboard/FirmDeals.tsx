import { useMemo } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { inLine, seen, unitName, type Company } from '@/lib/desk/people';
import { touched } from './again';
import { HOLIDAYS, ledger, live, story, view, type Deal, type Ledger } from './deals';
import { asks, covered, date, heard, row, unsure, went } from './dealsays';
import { either } from './tongue';

/** What was heard once and denied by whoever listened again (C165): whoever knows says which it is, in one press and their own words. */
export function Unsure({ L, c, d, own, say, most = 9 }: { L: Ledger; c: Company; d: Deal; own: string; say: (text: string) => void; most?: number }) {
  return <>{unsure(L, c, d, own).slice(0, most).map((u) => <div className="firmUnsure" key={u.key}><span>{u.text}</span><button onClick={() => say(u.text)}>{either('Right', 'Doğru')}</button><button onClick={() => say(u.fix)}>{either('Wrong', 'Yanlış')}</button></div>)}</>;
}
/** The company's deliveries in one list: what was promised, and what the hours say (C163). Nobody fills one in: they are made of what was told. */
export function Deals({ c: all, own, now, again, open, answer, say }: { c: Company; own: string; now: number; /** The saying that is being listened to a second time. */ again: string; open: (id: string) => void; /** They want to say what is missing. */ answer: (ask: string) => void; /** Lays a sentence ready to be said. */ say: (text: string) => void }) {
  const c = useMemo(() => seen(all, own), [all, own]), minute = Math.floor(now / 36e5), { L, list, over } = useMemo(() => { const L = ledger(c, now), list = L.deals.filter(live).map((d) => view(L, c, d.id, now)!).filter(Boolean).sort((a, b) => (a.deal.due?.day ?? '9').localeCompare(b.deal.due?.day ?? '9')), over = L.deals.filter((d) => d.delivered && now - d.delivered.by.at < 14 * 864e5).slice(-3).map((d) => ({ d, before: story(all, own, d.id, d.delivered!.by.at - 1).at(-1)?.day })); return { L, list, over }; }, [c, minute]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!list.length && !over.length) return null;
  return (
    <section className="firmDeals">
      <header><h2>{either('Deliveries', 'Teslimler')}</h2></header>
      {list.map((v) => {
        const off = unsure(L, c, v.deal, own), gaps = v.gaps.filter((x) => !covered(x, off)), g = gaps.find((x) => 'who' in x && x.who === own), once = !!again && touched(L, again).includes(v.deal), late = !!v.late && v.ways.length > 0;
        return (
          <article key={v.deal.id} className={late && !once ? 'late' : ''}>
            <button disabled={!v.ways.length || once} onClick={() => open(v.deal.id)}><b>{v.deal.name}</b><span>{v.deal.due ? either('Promised for ' + date(v.deal.due.day), 'Söz ' + date(v.deal.due.day)) : either('No day told', 'Gün söylenmedi')}</span><em>{once ? either('Listening once more…', 'Bir kez daha dinliyorum…') : v.ways.length ? row(L, c, v, own) : off.length && !gaps.length ? either('I am not sure of what I heard', 'Duyduğumdan emin değilim') : v.gaps.some((x) => x.kind === 'saat' && x.who !== own) ? either('Not enough is known for a shared forecast', 'Ortak tahmin için yeterli veri yok') : row(L, c, v, own)}</em>{v.ways.length > 0 && !once && <ChevronRight />}</button>
            {!v.ways.length && v.deal.pieces.length > 0 && <small>{heard(L, c, v.deal, own).slice(0, 4).map((x) => x.text).join('; ')}</small>}
            {!v.ways.length && !once && <Unsure L={L} c={c} d={v.deal} own={own} say={say} most={3} />}
            {!v.ways.length && gaps.filter((x) => x.kind !== 'tarih' && x !== g).slice(0, 2).map((x, i) => <small key={i}>{asks(L, c, v.deal, x, own)}</small>)}
            {g && <button className="firmAsk" onClick={() => answer(asks(L, c, v.deal, g, own))}>{asks(L, c, v.deal, g, own)}{either(' Tell', ' Söyle')}</button>}
          </article>
        );
      })}
      {over.map(({ d, before }) => <article key={d.id}><p><b>{d.name}</b><em>{went(d, { holidays: HOLIDAYS(d.delivered!.day) }, before)}</em></p></article>)}
    </section>
  );
}
/** Hours of their own calendar that a delivery does not know of. Only the hours are said, and only by their own press; what it is stays on their desk. */
export function Busy({ c, own, items, say, no }: { c: Company; own: string; items: { id: string; text: string }[]; say: (text: string, all: boolean) => void; no: (id: string) => void }) {
  const x = items[0], mine = c.people.find((m) => m.id === own); if (!x) return null; const near = mine?.unit ? c.units.filter((u) => inLine(c.units, mine.unit, u.id)).map((u) => u.name).join(', ') : '';
  return (
    <div className="firmBusy">
      <p>{x.text}</p><small>{either('The delivery forecast does not know this. Only this sentence is told, the reason stays with you.', 'Teslim hesabı bunu bilmiyor. Yalnız bu cümle söylenir, nedeni sende kalır.')}{near && either(` If you tell your unit, ${near} will hear.`, ` Birime söylersen ${near} duyar.`)}</small>
      <div>{mine?.unit && <button className="solid" onClick={() => say(x.text, false)}>{either('Tell ' + unitName(c, mine.unit), unitName(c, mine.unit) + ' duysun')}</button>}<button className={mine?.unit ? '' : 'solid'} onClick={() => say(x.text, true)}>{either('Everybody hears', 'Herkes duysun')}</button><button onClick={() => no(x.id)}><X />{either(' Do not tell', ' Söyleme')}</button></div>
    </div>
  );
}

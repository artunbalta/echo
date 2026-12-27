import { useEffect, useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { about as inFirm, type Company } from '@/lib/desk/people';
import { Words } from './Firm';
import { kinds, lower, type Item, type Profile } from './memory';
import { askReader, reads } from './nearby';
import { vocabulary } from './card';
import { Say } from './Say';
import { ask, memory, type Told } from './told';

const MON = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], GAMES = 'Oyun seçimlerim', day = (at: string, now: number) => { const [y, m, d] = at.split('-').map(Number); return `${d} ${MON[m - 1]}${y === new Date(now).getFullYear() ? '' : ' ' + y}`; }, cut = (s: string) => (s.length > 260 ? s.slice(0, 258).replace(/\s\S*$/, '') + '…' : s);
/** Records the words of the question stand in, those named after them first. What is shown above already is left out. */
function records(items: Item[], q: string, shown: Set<string>): Item[] {
  const words = [...new Set(lower(q).replace(/[’'][\p{L}]*/gu, '').split(/[^\p{L}\d]+/u).filter((w) => w.length >= 3).map((w) => w.slice(0, 6)))]; if (!words.length) return [];
  return items.filter((n) => !shown.has(n.id)).map((n) => { const title = lower(n.title), all = title + ' ' + lower(n.text + ' ' + n.src + ' ' + kinds[n.kind]); return { n, named: words.some((w) => title.startsWith(w) || title.includes(' ' + w)), s: words.filter((w) => all.includes(w)).length }; }).filter((x) => x.s && (x.named || x.s * 2 > words.length)).sort((a, b) => Number(b.named) - Number(a.named) || b.s - a.s).slice(0, 6).map((x) => x.n);
}
type Heard = { rel?: string; thought: boolean } | null;
const known = new Map<string, Heard>(), WAIT = 1500;
/** What the question is about, from whoever reads for them; only the question is sent. `undefined` while it is still listened to: the words of the question answer where that takes long or fails. */
function useHeard(q: string): Heard | undefined {
  const [got, set] = useState<{ q: string; h: Heard } | null>(null);
  useEffect(() => {
    if (!q || known.has(q)) return; const stop = new AbortController(), put = (h: Heard) => set({ q, h }), late = setTimeout(() => put(null), reads() ? WAIT : 0);
    if (reads()) void askReader('soru', { text: q.slice(0, 300) }, stop.signal).then((r) => (r.ok ? r.json() : null)).then((h) => { if (stop.signal.aborted) return; const ok = !!h && typeof h.thought === 'boolean'; if (ok) known.set(q, h); put(ok ? h : null); }).catch(() => { if (!stop.signal.aborted) put(null); });
    return () => { clearTimeout(late); stop.abort(); };
  }, [q]);
  return known.has(q) ? known.get(q) : got?.q === q ? got.h : undefined;
}
/** Asked of what they told: their own sentence, and the day they said it (C162). */
export function Asking({ p, firm, own, now, text, type, sent, send, detail, metrics, Row }: { p: Profile; firm: Company | null; own: string; now: number; text: string; type: (s: string) => void; sent: string; send: (s: string) => void; detail: (n: Item) => void; metrics: () => void; Row: (x: { n: Item; onClick: () => void }) => React.ReactNode }) {
  const heard = useHeard(sent === GAMES ? '' : sent), m = useMemo(() => memory(p), [p]), got = useMemo(() => (sent && sent !== GAMES && heard !== undefined ? ask(m, sent, now, heard) : null), [m, sent, now, heard]), there = firm && sent ? inFirm(firm, own, sent) : [], played = p.items.filter((n) => n.kind === 'plays' && n.choice !== undefined);
  const more = useMemo(() => (got ? records(p.items, sent, new Set([got.first, ...got.beside, ...got.before, ...got.near].flatMap((x) => (x ? [x.id] : [])))) : []), [got, p, sent]), mate = firm?.people.find((x) => x.id !== own)?.name.split(' ')[0];
  const line = (x: Told) => { const n = p.items.find((i) => i.id === x.id); return <button className="heard" key={x.id + x.text} title="Yazıyı aç" onClick={() => n && detail(n)}>“{cut(x.text.replace(/[.]$/, ''))}”<small>{day(x.at, now)}</small></button>; };
  return (
    <div className="inside asked">
      <p>Anlattıklarını sor: “Martta nerede çalışıyordum?” Kendi cümlenle cevap veririm.{mate && ` Şirketten birini de sorabilirsin: “${mate} ne yapıyor?”`}</p>
      <form className="askForm" onSubmit={(e) => { e.preventDefault(); send(text.trim()); }}>
        <input autoFocus value={text} onChange={(e) => type(e.target.value)} placeholder="Kim, nerede, ne zaman…" />
        <Say done={(s) => { type(s); send(s); }} names={() => vocabulary(p)} />
        <button className="solid">Sor</button>
      </form>
      {firm && there.map((x) => (
        <section className="firmSays" key={x.title + x.under}>
          <h3>{x.title}<small>{x.under}</small></h3>
          {x.words.length ? <Words words={x.words} c={firm} now={now} /> : <p>Şirkete henüz bir şey söylememiş.</p>}
        </section>
      ))}
      {sent && sent !== GAMES && !got && <p>Bakıyorum…</p>}
      {got && (
        <section className="answer" aria-live="polite">
          <h3>{sent}</h3>
          {got.month && <p>{MON[+got.month.slice(5) - 1]} için bir şey anlatmamışsın.{got.first && ' En son bildiğim:'}</p>}
          {got.first ? line(got.first) : !got.month && !there.length && <p>Bunu anlattığını bulamadım.</p>}
          {got.beside.map(line)}
          {got.before.length > 0 && <><h4>Daha önce</h4>{got.before.map(line)}</>}
          {got.near.length > 0 && <><h4>Yakın olanlar</h4>{got.near.map(line)}</>}
          {more.length > 0 && <><h4>Kayıtlar</h4>{more.map((n) => <Row key={n.id} n={n} onClick={() => detail(n)} />)}</>}
        </section>
      )}
      {played.length > 0 && <button className="rowItem" onClick={() => send(GAMES)}>Provalarda neyi seçtim?<ChevronRight /></button>}
      {sent === GAMES && (
        <>
          <p>{played.length} prova. {[['üstlendin', 0], ['devrettin veya erteledin', 1], ['birlikte denedin', 2]].map(([w, c]) => `${played.filter((n) => n.choice === c).length} kez ${w}`).join(', ')}.</p>
          <button className="solid" onClick={metrics}>Metriklere git</button>
        </>
      )}
    </div>
  );
}

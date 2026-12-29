import { useEffect, useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { about as inFirm, type Company } from '@/lib/desk/people';
import { Words } from './Firm';
import { kinds, lower, type Item, type Profile } from './memory';
import { askReader, nearby, reads } from './nearby';
import { vocabulary } from './card';
import { Say } from './Say';
import { timed } from './agenda';
import { question, type Full } from './answered';
import { ask, memory, type Told } from './told';
import { either } from './tongue';

const MON = [either('January', 'Ocak'), either('February', 'Şubat'), either('March', 'Mart'), either('April', 'Nisan'), either('May', 'Mayıs'), either('June', 'Haziran'), either('July', 'Temmuz'), either('August', 'Ağustos'), either('September', 'Eylül'), either('October', 'Ekim'), either('November', 'Kasım'), either('December', 'Aralık')], GAMES = either('My choices in the games', 'Oyun seçimlerim'), day = (at: string, now: number) => { const [y, m, d] = at.split('-').map(Number); return `${d} ${MON[m - 1]}${y === new Date(now).getFullYear() ? '' : ' ' + y}`; }, cut = (s: string) => (s.length > 260 ? s.slice(0, 258).replace(/\s\S*$/, '') + '…' : s);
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
const found = new Map<string, Full>(), /** The model on one's own computer has to be opened first. */ PATIENCE = () => (nearby() ? 75_000 : 20_000);
/** Answered out of everything they told, by whoever reads for them (C175). `undefined` while it is looked for, `null` where nobody reads or it did not come: the words of the question then do. */
function useFull(q: string, p: Profile, now: number): Full | null | undefined {
  const key = q && q + '\n' + p.items.length + '\n' + p.items.reduce((s, n) => (n.derived ? s : s + n.text.length), 0), [got, set] = useState<{ key: string; full: Full | null } | null>(null);
  useEffect(() => {
    if (!key || found.has(key)) return; const put = (full: Full | null) => set({ key, full }), sent = reads() ? question(p, q, now) : null; if (!sent) return put(null);
    const stop = new AbortController(), late = setTimeout(() => { put(null); stop.abort(); }, PATIENCE());
    void askReader('cevap', sent.body, stop.signal).then((r) => (r.ok ? r.json() : null)).then((x) => { if (stop.signal.aborted) return; const full = x && sent.read(x); if (full) found.set(key, full); put(full || null); }).catch(() => { if (!stop.signal.aborted) put(null); }).finally(() => clearTimeout(late));
    return () => { clearTimeout(late); stop.abort(); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return !key ? undefined : found.get(key) ?? (got?.key === key ? got.full : undefined);
}
/** Asked of what they told: their own sentence, and the day they said it (C162). */
export function Asking({ p, firm, own, now, text, type, sent, send, detail, metrics, Row }: { p: Profile; firm: Company | null; own: string; now: number; text: string; type: (s: string) => void; sent: string; send: (s: string) => void; detail: (n: Item) => void; metrics: () => void; Row: (x: { n: Item; onClick: () => void }) => React.ReactNode }) {
  const full = useFull(sent === GAMES ? '' : sent, p, now), heard = useHeard(sent === GAMES || full !== null ? '' : sent), m = useMemo(() => memory(p), [p]), got = useMemo(() => (sent && sent !== GAMES && full === null && heard !== undefined ? ask(m, sent, now, heard) : null), [m, sent, now, heard, full]), there = firm && sent ? inFirm(firm, own, sent) : [], played = p.items.filter((n) => n.kind === 'plays' && n.choice !== undefined);
  const more = useMemo(() => (got ? records(p.items, sent, new Set([got.first, ...got.beside, ...got.before, ...got.near].flatMap((x) => (x ? [x.id] : [])))) : []), [got, p, sent]), mate = firm?.people.find((x) => x.id !== own)?.name.split(' ')[0];
  const line = (x: Told) => { const n = p.items.find((i) => i.id === x.id); return <button className="heard" key={x.id + x.text} title={either('Open the page', "Yazıyı aç")} onClick={() => n && detail(n)}>“{cut(x.text.replace(/[.]$/, ''))}”<small>{day(x.at, now)}</small></button>; };
  return (
    <div className="inside asked">
      <p>{either('Ask about anything you have told: “What do I have this week?”, “Where was I working in March?”', 'Anlattığın her şeyi sor: “Bu hafta neyim var?”, “Martta nerede çalışıyordum?”')}{mate && either(` You can also ask about somebody in the company: “What is ${mate} doing?”`, ` Şirketten birini de sorabilirsin: “${mate} ne yapıyor?”`)}</p>
      <form className="askForm" onSubmit={(e) => { e.preventDefault(); send(text.trim()); }}>
        <input autoFocus value={text} onChange={(e) => type(e.target.value)} placeholder={either('Who, where, when…', "Kim, nerede, ne zaman…")} />
        <Say done={(s) => { type(s); send(s); }} names={() => vocabulary(p)} />
        <button className="solid">{either('Ask', 'Sor')}</button>
      </form>
      {firm && there.map((x) => (
        <section className="firmSays" key={x.title + x.under}>
          <h3>{x.title}<small>{x.under}</small></h3>
          {x.words.length ? <Words words={x.words} c={firm} now={now} /> : <p>{either('Nothing told to the company yet.', 'Şirkete henüz bir şey söylememiş.')}</p>}
        </section>
      ))}
      {sent && sent !== GAMES && !got && !full && <p>{either('Looking…', 'Bakıyorum…')}</p>}
      {full && sent !== GAMES && (
        <section className="answer" aria-live="polite">
          <h3>{sent}</h3>
          {full.say ? <p className="said">{full.say}</p> : !there.length && <p>{either('I could not find that you told me this.', 'Bunu anlattığını bulamadım.')}</p>}
          {!full.say && full.lines.length > 0 && <h4>{either('Close to it', 'Yakın olanlar')}</h4>}
          {full.lines.map(line)}
          {full.rows.map((n) => <button className="heard" key={n.id} onClick={() => detail(n)}>{n.title}<small>{timed(n, now)}</small></button>)}
        </section>
      )}
      {got && (
        <section className="answer" aria-live="polite">
          <h3>{sent}</h3>
          {got.month && <p>{either('You told me nothing about ' + MON[+got.month.slice(5) - 1] + '.', MON[+got.month.slice(5) - 1] + ' için bir şey anlatmamışsın.')}{got.first && either(' The latest I know:', ' En son bildiğim:')}</p>}
          {got.first ? line(got.first) : !got.month && !there.length && <p>{either('I could not find that you told me this.', 'Bunu anlattığını bulamadım.')}</p>}
          {got.beside.map(line)}
          {got.before.length > 0 && <><h4>{either('Before', 'Daha önce')}</h4>{got.before.map(line)}</>}
          {got.near.length > 0 && <><h4>{either('Close to it', 'Yakın olanlar')}</h4>{got.near.map(line)}</>}
          {more.length > 0 && <><h4>{either('Records', 'Kayıtlar')}</h4>{more.map((n) => <Row key={n.id} n={n} onClick={() => detail(n)} />)}</>}
        </section>
      )}
      {played.length > 0 && <button className="rowItem" onClick={() => send(GAMES)}>{either('What did I choose in rehearsals?', 'Provalarda neyi seçtim?')}<ChevronRight /></button>}
      {sent === GAMES && (
        <>
          <p>{either(`${played.length} ${played.length === 1 ? 'rehearsal' : 'rehearsals'}. ${[['took it on', 0], ['handed it over or put it off', 1], ['tried it together', 2]].map(([w, c]) => `${w}: ${played.filter((n) => n.choice === c).length}`).join(', ')}.`, `${played.length} prova. ${[['üstlendin', 0], ['devrettin veya erteledin', 1], ['birlikte denedin', 2]].map(([w, c]) => `${played.filter((n) => n.choice === c).length} kez ${w}`).join(', ')}.`)}</p>
          <button className="solid" onClick={metrics}>{either('Go to Metrics', 'Metriklere git')}</button>
        </>
      )}
    </div>
  );
}

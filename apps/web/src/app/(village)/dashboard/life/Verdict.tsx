'use client';
import { useEffect, useState } from 'react';
import { either, locale, percent } from '../tongue';

/** Did it come to know them? The count of `research/five-years`, in two pictures and a few sentences. */
export type Result = {
  learns: { quarters: Record<string, number[]>; first: number; years: Record<string, number[]>; better: number; asks: number; apt: number; city: [number, number] };
  crowd: { lives: number; quarters: Record<string, number[]>; wrong5: Record<string, number>; first60: number; best: number; year5: number; lift: number; short: number };
  him: { visits: number; fits: number[]; asked: [number, number]; wrong: number; did: number; with: number; without: number; people: [number, number]; reminders: [number, number] };
};
type Line = { k: string; label: string; lead?: boolean; dash: string };
const LINES: readonly Line[] = [
  { k: 'hafiza', label: either('Forenod, knowing the whole diary', 'Bütün günlüğü bilen Forenod'), lead: true, dash: '' },
  { k: 'sonay', label: either('Knowing only the last month', 'Yalnız son ayı bilen'), dash: '7 4' },
  { k: 'genel', label: either('The same advice for all', 'Herkese aynı öğüt'), dash: '2 4' },
  { k: 'ilkgun', label: either('Knowing only the first day', 'Yalnız ilk günü bilen'), dash: '12 4 2 4' },
];
/** Half is a coin toss, so that is where this one starts. */
const GUESS: readonly Line[] = [
  { k: 'hafiza', label: either('Learning from the whole diary', 'Bütün günlükten öğrenen'), lead: true, dash: '' },
  { k: 'sonay', label: either('Learning from the last month', 'Yalnız son aydan öğrenen'), dash: '7 4' },
  { k: 'ilkgun', label: either('Knowing only the first day', 'Yalnız ilk günü bilen'), dash: '12 4 2 4' },
];
const pct = (x: number) => percent(Math.round(x * 100));
const num = (x: number, d = 1) => x.toLocaleString(locale(), { minimumFractionDigits: d, maximumFractionDigits: d });

function Chart({ q, lines = LINES, from = 0 }: { q: Record<string, number[]>; lines?: readonly Line[]; from?: number }) {
  const [small, narrow] = useState(false); useEffect(() => { const m = matchMedia('(max-width: 700px)'), set = () => narrow(m.matches); set(); m.addEventListener('change', set); return () => m.removeEventListener('change', set); }, []);
  const [W, H, L, R] = small ? [354, 230, 38, 6] : [860, 330, 44, 236], T = 14, B = 30, x = (i: number) => L + ((i + 0.5) / 20) * (W - L - R), y = (v: number) => H - B - ((v - from) / (1 - from)) * (H - T - B);
  // Labels sit at the end of their line; two that would touch are moved apart.
  const ends = lines.map((l) => ({ l, y: y(q[l.k][19]) })).sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 22);
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={lines.map((l) => either(`${l.label}: first three months ${pct(q[l.k][0])}, end of the fifth year ${pct(q[l.k][19])}`, `${l.label}: ilk üç ay ${pct(q[l.k][0])}, beşinci yılın sonu ${pct(q[l.k][19])}`)).join('. ')}>
        {[0, 0.25, 0.5, 0.75, 1].map((v) => from + v * (1 - from)).filter((_, i) => !from || i % 2 === 0).map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#333" /><text x={L - 8} y={y(v) + 4} textAnchor="end">{pct(v)}</text></g>)}
        {[1, 2, 3, 4, 5].map((v) => <text key={v} x={L + ((v - 0.5) / 5) * (W - L - R)} y={H - 8} textAnchor="middle">{either(`Year ${v}`, `${v}. yıl`)}</text>)}
        {lines.map((l) => <polyline key={l.k} fill="none" stroke={l.lead ? '#e49b77' : '#b5b5b5'} strokeWidth={l.lead ? 3.5 : 2} strokeDasharray={l.dash} points={q[l.k].map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} />)}
        {!small && ends.map(({ l, y: at }) => <text key={l.k} x={W - R + 10} y={at + 4} className={l.lead ? 'lead' : ''}>{l.label}</text>)}
      </svg>
      {small && <figcaption>{lines.map((l) => <span key={l.k} className={l.lead ? 'lead' : ''}><svg viewBox="0 0 34 8" aria-hidden="true"><line x1="0" x2="34" y1="4" y2="4" stroke={l.lead ? '#e49b77' : '#b5b5b5'} strokeWidth={l.lead ? 3.5 : 2} strokeDasharray={l.dash} /></svg>{l.label}</span>)}</figcaption>}
    </figure>
  );
}
export function Verdict({ r, name }: { r: Result; name: string }) {
  const { crowd: c, him, learns: g } = r, top = c.wrong5.ilkgun, last = (k: string) => g.years[k][4];
  return (
    <article className="verdict">
      <h1>{either('It learned from what they did.', 'Yaptıklarından öğrendi.')}</h1>
      <p>{either(`We let ${c.lives} invented people like ${name} live five years. Before every entry it said what they would do, then we looked at the entry.`, `${name} gibi uydurma ${c.lives} insana beş yıl yaşattık. Her yazıdan önce ne yapacağını tahmin etti, sonra yazıya baktık.`)}</p>
      <h2>{either('Could it tell what they would do next?', 'Sıradaki hareketini bilebildi mi?')}</h2>
      <Chart q={g.quarters} lines={GUESS} from={0.5} />
      <p>{either(`In the first month ${pct(g.first)}, in the third year ${pct(g.years.hafiza[2])}, and there it stayed. ${pct(0.5)} is a coin toss: it counts whether something that is in the entry can be told from something that is not. Whoever knows only the first day is at ${pct(last('ilkgun'))} in the fifth year.`, `İlk ay ${pct(g.first)}, üçüncü yıl ${pct(g.years.hafiza[2])}, sonra orada kaldı. ${pct(0.5)} yazı turadır: yazıda geçen bir şeyi geçmeyen bir şeyden ayırabiliyor mu, onu sayıyor. Yalnız ilk günü bilen beşinci yılda ${pct(last('ilkgun'))}.`)}</p>
      <p style={{ marginTop: 10 }}>{either(`Not all of the rise comes from a long memory: knowing only the last month came to ${pct(last('sonay'))} too. What the long memory adds is ${Math.round((last('hafiza') - last('sonay')) * 100)} points.`, `Yükselişin hepsi uzun hafızadan gelmiyor: yalnız son ayı bilen de ${pct(last('sonay'))} oldu. Uzun hafızanın kendi payı ${Math.round((last('hafiza') - last('sonay')) * 100)} puan.`)}</p>
      <h2>{either('What it asked', 'Sordukları')}</h2>
      <p>{either(`It asked ${num(g.asks, 0)} questions a year. In ${Math.round(g.apt * 100)} of 100 there really was something: two who were not speaking, an illness, a long silence. Where it did not ask, after five years it had the wrong city for ${c.lives - g.city[0]} people. Where it asked, for ${c.lives - g.city[1]}.`, `Yılda ${num(g.asks, 0)} soru sordu. 100 sorunun ${Math.round(g.apt * 100)} tanesinde ortada gerçekten bir şey vardı: süren bir küslük, bir hastalık, uzun bir sessizlik. Sormadığında, beş yılın sonunda ${c.lives - g.city[0]} kişinin hangi şehirde yaşadığını yanlış biliyordu. Sorunca bu ${c.lives - g.city[1]} kişiye indi.`)}</p>
      <h2>{either('Did its suggestions suit them?', 'Önerileri ona uydu mu?')}</h2>
      <Chart q={c.quarters} />
      <p>{either(`In the first two months ${pct(c.first60)}, at best ${pct(c.best)} within the first year, ${pct(c.year5)} in the fifth. So it was soon good at suggesting, and did not get better with the years. Somebody who could see inside them would each time have found something that did ${num(c.short)} times as much good.`, `İlk iki ayda ${pct(c.first60)}, ilk yılın içinde en çok ${pct(c.best)}, beşinci yılda ${pct(c.year5)}. Yani öneride çabuk iyi oldu, yıllar geçtikçe daha iyi olmadı. Kişinin içini görebilen biri her seferinde ${num(c.short)} kat daha iyi gelecek bir şey bulabilirdi.`)}</p>
      <h2>{either('Suggestions that could not be, in the fifth year', 'Beşinci yılda olmayacak öneri')}</h2>
      <p>{either('A walk with somebody they broke up with, a coffee with a friend who moved away, a swim in a pool that has closed.', 'Ayrıldığı sevgilisiyle yürüyüş, taşınmış arkadaşıyla kahve, kapanmış havuzda yüzmek.')}</p>
      <div className="wrongs">
        {([['ilkgun', either('Knowing only the first day', 'Yalnız ilk günü bilen')], ['sonay', either('Knowing only the last month', 'Yalnız son ayı bilen')], ['hafiza', 'Forenod']] as const).map(([k, label]) => (
          <div key={k} style={{ display: 'contents' }}><span>{label}</span><i className={k === 'hafiza' ? 'lead' : ''} style={{ width: Math.max(1, (c.wrong5[k] / top) * 100) + '%' }} /><span>{either(`${Math.round(c.wrong5[k] * 100) || 'fewer than one'} in 100`, `100 öneride ${Math.round(c.wrong5[k] * 100) || 'birden az'}`)}</span></div>
        ))}
      </div>
      <h2>{either(`${name}’s own five years`, `${name}’in kendi beş yılı`)}</h2>
      <p>{either(`He wrote ${him.visits} times. He was asked ${him.asked[0]} questions, ${him.asked[1]} of them with good reason. He did ${pct(him.did)} of what was suggested. Of the ${him.people[1]} people around him it had ${him.people[0]} right after five years.`, `${him.visits} kez yazdı. ${him.asked[0]} soru aldı, ${him.asked[1]} tanesi yerindeydi. Önerilerin ${pct(him.did)} kadarını yaptı. Çevresindeki ${him.people[1]} kişinin ${him.people[0]} tanesini beş yılın sonunda doğru biliyordu.`)}</p>
      <p className="limit"><strong>{either('What this does not show:', 'Bunun göstermediği:')}</strong> {either('none of these people is real, and the same hands wrote both their lives and what learns them. Only the diary of somebody real can show that it learns somebody real.', 'bu insanların hiçbiri gerçek değil ve hayatlarını da öğreneni de aynı eller yazdı. Gerçek birini öğrendiğini ancak gerçek birinin günlüğü gösterir.')}</p>
    </article>
  );
}

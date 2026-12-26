import { Play, X } from 'lucide-react';
import type { Ahead, Card, Sum } from './ahead';
import type { Item, Profile } from './memory';
import type { Wish } from './hear';
import { nameOf } from './hear';
import type { Moved } from './useAhead';

const DAY = 864e5, since = (t: number, now: number) => { const d = Math.floor(now / DAY) - Math.floor(t / DAY); return d <= 0 ? 'bugün' : d === 1 ? 'dün' : d < 14 ? d + ' gün önce' : d < 60 ? Math.round(d / 7) + ' hafta önce' : Math.round(d / 30.4) + ' ay önce'; };
const pc = (x: number) => (x < -0.004 ? '−' : '') + '%' + Math.abs(Math.round(x * 100));

/** Their own mood, page by page. */
function Curve({ points }: { points: { at: number; mood: number }[] }) {
  const p = points.slice(-40); if (p.length < 4) return null; const a = p[0].at, b = Math.max(a + 1, p[p.length - 1].at), x = (t: number) => 3 + ((t - a) / (b - a)) * 254, y = (m: number) => 44 - ((m - 1) / 4) * 38;
  // The line is the mean of what is around each page; the pages themselves are the dots.
  const soft = p.map((q, i) => { const n = p.slice(Math.max(0, i - 2), i + 3); return n.reduce((s, v) => s + v.mood, 0) / n.length; });
  return <svg className="nowCurve" viewBox="0 0 260 48" role="img" aria-label={'Son ' + p.length + ' yazıda keyfin'}>{p.map((q) => <circle key={q.at} cx={x(q.at)} cy={y(q.mood)} r="1.7" />)}<polyline points={p.map((q, i) => x(q.at).toFixed(1) + ',' + y(soft[i]).toFixed(1)).join(' ')} /><circle className="end" cx={x(p[p.length - 1].at)} cy={y(soft[soft.length - 1])} r="3.4" /></svg>;
}
/** Doing it and not doing it, ten years side by side: what is earned, against today. */
function Two({ a, b, name }: { a: Sum; b: Sum; name: string }) {
  const top = Math.max(...a.pay.map((p) => p[2]), ...b.pay.map((p) => p[2]), 2), x = (h: number) => 2 + h * 21.6, y = (v: number) => 66 - (v / top) * 60, line = (s: Sum, k: 0 | 1 | 2) => s.pay.map((p, h) => x(h).toFixed(1) + ',' + y(p[k]).toFixed(1));
  return (
    <figure className="nowTwo">
      <svg viewBox="0 0 220 70" role="img" aria-label={'On yılda kazanç: ' + name + ' ve böyle devam etmek'}>
        <line x1="2" x2="218" y1={y(1)} y2={y(1)} /><polygon points={[...line(a, 2), ...line(a, 0).reverse()].join(' ')} /><polyline className="stay" points={line(b, 1).join(' ')} /><polyline points={line(a, 1).join(' ')} />
      </svg>
      <figcaption><b>{name}</b><i>böyle devam</i><span>10 yılda kazanç</span></figcaption>
    </figure>
  );
}
function One({ c, sums, moved, now, open, watch, deaf }: { c: Card; sums: Sum[]; moved?: Moved[Wish]; now: number; open: () => void; watch: () => void; deaf: () => void }) {
  const a = sums.find((s) => s.road === c.road), is = sums.find((s) => s.road === 'is');
  return (
    <article className="thought">
      <header><h3>{c.name}</h3><button title="Yanlış anladın, kaldır" aria-label={c.name + ': yanlış anladın, kaldır'} onClick={deaf}><X /></button></header>
      <button className="heard" onClick={open} title="Yazıyı aç">{c.stand === 'karar' ? 'Karar verdin' : c.times > 1 ? c.times + ' kez geçti' : 'Bir kez geçti'}, {since(c.last, now)}</button>
      <strong>{c.head}</strong>
      {moved && <small className="moved">{moved.since[0].toLocaleUpperCase('tr-TR') + moved.since.slice(1)} öğrenince {pc(moved.from)} → {pc(moved.to)}</small>}
      {a && is && a !== is && <Two a={a} b={is} name={c.name} />}
      <dl><dt>Yaparsan</dt><dd>{c.if}</dd><dt>Yapmazsan</dt><dd>{c.not}</dd><dt>Önce</dt><dd>{c.first}</dd></dl>
      {c.road && <button className="nLink" onClick={watch}><Play /> Dünyanda izle</button>}
    </article>
  );
}
/** What was worked out while they were writing (C144). It comes first, it is not asked for, and it asks nothing. */
export function Now({ said, lives, busy, moved, profile, show, watch, deaf }: { said: Ahead | null; lives: number; busy: boolean; moved: Moved; profile: Profile; show: (n: Item) => void; /** Its worlds, in the village. */ watch: (w?: Wish) => void; deaf: (w: Wish) => void }) {
  if (!said) return <section className="nowPanel"><p className="nowWait">Yazdıklarını okuyorum…</p></section>;
  const now = Date.now(), { state } = said, plays = profile.items.filter((n) => n.kind === 'plays' && n.choice !== undefined), most = plays.length > 2 ? [0, 1, 2].map((k) => plays.filter((n) => n.choice === k).length) : null, top = most && most.indexOf(Math.max(...most));
  return (
    <section className="nowPanel">
      <p className="nowLine">{state.line}</p>
      <Curve points={state.curve} />
      {state.why.map((x) => <p key={x}>{x}</p>)}
      {said.quiet && <p>{said.quiet.line.replace(' İyi misiniz?', '').replace(/ aranız nasıl\?$/, ' bir süredir yazmadın.')} {said.quiet.why}</p>}
      {most && top !== null && <p>Oyunda {plays.length} seçiminin {most[top]} tanesinde {['işi kendin üstlendin', 'işi devrettin ya da erteledin', 'birlikte denedin'][top]}.</p>}
      {said.hint && <div className="nowDo"><b>{said.hint.line}</b><span>{said.hint.why}</span></div>}
      {said.undone?.text && <div className="nowDo"><b>{said.undone.text[0].toLocaleUpperCase('tr-TR') + said.undone.text.slice(1)}</b><span>{said.undone.why.replace('.', '')}, hâlâ bekliyor.</span></div>}
      <h3 className="nowHead">Aklındakiler</h3>
      {said.cards.map((c) => <One key={c.wish} c={c} sums={said.sums} moved={moved[c.wish]} now={now} open={() => { const n = profile.items.find((x) => x.id === c.id); if (n) show(n); }} watch={() => watch(c.wish)} deaf={() => deaf(c.wish)} />)}
      {!said.cards.length && <p>Günlüğünde bir niyet geçince burada iki yolunu da yaşatacağım. Sormana gerek yok.</p>}
      {said.stay && (said.cards.length > 0 || said.missing.length < 2) && <article className="thought"><header><h3>Böyle devam edersen</h3></header><p>{said.stay.line}</p><button className="nLink" onClick={() => watch()}><Play /> Dünyanda izle</button></article>}
      {said.missing.length > 0 && said.cards.some((c) => c.road) && <p className="nowNote">{nameOf(said.missing)} henüz yazılarında geçmedi. O yüzden bu hayatlar farklı {said.missing.length > 1 ? 'yaş ve alanlardan' : said.missing[0] === 'yaşın' ? 'yaşlardan' : 'alanlardan'} karışık.</p>}
      {(said.cards.length > 0 || said.missing.length < 2) && <p className="nowNote" aria-live="off">{busy ? 'Arkada yaşatılıyor: ' : 'Arkada yaşatıldı: '}<b>{lives.toLocaleString('tr-TR')}</b> hayat.</p>}
    </section>
  );
}

import type { Ahead } from '../ahead';
import { ACTS } from '../life';
import { LANDS, paceOf, ROAD_NAMES, times, type Advice, type Bundle, type Crowd, type Weighed } from '../weigh';

const pc = (x: number) => '%' + Math.round(x * 100), one = (x: number) => x.toFixed(1).replace('.', ','), day = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
/** %21'i, %26'sı, %40'ı: how a number is read out loud decides its ending. */
const its = (x: number) => { const n = Math.round(x * 100), t = n % 10; return '’' + (t ? ['', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'][t] : n === 100 ? 'ü' : ['ı', 'u', 'si', 'u', 'ı', 'si', 'ı', 'i', 'i', 'ı'][n / 10]); };
const TOP = 5, WHO = { is: 'maaşlıların', yukseklisans: 'yüksek lisanslıların', doktora: 'doktoralıların', kendi: 'kendi işini yapanların' };

/** The ten years of every road beside each other: the middle life, and where eight in ten of them lie. */
function Fan({ w, age }: { w: Weighed; age: number }) {
  // Where their age is not known, the years are counted from today.
  const x = (h: number) => 34 + h * 23, y = (v: number) => 150 - (Math.min(TOP, v) / TOP) * 138, line = (k: 0 | 1 | 2) => w.pay.map((p, h) => `${x(h)},${y(p[k]).toFixed(1)}`);
  return (
    <figure className="fan">
      <h3>{ROAD_NAMES[w.road]}</h3>
      <svg viewBox="0 0 272 176" role="img" aria-label={`${ROAD_NAMES[w.road]}: on yıl sonra ortadaki hayat bugünkünün ${times(w.pay[10][1])}, on kişiden sekizi ${times(w.pay[10][0])} ile ${times(w.pay[10][2])} arasında`}>
        {[1, 2, 3, 4, 5].map((v) => <g key={v}><line x1="34" x2="264" y1={y(v)} y2={y(v)} className={v === 1 ? 'today' : ''} /><text x="28" y={y(v) + 4} textAnchor="end">{v}</text></g>)}
        <polygon points={[...line(2), ...line(0).reverse()].join(' ')} /><polyline points={line(1).join(' ')} />
        <text x={x(0)} y="170">{age || 'bugün'}</text><text x={x(10)} y="170" textAnchor="end">{age ? age + 10 : '10. yıl'}</text>
      </svg>
      <p><b>{times(w.pay[10][1])}</b> on yıl sonra</p>
    </figure>
  );
}

export function Which({ b, who, W, ahead, advice }: { b: Bundle; who: Crowd; W: Weighed[]; ahead: Ahead; advice: Advice | null }) {
  const a = Array.isArray(who) ? who[0] : who, age = Array.isArray(who) ? 0 : who.who.age, has = (r: string) => W.some((w) => w.road === r), study = has('doktora') || has('yukseklisans'), { state, cards: thoughts } = ahead, rest = thoughts.filter((c) => !c.road);
  const about = [...(advice ? W.map((w) => w.road as string) : ['is']), ...rest.map((c) => (c.wish === 'yarisma' ? 'yarisma' : c.wish)), ...(rest.some((c) => c.wish === 'yarisma') ? ['arkadas'] : []), 'karar'], cards = b.papers.cards.filter((p) => p.about.some((x) => about.includes(x))), news = b.news.items.filter((n) => n.about.some((x) => about.includes(x)));
  const best = state.lifts.filter((d) => d.lift > 0.1 && d.act !== 'gec').slice(0, 3), late = state.lifts.find((d) => d.act === 'gec');
  const E = b.exam, bars: [string, number][] = [['Biriyle yaşayacak mı', E.birlikte.better], ['Ne kazanacak', E.gelir.better], ['Keyfi nasıl olacak', E.keyif.better], ['Kabul alacak mı', E.kabul.better], ['Çalışıyor olacak mı', E.calisiyor.better], ['Doktorayı bitirecek mi', E.doktora.better], ['Kendi işi sürecek mi', E.kendi.better]];
  return (
    <article className="verdict which">
      <h1>{advice?.title ?? 'Böyle devam edersen'}</h1>
      {!advice && ahead.stay && <p>{ahead.stay.line}</p>}
      {!advice && <div className="fans">{W.map((w) => <Fan key={w.road} w={w} age={age} />)}</div>}
      {advice && (
        <>
          <ul className="whichWhy">{advice.why.map((x) => <li key={x}>{x}</li>)}</ul>
          <h2>Kazanç, bugünkünün kaç katı</h2>
          <div className="fans">{W.map((w) => <Fan key={w.road} w={w} age={age} />)}</div>
          <p className="whichNote">Çizgi ortadaki hayat, açık alan on kişiden sekizi. Enflasyon çıkarıldı{study ? ', okul ücreti eklenmedi' : ''}.</p>
          <h2>Neyi neyle değişiyorsun</h2>
          <div className="whichTable"><table>
            <thead><tr><th />{W.map((w) => <th key={w.road} scope="col">{ROAD_NAMES[w.road]}</th>)}</tr></thead>
            <tbody>
              {([['On yılda toplanan para, işe göre', (w) => pc(w.total)], ['İlk üç yılda kazancı yarıya düşen', (w) => pc(w.thin)], ['Beş yıl sonra keyif', (w) => String(Math.round(w.mood[5]))], ['Beş yıl sonra biriyle yaşayan', (w) => pc(w.pair[5])], ['İşinden çok memnun', (w) => pc(w.day.very)], ['İşi zihnini zorluyor', (w) => pc(w.day.chal)], ['Kendi kararını veriyor', (w) => pc(w.day.free)], ['İşini güvende görüyor', (w) => pc(w.day.secure)], ['Haftada 50 saati geçiyor', (w) => pc(w.day.long)]] as [string, (w: Weighed) => string][]).map(([label, f]) => <tr key={label}><th scope="row">{label}</th>{W.map((w) => <td key={w.road}>{f(w)}</td>)}</tr>)}
            </tbody>
          </table></div>
          {state.days > 5 && (best.length > 0 || late || state.close.length > 0) && (
            <>
              <h2>Günlüğün ne diyor</h2>
              <ul className="whichWhy">
                {best.length > 0 && <li>Seni en çok kaldıran: {best.map((d) => ACTS[d.act] + ' (+' + one(d.lift) + ')').join(', ')}. Hangi yolu seçersen seç ona yer bırak.</li>}
                {late && late.lift < -0.1 && <li>Geç saate kadar çalıştığın günler keyfin 5 üzerinden {one(-late.lift)} puan aşağıda. Haftada 50 saati {W.map((w) => WHO[w.road] + ' ' + pc(w.day.long) + its(w.day.long)).join(', ')} geçiyor.</li>}
                {state.close.length > 0 && <li>En çok {state.close.slice(0, 3).map((p) => p.name).join(', ')} ile görüşüyorsun. Yeni bir okul ya da iş seni başka şehre götürürse önce {state.close.length > 1 ? 'onlar' : 'o'} uzakta kalır.</li>}
              </ul>
              <p className="whichNote">{state.days} günün yazısından.</p>
            </>
          )}
          <h2>Önce ne yapmalı</h2>
          <ol className="whichSteps">{advice.steps.map((x) => <li key={x.do}><b>{x.do}</b><span>{x.why}</span></li>)}</ol>
          <h2>Kararı ne çevirir</h2>
          <ul className="whichWhy">{advice.turns.map((x) => <li key={x}>{x}</li>)}</ul>
        </>
      )}
      {rest.map((c) => (
        <section key={c.wish}>
          <h2>{c.name}</h2>
          <p className="whichDo"><b>{c.head}</b></p>
          <dl className="whichIf"><dt>Yaparsan</dt><dd>{c.if}</dd><dt>Yapmazsan</dt><dd>{c.not}</dd><dt>Önce</dt><dd>{c.first}</dd></dl>
        </section>
      ))}
      <h2>Araştırmalar ne diyor</h2>
      <p className="whichNote">{b.papers.read.toLocaleString('tr-TR')} araştırma tarandı, {b.papers.numbered.toLocaleString('tr-TR')} tanesinde rakam var. Senin yazdıklarına değen {cards.length} tanesi:</p>
      <ul className="whichCards">{cards.map((p) => <li key={p.id}><p>{p.say}</p><small>{p.who}, {p.year}. <a href={p.url} target="_blank" rel="noreferrer">Kaynağı aç</a></small></li>)}</ul>
      {news.length > 0 && (
        <>
          <h2>Bu hafta dünyada</h2>
          <p className="whichNote">{day(b.news.from)} ile {day(b.news.to)} arasında {b.news.read.toLocaleString('tr-TR')} haber okundu.</p>
          <ul className="whichNews">{news.map((n) => <li key={n.url}><a href={n.url} target="_blank" rel="noreferrer">{n.say}</a> <small>{n.site}, {day(n.date)}</small></li>)}</ul>
        </>
      )}
      {(
        <>
          <h2>Ne kadar güvenebilirsin</h2>
          <p className="whichNote">Aynı hesap, hiç görmediği gerçek insanlarda sınandı: beş yıl sonrasını, herkese ortalamayı söylemekten ne kadar iyi bildi?</p>
          <div className="wrongs whichExam">{bars.map(([n, v]) => <div key={n} className="row"><span>{n}</span><i className={v > 3 ? 'lead' : ''} style={{ width: Math.max(0, v) * 3.2 + '%' }} /><b>{v > 3 ? '%' + Math.round(v) + ' daha iyi' : 'bilemiyor'}</b></div>)}</div>
          {b.asked && <p className="whichNote">Aynı insanların {b.asked.n} tanesini bir yapay zekâya da sorduk. Hatası gelirde de keyifte de daha büyüktü, biriyle yaşamada başa baştı. “%80 eminim” dediği gelir aralığı 100 kişide {b.asked.aralik} kez tuttu, buradaki {b.asked.bizim} kez.</p>}
          <p className="limit">Bu hayatlar 1980 ile 1984 arasında doğmuş {b.model.graduates.toLocaleString('tr-TR')} Amerikalı mezundan, maaşlar 58.671 mezundan, kabul oranları 2024 ABD başvurularından öğrenildi. {a.land === 'US' ? '' : LANDS[a.land] + ' için sınanmadı, oradaki rakamlar farklı çıkabilir.'}{paceOf(a.land).skip ? ' Avrupa doktorası daha kısa olduğu için bitirme süresi buna göre ayarlandı.' : ''} Doktorayı kimin bitireceğini, kimin işinin tutacağını bilemiyor; yalnız kaç kişinin bitirdiğini biliyor. O insanlar yolu kendileri seçti, yani farkın hepsi yoldan gelmiyor.</p>
        </>
      )}
    </article>
  );
}

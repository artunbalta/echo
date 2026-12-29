import type { Ahead } from './ahead';
import { ACTS } from './life';
import { found } from './found';
import { LANDS, paceOf, ROAD_NAMES, times, type Advice, type Bundle, type Crowd, type Weighed } from './weigh';
import { either, locale, percent, tongue } from './tongue';
import { worded } from './words';

const pc = (x: number) => percent(Math.round(x * 100)), one = (x: number) => x.toFixed(1).replace('.', either('.', ',')), day = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString(locale(), { day: 'numeric', month: 'long' });
/** %21'i, %26'sı, %40'ı: how a number is read out loud decides its ending. */
const its = (x: number) => { if (tongue() === 'en') return ''; const n = Math.round(x * 100), t = n % 10; return '’' + (t ? ['', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'][t] : n === 100 ? 'ü' : ['ı', 'u', 'si', 'u', 'ı', 'si', 'ı', 'i', 'i', 'ı'][n / 10]); };
const TOP = 5, WHO = { is: either('salaried people', 'maaşlıların'), yukseklisans: either('people with a master’s', 'yüksek lisanslıların'), doktora: either('people with a PhD', 'doktoralıların'), kendi: either('people with their own business', 'kendi işini yapanların') };

/** The ten years of every road beside each other: the middle life, and where eight in ten of them lie. */
function Fan({ w, age }: { w: Weighed; age: number }) {
  // Where their age is not known, the years are counted from today.
  const x = (h: number) => 34 + h * 23, y = (v: number) => 150 - (Math.min(TOP, v) / TOP) * 138, line = (k: 0 | 1 | 2) => w.pay.map((p, h) => `${x(h)},${y(p[k]).toFixed(1)}`);
  return (
    <figure className="fan">
      <h3>{ROAD_NAMES[w.road]}</h3>
      <svg viewBox="0 0 272 176" role="img" aria-label={either(`${ROAD_NAMES[w.road]}: ten years on, the middle life is ${times(w.pay[10][1])} today’s, and eight in ten are between ${times(w.pay[10][0])} and ${times(w.pay[10][2])}`, `${ROAD_NAMES[w.road]}: on yıl sonra ortadaki hayat bugünkünün ${times(w.pay[10][1])}, on kişiden sekizi ${times(w.pay[10][0])} ile ${times(w.pay[10][2])} arasında`)}>
        {[1, 2, 3, 4, 5].map((v) => <g key={v}><line x1="34" x2="264" y1={y(v)} y2={y(v)} className={v === 1 ? 'today' : ''} /><text x="28" y={y(v) + 4} textAnchor="end">{v}</text></g>)}
        <polygon points={[...line(2), ...line(0).reverse()].join(' ')} /><polyline points={line(1).join(' ')} />
        <text x={x(0)} y="170">{age || either('today', 'bugün')}</text><text x={x(10)} y="170" textAnchor="end">{age ? age + 10 : either('year 10', '10. yıl')}</text>
      </svg>
      <p>{either('Today’s ', '')}<b>{times(w.pay[10][1])}</b>{either(' ten years on', ' on yıl sonra')}</p>
    </figure>
  );
}

export function Which({ b, who, W, ahead, advice }: { b: Bundle; who: Crowd; W: Weighed[]; ahead: Ahead; advice: Advice | null }) {
  const a = Array.isArray(who) ? who[0] : who, age = Array.isArray(who) ? 0 : who.who.age, has = (r: string) => W.some((w) => w.road === r), study = has('doktora') || has('yukseklisans'), { state, cards: thoughts } = ahead, rest = thoughts.filter((c) => !c.road);
  const about = [...(advice ? W.map((w) => w.road as string) : ['is']), ...rest.map((c) => (c.wish === 'yarisma' ? 'yarisma' : c.wish)), ...(rest.some((c) => c.wish === 'yarisma') ? ['arkadas'] : []), 'karar'], cards = b.papers.cards.filter((p) => p.about.some((x) => about.includes(x))), news = b.news.items.filter((n) => n.about.some((x) => about.includes(x)));
  const best = state.lifts.filter((d) => d.lift > 0.1 && d.act !== 'gec').slice(0, 3), late = state.lifts.find((d) => d.act === 'gec');
  const E = b.exam, bars: [string, number][] = [[either('Will they live with somebody', 'Biriyle yaşayacak mı'), E.birlikte.better], [either('What will they earn', 'Ne kazanacak'), E.gelir.better], [either('How will they feel', 'Keyfi nasıl olacak'), E.keyif.better], [either('Will they get an offer', 'Kabul alacak mı'), E.kabul.better], [either('Will they be in work', 'Çalışıyor olacak mı'), E.calisiyor.better], [either('Will they finish the PhD', 'Doktorayı bitirecek mi'), E.doktora.better], [either('Will their business last', 'Kendi işi sürecek mi'), E.kendi.better]];
  return (
    <article className="verdict which">
      <h1>{advice?.title ?? either('If you go on like this', 'Böyle devam edersen')}</h1>
      {!advice && ahead.stay && <p>{ahead.stay.line}</p>}
      {!advice && <div className="fans">{W.map((w) => <Fan key={w.road} w={w} age={age} />)}</div>}
      {advice && (
        <>
          <ul className="whichWhy">{advice.why.map((x) => <li key={x}>{x}</li>)}</ul>
          <h2>{either('Income, how many times today’s', 'Kazanç, bugünkünün kaç katı')}</h2>
          <div className="fans">{W.map((w) => <Fan key={w.road} w={w} age={age} />)}</div>
          <p className="whichNote">{either('The line is the middle life, the shaded area eight in ten people. Inflation is taken out', 'Çizgi ortadaki hayat, açık alan on kişiden sekizi. Enflasyon çıkarıldı')}{study ? either(', tuition is not included', ', okul ücreti eklenmedi') : ''}.</p>
          <h2>{either('What you trade for what', 'Neyi neyle değişiyorsun')}</h2>
          <div className="whichTable"><table>
            <thead><tr><th />{W.map((w) => <th key={w.road} scope="col">{ROAD_NAMES[w.road]}</th>)}</tr></thead>
            <tbody>
              {([[either('Money made in ten years, against work', 'On yılda toplanan para, işe göre'), (w) => pc(w.total)], [either('Income falls to half within three years', 'İlk üç yılda kazancı yarıya düşen'), (w) => pc(w.thin)], [either('Mood five years on', 'Beş yıl sonra keyif'), (w) => String(Math.round(w.mood[5]))], [either('Living with somebody five years on', 'Beş yıl sonra biriyle yaşayan'), (w) => pc(w.pair[5])], [either('Very satisfied with their job', 'İşinden çok memnun'), (w) => pc(w.day.very)], [either('Work stretches their mind', 'İşi zihnini zorluyor'), (w) => pc(w.day.chal)], [either('Make their own decisions', 'Kendi kararını veriyor'), (w) => pc(w.day.free)], [either('See their job as safe', 'İşini güvende görüyor'), (w) => pc(w.day.secure)], [either('Work over 50 hours a week', 'Haftada 50 saati geçiyor'), (w) => pc(w.day.long)]] as [string, (w: Weighed) => string][]).map(([label, f]) => <tr key={label}><th scope="row">{label}</th>{W.map((w) => <td key={w.road}>{f(w)}</td>)}</tr>)}
            </tbody>
          </table></div>
          {state.days > 5 && (best.length > 0 || late || state.close.length > 0) && (
            <>
              <h2>{either('What your diary says', 'Günlüğün ne diyor')}</h2>
              <ul className="whichWhy">
                {best.length > 0 && <li>{either('What lifts you most: ', 'Seni en çok kaldıran: ')}{best.map((d) => ACTS[d.act] + ' (+' + one(d.lift) + ')').join(', ')}{either('. Whichever road you choose, leave room for it.', '. Hangi yolu seçersen seç ona yer bırak.')}</li>}
                {late && late.lift < -0.1 && <li>{either('On the days you work late your mood is ', 'Geç saate kadar çalıştığın günler keyfin 5 üzerinden ')}{one(-late.lift)}{either(' points lower out of 5. More than 50 hours a week is worked by ', ' puan aşağıda. Haftada 50 saati ')}{W.map((w) => either(pc(w.day.long) + ' of ' + WHO[w.road], WHO[w.road] + ' ' + pc(w.day.long) + its(w.day.long))).join(', ')}{either('.', ' geçiyor.')}</li>}
                {state.close.length > 0 && <li>{either('You see most of ', 'En çok ')}{state.close.slice(0, 3).map((p) => p.name).join(', ')}{either('. If a new school or job takes you to another city, the first to be far away ', ' ile görüşüyorsun. Yeni bir okul ya da iş seni başka şehre götürürse önce ')}{either('', state.close.length > 1 ? 'onlar' : 'o')}{either(state.close.length > 1 ? ' are they.' : ' is that person.', ' uzakta kalır.')}</li>}
              </ul>
              <p className="whichNote">{state.days}{either(' days of writing.', ' günün yazısından.')}</p>
            </>
          )}
          <h2>{either('What to do first', 'Önce ne yapmalı')}</h2>
          <ol className="whichSteps">{advice.steps.map((x) => <li key={x.do}><b>{x.do}</b><span>{x.why}</span></li>)}</ol>
          <h2>{either('What would turn the decision', 'Kararı ne çevirir')}</h2>
          <ul className="whichWhy">{advice.turns.map((x) => <li key={x}>{x}</li>)}</ul>
        </>
      )}
      {rest.map((c) => (
        <section key={c.wish}>
          <h2>{c.name}</h2>
          <p className="whichDo"><b>{c.head}</b></p>
          <dl className="whichIf"><dt>{either('If you do', 'Yaparsan')}</dt><dd>{c.if}</dd><dt>{either('If you do not', 'Yapmazsan')}</dt><dd>{c.not}</dd><dt>{either('First', 'Önce')}</dt><dd>{c.first}</dd></dl>
        </section>
      ))}
      <h2>{either('What research says', 'Araştırmalar ne diyor')}</h2>
      <p className="whichNote">{b.papers.read.toLocaleString(locale())}{either(' studies were searched, and ', ' araştırma tarandı, ')}{b.papers.numbered.toLocaleString(locale())}{either(' of them have a number. The ', ' tanesinde rakam var. Senin yazdıklarına değen ')}{cards.length}{either(' that touch what you wrote:', ' tanesi:')}</p>
      <ul className="whichCards">{cards.map((p) => <li key={p.id}><p>{found(p.say)}</p><small>{found(p.who)}, {p.year}. <a href={p.url} target="_blank" rel="noreferrer">{either('Open the source', 'Kaynağı aç')}</a></small></li>)}</ul>
      {news.length > 0 && (
        <>
          <h2>{either('In the world this week', 'Bu hafta dünyada')}</h2>
          <p className="whichNote">{day(b.news.from)}{either(' to ', ' ile ')}{day(b.news.to)}{either(': ', ' arasında ')}{b.news.read.toLocaleString(locale())}{either(' news items were read.', ' haber okundu.')}</p>
          <ul className="whichNews">{news.map((n) => <li key={n.url}><a href={n.url} target="_blank" rel="noreferrer">{found(n.say)}</a> <small>{n.site}, {day(n.date)}</small></li>)}</ul>
        </>
      )}
      {(
        <>
          <h2>{either('How far you can trust this', 'Ne kadar güvenebilirsin')}</h2>
          <p className="whichNote">{either('The same sums were tried on real people they had never seen: how much better did they know the fifth year than telling everybody the average?', 'Aynı hesap, hiç görmediği gerçek insanlarda sınandı: beş yıl sonrasını, herkese ortalamayı söylemekten ne kadar iyi bildi?')}</p>
          <div className="wrongs whichExam">{bars.map(([n, v]) => <div key={n} className="row"><span>{n}</span><i className={v > 3 ? 'lead' : ''} style={{ width: Math.max(0, v) * 3.2 + '%' }} /><b>{either(v > 3 ? Math.round(v) + '% better' : 'cannot tell', v > 3 ? '%' + Math.round(v) + ' daha iyi' : 'bilemiyor')}</b></div>)}</div>
          {b.asked && <p className="whichNote">{either('We also asked an AI about ', 'Aynı insanların ')}{b.asked.n}{either(' of the same people. It was further off on both income and mood, and level on living with somebody. The income range it said it was “80% sure” of held for ', ' tanesini bir yapay zekâya da sorduk. Hatası gelirde de keyifte de daha büyüktü, biriyle yaşamada başa baştı. “%80 eminim” dediği gelir aralığı 100 kişide ')}{b.asked.aralik}{either(' in 100 people, and the one here for ', ' kez tuttu, buradaki ')}{b.asked.bizim}{either('.', ' kez.')}</p>}
          <p className="limit">{either('These lives were learned from ', 'Bu hayatlar 1980 ile 1984 arasında doğmuş ')}{b.model.graduates.toLocaleString(locale())}{either(' American graduates born between 1980 and 1984, salaries from 58,671 graduates, and offer rates from 2024 US applications. ', ' Amerikalı mezundan, maaşlar 58.671 mezundan, kabul oranları 2024 ABD başvurularından öğrenildi. ')}{a.land === 'US' ? '' : either(worded(LANDS[a.land]) + ': not tested there, the numbers may come out different.', LANDS[a.land] + ' için sınanmadı, oradaki rakamlar farklı çıkabilir.')}{paceOf(a.land).skip ? either(' Because a PhD in Europe is shorter, the time to finish was set accordingly.', ' Avrupa doktorası daha kısa olduğu için bitirme süresi buna göre ayarlandı.') : ''}{either(' It cannot know who will finish the PhD or whose business will hold, only how many do. Those people chose their road themselves, so not all of the difference comes from the road.', ' Doktorayı kimin bitireceğini, kimin işinin tutacağını bilemiyor; yalnız kaç kişinin bitirdiğini biliyor. O insanlar yolu kendileri seçti, yani farkın hepsi yoldan gelmiyor.')}</p>
        </>
      )}
    </article>
  );
}

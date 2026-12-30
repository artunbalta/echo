import { useState } from 'react';
import { Mail, MailOpen } from 'lucide-react';
import { CARD, hidden, holds, LIST, tally, type Note } from './sealed';
import { KINDS } from './rates';
import { either, locale } from './tongue';

const MON = [either('January', 'Ocak'), either('February', 'Şubat'), either('March', 'Mart'), either('April', 'Nisan'), either('May', 'Mayıs'), either('June', 'Haziran'), either('July', 'Temmuz'), either('August', 'Ağustos'), either('September', 'Eylül'), either('October', 'Ekim'), either('November', 'Kasım'), either('December', 'Aralık')], day = (t: number) => { const d = new Date(t); return d.getDate() + ' ' + MON[d.getMonth()]; }, pct = (p: number) => either((p < 0.01 ? 'under 1' : Math.round(p * 100)) + ' in 100', '100’de ' + (p < 0.01 ? '1’den az' : Math.round(p * 100))), hard = (n: Note) => n.sort === 'olay' && !!KINDS.find((k) => k.id === n.of)?.hard;
/** What they would say themselves, without a number having to be thought of. */
const OWN: [string, number][] = [[either('No', 'Olmaz'), 0.05], [either('Hardly', 'Zor'), 0.25], [either('Half and half', 'Yarı yarıya'), 0.5], [either('Likely', 'Olur gibi'), 0.75], [either('Yes', 'Olur'), 0.95]];
const said = (own: number) => OWN.find(([, p]) => p === own)?.[0].toLocaleLowerCase(locale()) ?? '';

/** The season that is over, in one card: what came is pressed, and nothing is taken for "no" before they say that is all of it. */
export function Season({ list, done, rather }: { list: Note[]; done: (yes: string[], shown: string[]) => void; rather: () => void }) {
  const [on, turn] = useState<string[]>([]), [more, show] = useState(false), easy = list.filter((n) => !hard(n)), heavy = list.filter(hard), one = (n: Note) => <button key={n.id} className="subtle" aria-pressed={on.includes(n.id)} onClick={() => turn(on.includes(n.id) ? on.filter((x) => x !== n.id) : [...on, n.id])}>{n.ask}</button>;
  if (!list.length) return null;
  return (
    <article className="season">
      <b>{day(list[0].at)}{either(' to ', ' ile ')}{day(list[0].to)}{either(': which of these happened?', ' arasında hangileri oldu?')}</b>
      <div className="youPick">{easy.map(one)}{heavy.length > 0 && (more ? heavy.map(one) : <button className="nLink" onClick={() => show(true)}>{either('If something hard happened too', 'Zor bir şey de olduysa')}</button>)}</div>
      <div className="youPick"><button className="solid" onClick={() => done(on, (more ? list : easy).map((n) => n.id))}>{on.length ? either('That is all', 'Bu kadar') : either('None of those shown', 'Görünenlerin hiçbiri olmadı')}</button><button className="subtle" onClick={rather}>{either('I would rather not say', 'Söylemek istemiyorum')}</button></div>
    </article>
  );
}
/** What was closed before anybody knew, and what became of it (C181). The chance is not shown until it is opened: one that was seen may help itself come true. */
export function Exam({ all, guess }: { all: Note[]; guess: (id: string, own: number) => void }) {
  const [sound, hear] = useState(''), t = tally(all), waits = all.filter((n) => n.end === undefined), named = waits.filter((n) => !hidden(n)), ends = named.filter((n) => n.sort === 'uc').sort((a, b) => a.to - b.to), kinds = waits.filter((n) => n.sort === 'olay'), dark = waits.length - ends.length - kinds.length, open = all.filter((n) => n.ask && (n.end === 0 || n.end === 1)).sort((a, b) => (b.on ?? 0) - (a.on ?? 0));
  if (!all.length) return null;
  const check = async () => { const ok = await Promise.all(all.filter((n) => n.hash).map(holds)); hear(ok.every(Boolean) ? either(`All ${ok.length} seals are intact.`, `${ok.length} mührün hepsi sağlam.`) : either(`${ok.filter((x) => !x).length} seals do not match.`, `${ok.filter((x) => !x).length} mühür tutmuyor.`)); };
  return (
    <>
      <h3 className="nowHead">{either('Sealed exam', 'Mühürlü sınav')}</h3>
      <p>{either(`${t.sealed} of my guesses are sealed, ${t.n ? `${t.n} settled so far` : 'none settled yet'}.`, `${t.sealed} tahminim mühürlendi, ${t.n ? `${t.n} tanesi belli oldu` : 'daha hiçbiri belli olmadı'}.`)}{t.unknown > 0 && either(` Not known: ${t.unknown}.`, ` ${t.unknown} tanesi bilinmiyor.`)}{t.says === 'liste' && either(` Once ${LIST} are settled I will say how well I did.`, ` ${LIST} tanesi belli olunca ne kadar tuttuğumu söylerim.`)}</p>
      {t.says !== 'liste' && <table className="bands"><thead><tr><th scope="col">{either('What I said', 'Dediğim')}</th><th scope="col">{either('What came', 'Olan')}</th><th scope="col">{either('How many', 'Kaç tane')}</th></tr></thead><tbody>{t.bands.map((b) => <tr key={b.from}><td>{pct(b.said)}</td><td>{pct(b.came)}</td><td>{b.n}</td></tr>)}</tbody></table>}
      {t.says === 'bant' && <p>{either('Too few yet to say whether I know better than somebody who does not know you.', 'Seni tanımayan birinden daha iyi mi bildiğimi söylemek için daha az.')}</p>}
      {t.says !== 'liste' && <p>{either('Average squared error · lower is better', 'Ortalama karesel hata · düşük daha iyi')}<br />Forenod {t.off.toFixed(4)} · {either('Baseline', 'Genel tahmin')} {t.base.toFixed(4)}</p>}
      {t.says === 'sonuc' && <p>{t.better
        ? either('My error was lower on these outcomes and the evidence threshold was met. Future results may differ.', 'Bu sonuçlarda hatam daha düşüktü ve kanıt eşiği aşıldı. Yeni sonuçlarda bu değişebilir.')
        : t.off > t.base + 1e-10 ? either('The baseline was closer on these outcomes.', 'Bu sonuçlarda genel tahmin daha yakındı.')
        : either('There is not enough evidence of an advantage yet.', 'Kişisel tahminin daha iyi olduğunu söylemek için henüz yeterli kanıt yok.')}</p>}
      {t.own && t.own.n >= 10 && <p>{either(`On the ${t.own.n} things you guessed too, ${Math.abs(t.own.off - t.own.ours) < 1e-10 ? 'we tied' : t.own.off < t.own.ours ? 'you were closer' : 'I was closer'}.`, `Senin de tahmin ettiğin ${t.own.n} şeyde ${Math.abs(t.own.off - t.own.ours) < 1e-10 ? 'berabere kaldık' : t.own.off < t.own.ours ? 'sen daha yakındın' : 'ben daha yakındım'}.`)}</p>}
      <ul className="seals">
        {ends.slice(0, 5).map((n) => <li key={n.id}><Mail aria-hidden="true" /><span>{n.ask}</span><small>{either('Sealed · ', 'Mühürlü · ')}{day(n.to)}{n.own !== undefined && either(' · you say: ', ' · sence ') + said(n.own)}</small>{n.own === undefined && <details><summary>{either('What do you think?', 'Sence?')}</summary><div className="youPick">{OWN.map(([name, p]) => <button key={name} className="subtle" onClick={() => guess(n.id, p)}>{name}</button>)}</div></details>}</li>)}
        {kinds.length > 0 && <li><Mail aria-hidden="true" /><span>{either(`${kinds.length} things you never told of: like a new job, somebody new, an expense`, `Anlatmadığın ${kinds.length} şey: yeni bir iş, yeni biri, bir masraf gibi`)}</span><small>{either('Sealed · ', 'Mühürlü · ')}{day(kinds[0].to)}</small></li>}
        {dark > 0 && <li><Mail aria-hidden="true" /><span>{either(`${dark} more ${dark === 1 ? 'envelope' : 'envelopes'}`, `${dark} zarf daha`)}</span><small>{either('You will see what they are when they open', 'Ne olduklarını açılınca görürsün')}</small></li>}
        {open.slice(0, 4).map((n) => <li key={n.id} className="opened"><MailOpen aria-hidden="true" /><span>{n.ask}</span><small>{n.id.startsWith(CARD) ? (n.end ? either('It happened', 'Oldu') : either('It did not happen', 'Olmadı')) : n.end ? n.yes : n.no} · {either('I had said ' + pct(n.id.startsWith(CARD) || n.end ? n.p : 1 - n.p) + ', somebody who does not know you ' + Math.round(100 * (n.id.startsWith(CARD) || n.end ? n.base : 1 - n.base)), pct(n.id.startsWith(CARD) || n.end ? n.p : 1 - n.p) + ' demiştim, seni tanımayan ' + Math.round(100 * (n.id.startsWith(CARD) || n.end ? n.base : 1 - n.base)))}</small></li>)}
      </ul>
      {all.some((n) => n.hash) && <button className="nLink" onClick={() => void check()}>{either('Check the seals', 'Mühürleri denetle')}</button>}{sound && <p role="status">{sound}</p>}
    </>
  );
}

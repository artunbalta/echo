import { useState } from 'react';
import { Mail, MailOpen } from 'lucide-react';
import { CARD, hidden, holds, LIST, tally, type Note } from './sealed';
import { KINDS } from './rates';

const MON = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], day = (t: number) => { const d = new Date(t); return d.getDate() + ' ' + MON[d.getMonth()]; }, pct = (p: number) => '100’de ' + (p < 0.01 ? '1’den az' : Math.round(p * 100)), hard = (n: Note) => n.sort === 'olay' && !!KINDS.find((k) => k.id === n.of)?.hard;
/** What they would say themselves, without a number having to be thought of. */
const OWN: [string, number][] = [['Olmaz', 0.05], ['Zor', 0.25], ['Yarı yarıya', 0.5], ['Olur gibi', 0.75], ['Olur', 0.95]];
const said = (own: number) => OWN.find(([, p]) => p === own)?.[0].toLocaleLowerCase('tr') ?? '';

/** The season that is over, in one card: what came is pressed, and nothing is taken for "no" before they say that is all of it. */
export function Season({ list, done, rather }: { list: Note[]; done: (yes: string[]) => void; rather: () => void }) {
  const [on, turn] = useState<string[]>([]), [more, show] = useState(false), easy = list.filter((n) => !hard(n)), heavy = list.filter(hard), one = (n: Note) => <button key={n.id} className="subtle" aria-pressed={on.includes(n.id)} onClick={() => turn(on.includes(n.id) ? on.filter((x) => x !== n.id) : [...on, n.id])}>{n.ask}</button>;
  if (!list.length) return null;
  return (
    <article className="season">
      <b>{day(list[0].at)} ile {day(list[0].to)} arasında hangileri oldu?</b>
      <div className="youPick">{easy.map(one)}{heavy.length > 0 && (more ? heavy.map(one) : <button className="nLink" onClick={() => show(true)}>Zor bir şey de olduysa</button>)}</div>
      <div className="youPick"><button className="solid" onClick={() => done(on)}>{on.length ? 'Bu kadar' : 'Hiçbiri olmadı'}</button><button className="subtle" onClick={rather}>Söylemek istemiyorum</button></div>
    </article>
  );
}
/** What was closed before anybody knew, and what became of it (C181). The chance is not shown until it is opened: one that was seen may help itself come true. */
export function Exam({ all, guess }: { all: Note[]; guess: (id: string, own: number) => void }) {
  const [sound, hear] = useState(''), t = tally(all), waits = all.filter((n) => n.end === undefined), named = waits.filter((n) => !hidden(n)), ends = named.filter((n) => n.sort === 'uc').sort((a, b) => a.to - b.to), kinds = waits.filter((n) => n.sort === 'olay'), dark = waits.length - ends.length - kinds.length, open = all.filter((n) => n.ask && (n.end === 0 || n.end === 1)).sort((a, b) => (b.on ?? 0) - (a.on ?? 0));
  if (!all.length) return null;
  const check = async () => { const ok = await Promise.all(all.filter((n) => n.hash).map(holds)); hear(ok.every(Boolean) ? `${ok.length} mührün hepsi sağlam.` : `${ok.filter((x) => !x).length} mühür tutmuyor.`); };
  return (
    <>
      <h3 className="nowHead">Mühürlü sınav</h3>
      <p>{t.sealed} tahminim mühürlendi, {t.n ? `${t.n} tanesi belli oldu` : 'daha hiçbiri belli olmadı'}.{t.unknown > 0 && ` ${t.unknown} tanesi bilinmiyor.`}{t.says === 'liste' && ` ${LIST} tanesi belli olunca ne kadar tuttuğumu söylerim.`}</p>
      {t.says !== 'liste' && <table className="bands"><thead><tr><th scope="col">Dediğim</th><th scope="col">Olan</th><th scope="col">Kaç tane</th></tr></thead><tbody>{t.bands.map((b) => <tr key={b.from}><td>{pct(b.said)}</td><td>{pct(b.came)}</td><td>{b.n}</td></tr>)}</tbody></table>}
      {t.says === 'bant' && <p>Seni tanımayan birinden daha iyi mi bildiğimi söylemek için daha az.</p>}
      {t.says === 'sonuc' && <p>{t.better ? 'Seni tanımayan birinden daha iyi biliyorum.' : 'Seni tanımayan birinden daha iyi bilemiyorum.'}</p>}
      {t.own && t.own.n >= 10 && <p>Senin de tahmin ettiğin {t.own.n} şeyde {t.own.off < t.own.ours ? 'sen daha yakındın' : 'ben daha yakındım'}.</p>}
      <ul className="seals">
        {ends.slice(0, 5).map((n) => <li key={n.id}><Mail aria-hidden="true" /><span>{n.ask}</span><small>Mühürlü · {day(n.to)}{n.own !== undefined && ' · sence ' + said(n.own)}</small>{n.own === undefined && <details><summary>Sence?</summary><div className="youPick">{OWN.map(([name, p]) => <button key={name} className="subtle" onClick={() => guess(n.id, p)}>{name}</button>)}</div></details>}</li>)}
        {kinds.length > 0 && <li><Mail aria-hidden="true" /><span>Anlatmadığın {kinds.length} şey: yeni bir iş, yeni biri, bir masraf gibi</span><small>Mühürlü · {day(kinds[0].to)}</small></li>}
        {dark > 0 && <li><Mail aria-hidden="true" /><span>{dark} zarf daha</span><small>Ne olduklarını açılınca görürsün</small></li>}
        {open.slice(0, 4).map((n) => <li key={n.id} className="opened"><MailOpen aria-hidden="true" /><span>{n.ask}</span><small>{n.id.startsWith(CARD) ? (n.end ? 'Oldu' : 'Olmadı') : n.end ? n.yes : n.no} · {n.id.startsWith(CARD) || n.end ? pct(n.p) : pct(1 - n.p)} demiştim, seni tanımayan {Math.round(100 * (n.id.startsWith(CARD) || n.end ? n.base : 1 - n.base))}</small></li>)}
      </ul>
      {all.some((n) => n.hash) && <button className="nLink" onClick={() => void check()}>Mühürleri denetle</button>}{sound && <p role="status">{sound}</p>}
    </>
  );
}

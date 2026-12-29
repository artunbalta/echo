import { X } from 'lucide-react';
import { caughtLine, headline, rows, summary, type Cover, type Notice, type Stand } from './official';
import { doubt } from './outside';
import { either, locale } from './tongue';

const DAY = 864e5, MON = [either('January', 'Ocak'), either('February', 'Şubat'), either('March', 'Mart'), either('April', 'Nisan'), either('May', 'Mayıs'), either('June', 'Haziran'), either('July', 'Temmuz'), either('August', 'Ağustos'), either('September', 'Eylül'), either('October', 'Ekim'), either('November', 'Kasım'), either('December', 'Aralık')], cut = (s: string) => (s.length > 150 ? s.slice(0, 148).replace(/\s\S*$/, '') + '…' : s);
const since = (t: number, now: number) => { const d = Math.floor(now / DAY) - Math.floor(t / DAY); return d <= 0 ? either('today', 'bugün') : d === 1 ? either('yesterday', 'dün') : d < 14 ? either(d + ' days ago', d + ' gün önce') : d < 60 ? either(Math.round(d / 7) + ' weeks ago', Math.round(d / 7) + ' hafta önce') : either(Math.round(d / 30.4) + ' months ago', Math.round(d / 30.4) + ' ay önce'); };
/** What an official page says now that touches them, with its own words beside it (C160). */
export function Rule({ n, now, open, deaf }: { n: Notice; now: number; open: (page: string) => void; deaf: (ids: string[]) => void }) {
  const [first, ...rest] = n.lines, table = rows(first, now), paper = first.fact.startsWith('duyuru.');
  return (
    <article className="thought hang">
      <header><h3>{n.title}</h3><button title={either('Remove this', "Bunu kaldır")} aria-label={either('Remove the news ' + n.title, n.title + ' haberini kaldır')} onClick={() => deaf(n.lines.map((h) => 'resmi.' + h.id))}><X /></button></header>
      <button className="heard" onClick={() => open(n.quote.page)} title={either('Open the page', "Yazıyı aç")}>“{cut(n.quote.quote.replace(/[.]$/, ''))}”, {since(n.quote.at, now)}</button>
      <strong>{headline(first, now)}</strong>
      {table.length > 0 && <dl>{table.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      {rest.map((h) => <p key={h.id}>{headline(h, now)}</p>)}
      {n.unsure && <p>{either('Those who finish a doctorate are given 3 years, that does not change.', 'Doktora bitirene 3 yıl veriliyor, o değişmiyor.')}</p>}
      {n.needs && <p>{either('To apply, your school must have reported that you finished. How that stands for you I do not know.', 'Başvurmak için okulunun, bitirdiğini bildirmiş olması gerekiyor. Sende durum ne, bilmiyorum.')}</p>}
      {first.odd && <p>{either('The top of the same page says ', 'Aynı sayfanın başında ')}{+first.odd.slice(8)} {MON[+first.odd.slice(5, 7) - 1]}{either('. I took the earlier one.', ' yazıyor. Erken olanı aldım.')}</p>}
      {paper && first.kind === 'duyuru' && <p>{either('I did not read what is inside.', 'İçinde ne yazdığını okumadım.')}</p>}
      {!paper && <p lang={n.lang}>“{cut(first.evidence[0].quote)}”</p>}
      <p><a href={n.url} target="_blank" rel="noreferrer noopener">{either('Open the page of ' + n.house, n.house + ' sayfasını aç')}</a> {doubt(n, now)}</p>
    </article>
  );
}
const IS: Record<Stand, string> = { bakildi: 'okudum', ulasilamadi: either('could not be reached', 'ulaşamadım'), okunamadi: either('could not find a line', 'bir satırı bulamadım'), izin: either('am not allowed', 'iznim yok'), daha: either('have not looked yet', 'daha bakmadım') }, DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }, day = (t: number | string) => new Date(t).toLocaleDateString(locale(), DATE);
/** Where we look and where we do not. A page out of reach is not a page without news. */
export function Where({ c, told, now }: { c: Cover; told: boolean; now: number }) {
  const got = caughtLine(c.caught);
  return (
    <>
      {c.rows.length ? (
        <details className="nowWhere">
          <summary>{summary(c, told)}</summary>
          <ul>
            {c.rows.map((r) => (
              <li key={r.id}>
                <a href={r.url} target="_blank" rel="noreferrer noopener">{[...new Set([r.name, r.publisher])].join(', ')}</a>
                <span>{IS[r.stand]}{r.seen ? (r.stand === 'bakildi' ? ', ' : either(', last read ', ', son okuduğum ')) + since(r.seen, now) : ''}</span>
                {r.stand === 'izin' && r.why && <small>{r.why}</small>}
                {r.upTo && <small>{either('I have read every day up to ' + day(r.upTo + 'T12:00:00Z') + '.', day(r.upTo + 'T12:00:00Z') + ' dahil her günü okudum.')}</small>}
                {r.gap && <small>{r.gap.to ? either(`I could not look between ${day(r.gap.from)} and ${day(r.gap.to)}.`, `${day(r.gap.from)} ile ${day(r.gap.to)} arasında bakamadım.`) : either(`I have not been able to look since ${day(r.gap.from)}.`, `${day(r.gap.from)} gününden beri bakamıyorum.`)}</small>}
              </li>
            ))}
          </ul>
          {got && <p>{got}</p>}
        </details>
      ) : (
        <p className="nowNote">{summary(c, told)}</p>
      )}
      {c.credit.length > 0 && <p className="nowNote">{c.credit.map((x, i) => <span key={x.text}>{i ? ' ' : ''}<a href={x.url} target="_blank" rel="noreferrer noopener">{x.text}</a></span>)}</p>}
    </>
  );
}

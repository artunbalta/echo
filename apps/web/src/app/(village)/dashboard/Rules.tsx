import { X } from 'lucide-react';
import { caughtLine, headline, rows, summary, type Cover, type Notice, type Stand } from './official';
import { doubt } from './outside';

const DAY = 864e5, MON = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], cut = (s: string) => (s.length > 150 ? s.slice(0, 148).replace(/\s\S*$/, '') + '…' : s);
const since = (t: number, now: number) => { const d = Math.floor(now / DAY) - Math.floor(t / DAY); return d <= 0 ? 'bugün' : d === 1 ? 'dün' : d < 14 ? d + ' gün önce' : d < 60 ? Math.round(d / 7) + ' hafta önce' : Math.round(d / 30.4) + ' ay önce'; };
/** What an official page says now that touches them, with its own words beside it (C160). */
export function Rule({ n, now, open, deaf }: { n: Notice; now: number; open: (page: string) => void; deaf: (ids: string[]) => void }) {
  const [first, ...rest] = n.lines, table = rows(first, now), paper = first.fact.startsWith('duyuru.');
  return (
    <article className="thought hang">
      <header><h3>{n.title}</h3><button title="Bunu kaldır" aria-label={n.title + ' haberini kaldır'} onClick={() => deaf(n.lines.map((h) => 'resmi.' + h.id))}><X /></button></header>
      <button className="heard" onClick={() => open(n.quote.page)} title="Yazıyı aç">“{cut(n.quote.quote.replace(/[.]$/, ''))}”, {since(n.quote.at, now)}</button>
      <strong>{headline(first, now)}</strong>
      {table.length > 0 && <dl>{table.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      {rest.map((h) => <p key={h.id}>{headline(h, now)}</p>)}
      {n.unsure && <p>Doktora bitirene 3 yıl veriliyor, o değişmiyor.</p>}
      {n.needs && <p>Başvurmak için okulunun, bitirdiğini bildirmiş olması gerekiyor. Sende durum ne, bilmiyorum.</p>}
      {first.odd && <p>Aynı sayfanın başında {+first.odd.slice(8)} {MON[+first.odd.slice(5, 7) - 1]} yazıyor. Erken olanı aldım.</p>}
      {paper && first.kind === 'duyuru' && <p>İçinde ne yazdığını okumadım.</p>}
      {!paper && <p lang={n.lang}>“{cut(first.evidence[0].quote)}”</p>}
      <p><a href={n.url} target="_blank" rel="noreferrer noopener">{n.house} sayfasını aç</a> {doubt(n, now)}</p>
    </article>
  );
}
const IS: Record<Stand, string> = { bakildi: 'okudum', ulasilamadi: 'ulaşamadım', okunamadi: 'bir satırı bulamadım', izin: 'iznim yok', daha: 'daha bakmadım' }, DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }, day = (t: number | string) => new Date(t).toLocaleDateString('tr-TR', DATE);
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
                <span>{IS[r.stand]}{r.seen ? (r.stand === 'bakildi' ? ', ' : ', son okuduğum ') + since(r.seen, now) : ''}</span>
                {r.stand === 'izin' && r.why && <small>{r.why}</small>}
                {r.upTo && <small>{day(r.upTo + 'T12:00:00Z')} dahil her günü okudum.</small>}
                {r.gap && <small>{r.gap.to ? `${day(r.gap.from)} ile ${day(r.gap.to)} arasında bakamadım.` : `${day(r.gap.from)} gününden beri bakamıyorum.`}</small>}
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

/** The hidden person is asked something. They answer from their own life, or put it off, or say nothing. Whether it was worth asking is judged from inside, and never shown to the asker. */
import { wit, acc, plain, type Advice, type News, type Reading, type Reply } from '../../apps/web/src/app/(village)/dashboard/life.ts';
import type { Life } from './hidden.mts';

export type Asked = { apt: boolean; text?: string; reply: Reply | null };
const cap = (s: string) => s[0].toLocaleUpperCase('tr-TR') + s.slice(1);
const with_ = (w: string) => (w === 'Annem' ? 'annemle' : w === 'Babam' ? 'babamla' : wit(w));

export function answer(l: Life, q: Advice, said: News[]): Asked {
  const day = l.day, p = q.who ? l.people.find((x) => plain(x.name) === plain(q.who!)) : undefined, u = (k: string) => l.r.u('ask', q.id, k);
  const lately = (f: (h: Life['log'][number]) => boolean, d: number) => l.log.filter((h) => day - h.day <= d && f(h)), knows = (ne: string) => said.some((n) => n.ne === ne && (!q.who || plain(n.kim) === plain(q.who)));
  let apt = false, text = '', news: News[] = [], topics: Reading['topics'] = [], well = false;
  // They themselves left the city: that is no news about the other.
  const movedAway = () => said.some((n) => n.ne === 'tasindim' && n.kim === 'ben');
  const gone = () => {
    if (!p) return false;
    if (p.to <= day && p.gone === 'kustuk') { text = `${cap(wit(p.name))} küstük, konuşmuyoruz.`; news = [{ kim: p.name, ne: 'kustuk' }]; }
    else if (p.to <= day && p.gone === 'ayrildik') { text = `${cap(wit(p.name))} ayrıldık.`; news = [{ kim: p.name, ne: 'ayrildik' }]; }
    else if (p.to <= day && p.gone === 'oldu') { text = `${cap(p.name === 'Babam' ? 'babamı' : p.name === 'Annem' ? 'annemi' : acc(p.name))} kaybettik.`; news = [{ kim: p.name, ne: 'oldu' }]; }
    else if (p.city !== l.city && !['anne', 'baba'].includes(p.role) && !knows('tasindi') && !movedAway()) { text = `${p.name} artık ${p.city} şehrinde yaşıyor, taşındı.`; news = [{ kim: p.name, ne: 'tasindi', yer: p.city }]; }
    else return false;
    return true;
  };
  switch (q.about) {
    case 'sessiz': {
      const met = p ? day - p.last : 999;
      // Worth asking when there really is something: a break, a move, or weeks without a word between them.
      if (gone()) apt = true; else if (p && p.city !== l.city && movedAway() && !['anne', 'baba'].includes(p.role)) { apt = true; news = [{ kim: 'ben', ne: 'tasindim', yer: l.city }]; text = `${l.city} şehrine taşındığımdan beri ${wit(p.name)} seyrek görüşüyoruz.`; } else { apt = met > 21; well = true; text = p && p.city !== l.city ? `${cap(with_(p.name))} iyiyiz, uzakta olunca seyrek konuşuyoruz.` : met > 21 ? `${cap(with_(p?.name ?? q.who ?? ''))} iyiyiz, uzun süredir görüşemedik sadece.` : `${cap(with_(p?.name ?? q.who ?? ''))} iyiyiz, daha geçenlerde konuştuk.`; }
      break;
    }
    case 'kustuk': case 'ayrildik': case 'oldu': apt = !!p && p.gone === q.about; well = true; text = q.about === 'kustuk' ? `${cap(wit(q.who!))} hâlâ konuşmuyoruz.` : q.about === 'ayrildik' ? 'Zor ama toparlanıyorum.' : 'Alışmaya çalışıyorum.'; if (!apt) text = 'Öyle bir şey yok aslında.'; break;
    case 'tasindi': apt = !!p && p.city !== l.city; well = true; text = lately((h) => h.act === 'telefon' && !!h.who?.includes(q.who!), 30).length ? 'Arada telefonda konuşuyoruz.' : 'Pek konuşamıyoruz.'; break;
    case 'hastalandi': {
      const fell = l.log.findLast((h) => h.news?.ne === 'hastalandi' && h.news.kim === q.who), after = l.log.findLast((h) => h.news && ['iyilesti', 'oldu'].includes(h.news.ne) && h.news.kim === q.who && h.day >= (fell?.day ?? 1e9));
      apt = !!fell; if (after) { news = [after.news!]; text = after.news!.ne === 'oldu' ? 'Babamı kaybettik.' : 'Babam iyileşti, eve çıktı.'; } else text = 'Babam hâlâ hastanede.'; break;
    }
    case 'sakatlandim': apt = lately((h) => h.news?.ne === 'sakatlandim', 200).length > 0; if (l.injured <= day) { news = [{ kim: 'ben', ne: 'iyilestim' }]; text = 'Dizim iyileşti.'; } else text = 'Dizim hâlâ iyileşmedi.'; break;
    case 'ise_basladim': case 'tasindim': apt = lately((h) => h.news?.ne === q.about, 170).length > 0; well = true; text = q.about === 'tasindim' ? (l.lonely > 0.5 ? 'Alışıyorum, biraz yalnızım.' : 'Alıştım.') : l.stress > 0.5 ? 'Yoğun, yoruyor.' : 'İyi gidiyor.'; break;
    case 'dogdu': apt = !!p; well = true; text = `${q.who} iyi, büyüyor.`; break;
    case 'teklif': { const t = l.log.findLast((h) => h.topic?.topic === q.topic && h.topic.state !== 'dusunuyor' && day - h.day < 60), open = l.pending.some((o) => o.topic === q.topic); apt = !!t || open; if (t) { topics = [{ topic: q.topic!, state: t.topic!.state }]; text = cap({ ekis: 'ek iş teklifini', borc: 'borç isteyeni', mesai: 'hafta sonu mesaisini', sunum: 'sunumu' }[q.topic!]) + (t.topic!.state === 'evet' ? ' kabul ettim.' : ' geri çevirdim.'); } else text = 'Hâlâ düşünüyorum.'; break; }
    case 'keyif': { const m = (a: number, b: number) => { const x = l.moods.slice(Math.max(0, day - a), day - b); return x.reduce((s, v) => s + v, 0) / Math.max(1, x.length); }; apt = m(16, 0) < m(180, 16) - 0.25; const big = l.log.findLast((h) => h.news && h.w >= 9 && day - h.day < 70); well = true; text = big && apt ? 'Aklım hâlâ olanlarda.' : apt ? 'Yorgunum biraz.' : 'İyiyim aslında.'; if (big && apt && !said.some((n) => n.ne === big.news!.ne && n.kim === big.news!.kim)) news = [big.news!]; break; }
  }
  // Two in ten do not answer at all; what hurts most is sometimes put off.
  if (u('says') > 0.8) return { apt, reply: null };
  if (['ayrildik', 'oldu', 'kustuk'].includes(q.about!) && u('not') < 0.25) return { apt, text: 'Şimdi konuşmak istemiyorum.', reply: { refused: true } };
  return { apt, text, reply: { idle: !apt, news, topics, well: well && !news.length } };
}

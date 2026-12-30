import { useState, type FormEvent } from 'react';
import { ChevronRight, Trash2 } from 'lucide-react';
import { standing, timed } from './agenda';
import { kinds, piece, type Item, type Kind, type Profile } from './memory';
import { either } from './tongue';
import { worded } from './words';

/** What is said where there is nothing yet: what to tell, and not what to fill in. */
const NONE: Partial<Record<Kind, string>> = {
  events: either('Just say “I have the dentist at three tomorrow”. I write it here.', '“Yarın üçte dişçim var” demen yeter. Buraya ben yazarım.'),
  meetings: either('Tell me whom you met or will meet. I write it here.', 'Kiminle görüştüğünü ya da görüşeceğini anlat. Buraya ben yazarım.'),
  goals: either('Tell me what you want to reach. I write it here.', 'Neye ulaşmak istediğini anlat. Buraya ben yazarım.'),
  decisions: either('Tell me when you make a decision. I write it here.', 'Bir karar verdiğinde söyle. Buraya ben yazarım.'),
  ideas: either('Tell me what comes to mind. I write it here.', 'Aklına geleni söyle. Buraya ben yazarım.'),
  projects: either('Tell me about something you are working on: your thesis, your app, your book. I write it here.', 'Üzerinde çalıştığın bir işi anlat: tezin, uygulaman, kitabın. Buraya ben yazarım.'),
};
export const FILLED = Object.keys(NONE) as Kind[];
const at = (n: Item) => Date.parse(n.at) || 0, last = (n: Item) => n.over ?? at(n);
function Line({ n, now, open }: { n: Item; now: number; open: (n: Item) => void }) {
  const dated = n.kind === 'events' || n.kind === 'meetings', times = n.from?.length ?? 1;
  return (
    <button className={'agendaRow' + (n.state === 'olmadi' ? ' off' : '')} onClick={() => open(n)}>
      {dated && <time>{timed(n, now) || either('No day known', 'Günü belli değil')}</time>}
      <span>
        <strong>{worded(n.title)}</strong>
        <small>{n.result ? (n.state === 'olmadi' ? either('Did not happen. ', 'Olmadı. ') : '') + '“' + n.result + '”' : [n.who?.join(', '), n.loose && !dated ? n.loose : '', !dated && times > 1 ? either('told ' + times + ' times', times + ' kez anlattın') : ''].filter(Boolean).join(' · ') || (n.filled ? '“' + piece(n.text, n.title) + '”' : n.text)}</small>
      </span>
      <ChevronRight />
    </button>
  );
}
/** The calendar, the meetings, the goals, the decisions and the ideas: written by the desk, only read here. */
export function Agenda({ kind, p, now, open, connect, phone }: { kind: Kind; p: Profile; now: number; open: (n: Item) => void; connect: () => void; /** To where these days are put into the calendar of their phone (C190). */ phone?: () => void }) {
  const [n, more] = useState(12), dated = kind === 'events' || kind === 'meetings', { mine, loose, ...rows } = standing(p, kind, now);
  const next = dated ? rows.next : rows.next.sort((a, b) => last(b) - last(a)), past = mine.filter((x) => !next.includes(x) && !loose.includes(x)).sort((a, b) => at(b) - at(a));
  return (
    <div className="sheet agenda">
      <h1>
        {kinds[kind]} <small>{(kind === 'meetings' ? mine.length : next.length + loose.length) || ''}</small>
      </h1>
      {!mine.length && <p>{NONE[kind]}</p>}
      {next.map((x) => <Line key={x.id} n={x} now={now} open={open} />)}
      {loose.map((x) => <Line key={x.id} n={x} now={now} open={open} />)}
      {past.length > 0 && <h2>{dated ? either('Past', 'Geçenler') : either('Settled', 'Sonuçlananlar')}</h2>}
      {past.slice(0, n).map((x) => <Line key={x.id} n={x} now={now} open={open} />)}
      {past.length > n && <button className="subtle" onClick={() => more(n + 40)}>{either(past.length - n + ' more', past.length - n + ' kayıt daha')}</button>}
      {dated && !p.items.some((x) => x.external && (x.src === 'Takvim' || x.src === 'Granola')) && <button className="subtle" onClick={connect}>{kind === 'events' ? either('Connect your calendar', 'Takvimini bağla') : either('Connect Granola', 'Granola’yı bağla')}</button>}
      {kind === 'events' && phone && <button className="subtle beside" onClick={phone}>{either('See these on your phone', 'Bunları telefonunda gör')}</button>}
    </div>
  );
}
/** Not a form to fill in: a word or a day put right where the desk got it wrong. */
export function Fix({ base, save, remove, cancel }: { base: Item; save: (to: { title: string; text?: string; at?: number }) => void; remove: () => void; cancel: () => void }) {
  const day = new Date(base.at || Date.now()), words = base.kind === 'journal' || base.kind === 'notes', dated = ['events', 'meetings'].includes(base.kind), was = new Date(+day - day.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget), title = String(f.get('title') ?? '').trim(), text = f.get('text'), when = String(f.get('at') ?? ''); if (!title) return;
    save({ title, ...(text !== null ? { text: String(text).trim() } : {}), ...(when && when !== was ? { at: +new Date(when) } : {}) });
  }
  return (
    <form className="itemEdit" onSubmit={submit}>
      <h2>{either('Correct', 'Düzelt')}</h2>
      <label>{words ? either('Title', 'Başlık') : either('What is right', 'Doğrusu')}<input autoFocus={!words} required maxLength={120} name="title" defaultValue={base.title} /></label>
      {dated && <label>{either('Day', 'Günü')}<input type="datetime-local" name="at" defaultValue={was} /></label>}
      {words && <label>{either('What you wrote', 'Yazdıkların')}<textarea autoFocus rows={8} name="text" defaultValue={base.text} maxLength={16000} /></label>}
      <div className="flexLine">
        <button type="button" className="subtle" onClick={remove}><Trash2 />{either(' Delete', ' Sil')}</button>
        <button type="button" className="subtle end" onClick={cancel}>{either('Cancel', 'Vazgeç')}</button>
        <button className="solid">{either('Save', 'Kaydet')}</button>
      </div>
    </form>
  );
}

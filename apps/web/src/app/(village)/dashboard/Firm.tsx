import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ChevronRight, Link2, Lock, LogOut, PenLine, RefreshCw, Trash2, X } from 'lucide-react';
import { above, doing, feed, inLine, place, unitName, unitsIn, type Company, type Mate, type Unit, type Word } from '@/lib/desk/people';
import { Busy, Deals } from './FirmDeals';
import { firmMap } from './mates';
import { Graph } from './Graph';
import { me as centre } from './memory';
import { named } from './dealsays';
import { Say } from './Say';
import { said as wrong } from './Settings';
import type { Invite, Order } from './useFirm';
import { either, locale } from './tongue';

const ago = (at: number, now: number) => { const m = Math.max(0, Math.round((now - at) / 6e4)); return m < 2 ? either('now', 'şimdi') : m < 60 ? m + either(' min ago', ' dk önce') : m < 1440 ? Math.round(m / 60) + either(' h ago', ' saat önce') : m < 2880 ? either('yesterday', 'dün') : m < 10080 ? Math.floor(m / 1440) + either(' days ago', ' gün önce') : new Date(at).toLocaleDateString(locale(), { day: 'numeric', month: 'long' }); };
/** "Ürün › Tasarım", for a list that is not a tree. */
const path = (units: Unit[], id: string) => above(units, id).reverse().map((u) => unitName({ units }, u)).join(' › ');
/** What somebody told, by whom, and to whom it was. */
export function Words({ words, c, now, own, back }: { words: Word[]; c: Company; now: number; own?: string; back?: (id: string) => void }) {
  return (
    <>
      {words.map((w) => (
        <article className="firmWord" key={w.by.id + w.told.id + w.line}>
          <small><b>{w.by.name}</b> · {ago(w.told.at, now)}{w.told.unit && ' · ' + either('in ' + unitName(c, w.told.unit), unitName(c, w.told.unit) + ' içinde')}</small>
          <p>{w.line}</p>
          {back && w.by.id === own && <button title={either('Undo', "Geri al")} aria-label={either('Undo', "Geri al")} onClick={() => back(w.told.id)}><X /></button>}
        </article>
      ))}
    </>
  );
}
function Place({ units, unit, role, done, label, busy, children, joining }: { /** They are saying it of themselves, for the first time. */ joining?: boolean;  units: Unit[]; unit: string | null; role: string; done: (unit: string | null, role: string) => void; label: string; busy: boolean; children?: ReactNode }) {
  return (
    <form className="youFix" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); done(String(f.get('unit')) || null, String(f.get('role'))); }}>
      {units.length > 0 && <label>{joining ? either('Which unit are you in', 'Hangi birimdesin') : either('Unit', 'Birim')}<select name="unit" defaultValue={unit ?? ''}><option value="">{joining ? either('None', 'Hiçbiri') : either('No unit', 'Birimi yok')}</option>{units.map((u) => <option key={u.id} value={u.id}>{path(units, u.id)}</option>)}</select></label>}
      <label>{joining ? either('What do you do', 'Ne yapıyorsun') : either('What they do', 'Ne yapıyor')}<input name="role" maxLength={60} defaultValue={role} placeholder={either('budget, clients, design…', "bütçe, müşteriler, tasarım…")} /></label>
      <div><button className="solid" disabled={busy}>{label}</button>{children}</div>
    </form>
  );
}
/** Being called to a company, or founding one. */
function Door({ invite, name, order, decline, already }: { invite: Invite | null; name: string; order: Order; decline: () => void; already: boolean }) {
  const [busy, work] = useState(false), [note, say] = useState(''), [units, set] = useState('');
  const go = async (body: object) => { work(true); const w = await order(body); work(false); if (w) say(wrong(w)); };
  if (invite)
    return (
      <div className="sheet firmDoor">
        <h1>{invite.name}{either(' is inviting you', ' seni çağırıyor')}</h1>
        <p>{either('Your personal desk stays yours alone. The company sees only your name, your unit and what you say there on purpose.', 'Kişisel masan yalnız senin kalır. Şirket senden yalnız adını, birimini ve oraya bilerek söylediklerini görür.')}{already && either(' You will leave your current company, and what you told it will be deleted.', ' Şu anki şirketinden ayrılırsın, oraya söylediklerin silinir.')}</p>
        <Place joining units={invite.units} unit={null} role="" busy={busy} label={either('Join', "Katıl")} done={(unit, role) => void go({ op: 'katil', code: invite.code, unit, role })}><button type="button" onClick={decline}>{either('Cancel', 'Vazgeç')}</button></Place>
        {note && <small role="status">{note}</small>}
      </div>
    );
  return (
    <div className="sheet firmDoor">
      <h1>{either('Set up your company', 'Şirketini kur')}</h1>
      <p>{either('Your company gets one memory of its own. Everybody keeps their own desk and tells the unit what is about work with one press. Everybody knows who is doing what.', 'Şirketin tek bir hafızası olur. Herkes kendi masasını tutar, işle ilgili olanı bir basışla biriminize söyler. Kim ne yapıyor, herkes bilir.')}</p>
      <form onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); void go({ op: 'kur', name: String(new FormData(e.currentTarget).get('name')), units }); }}>
        <label>{either('Name', 'Adı')}<input name="name" maxLength={60} required autoComplete="organization" /></label>
        <label>{either('Units', 'Birimleri')}<span className="firmSay"><input value={units} maxLength={2000} onChange={(e) => set(e.target.value)} placeholder={either('Finance, Sales; Product: mobile, design', "Finans, Satış; Ürün: mobil, tasarım")} /><Say done={set} /></span></label>
        {units.trim() && <p className="firmHeard">{unitsIn(units).map((u) => (u.in ? u.in + ' › ' : '') + u.name).join(', ')}</p>}
        <button className="solid" disabled={busy}>{name === 'Ben' ? either('Set up', 'Kur') : name.split(' ')[0] + ', kur'}</button> {note && <small role="status">{note}</small>}
      </form>
    </div>
  );
}
/** The company's memory: who is where, what they do, and what was told to it. Of anybody's own desk there is nothing here. */
export function Firm({ c, own, now, sample, invite, decline, order, name, words, ask, look, deliver, busy: taken, hush, again }: {
  c: Company | null; /** What is being listened to a second time. */ again: string; /** Who of them is looking. */ own: string; now: number; sample: boolean; invite: Invite | null; decline: () => void; order: Order; name: string;
  /** What of their last day the company may want to hear: it stands ready, and is told by their own press. */ words: { text: string; used: () => void } | null; ask: () => void; look: () => void; /** One delivery, lived in the village. */ deliver: (id: string) => void; /** Hours of their calendar a delivery does not know of, as they would be said. */ busy: { id: string; text: string }[]; hush: (id: string) => void;
}) {
  const [at, go] = useState(''), [side, flip] = useState<'kim' | 'ne'>('kim'), [text, write] = useState(''), [note, say] = useState(''), [busy, work] = useState(false), [sure, ask_] = useState(''), [fixing, fix] = useState(false), [more, few] = useState(20), [asked, wonder] = useState(''), box = useRef<HTMLTextAreaElement>(null);
  useEffect(look, []);
  useEffect(() => { if (words?.text) { write(words.text); flip('ne'); } }, [words?.text]);
  const map = useMemo(() => c && firmMap(c), [c]);
  if (!c || !map || invite) return <Door invite={invite} name={name} order={order} decline={decline} already={!!c} />;
  const mine = c.people.find((m) => m.id === own), lead = !sample && own === c.owner, unit = at.startsWith('b.') ? c.units.find((u) => 'b.' + u.id === at) : undefined, who = c.people.find((m) => m.id === at);
  const go_ = (id: string) => { go(id === at ? '' : id); fix(false); ask_(''); few(20); if (id !== at) flip('ne'); };
  const run = async (body: object, done = '') => { if (busy) return false; work(true); const w = await order(body); work(false); say(w ? wrong(w) : done); if (done && !w) setTimeout(() => say((n) => (n === done ? '' : n)), 4000); return !w; };
  const tell = async (all: boolean) => { if (!text.trim()) return box.current?.focus(); if (await run({ op: 'anlat', text, all }, all || !mine?.unit ? either('Everybody heard.', 'Herkes duydu.') : unitName(c, mine.unit) + either(' heard.', ' duydu.'))) { write(''); wonder(''); words?.used(); } };
  /** Whoever hears what is told to their own unit: the units inside of it and around it. */
  const near = mine?.unit ? c.units.filter((u) => inLine(c.units, mine.unit, u.id)).map((u) => u.name) : [];
  const shown = who ? doing(c, who.id) : unit ? feed({ ...c, people: c.people.filter((m) => above(c.units, m.unit).includes(unit.id)) }) : feed(c);
  const person = (m: Mate) => { const last = doing(c, m.id)[0]; return <button key={m.id} className={'firmMate' + (at === m.id ? ' on' : '')} onClick={() => go_(m.id)}><b>{m.name}{m.id === own && <i>{either('you', 'sen')}</i>}</b><span>{[m.role, last && ago(last.told.at, now)].filter(Boolean).join(' · ')}</span>{last && <em>{last.line}</em>}</button>; };
  const branch = (up: string | undefined, deep = 0): ReactNode => c.units.filter((u) => u.in === up || (!up && u.in && !c.units.some((x) => x.id === u.in))).map((u) => {
    const here = c.people.filter((m) => m.unit === u.id);
    return <section key={u.id} className={deep ? 'inner' : ''}><header><button className={at === 'b.' + u.id ? 'on' : ''} onClick={() => go_('b.' + u.id)}><h2>{u.name}</h2><ChevronRight /></button></header>{here.length > 0 && <div className="firmMates">{here.map(person)}</div>}{!here.length && !c.units.some((x) => x.in === u.id) && <p>{either('Nobody yet.', 'Henüz kimse yok.')}</p>}{deep < 6 && branch(u.id, deep + 1)}</section>;
  });
  const loose = c.people.filter((m) => !m.unit || !c.units.some((u) => u.id === m.unit));
  const add = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const form = e.currentTarget; if (await run({ op: 'birim', units: String(new FormData(form).get('units')) }, either('Added.', 'Eklendi.'))) form.reset(); };
  const link = c.code && location.origin + '/start?davet=' + c.code;
  /** The way in for the others: at the bottom once there are some, and first of all while there is nobody. */
  const call = lead && link && (
    <>
      <header><h2>{either('Invite', 'Çağır')}</h2></header>
      <p>{either('Anyone who opens this link can join. All of Pro opens for them too.', 'Bu bağlantıyı açan herkes katılabilir. Pro’nun hepsi onlarda da açılır.')}</p>
      <div className="firmLink"><input readOnly value={link} aria-label={either('Invitation link', "Davet bağlantısı")} onFocus={(e) => e.currentTarget.select()} /><button className="solid" onClick={() => void navigator.clipboard.writeText(link).then(() => say(either('Copied.', 'Kopyalandı.')), () => say(either('Could not copy. Select it by hand.', 'Kopyalanamadı, elle seç.')))}><Link2 />{either('Copy', 'Kopyala')}</button><button className="subtle" disabled={busy} onClick={() => void run({ op: 'kod' }, either('A new link is ready. The old one no longer opens.', 'Yeni bağlantı hazır, eskisi artık açılmaz.'))}><RefreshCw />{either('Renew', 'Yenile')}</button></div>
      <form className="firmLink" onSubmit={add}><input name="units" maxLength={2000} aria-label={either('Add a unit', "Birim ekle")} placeholder={either('Legal; Product: research', "Hukuk; Ürün: araştırma")} required /><button className="subtle" disabled={busy}>{either('Add a unit', 'Birim ekle')}</button></form>
    </>
  );
  return (
    <div className="you firm" data-side={side === 'kim' ? 'ana' : 'gun'}>
      <header className="youHead">
        <h1>{c.name}</h1>
        <small><Lock /> {sample ? either('This is a made-up example.', 'Bu kurgusal bir örnek.') : either('Your personal desk is not seen here. The company knows only what is told here.', 'Kişisel masan burada görünmez. Şirket yalnız buraya söyleneni bilir.')}</small>
      </header>
      <div className="youSides" role="tablist"><button role="tab" aria-selected={side === 'kim'} onClick={() => flip('kim')}>{either('Who is where', 'Kim nerede')}</button><button role="tab" aria-selected={side === 'ne'} onClick={() => flip('ne')}>{either('What happened', 'Ne oldu')}</button></div>
      <div className="youMain">
        <Deals c={c} own={own} now={now} again={again} open={deliver} answer={(q) => { wonder(q); go(''); flip('ne'); setTimeout(() => box.current?.focus(), 60); }} say={(s) => { if (sample) return; write(s); go(''); flip('ne'); setTimeout(() => box.current?.focus(), 60); }} />
        {!sample && <Busy c={c} own={own} items={taken} no={hush} say={(text, all) => void run({ op: 'anlat', text, all }, all || !mine?.unit ? either('Everybody heard.', 'Herkes duydu.') : unitName(c, mine.unit) + either(' heard.', ' duydu.'))} />}
        {lead && !sample && (sure === 'oku' ? <div className="firmSure"><p>{either('Right now I hear only a delivery that is said plainly. If you turn this on, every sentence told to the company goes to Anthropic to be read, the moment it is said, with the few words before it. So that I do not mishear, what was said about the same delivery goes once more. Personal desks do not go. You can turn it off any day.', 'Şimdi yalnız açık söylenen teslimi duyuyorum. Açarsan şirkete söylenen her cümle, söylendiği an, önceki birkaç sözle birlikte okunmak için Anthropic’e gider. Yanlış duymayayım diye aynı teslim için söylenenler bir kez daha gider. Kişisel masalar gitmez. İstediğin gün kapatırsın.')}</p><button onClick={() => ask_('')}>{either('Cancel', 'Vazgeç')}</button><button className="solid" disabled={busy} onClick={async () => { if (await run({ op: 'oku', on: true }, either('From now on I read what is said.', 'Bundan sonra söylenenleri okuyorum.'))) ask_(''); }}>{either('Let it read', 'Okusun')}</button></div> : <button className="youMore" disabled={busy} onClick={() => (c.reads ? void run({ op: 'oku', on: false }, either('I no longer read.', 'Artık okumuyorum.')) : ask_('oku'))}>{c.reads ? either('Stop reading what is said', 'Söylenenleri okumayı kapat') : either('Shall I hear deliveries better?', 'Teslimleri daha iyi duyayım mı?')}</button>)}
        <div className="firmMap"><Graph profile={map} centre={either('Company', 'Şirket')} selected={at} open={(n) => go_(n.id === centre ? '' : n.id)} /></div>
        {c.people.length < 2 && call && <section className="firmDo">{call}</section>}
        {branch(undefined)}
        {loose.length > 0 && <section><header><h2>{c.units.length ? either('Without a unit', 'Birimi olmayanlar') : either('Everybody', 'Herkes')}</h2></header><div className="firmMates">{loose.map(person)}</div></section>}
        {!sample && (
          <section className="firmDo">
            {c.people.length > 1 && call}
            {sure === 'ayril' ? (
              <div className="firmSure"><p>{lead && c.people.length > 1 ? either('The company passes to somebody else. ', 'Şirket başkasına geçer. ') : lead ? either('There is nobody but you, so the company closes. ', 'Senden başka kimse yok, şirket kapanır. ') : ''}{either('What you told here is deleted. Your personal desk stays.', 'Buraya söylediklerin silinir. Kişisel masan kalır.')}</p><button onClick={() => ask_('')}>{either('Cancel', 'Vazgeç')}</button><button className="solid" disabled={busy} onClick={() => void run({ op: 'ayril' })}>{either('Leave', 'Ayrıl')}</button></div>
            ) : <button className="youMore" onClick={() => ask_('ayril')}><LogOut />{either(' Leave the company', ' Şirketten ayrıl')}</button>}
          </section>
        )}
      </div>
      <aside className="youDays">
        {who || unit ? (
          <header className="firmWho">
            <div><h2>{who?.name ?? unit?.name}</h2><small>{who ? place(c, who) || either('No unit', 'Birimi yok') : c.people.filter((m) => above(c.units, m.unit).includes(unit!.id)).length + either(c.people.filter((m) => above(c.units, m.unit).includes(unit!.id)).length === 1 ? ' person' : ' people', ' kişi')}</small></div>
            {who && (who.id === own || lead) && !sample && <button title={either('Correct their place', "Yerini düzelt")} aria-label={either('Correct their place', "Yerini düzelt")} onClick={() => fix(!fixing)}><PenLine /></button>}
            {!sample && lead && (unit || (who && who.id !== own)) && <button title={unit ? either('Remove the unit', 'Birimi kaldır') : either('Remove from the company', 'Şirketten çıkar')} aria-label={unit ? either('Remove the unit', 'Birimi kaldır') : either('Remove from the company', 'Şirketten çıkar')} onClick={() => ask_('cikar')}><Trash2 /></button>}
            <button title={either('Back to everybody', "Hepsine dön")} aria-label={either('Back to everybody', "Hepsine dön")} onClick={() => go_(at)}><X /></button>
          </header>
        ) : <header><h2>{either('What happened', 'Ne oldu')}</h2><button className="youMore" onClick={ask}>{either('Ask about something', 'Birini sor')}</button></header>}
        {sure === 'cikar' && (who || unit) && <div className="firmSure"><p>{who ? who.name + either(' will be removed from the company, and what they told here will be deleted. Their personal desk stays with them.', ' şirketten çıkar, buraya söyledikleri silinir. Kişisel masası onda kalır.') : either(unit!.name + ' will be removed. Those in it ' + (unit!.in ? 'move to ' + unitName(c, unit!.in) + '.' : 'will have no unit.'), unit!.name + ' kalkar. İçindekiler ' + (unit!.in ? unitName(c, unit!.in) + ' biriminde olur.' : 'birimsiz kalır.'))}</p><button onClick={() => ask_('')}>{either('Cancel', 'Vazgeç')}</button><button className="solid" disabled={busy} onClick={async () => { if (await run(who ? { op: 'cikar', who: who.id } : { op: 'birim', drop: unit!.id })) go_(at); }}>{who ? either('Remove', 'Çıkar') : either('Remove', 'Kaldır')}</button></div>}
        {fixing && who && <Place key={who.id} units={c.units} unit={who.unit} role={who.role} busy={busy} label={either('Save', "Kaydet")} done={async (unit, role) => { if (await run({ op: 'yer', who: who.id, unit, role })) fix(false); }}><button type="button" onClick={() => fix(false)}>{either('Cancel', 'Vazgeç')}</button></Place>}
        {!who && !unit && !sample && (
          <div className="firmTell">
            <textarea ref={box} rows={text.length > 160 ? 6 : 3} maxLength={4000} value={text} onChange={(e) => write(e.target.value)} aria-label={either('Tell the company', "Şirkete söyle")} placeholder={asked || either('What happened at work?', 'İşte ne oldu?')} />
            <div><Say done={(s) => write((t) => (t.trim() ? t.trim() + ' ' : '') + s + '.')} names={() => named(c, own, now)} /><button className="solid" disabled={busy || !text.trim()} onClick={() => void tell(false)}>{mine?.unit ? either('Tell ' + unitName(c, mine.unit), unitName(c, mine.unit) + ' duysun') : either('Tell everybody', 'Herkes duysun')}</button>{mine?.unit && <button disabled={busy || !text.trim()} onClick={() => void tell(true)}>{either('Tell everybody', 'Herkes duysun')}</button>}{words?.text && <button onClick={() => { write(''); words.used(); }}>{either('Cancel', 'Vazgeç')}</button>}</div>
            <small>{words?.text ? either('Look before it is said, and delete what you do not want. ', 'Söylenmeden önce bak, istemediğini sil. ') : ''}{c.reads ? either('Forenod reads what you say. ', 'Söylediğini Forenod okur. ') : ''}{near.length > 0 && either('What you tell the unit is heard only by ' + (near.length > 1 ? near.slice(0, -1).join(', ') + ' and ' + near.at(-1) : near[0]) + '.', 'Birime söylediğini yalnız ' + (near.length > 1 ? near.slice(0, -1).join(', ') + ' ve ' + near.at(-1) : near[0]) + ' duyar.')}</small>
          </div>
        )}
        {note && <small className="firmNote" role="status">{note}</small>}
        <Words words={shown.slice(0, more)} c={c} now={now} own={own} back={sample ? undefined : (id) => void run({ op: 'geri', id }, either('Taken back.', 'Geri alındı.'))} />
        {!shown.length && <p className="none">{who ? (who.id === own ? either('You have not told anything yet.', 'Henüz bir şey söylemedin.') : who.name.split(' ')[0] + either(' has not told anything yet.', ' henüz bir şey söylemedi.')) : either('Nobody has told anything yet.', 'Henüz kimse bir şey söylemedi.')}</p>}
        {shown.length > more && <button className="youMore" onClick={() => few(more + 40)}>{shown.length - more}{either(' more', ' söz daha')}</button>}
      </aside>
    </div>
  );
}

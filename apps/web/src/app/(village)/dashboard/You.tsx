import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronRight, LoaderCircle, Mail, MailOpen, Mic, PenLine, Square, Trash2, Waypoints, X } from 'lucide-react';
import { known, shelves, SHELVES, type Known, type Line, type Shelf } from './card';
import { shortDate, type Item, type Profile } from './memory';
import type { Ask } from './asks';
import type { Did } from './straight';
import { saying, type Half } from './place';
import type { End } from './Now';
import type { Opened } from './seal';
import type { Voice } from './useVoice';
import { asks as whose, why } from './far';
import { online } from './account';
import { either } from './tongue';
import { worded } from './words';

/** A part of the card, the day, or one of the things to be cleared up. */
export type Spoken = Shelf | 'gun' | `soru.${string}`;
type At = Spoken | '';
const KIND: Partial<Record<Shelf, Item['kind'][]>> = { kok: ['places'], okul: ['education', 'skills'], is: ['projects', 'career', 'groups'], kim: ['people'] };
const cut = (s: string) => (s.length > 170 ? s.slice(0, 168).replace(/\s\S*$/, '') + '…' : s);

/** Somebody or something of theirs: who it is, what it is tied to, and the way to put it right. */
function Thing({ k, person, fixed, rename, drop, map }: { k: Known; person: boolean; /** Somebody invented: there is nothing to put right. */ fixed: boolean; rename: (id: string, name: string) => void; drop: (id: string) => void; map: (n: Item) => void }) {
  const [name, type] = useState<string>(), { item, ties } = k, said = [worded(item.text), ...ties.filter((t) => !item.text.includes(t.to.split(' ')[0])).slice(0, person ? 5 : 3).map((t) => worded(t.to) + (t.as ? ' (' + worded(t.as) + ')' : ''))].filter(Boolean).join(' · ');
  if (name !== undefined)
    return (
      <form className="youFix" onSubmit={(e) => { e.preventDefault(); rename(item.id, name); type(undefined); }}>
        <input autoFocus value={name} maxLength={80} aria-label={either('The right name', "Doğru adı")} onChange={(e) => type(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') type(undefined); }} />
        <div><button className="solid" disabled={!name.trim()}>{either('Save', 'Kaydet')}</button><button type="button" onClick={() => map(item)}><Waypoints />{either(' On the map', ' Haritada')}</button><button type="button" onClick={() => drop(item.id)}><Trash2 /> {person ? either('There is no such person', 'Böyle biri yok') : either('There is no such thing', 'Böyle bir şey yok')}</button><button type="button" aria-label={either('Close', "Kapat")} onClick={() => type(undefined)}><X /></button></div>
      </form>
    );
  return <button className={'youThing' + (k.mine || person ? '' : ' other')} title={fixed ? either('Open on the map', 'Haritada aç') : either('Correct', 'Düzelt')} onClick={() => (fixed ? map(item) : type(item.title))}><b>{worded(item.title)}</b>{said && <span>{said}</span>}</button>;
}
function Said({ l, first, amend }: { l: Line; first: number; amend: (l: Line, to: string) => void }) {
  const [text, type] = useState<string>();
  if (text !== undefined)
    return (
      <li>
        <form className="youFix" onSubmit={(e) => { e.preventDefault(); amend(l, text); type(undefined); }}>
          <textarea autoFocus rows={Math.min(6, 1 + Math.ceil(l.text.length / 60))} value={text} aria-label={either('Correct the sentence', "Cümleyi düzelt")} onChange={(e) => type(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') type(undefined); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); amend(l, text); type(undefined); } }} />
          <div><button className="solid" disabled={!text.trim() || text.trim() === l.text}>{either('Save', 'Kaydet')}</button><button type="button" onClick={() => amend(l, '')}><Trash2 />{either(' Delete', ' Sil')}</button><button type="button" aria-label={either('Close', "Kapat")} onClick={() => type(undefined)}><X /></button></div>
        </form>
      </li>
    );
  return <li><button title={either('Correct', "Düzelt")} onClick={() => type(l.text)}>{l.text}</button>{l.part > 0 && l.at - first > 6e5 && <small>{shortDate(new Date(l.at).toISOString())}{either(' added', ' ekledin')}</small>}</li>;
}
/** The card: on one side what does not change by the day, on the other the days. */
export function You({ profile, line, voice, at, turn, say, write, asks, hush, amend, rename, drop, open, map, seals, again, choose, reading: read, hold: elsewhere, wall, half, sample, later, righted, undo, checking }: { /** Everything told is being held against the map. */ checking: boolean; /** Names it heard wrong and put right by itself. */ righted: Did[]; undo: (d: Did) => void; /** What they wait for and when it is known. */ later?: string;
  profile: Profile; line?: string; voice: Voice; /** Where what is being said will go. */ at: At; turn: (a: At) => void; say: (a: Spoken) => void; write: (a: Spoken, text: string) => boolean; /** What it could not work out by itself. */ asks: (Ask & { item?: string })[]; hush: (id: string) => void; /** One of the answers it holds out, pressed. */ choose: (a: Ask & { item?: string }, who: string) => void;
  amend: (l: Line, to: string) => void; rename: (id: string, name: string) => void; drop: (id: string) => void; open: (n: Item) => void; map: (n: Item) => void; seals: Opened[]; again: () => void; /** What is being read now. */ reading?: Item; /** They are speaking somewhere else on the desk. */ hold: boolean; /** No listening is left. */ wall?: End; /** What was half said when the page was opened afresh. */ half?: Half; sample: boolean;
}) {
  const story = profile.items.find((n) => n.story), all = shelves(story), first = story?.parts?.[0]?.at ?? (Date.parse(story?.at ?? '') || 0), days = profile.items.filter((n) => n.kind === 'journal').sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const [more, show] = useState<string[]>([]), [pen, hold] = useState<At>((half?.slot as At) ?? ''), [words, put] = useState(half?.words ?? ''), [side, flip] = useState<'ana' | 'gun'>('ana'), [n, few] = useState(12), { active, busy, state } = voice, mute = voice.way === 'none', lost = !read && story?.analysis === 'failed';
  const page = useRef<HTMLDivElement>(null); useEffect(() => { if (at || pen) page.current?.querySelector('.youNew')?.scrollIntoView({ block: 'nearest' }); }, [at, pen, active]);
  const type = (a: At) => { voice.cancel(); turn(''); hold(a); put(''); }, note = (s: string) => { put(s); saying(pen, s, true); }, shut = () => { hold(''); saying('', ''); };
  // A question stays where it is while it is being answered, whatever has been read behind it meanwhile.
  const met = useRef(new Map<string, Ask & { item?: string }>()); for (const a of asks) met.current.set(a.id, a); const on = [at, pen].find((x) => x.startsWith('soru.'))?.slice(5), stays = on !== undefined && !asks.some((a) => a.id === on) ? met.current.get(on) : undefined, open3 = stays ? [stays, ...asks] : asks;
  /** The microphone and the pencil of one part of the card, and what is being said into it. */
  const adder = (id: Spoken, name: string): [ReactNode, ReactNode] => {
    if (sample) return [null, null]; const mine = at === id && state !== 'idle', laid = at === id && state === 'idle' && pen !== id;
    return [
      <span className="youAdd" key="a">
        {mine && active && <button className="youStop" onClick={() => say(id)}><Square fill="currentColor" />{either(' Finish', ' Bitir')}</button>}
        {mine && busy && <LoaderCircle className="spinner" aria-label={either('Turning it into text', "Yazıya çeviriyorum")} />}
        {!mine && !laid && pen !== id && <>{!mute && <button className="youMic" disabled={active || busy || elsewhere} title={name + ': anlat'} aria-label={name + ': anlat'} onClick={() => { hold(''); say(id); }}><Mic /></button>}<button disabled={active || busy || elsewhere} title={name + ': yaz'} aria-label={name + ': yaz'} onClick={() => type(id)}><PenLine /></button></>}
      </span>,
      laid ? (
        <div className="youNew" key="b"><div>{!mute && <button className="solid" disabled={elsewhere} onClick={() => say(id)}><Mic />{either(' Speak', ' Konuş')}</button>}<button onClick={() => type(id)}><PenLine />{either(' Write', ' Yaz')}</button><button onClick={() => turn('')}>{either('Cancel', 'Vazgeç')}</button></div></div>
      ) : mine || pen === id ? (
        <div className="youNew" key="b" role="status">
          {pen === id ? (
            <form className="youFix" onSubmit={(e) => { e.preventDefault(); if (words.trim() && write(id, words)) shut(); }}>
              <textarea autoFocus rows={3} maxLength={16000} value={words} aria-label={name} onChange={(e) => note(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') shut(); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && words.trim() && write(id, words)) shut(); }} />
              <div><button className="solid" disabled={!words.trim()}>{either('Add', 'Ekle')}</button><button type="button" onClick={shut}>{either('Cancel', 'Vazgeç')}</button></div>
            </form>
          ) : (
            <>
              <p>{voice.said || (active ? either('Listening…', 'Dinliyorum…') : state === 'working' ? either('Listening again from the start, carefully…', 'Baştan, dikkatle dinliyorum…') : state === 'waiting' ? (voice.way === 'pack' ? either('The language pack is downloading. This is needed once.', 'Türkçe ses paketi iniyor. Bir kez gerekiyor.') : either('Opening the microphone…', 'Mikrofon açılıyor…')) : state === 'asking' ? whose(voice.way) + '. ' + why(voice.way, online() ? either('The text goes to your account.', 'Yazısı hesabına yazılır.') : either('The text stays in this browser only.', 'Yazısı yalnız bu tarayıcıda kalır.')) : voice.error)}</p>
              {active && voice.said && <small>{either('Listening · ', 'Dinliyorum · ')}{Math.floor(voice.seconds / 60)}:{String(voice.seconds % 60).padStart(2, '0')}</small>}
              <div>{state === 'asking' && <button className="solid" onClick={voice.agree}>{either('Speak', 'Konuş')}</button>}{state === 'error' && <button className="solid" onClick={() => say(id)}>{either('Try again', 'Tekrar dene')}</button>}{(state === 'asking' || state === 'error') && <button onClick={() => type(id)}>{either('Write', 'Yaz')}</button>}{!busy && <button onClick={() => { voice.cancel(); turn(''); }}>{either('Cancel', 'Vazgeç')}</button>}</div>
            </>
          )}
        </div>
      ) : null,
    ];
  };
  const [dayMic, dayNew] = adder('gun', either('Today', 'Bugün'));
  return (
    <div className="you" data-side={side} ref={page}>
      <header className="youHead">
        <h1>{profile.name === 'Ben' ? either('You', 'Sen') : profile.name}</h1>
        {line && <p>{line}</p>}
        <small role="status">{read ? <><LoaderCircle className="spinner" /> {read.story ? either('Reading what you told from start to end, working out who is tied to whom…', 'Anlattığını baştan sona okuyorum, kim kime bağlı çıkarıyorum…') : either('Reading your day…', 'Gününü okuyorum…')}</> : checking ? <><LoaderCircle className="spinner" />{either(' Reading everything you told together, looking for names I misheard…', ' Bütün anlattıklarını bir arada okuyorum, yanlış duyduğum ad var mı bakıyorum…')}</> : wall && story?.waits ? <>{either('What you added last is kept but not read yet. ', 'Son eklediğin saklandı, daha okunmadı. ')}{wall.plan === 'free' && <button onClick={wall.go}>{either('Move to Pro', 'Pro’ya geç')}</button>}</> : lost ? <>{either('I could not read it to the end. ', 'Sonuna kadar okuyamadım. ')}<button onClick={again}>{either('Try again', 'Tekrar dene')}</button></> : sample ? either('This is a made-up example.', 'Bu kurgusal bir örnek.') : either('Press a name or sentence I wrote wrongly, and correct it.', 'Yanlış yazdığım bir ada ya da cümleye bas, düzelt.')}</small>
      </header>
      <div className="youSides" role="tablist"><button role="tab" aria-selected={side === 'ana'} onClick={() => flip('ana')}>{either('What makes you you', 'Seni sen yapan')}</button><button role="tab" aria-selected={side === 'gun'} onClick={() => flip('gun')}>{either('Your days', 'Günlerin')}</button></div>
      <div className="youMain">
        {(open3.length > 0 || later) && (
          <section className="youAsks">
            <header><h2>{either('Things to clear up', 'Açıklanması gerekenler')}</h2></header>
            <ul>
              {open3.map((a) => {
                const [mic, fresh] = adder(`soru.${a.id}`, a.text);
                return (
                  <li key={a.id}>
                    <div><b>{a.text}</b>{mic}{at !== `soru.${a.id}` && <button className="youHush" title={either('Do not ask this', "Bunu sorma")} aria-label={a.text + either(' Do not ask this', ' Bunu sorma')} onClick={() => hush(a.id)}><X /></button>}</div>
                    {a.why && <small>{a.why}</small>}
                    {a.pick && <div className="youPick">{a.pick.map(([who, label]) => <button key={who} className="subtle" onClick={() => choose(a, who)}>{label}</button>)}</div>}
                    {fresh}
                  </li>
                );
              })}
            </ul>
            {later && <small>{later}</small>}
          </section>
        )}
        {righted.length > 0 && (
          <section className="youRight">
            <header><h2>{either('What I misheard and put right', 'Yanlış duyup düzelttiklerim')}</h2></header>
            <ul>{(more.includes('duzelen') ? righted : righted.slice(0, 4)).map((d) => <li key={d.id + d.from + d.at}><span><s>{worded(d.from)}</s> {d.gone ? <small>{d.tool ? either('a tool, no place on the map', 'araç, haritada yeri yok') : d.gone.kind === 'people' ? either('no such person', 'böyle biri yok') : either('removed', 'çıkardım')}</small> : <b>{d.to}</b>}{d.one && <small>{either(' one ', ' tek ')}{profile.items.find((x) => x.id === d.id)?.kind === 'people' ? either('person', 'kişi') : either('record', 'kayıt')}</small>}</span><button className="subtle" onClick={() => undo(d)}>{either('Undo', 'Geri al')}</button></li>)}</ul>
            {righted.length > 4 && !more.includes('duzelen') && <button className="youMore" onClick={() => show([...more, 'duzelen'])}>{righted.length - 4}{either(righted.length === 5 ? ' more correction' : ' more corrections', ' düzeltme daha')}</button>}
          </section>
        )}
        {SHELVES.map(({ id, name, empty }) => {
          const lines = all[id], things = KIND[id] ? known(profile, KIND[id]!).filter((k) => /* Where somebody else lives is not where they come from. */ id !== 'kok' || k.mine) : [], [mic, fresh] = adder(id, name), wide = more.includes(id), some = wide || lines.length < 5 ? lines : lines.filter((l, i) => i < 3 || (l.part > 0 && Date.now() - l.at < 6e5)), hidden = wide ? 0 : lines.length - some.length;
          return (
            <section key={id} className={!lines.length && !things.length ? 'bare' : ''}>
              <header><h2>{name}</h2>{mic}</header>
              {fresh}
              {things.length > 0 && <div className={'youThings' + (id === 'kim' ? ' people' : '')}>{things.slice(0, wide ? 200 : 14).map((k) => <Thing key={k.item.id} k={k} fixed={sample} person={id === 'kim'} rename={rename} drop={drop} map={map} />)}</div>}
              {lines.length > 0 && <ul>{some.map((l) => <Said key={l.part + ' ' + l.from + l.text} l={l} first={first} amend={amend} />)}</ul>}
              {(hidden > 0 || (!wide && things.length > 14)) && <button className="youMore" onClick={() => show([...more, id])}>{[things.length > 14 && things.length - 14 + either(things.length === 15 ? ' name' : ' names', ' ad'), hidden > 0 && hidden + either(hidden === 1 ? ' sentence' : ' sentences', ' cümle')].filter(Boolean).join(', ')}{either(' more', ' daha')}</button>}
              {!lines.length && !things.length && !fresh && <p>{empty}</p>}
            </section>
          );
        })}
      </div>
      <aside className="youDays">
        <header><h2>{either('Your days', 'Günlerin')}</h2>{dayMic}</header>
        {dayNew}
        {days.slice(0, n).map((d) => (
          <article key={d.id}>
            <button onClick={() => open(d)}><small>{shortDate(d.at)}</small><span>{cut(d.text)}</span><ChevronRight /></button>
            {seals.filter((s) => s.item === d.id).map((s) => <p key={s.id}>{s.did === undefined ? <Mail aria-hidden="true" /> : <MailOpen aria-hidden="true" />} {s.text}{s.did !== undefined && <i>{s.did ? either('done', 'yaptın') : either('not done', 'yapmadın')}</i>}</p>)}
          </article>
        ))}
        {!days.length && !dayNew && <p className="none">{either('What happened today? A sentence or two is enough.', 'Bugün ne oldu? Bir iki cümle yeter.')}</p>}
        {days.length > n && <button className="youMore" onClick={() => few(n + 30)}>{days.length - n}{either(days.length - n === 1 ? ' more day' : ' more days', ' gün daha')}</button>}
      </aside>
    </div>
  );
}

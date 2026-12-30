import { useMemo } from 'react';
import { Check, Mail, MailOpen, MessageCircle, Mic, Play, X } from 'lucide-react';
import type { Ahead } from './ahead';
import type { Item, Profile } from './memory';
import { Morning } from './Closed';
import { Opens } from './Opens';
import type { Reading } from './useHinges';
import { known, type Weighed } from './worlds';
import { envelopes, open, score, type Opened } from './seal';
import { settled } from './settle';
import { ahead, timed } from './agenda';
import type { Ask } from './asks';
import { Exam, Season } from './Exam';
import type { Note } from './sealed';
import { cash, dayIn, gaps, moveName, type Plan } from './move';
import { chain, doubt, heading, type Review } from './outside';
import type { Cover, Notice } from './official';
import { Rule, Where } from './Rules';
import { dayOf, ends, most, news, spell, upper, verdict, wayName, ways, type Choice } from './choice';
import { DESK, dollars, type DeskPlan } from '@/lib/desk/plans';
import { either } from './tongue';
import { worded } from './words';

const DAY = 864e5, since = (t: number, now: number) => { const d = Math.floor(now / DAY) - Math.floor(t / DAY); return d <= 0 ? either('today', 'bugün') : d === 1 ? either('yesterday', 'dün') : d < 14 ? d + either(' days ago', ' gün önce') : d < 60 ? Math.round(d / 7) + either(Math.round(d / 7) === 1 ? ' week ago' : ' weeks ago', ' hafta önce') : Math.round(d / 30.4) + either(Math.round(d / 30.4) === 1 ? ' month ago' : ' months ago', ' ay önce'); };

/** Their own mood, page by page. */
function Curve({ points }: { points: { at: number; mood: number }[] }) {
  const p = points.slice(-40); if (p.length < 4) return null; const a = p[0].at, b = Math.max(a + 1, p[p.length - 1].at), x = (t: number) => 3 + ((t - a) / (b - a)) * 254, y = (m: number) => 44 - ((m - 1) / 4) * 38;
  // The line is the mean of what is around each page; the pages themselves are the dots.
  const soft = p.map((q, i) => { const n = p.slice(Math.max(0, i - 2), i + 3); return n.reduce((s, v) => s + v.mood, 0) / n.length; });
  return <svg className="nowCurve" viewBox="0 0 260 48" role="img" aria-label={either('Your mood over the last ', 'Son ') + p.length + either(' entries', ' yazıda keyfin')}>{p.map((q) => <circle key={q.at} cx={x(q.at)} cy={y(q.mood)} r="1.7" />)}<polyline points={p.map((q, i) => x(q.at).toFixed(1) + ',' + y(soft[i]).toFixed(1)).join(' ')} /><circle className="end" cx={x(p[p.length - 1].at)} cy={y(soft[soft.length - 1])} r="3.4" /></svg>;
}
/** Hours that do not go round, and what each way of spending them leaves short (C155). Counted from their own pages; the last page that changed it is said first. */
function Hang({ c, now, open, watch, deaf }: { c: Choice; now: number; open: (page: string) => void; watch: () => void; deaf: () => void }) {
  const s = c.steps[c.steps.length - 1], was = c.steps[c.steps.length - 2], fits = most(c.now), own = Math.min(...c.hangs.map((f) => f.min)), name = dayOf(c) ? dayOf(c) + ', ' + spell(c.now.capacity) : either('You have ' + spell(c.now.capacity), spell(c.now.capacity) + ' vaktin var'), without = c.hangs.length ? { ...c.now, taken: Math.max(0, c.now.taken - c.hangs.reduce((n, f) => n + f.min, 0)) } : null;
  return (
    <article className="thought hang">
      <header><h3>{name}</h3><button title={either('Remove this', "Bunu kaldır")} aria-label={name + either(': remove this decision', ' kararını kaldır')} onClick={deaf}><X /></button></header>
      <button className="heard" onClick={() => open(s.page)} title={either('Open the entry', "Yazıyı aç")}>{news(was ? s.new : s.new.filter((f) => f.part === 'want' || f.part === 'need').slice(0, 1))[0] ?? either('Open the entry', 'Yazıyı aç')}, {since(s.at, now)}</button>
      <strong>{verdict(c)}</strong>
      {was && most(was.now) !== fits && <small className="moved">{either(most(was.now) >= 15 ? 'Before this, ' + spell(most(was.now)) + ' at most fitted in.' : 'Before this, nothing fitted in.', 'Bundan önce ' + (most(was.now) >= 15 ? 'en çok ' + spell(most(was.now)) + ' sığıyordu.' : 'hiç sığmıyordu.'))}</small>}
      <dl>{ways(c).map((m) => <div key={m}><dt>{wayName(c, m)}</dt><dd>{ends(c.now, m)}</dd></div>)}</dl>
      {without && Number.isFinite(own) && <p>{either('If ' + worded(c.hangs[0].who ?? '') + ' cannot do it, ' + (most(without) >= 15 ? spell(most(without)) + ' at most fits in.' : 'nothing fits in.'), upper(c.hangs[0].who ?? '') + ' yapamazsa ' + (most(without) >= 15 ? 'en çok ' + spell(most(without)) + ' sığar.' : 'hiç sığmaz.'))}</p>}
      {c.now.travel === undefined && <p>{either('You did not say how you would get there. I did not count it.', 'Yolu söylemedin, saymadım.')}</p>}
      <button className="nLink" onClick={watch}><Play />{either(' Watch it in your world', ' Dünyanda izle')}</button>
    </article>
  );
}
/** Something out there changed, and it changes what is open to them (C156). */
function Change({ r, now, open, watch, deaf }: { r: Review; now: number; open: (page: string) => void; watch: () => void; deaf: () => void }) {
  const name = r.source.entity.name, was = r.was?.fields.onsiteDays, is = r.now.fields.onsiteDays;
  return (
    <article className="thought hang">
      <header><h3>{name}</h3><button title={either('Remove this', "Bunu kaldır")} aria-label={name + either(': remove this news', ' haberini kaldır')} onClick={deaf}><X /></button></header>
      <button className="heard" onClick={() => open(r.road.page)} title={either('Open the entry', "Yazıyı aç")}>“{r.road.quote.replace(/[.]$/, '')}”, {since(r.road.at, now)}</button>
      <strong>{heading(r)}</strong>
      {is !== undefined && r.what !== 'cekildi' && <dl><div><dt>{either('Days there a week', 'Haftada orada')}</dt><dd>{either((was !== undefined && was !== is ? was + ' → ' : '') + is + (is === 1 ? ' day' : ' days'), (was !== undefined && was !== is ? was + ' gün → ' : '') + is + ' gün')}</dd></div>{r.days !== undefined && <div><dt>{either('Your limit', 'Senin sınırın')}</dt><dd>{either(r.days + (r.days === 1 ? ' day' : ' days'), r.days + ' gün')}</dd></div>}</dl>}
      <p>{chain(r, now).join(' ')}</p>
      <p><a href={r.source.policy.url} target="_blank" rel="noreferrer noopener">{either('Open the source', 'Kaynağı aç')}</a> {doubt(r, now)}</p>
      <button className="nLink" onClick={watch}><Play />{either(' Watch it in your world', ' Dünyanda izle')}</button>
    </article>
  );
}
/** Moving house, by the days they said (C159). */
function Move({ m, now, open, watch, deaf }: { m: Plan; now: number; open: (page: string) => void; watch: () => void; deaf: () => void }) {
  const f = m.facts.findLast((x) => x.part === 'tasin') ?? m.facts[0], name = moveName(m), short = gaps(m), about = (x?: boolean) => (x ? ' (tahmin)' : '');
  return (
    <article className="thought hang">
      <header><h3>{name}</h3><button title={either('Remove this', "Bunu kaldır")} aria-label={name + either(': remove this card', ' kartını kaldır')} onClick={deaf}><X /></button></header>
      <button className="heard" onClick={() => open(f.page)} title={either('Open the entry', "Yazıyı aç")}>“{f.quote.length > 110 ? f.quote.slice(0, 108).replace(/\s\S*$/, '') + '…' : f.quote.replace(/[.]$/, '')}”, {since(f.at, now)}</button>
      <strong>{m.sure ? (m.leave > now ? upper(until(m.leave, now)) : dayIn(m.from, m.leave)) : either('You are thinking about it', 'Düşünüyorsun')}</strong>
      <dl>
        <div><dt>{m.same ? either('Moving', 'Taşınma') : either('Leaving', 'Yola çıkış')}</dt><dd>{dayIn(m.from, m.leave)}{about(m.guess.gun)}</dd></div>
        {!m.guess.anahtar && <div><dt>{either('Keys', 'Anahtar')}</dt><dd>{dayIn(m.to, m.key)}</dd></div>}
        {m.work && <div><dt>{m.work.what === 'okul' ? either('First day of school', 'Okulun ilk günü') : either('First day of work', 'İlk iş günü')}</dt><dd>{dayIn(m.to, m.work.at)}</dd></div>}
        {m.rent && <div><dt>{either('Rent, a month', 'Kira, ayda')}</dt><dd>{cash(m.rent)}</dd></div>}
        {m.deposit && <div><dt>{either('Deposit', 'Depozito')}</dt><dd>{cash(m.deposit)}</dd></div>}
      </dl>
      {short.map((x) => <p key={x}>{x}</p>)}
      <button className="nLink" onClick={watch}><Play />{either(' Watch it in your world', ' Dünyanda izle')}</button>
    </article>
  );
}
const until = (t: number, now: number) => { const d = Math.ceil((t - now) / DAY); return either(d <= 0 ? 'today' : d === 1 ? 'tomorrow' : d < 14 ? 'in ' + d + ' days' : 'in ' + Math.round(d / 7) + ' weeks', d <= 0 ? 'bugün' : d === 1 ? 'yarın' : d < 14 ? d + ' gün içinde' : Math.round(d / 7) + ' hafta içinde'); };
/** What they said they would do, closed until a page says what came of it (C146). The number stays inside: a guess one has seen is no longer a guess. */
function Envelopes({ all, profile, now, open }: { all: Opened[]; profile: Profile; now: number; open: (id: string) => void }) {
  // Choices whose end was told, beside what the sums had said (C158).
  const sums = useMemo(() => settled(profile, Date.now()), [profile]), shut = all.filter((o) => o.did === undefined), done = all.filter((o) => o.did !== undefined).reverse(), s = score(all), right = sums.filter((x) => x.hit).length; if (!all.length && !sums.length) return null;
  return (
    <>
      <h3 className="nowHead">{either('Envelopes', 'Zarflar')}</h3>
      {/* Of two or three it is not worth saying how others would have done. */ s.n > 0 && <p>{either(s.n + (s.n === 1 ? ' envelope opened, ' : ' envelopes opened, ') + (s.hit === s.n ? (s.n > 1 ? 'I was right on all of them' : 'I was right') : s.hit ? 'I was right on ' + s.hit : 'I was wrong') + '.', s.n + ' zarf açıldı, ' + (s.hit === s.n ? (s.n > 1 ? 'hepsini bildim' : 'bildim') : s.hit ? s.hit + ' tanesini bildim' : 'bilemedim') + '.')}{s.n >= 5 && either(` Somebody who does not know you would be right on ${s.base}. Of the ${s.n} things you said, you did ${s.did}.`, ` Seni tanımayan biri ${s.base} tanesini bilirdi. Söylediğin ${s.n} şeyin ${s.did} tanesini yaptın.`)}</p>}
      {sums.length > 0 && <p>{either(sums.length + (sums.length === 1 ? ' sum is settled, ' : ' sums are settled, ') + (right === sums.length ? (right > 1 ? 'all of them held' : 'it held') : right ? right + ' of them held' : 'none held') + '.', sums.length + ' hesabın sonu belli oldu, ' + (right === sums.length ? (right > 1 ? 'hepsi tuttu' : 'tuttu') : right ? right + ' tanesi tuttu' : 'tutmadı') + '.')}</p>}
      <ul className="seals">
        {shut.map((o) => (
          <li key={o.id}>
            <Mail aria-hidden="true" />
            <button onClick={() => open(o.item)}>{o.text}</button>
            {o.late ? <small>{either('Its day has passed · it opens when you tell me', 'Günü geçti · anlattığında açılır')}</small> : <small>{either('Sealed · ', 'Mühürlü · ')}{until(o.due, now)}</small>}
          </li>
        ))}
        {done.slice(0, 6).map((o) => (
          <li key={o.id} className="opened">
            <MailOpen aria-hidden="true" />
            <button onClick={() => open(o.item)}>{o.text}</button>
            <small>{either((o.did ? 'You did it' : 'You did not do it') + ', I had said you ' + (o.p >= 0.5 ? 'would' : 'would not'), (o.did ? 'Yaptın' : 'Yapmadın') + ', ' + (o.p >= 0.5 ? 'yaparsın' : 'yapmazsın') + ' demiştim')}</small>
          </li>
        ))}
        {sums.slice(0, 4).map((x) => (
          <li key={x.id} className="opened">
            <MailOpen aria-hidden="true" />
            <button onClick={() => open(x.by)}>{[dayOf(x.choice), x.min !== undefined ? wayName(x.choice, x.min) : ''].filter(Boolean).join(': ') || either('You did not have the time', 'Vaktin yetmiyordu')}</button>
            <small>{either('I had said “' + (x.short ? spell(x.short) + ' short' : 'The work gets done') + '” · ' + (x.did ? 'it got done' : 'it did not') + ' · ' + (x.hit ? 'I was right' : 'I was wrong'), '“' + (x.short ? spell(x.short) + ' eksik kalır' : 'İş yetişir') + '” demiştim · ' + (x.did ? 'yetişti' : 'yetişmedi') + ' · ' + (x.hit ? 'bildim' : 'bilemedim'))}</small>
          </li>
        ))}
      </ul>
    </>
  );
}
/** Where the listenings end (C153). What it says of them is counted from their own desk, and nothing they told is held back from them. */
export type End = { plan: DeskPlan; asked: boolean; /** Pro can be bought by this press. */ sells: boolean; people: number; plans: number; asks: number; waits: number; go: () => void };
function Wall({ w, now, envs }: { w: End; now: number; envs: Opened[] }) {
  const free = w.plan === 'free', next = envs.filter((e) => e.did === undefined && e.due > now).sort((a, b) => a.due - b.due)[0], had = either([w.people && w.people + (w.people === 1 ? ' person' : ' people'), w.plans && w.plans + (w.plans === 1 ? ' plan' : ' plans')].filter(Boolean).join(' and '), [w.people && w.people + ' kişi', w.plans && w.plans + ' plan'].filter(Boolean).join(', '));
  return (
    <article className="nowWall">
      <h3>{free ? either('Your free tellings are used up.', 'Ücretsiz anlatışların bitti.') : either('This month’s credit is used up.', 'Bu ayki kredin bitti.')}</h3>
      {had && <p>{either('So far I have learned ', 'Şimdiye kadar hayatından ')}{had} {either('from your life', 'öğrendim')}.</p>}
      <ul>
        {w.waits > 0 && <li>{w.waits}{either(w.waits === 1 ? ' telling is waiting to be read.' : ' tellings are waiting to be read.', ' anlattığın okunmayı bekliyor.')}</li>}
        {next && <li>“{next.text}{either('”, you said. My guess is in the envelope.', '” demiştin. Tahminim zarfta.')}</li>}
        {w.asks > 0 && <li>{either('I have ', 'Sana soracağım ')}{w.asks}{either(w.asks === 1 ? ' thing to ask you.' : ' things to ask you.', ' şey var.')}</li>}
      </ul>
      <p>{free ? either('What you write is kept. Once you move to Pro I read on from where I stopped.', 'Yazdıkların saklanır. Pro’ya geçince kaldığım yerden okurum.') : either('What you write is kept. I read it on the first of the month.', 'Yazdıkların saklanır, ayın birinde okurum.') + (w.plan === 'pro' && w.sells ? either(' If you move to Ultra, I read it now.', ' Ultra’ya geçersen şimdi okurum.') : '')}</p>
      {(free || w.plan === 'pro') && (free && w.asked && !w.sells ? <small>{either('Noted that you want Pro. I will write when it opens.', 'Pro istediğini not aldım. Açılınca yazacağım.')}</small> : (free || w.sells) && <button className="solid" onClick={w.go}>{either('Move to ' + (free ? 'Pro' : 'Ultra') + ' · ' + dollars(DESK[free ? 'pro' : 'ultra'].month) + ' a month', (free ? 'Pro' : 'Ultra') + '’ya geç · ayda ' + dollars(DESK[free ? 'pro' : 'ultra'].month))}</button>)}
    </article>
  );
}
/** What was worked out while they were writing (C144). It comes first, it is not asked for, and it asks nothing. */
export function Now({ morning, news: found, rules, where, hush, hang, going, weigh, wall, said, opens, reading, profile, show, watch, deaf, sample, more, calendar, reply, choose, asks, later, exam }: { /** Whether to write to them in the morning, where that was not asked yet (C190). */ morning?: { yes: () => void; no: () => void }; /** What was closed before it was known, and the season that is to be opened. */ exam: { all: Note[]; due: Note[]; done: (yes: string[], shown: string[]) => void; rather: () => void; guess: (id: string, own: number) => void }; /** What they wait for and when it is known. */ later?: string; /** What changed out there and matters to them. */ news: Review[]; /** What official pages say that touches them, and where we look for it. */ rules: Notice[]; where: Cover | null; hush: (ids: string[]) => void; hang?: Choice; /** Where they are moving to, by what they said. */ going: Plan[]; /** The same choice, lived in the village. */ weigh: (id: string) => void; wall?: End; sample: boolean; /** They will tell what was asked, by voice. */ reply: (id: string) => void; /** One of the answers there are, pressed. */ choose: (a: Ask & { item?: string }, what: string) => void; asks: (Ask & { item?: string })[]; /** They have more to say about their past. */ more: () => void; calendar: () => void; said: Ahead | null; /** What is open in their life, the weightiest first, and how far the reading of it has come. */ opens: Weighed[]; reading: Reading; profile: Profile; show: (n: Item) => void; /** Its world, in the village. */ watch: (hinge: string) => void; deaf: (w: string) => void }) {
  if (!said) return <section className="nowPanel"><p className="nowWait">{either('Reading what you told…', 'Anlattıklarını okuyorum…')}</p></section>;
  const now = Date.now(), next = ahead(profile, now, 21), { state } = said, envs = envelopes(profile, now), tips = open(said.past?.tips ?? [], envs).filter((t) => !profile.deaf?.['oneri.' + t.id]), go = (id: string) => { const n = profile.items.find((x) => x.id === id); if (n) show(n); }, plays = profile.items.filter((n) => n.kind === 'plays' && n.choice !== undefined), most = plays.length > 2 ? [0, 1, 2].map((k) => plays.filter((n) => n.choice === k).length) : null, top = most && most.indexOf(Math.max(...most)), seen = known(profile);
  return (
    <section className="nowPanel">
      {wall && <Wall w={wall} now={now} envs={envs} />}
      <p className="nowLine">{state.line}</p>
      <Curve points={state.curve} />
      {state.why.map((x) => <p key={x}>{x}</p>)}
      {said.quiet && <p>{either(said.quiet.line.replace(' Are you two all right?', '').replace(/^How are things with (.+)\?$/, 'You have not written about $1 for a while.'), said.quiet.line.replace(' İyi misiniz?', '').replace(/ aranız nasıl\?$/, ' bir süredir yazmadın.'))} {said.quiet.why}</p>}
      {(asks.length > 0 || later || exam.due.length > 0) && (
        <>
          <h3 className="nowHead">{either('Things to clear up', 'Açıklanması gerekenler')}</h3>
          <ul className="nowAsks">{asks.map((a) => <li key={a.id}><button onClick={() => reply(a.id)} title={either('Answer', "Cevapla")}><MessageCircle /><span>{a.text}</span></button><button title={either('Do not ask this', "Bunu sorma")} aria-label={a.text + either(': do not ask this', ' Bunu sorma')} onClick={() => deaf('soru.' + a.id)}><X /></button>{a.pick && <div className="youPick">{a.pick.map(([what, label]) => <button key={what} className="subtle" onClick={() => choose(a, what)}>{label}</button>)}</div>}</li>)}</ul>
          <Season list={exam.due} done={exam.done} rather={exam.rather} />
          {later && <p>{later}</p>}
        </>
      )}
      {hang && <><h3 className="nowHead">{either('Not enough time', 'Vaktin yetmiyor')}</h3><Hang c={hang} now={now} open={go} watch={() => weigh(hang.id)} deaf={() => deaf('karar.' + hang.id)} /></>}
      {going.length > 0 && <h3 className="nowHead">{either('Moving', 'Taşınma')}</h3>}
      {going.slice(0, 2).map((m) => <Move key={m.id} m={m} now={now} open={go} watch={() => weigh(m.id)} deaf={() => deaf(m.id)} />)}
      {(found.length > 0 || rules.length > 0) && <h3 className="nowHead">{either('What changed outside', 'Dışarıda değişen')}</h3>}
      {rules.map((n) => <Rule key={n.id} n={n} now={now} open={go} deaf={hush} />)}
      {found.map((r) => { const id = 'olay.' + r.source.policy.sourceId; return <Change key={id} r={r} now={now} open={go} watch={() => weigh(id)} deaf={() => deaf(id + '.' + r.now.n)} />; })}
      {where && <Where c={where} told={rules.length > 0} now={now} />}
      {next.length > 0 && (
        <>
          <h3 className="nowHead">{either('Next', 'Sıradaki')}</h3>
          <ul className="nextUp">{next.slice(0, 4).map((n) => <li key={n.id}><button onClick={() => show(n)}><time>{timed(n, now)}</time><span>{worded(n.title)}</span></button></li>)}</ul>
          {next.length > 4 && <button className="nLink" onClick={calendar}>{next.length - 4}{either(' more', ' tane daha')}</button>}
        </>
      )}
      {morning && <Morning {...morning} />}
      {!sample && <button className="nLink addPast" onClick={more}><Mic /> {said.past ? either('Add to your past', 'Geçmişine ekle') : either('Tell about your past', 'Geçmişini anlat')}</button>}
      {tips.length > 0 && <h3 className="nowHead">{either('What I suggest', 'Önerim')}</h3>}
      {tips.map((t) => <article key={t.id} className="tip"><header><b>{t.do}</b><button title={either('Remove', "Kaldır")} aria-label={t.do + either(': remove', ' kaldır')} onClick={() => deaf('oneri.' + t.id)}><X /></button></header><p>{t.why}</p><button className="heard" onClick={() => go('u-gecmis')} title={either('Open your past', "Geçmişini aç")}>“{t.quote.length > 110 ? t.quote.slice(0, 108).replace(/\s\S*$/, '') + '…' : t.quote.replace(/[.]$/, '')}”</button></article>)}
      {most && top !== null && <p>{either(`In ${most[top]} of your ${plays.length} choices in the game you ${['took the work on yourself', 'handed the work over or put it off', 'tried it together'][top]}.`, `Oyunda ${plays.length} seçiminin ${most[top]} tanesinde ${['işi kendin üstlendin', 'işi devrettin ya da erteledin', 'birlikte denedin'][top]}.`)}</p>}
      {said.hint && <div className="nowDo"><b>{said.hint.line}</b><span>{said.hint.why}</span></div>}
      <Envelopes all={envs} profile={profile} now={now} open={go} />
      <Exam all={exam.all} guess={exam.guess} />
      {(opens.length > 0 || said.past || reading === 'okuyor' || reading === 'az') && <h3 className="nowHead">{either('The months ahead', 'Önündeki aylar')}</h3>}
      {seen.n > 0 && <p>{either(seen.n > 1 ? `Of ${seen.n} things now settled, I had known ${seen.hit === seen.n ? 'all' : seen.hit || 'none'} beforehand.` : seen.hit ? 'I had known the first thing to be settled beforehand.' : 'I had not guessed the first thing to be settled.', `Belli olan ${seen.n > 1 ? seen.n + ' şeyin' : 'ilk şeyi'} ${seen.hit === seen.n ? (seen.n > 1 ? 'hepsini önceden bilmiştim' : 'önceden bilmiştim') : seen.hit ? seen.hit + ' tanesini önceden bilmiştim' : seen.n > 1 ? 'hiçbirini bilememiştim' : 'bilememiştim'}.`)}</p>}
      <Opens list={opens} few={5} show={go} watch={watch} deaf={(id) => deaf('uc.' + id)} />
      {reading === 'okuyor' && <p className="nowNote">{either('Making your world…', 'Dünyan kuruluyor…')}</p>}
      {reading === 'az' && <p>{either('Nothing in what you told is still open. If you are waiting for a result, or there is a decision you cannot make, tell me, and I will live the ways it can go in My world.', 'Anlattıklarında ucu açık bir şey yok. Beklediğin bir sonuç ya da veremediğin bir karar varsa anlat, gidebileceği yolları Dünyam’da yaşatırım.')}</p>}
    </section>
  );
}

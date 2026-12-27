import { useMemo } from 'react';
import { Check, Mail, MailOpen, MessageCircle, Mic, Play, X } from 'lucide-react';
import type { Ahead, Card, Sum } from './ahead';
import type { Item, Profile } from './memory';
import type { Wish } from './hear';
import { nameOf } from './hear';
import type { Moved } from './useAhead';
import { envelopes, open, score, type Opened } from './seal';
import { settled } from './settle';
import { ahead, timed } from './agenda';
import type { Ask } from './asks';
import { cash, dayIn, gaps, moveName, type Plan } from './move';
import { chain, doubt, heading, type Review } from './outside';
import type { Cover, Notice } from './official';
import { Rule, Where } from './Rules';
import { dayOf, ends, most, news, spell, upper, verdict, wayName, ways, type Choice } from './choice';
import { DESK, dollars, type DeskPlan } from '@/lib/desk/plans';

const DAY = 864e5, since = (t: number, now: number) => { const d = Math.floor(now / DAY) - Math.floor(t / DAY); return d <= 0 ? 'bugün' : d === 1 ? 'dün' : d < 14 ? d + ' gün önce' : d < 60 ? Math.round(d / 7) + ' hafta önce' : Math.round(d / 30.4) + ' ay önce'; };
const pc = (x: number) => (x < -0.004 ? '−' : '') + '%' + Math.abs(Math.round(x * 100));

/** Their own mood, page by page. */
function Curve({ points }: { points: { at: number; mood: number }[] }) {
  const p = points.slice(-40); if (p.length < 4) return null; const a = p[0].at, b = Math.max(a + 1, p[p.length - 1].at), x = (t: number) => 3 + ((t - a) / (b - a)) * 254, y = (m: number) => 44 - ((m - 1) / 4) * 38;
  // The line is the mean of what is around each page; the pages themselves are the dots.
  const soft = p.map((q, i) => { const n = p.slice(Math.max(0, i - 2), i + 3); return n.reduce((s, v) => s + v.mood, 0) / n.length; });
  return <svg className="nowCurve" viewBox="0 0 260 48" role="img" aria-label={'Son ' + p.length + ' yazıda keyfin'}>{p.map((q) => <circle key={q.at} cx={x(q.at)} cy={y(q.mood)} r="1.7" />)}<polyline points={p.map((q, i) => x(q.at).toFixed(1) + ',' + y(soft[i]).toFixed(1)).join(' ')} /><circle className="end" cx={x(p[p.length - 1].at)} cy={y(soft[soft.length - 1])} r="3.4" /></svg>;
}
/** Doing it and not doing it, ten years side by side: what is earned, against today. */
function Two({ a, b, name }: { a: Sum; b: Sum; name: string }) {
  const top = Math.max(...a.pay.map((p) => p[2]), ...b.pay.map((p) => p[2]), 2), x = (h: number) => 2 + h * 21.6, y = (v: number) => 66 - (v / top) * 60, line = (s: Sum, k: 0 | 1 | 2) => s.pay.map((p, h) => x(h).toFixed(1) + ',' + y(p[k]).toFixed(1));
  return (
    <figure className="nowTwo">
      <svg viewBox="0 0 220 70" role="img" aria-label={'On yılda kazanç: ' + name + ' ve böyle devam etmek'}>
        <line x1="2" x2="218" y1={y(1)} y2={y(1)} /><polygon points={[...line(a, 2), ...line(a, 0).reverse()].join(' ')} /><polyline className="stay" points={line(b, 1).join(' ')} /><polyline points={line(a, 1).join(' ')} />
      </svg>
      <figcaption><b>{name}</b><i>böyle devam</i><span>10 yılda kazanç</span></figcaption>
    </figure>
  );
}
function One({ c, sums, moved, now, open, watch, deaf }: { c: Card; sums: Sum[]; moved?: Moved[Wish]; now: number; open: () => void; watch: () => void; deaf: () => void }) {
  const a = sums.find((s) => s.road === c.road), is = sums.find((s) => s.road === 'is');
  return (
    <article className="thought">
      <header><h3>{c.name}</h3><button title="Yanlış anladın, kaldır" aria-label={c.name + ': yanlış anladın, kaldır'} onClick={deaf}><X /></button></header>
      <button className="heard" onClick={open} title="Yazıyı aç">{c.stand === 'karar' ? 'Karar verdin' : c.times > 1 ? c.times + ' kez geçti' : 'Bir kez geçti'}, {since(c.last, now)}</button>
      <strong>{c.head}</strong>
      {moved && <small className="moved">{moved.since[0].toLocaleUpperCase('tr-TR') + moved.since.slice(1)} öğrenince {pc(moved.from)} → {pc(moved.to)}</small>}
      {a && is && a !== is && <Two a={a} b={is} name={c.name} />}
      <dl><dt>Yaparsan</dt><dd>{c.if}</dd><dt>Yapmazsan</dt><dd>{c.not}</dd><dt>Önce</dt><dd>{c.first}</dd></dl>
      {c.road && <button className="nLink" onClick={watch}><Play /> Dünyanda izle</button>}
    </article>
  );
}
/** Hours that do not go round, and what each way of spending them leaves short (C155). Counted from their own pages; the last page that changed it is said first. */
function Hang({ c, now, open, watch, deaf }: { c: Choice; now: number; open: (page: string) => void; watch: () => void; deaf: () => void }) {
  const s = c.steps[c.steps.length - 1], was = c.steps[c.steps.length - 2], fits = most(c.now), own = Math.min(...c.hangs.map((f) => f.min)), name = dayOf(c) ? dayOf(c) + ', ' + spell(c.now.capacity) : spell(c.now.capacity) + ' vaktin var', without = c.hangs.length ? { ...c.now, taken: Math.max(0, c.now.taken - c.hangs.reduce((n, f) => n + f.min, 0)) } : null;
  return (
    <article className="thought hang">
      <header><h3>{name}</h3><button title="Bunu kaldır" aria-label={name + ' kararını kaldır'} onClick={deaf}><X /></button></header>
      <button className="heard" onClick={() => open(s.page)} title="Yazıyı aç">{news(was ? s.new : s.new.filter((f) => f.part === 'want' || f.part === 'need').slice(0, 1))[0] ?? 'Yazıyı aç'}, {since(s.at, now)}</button>
      <strong>{verdict(c)}</strong>
      {was && most(was.now) !== fits && <small className="moved">Bundan önce {most(was.now) >= 15 ? 'en çok ' + spell(most(was.now)) + ' sığıyordu.' : 'hiç sığmıyordu.'}</small>}
      <dl>{ways(c).map((m) => <div key={m}><dt>{wayName(c, m)}</dt><dd>{ends(c.now, m)}</dd></div>)}</dl>
      {without && Number.isFinite(own) && <p>{upper(c.hangs[0].who ?? '')} yapamazsa {most(without) >= 15 ? 'en çok ' + spell(most(without)) + ' sığar.' : 'hiç sığmaz.'}</p>}
      {c.now.travel === undefined && <p>Yolu söylemedin, saymadım.</p>}
      <button className="nLink" onClick={watch}><Play /> Dünyanda izle</button>
    </article>
  );
}
/** Something out there changed, and it changes what is open to them (C156). */
function Change({ r, now, open, watch, deaf }: { r: Review; now: number; open: (page: string) => void; watch: () => void; deaf: () => void }) {
  const name = r.source.entity.name, was = r.was?.fields.onsiteDays, is = r.now.fields.onsiteDays;
  return (
    <article className="thought hang">
      <header><h3>{name}</h3><button title="Bunu kaldır" aria-label={name + ' haberini kaldır'} onClick={deaf}><X /></button></header>
      <button className="heard" onClick={() => open(r.road.page)} title="Yazıyı aç">“{r.road.quote.replace(/[.]$/, '')}”, {since(r.road.at, now)}</button>
      <strong>{heading(r)}</strong>
      {is !== undefined && r.what !== 'cekildi' && <dl><div><dt>Haftada orada</dt><dd>{was !== undefined && was !== is ? was + ' gün → ' : ''}{is} gün</dd></div>{r.days !== undefined && <div><dt>Senin sınırın</dt><dd>{r.days} gün</dd></div>}</dl>}
      <p>{chain(r, now).join(' ')}</p>
      <p><a href={r.source.policy.url} target="_blank" rel="noreferrer noopener">Kaynağı aç</a> {doubt(r, now)}</p>
      <button className="nLink" onClick={watch}><Play /> Dünyanda izle</button>
    </article>
  );
}
/** Moving house, by the days they said (C159). */
function Move({ m, now, open, watch, deaf }: { m: Plan; now: number; open: (page: string) => void; watch: () => void; deaf: () => void }) {
  const f = m.facts.findLast((x) => x.part === 'tasin') ?? m.facts[0], name = moveName(m), short = gaps(m), about = (x?: boolean) => (x ? ' (tahmin)' : '');
  return (
    <article className="thought hang">
      <header><h3>{name}</h3><button title="Bunu kaldır" aria-label={name + ' kartını kaldır'} onClick={deaf}><X /></button></header>
      <button className="heard" onClick={() => open(f.page)} title="Yazıyı aç">“{f.quote.length > 110 ? f.quote.slice(0, 108).replace(/\s\S*$/, '') + '…' : f.quote.replace(/[.]$/, '')}”, {since(f.at, now)}</button>
      <strong>{m.sure ? (m.leave > now ? upper(until(m.leave, now)) : dayIn(m.from, m.leave)) : 'Düşünüyorsun'}</strong>
      <dl>
        <div><dt>{m.same ? 'Taşınma' : 'Yola çıkış'}</dt><dd>{dayIn(m.from, m.leave)}{about(m.guess.gun)}</dd></div>
        {!m.guess.anahtar && <div><dt>Anahtar</dt><dd>{dayIn(m.to, m.key)}</dd></div>}
        {m.work && <div><dt>{m.work.what === 'okul' ? 'Okulun ilk günü' : 'İlk iş günü'}</dt><dd>{dayIn(m.to, m.work.at)}</dd></div>}
        {m.rent && <div><dt>Kira, ayda</dt><dd>{cash(m.rent)}</dd></div>}
        {m.deposit && <div><dt>Depozito</dt><dd>{cash(m.deposit)}</dd></div>}
      </dl>
      {short.map((x) => <p key={x}>{x}</p>)}
      <button className="nLink" onClick={watch}><Play /> Dünyanda izle</button>
    </article>
  );
}
const until = (t: number, now: number) => { const d = Math.ceil((t - now) / DAY); return d <= 0 ? 'bugün' : d === 1 ? 'yarın' : d < 14 ? d + ' gün içinde' : Math.round(d / 7) + ' hafta içinde'; };
/** What they said they would do, closed until a page says what came of it (C146). The number stays inside: a guess one has seen is no longer a guess. */
function Envelopes({ all, profile, now, open }: { all: Opened[]; profile: Profile; now: number; open: (id: string) => void }) {
  // Choices whose end was told, beside what the sums had said (C158).
  const sums = useMemo(() => settled(profile, Date.now()), [profile]), shut = all.filter((o) => o.did === undefined), done = all.filter((o) => o.did !== undefined).reverse(), s = score(all), right = sums.filter((x) => x.hit).length; if (!all.length && !sums.length) return null;
  return (
    <>
      <h3 className="nowHead">Zarflar</h3>
      {s.n > 0 && <p>{s.n} zarf açıldı, {s.hit} tanesini bildim. Seni tanımayan biri {s.base} tanesini bilirdi. Söylediğin {s.n} şeyin {s.did} tanesini yaptın.</p>}
      {sums.length > 0 && <p>{sums.length} hesabın sonu belli oldu, {right === sums.length ? (right > 1 ? 'hepsi tuttu' : 'tuttu') : right ? right + ' tanesi tuttu' : 'tutmadı'}.</p>}
      <ul className="seals">
        {shut.map((o) => (
          <li key={o.id}>
            <Mail aria-hidden="true" />
            <button onClick={() => open(o.item)}>{o.text}</button>
            {o.late ? <small>Günü geçti · anlattığında açılır</small> : <small>Mühürlü · {until(o.due, now)}</small>}
          </li>
        ))}
        {done.slice(0, 6).map((o) => (
          <li key={o.id} className="opened">
            <MailOpen aria-hidden="true" />
            <button onClick={() => open(o.item)}>{o.text}</button>
            <small>{o.did ? 'Yaptın' : 'Yapmadın'} · yaparsın dediğim ihtimal {pc(o.p)} · {o.p >= 0.5 === o.did ? 'bildim' : 'bilemedim'}</small>
          </li>
        ))}
        {sums.slice(0, 4).map((x) => (
          <li key={x.id} className="opened">
            <MailOpen aria-hidden="true" />
            <button onClick={() => open(x.by)}>{[dayOf(x.choice), x.min !== undefined ? wayName(x.choice, x.min) : ''].filter(Boolean).join(': ') || 'Vaktin yetmiyordu'}</button>
            <small>“{x.short ? spell(x.short) + ' eksik kalır' : 'İş yetişir'}” demiştim · {x.did ? 'yetişti' : 'yetişmedi'} · {x.hit ? 'bildim' : 'bilemedim'}</small>
          </li>
        ))}
      </ul>
    </>
  );
}
/** Where the listenings end (C153). What it says of them is counted from their own desk, and nothing they told is held back from them. */
export type End = { plan: DeskPlan; asked: boolean; /** Pro can be bought by this press. */ sells: boolean; people: number; plans: number; asks: number; waits: number; go: () => void };
function Wall({ w, now, envs }: { w: End; now: number; envs: Opened[] }) {
  const free = w.plan === 'free', next = envs.filter((e) => e.did === undefined && e.due > now).sort((a, b) => a.due - b.due)[0], had = [w.people && w.people + ' kişi', w.plans && w.plans + ' plan'].filter(Boolean).join(', ');
  return (
    <article className="nowWall">
      <h3>{free ? 'Ücretsiz anlatışların bitti.' : 'Bu ayki kredin bitti.'}</h3>
      {had && <p>Şimdiye kadar hayatından {had} öğrendim.</p>}
      <ul>
        {w.waits > 0 && <li>{w.waits} anlattığın okunmayı bekliyor.</li>}
        {next && <li>“{next.text}” demiştin. Tahminim zarfta.</li>}
        {w.asks > 0 && <li>Sana soracağım {w.asks} şey var.</li>}
      </ul>
      <p>{free ? 'Yazdıkların saklanır. Pro’ya geçince kaldığım yerden okurum.' : 'Yazdıkların saklanır, ayın birinde okurum.' + (w.plan === 'pro' && w.sells ? ' Ultra’ya geçersen şimdi okurum.' : '')}</p>
      {(free || w.plan === 'pro') && (free && w.asked && !w.sells ? <small>Pro istediğini not aldım. Açılınca yazacağım.</small> : (free || w.sells) && <button className="solid" onClick={w.go}>{free ? 'Pro' : 'Ultra'}’ya geç · ayda {dollars(DESK[free ? 'pro' : 'ultra'].month)}</button>)}
    </article>
  );
}
/** What was worked out while they were writing (C144). It comes first, it is not asked for, and it asks nothing. */
export function Now({ news: found, rules, where, hush, hang, going, weigh, wall, said, lives, busy, moved, profile, show, watch, deaf, sample, more, calendar, reply, asks, later }: { /** What they wait for and when it is known. */ later?: string; /** What changed out there and matters to them. */ news: Review[]; /** What official pages say that touches them, and where we look for it. */ rules: Notice[]; where: Cover | null; hush: (ids: string[]) => void; hang?: Choice; /** Where they are moving to, by what they said. */ going: Plan[]; /** The same choice, lived in the village. */ weigh: (id: string) => void; wall?: End; sample: boolean; /** They will tell what was asked, by voice. */ reply: (id: string) => void; asks: Ask[]; /** They have more to say about their past. */ more: () => void; calendar: () => void; said: Ahead | null; lives: number; busy: boolean; moved: Moved; profile: Profile; show: (n: Item) => void; /** Its worlds, in the village. */ watch: (w?: Wish) => void; deaf: (w: string) => void }) {
  if (!said) return <section className="nowPanel"><p className="nowWait">Anlattıklarını okuyorum…</p></section>;
  const now = Date.now(), next = ahead(profile, now, 21), { state } = said, envs = envelopes(profile, now), tips = open(said.past?.tips ?? [], envs).filter((t) => !profile.deaf?.['oneri.' + t.id]), go = (id: string) => { const n = profile.items.find((x) => x.id === id); if (n) show(n); }, plays = profile.items.filter((n) => n.kind === 'plays' && n.choice !== undefined), most = plays.length > 2 ? [0, 1, 2].map((k) => plays.filter((n) => n.choice === k).length) : null, top = most && most.indexOf(Math.max(...most));
  return (
    <section className="nowPanel">
      {wall && <Wall w={wall} now={now} envs={envs} />}
      <p className="nowLine">{state.line}</p>
      <Curve points={state.curve} />
      {state.why.map((x) => <p key={x}>{x}</p>)}
      {said.quiet && <p>{said.quiet.line.replace(' İyi misiniz?', '').replace(/ aranız nasıl\?$/, ' bir süredir yazmadın.')} {said.quiet.why}</p>}
      {(asks.length > 0 || later) && (
        <>
          <h3 className="nowHead">Açıklanması gerekenler</h3>
          <ul className="nowAsks">{asks.map((a) => <li key={a.id}><button onClick={() => reply(a.id)} title="Cevapla"><MessageCircle /><span>{a.text}</span></button><button title="Bunu sorma" aria-label={a.text + ' Bunu sorma'} onClick={() => deaf('soru.' + a.id)}><X /></button></li>)}</ul>
          {later && <p>{later}</p>}
        </>
      )}
      {hang && <><h3 className="nowHead">Vaktin yetmiyor</h3><Hang c={hang} now={now} open={go} watch={() => weigh(hang.id)} deaf={() => deaf('karar.' + hang.id)} /></>}
      {going.length > 0 && <h3 className="nowHead">Taşınma</h3>}
      {going.slice(0, 2).map((m) => <Move key={m.id} m={m} now={now} open={go} watch={() => weigh(m.id)} deaf={() => deaf(m.id)} />)}
      {(found.length > 0 || rules.length > 0) && <h3 className="nowHead">Dışarıda değişen</h3>}
      {rules.map((n) => <Rule key={n.id} n={n} now={now} open={go} deaf={hush} />)}
      {found.map((r) => { const id = 'olay.' + r.source.policy.sourceId; return <Change key={id} r={r} now={now} open={go} watch={() => weigh(id)} deaf={() => deaf(id + '.' + r.now.n)} />; })}
      {where && <Where c={where} told={rules.length > 0} now={now} />}
      {next.length > 0 && (
        <>
          <h3 className="nowHead">Sıradaki</h3>
          <ul className="nextUp">{next.slice(0, 4).map((n) => <li key={n.id}><button onClick={() => show(n)}><time>{timed(n, now)}</time><span>{n.title}</span></button></li>)}</ul>
          {next.length > 4 && <button className="nLink" onClick={calendar}>{next.length - 4} tane daha</button>}
        </>
      )}
      {!sample && <button className="nLink addPast" onClick={more}><Mic /> {said.past ? 'Geçmişine ekle' : 'Geçmişini anlat'}</button>}
      {tips.length > 0 && <h3 className="nowHead">Önerim</h3>}
      {tips.map((t) => <article key={t.id} className="tip"><header><b>{t.do}</b><button title="Kaldır" aria-label={t.do + ' kaldır'} onClick={() => deaf('oneri.' + t.id)}><X /></button></header><p>{t.why}</p><button className="heard" onClick={() => go('u-gecmis')} title="Geçmişini aç">“{t.quote.length > 110 ? t.quote.slice(0, 108).replace(/\s\S*$/, '') + '…' : t.quote.replace(/[.]$/, '')}”</button></article>)}
      {most && top !== null && <p>Oyunda {plays.length} seçiminin {most[top]} tanesinde {['işi kendin üstlendin', 'işi devrettin ya da erteledin', 'birlikte denedin'][top]}.</p>}
      {said.hint && <div className="nowDo"><b>{said.hint.line}</b><span>{said.hint.why}</span></div>}
      {said.undone?.text && <div className="nowDo"><b>{said.undone.text[0].toLocaleUpperCase('tr-TR') + said.undone.text.slice(1)}</b><span>{said.undone.why.replace('.', '')}, hâlâ bekliyor.</span></div>}
      <Envelopes all={envs} profile={profile} now={now} open={go} />
      <h3 className="nowHead">Aklındakiler</h3>
      {said.cards.map((c) => <One key={c.wish} c={c} sums={said.sums} moved={moved[c.wish]} now={now} open={() => { const n = profile.items.find((x) => x.id === c.id); if (n) show(n); }} watch={() => watch(c.wish)} deaf={() => deaf(c.wish)} />)}
      {!said.cards.length && <p>Anlattıklarında bir niyet geçince burada iki yolunu da yaşatacağım. Sormana gerek yok.</p>}
      {said.stay && (said.cards.length > 0 || said.missing.length < 2) && <article className="thought"><header><h3>Böyle devam edersen</h3></header><p>{said.stay.line}</p><button className="nLink" onClick={() => watch()}><Play /> Dünyanda izle</button></article>}
      {said.missing.length > 0 && said.cards.some((c) => c.road) && <p className="nowNote">{nameOf(said.missing)} henüz geçmedi. O yüzden bu hayatlar farklı {said.missing.length > 1 ? 'yaş ve alanlardan' : said.missing[0] === 'yaşın' ? 'yaşlardan' : 'alanlardan'} karışık.</p>}
      {(said.cards.length > 0 || said.missing.length < 2) && <p className="nowNote" aria-live="off">{busy ? 'Arkada yaşatılıyor: ' : 'Arkada yaşatıldı: '}<b>{lives.toLocaleString('tr-TR')}</b> hayat.</p>}
    </section>
  );
}

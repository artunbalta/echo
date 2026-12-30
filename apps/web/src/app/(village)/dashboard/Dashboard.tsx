'use client';
import { Diary } from './Diary';
import { Asking } from './Ask';
import { hearBy } from './far';
import { Say } from './Say';
import { DESK, gives, type Buy, type Gift, type Me } from '@/lib/desk/plans';
import { Limit } from './Limit';
import { Out, Whose } from './Whose';
import { Yours } from './Yours';
import { leavePlace, resume, saying, stand, type Half } from './place';
import { againAccount, flushAccount, forget, keepAccount, meet, moveUp, newer, openAccount, settleAccount, signedIn, tell, toStripe } from './account';
import { glance, met, nextUp, read as readEntry, READER, remembered, weave, withoutItem, workWith } from './journal';
import { doing, place as placeOf, unitName } from '@/lib/desk/people';
import { colleague, forWork, NOT, which, whose } from './mates';
import { Firm, Words } from './Firm';
import { busy } from './busy';
import { useFirm } from './useFirm';
import { answer as answered, type Ask, expecting, FEW, standing, toward } from './asks';
import { choices, dayOf, verdict } from './choice';
import { askRoad } from './value';
import { heading, review, type Review, type Source as Watched } from './outside';
import { withoutCalendar } from './almanac';
import { measure } from './measured';
import type { Kept } from './FromPhone';
import { cover, headline, matters } from './official';
import { listen } from './ahead';
import { dayIn, gaps, moveName, moves } from './move';
import { heldOf, holds, homeCity, plan as planOf } from './worlds';
import { ended, notYet, OWED, owed, pruned, moot } from './hinges';
import { useHinges } from './useHinges';
import { ideas as weekIdeas, duePlans, prunePlans, type Idea } from './decision';
import { Decide } from './Decide';
import { guessed, lost, MARK, pressed, season_, told as seasonTold, unsaid, unworded } from './sealed';
import { useSealed } from './useSealed';
import { useStraight } from './useStraight';
import { DOUBT, doubted, meantBy, righted, settled, undone } from './straight';
import { added, amend, drop, rename, vocabulary } from './card';
import { merge } from './gist';
import { You, type Spoken } from './You';
import { useVoice } from './useVoice';
import { graphItems, isTelling, onMap, touching } from './memory';
import { nearby, readBy, reads } from './nearby';
import { said as why, Settings } from './Settings';
import { Now } from './Now';
import { past as readPast } from './past';
import { envelopes, seal } from './seal';
import { ahead, crossed, CROSSED, fill, HEARD, heardOf, mend, unheard, ruled, standing as coming, strike, timed, uncrossed } from './agenda';
import { Agenda, FILLED, Fix } from './Filled';
import { useAhead } from './useAhead';
import { EXAMPLE, KEY as key, read as keptAt } from './stored';
import { putInto, untaught } from './taught';
import { keepTongue, ownTongue, turnTo } from './tongueOf';
import { setLang } from '@/lib/lang';
import { learn, learnt, worded } from './words';
import { useEffect, useMemo, useState, useRef, type ComponentProps, type ComponentType, type JSXElementConstructor } from 'react';
import dynamic from 'next/dynamic';
import brand from '@/components/Site.module.css';
import {
  BriefcaseBusiness,
  Building2,
  GraduationCap,
  Shapes,
  Activity,
  ArrowLeft,
  ArrowRight,
  Bell,
  Bookmark,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  Clock3,
  Compass,
  Command,
  ContactRound,
  Database,
  Download,
  FileText,
  Folder,
  Gamepad2,
  Goal,
  History,
  Inbox,
  Lightbulb,
  Link2,
  LoaderCircle,
  ListChecks,
  MapPin,
  Menu,
  MessageSquareText,
  MessagesSquare,
  NotebookPen,
  PanelLeft,
  PanelRight,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Trash2,
  UserRound,
  UsersRound,
  Volume2,
  VolumeX,
  Waypoints,
  X,
  type LucideIcon,
  Film,
} from 'lucide-react';
import {
  addBatch,
  alerts,
  canPlay,
  empty,
  example,
  broughtBy,
  kinds,
  shelfOf,
  lower,
  me,
  neighbors,
  owner,
  tieKey,
  thoughts,
  tieWords,
  written,
  shortDate,
  sources,
  uid,
  type Item,
  type Kind,
  type Profile,
  type Source,
} from './memory';
import { Graph } from './Graph';
import { paths } from './forecast';
import { Connect } from './Connect';
import { either, locale, tongue } from './tongue';

/** next's own type for this has no React types to stand on here, and lets any prop through. */
type Lazy<T extends JSXElementConstructor<any>> = ComponentType<ComponentProps<T>>; // eslint-disable-line @typescript-eslint/no-explicit-any
const PersonalWorld: Lazy<typeof import('./PersonalWorld').default> = dynamic(
  () => import('./PersonalWorld'),
  {
    ssr: false,
    loading: () => <div className="vLoading">{either('The village is opening…', 'Köy açılıyor…')}</div>,
  },
);
const Parallel: Lazy<typeof import('./Parallel').default> = dynamic(() => import('./Parallel'), {
  ssr: false,
  loading: () => <div className="vLoading">{either('Making the worlds…', 'Dünyalar kuruluyor…')}</div>,
});
const Choose: Lazy<typeof import('./Choose').default> = dynamic(() => import('./Choose'), {
  ssr: false,
  loading: () => <div className="vLoading">{either('Making your world…', 'Dünyan kuruluyor…')}</div>,
});
const Away: Lazy<typeof import('./Away').default> = dynamic(() => import('./Away'), {
  ssr: false,
  loading: () => <div className="vLoading">{either('Making your world…', 'Dünyan kuruluyor…')}</div>,
});
const Moving: Lazy<typeof import('./Moving').default> = dynamic(() => import('./Moving'), {
  ssr: false,
  loading: () => <div className="vLoading">{either('Making your world…', 'Dünyan kuruluyor…')}</div>,
});
const Deliver: Lazy<typeof import('./Deliver').default> = dynamic(() => import('./Deliver'), {
  ssr: false,
  loading: () => <div className="vLoading">{either('Making the village…', 'Köy kuruluyor…')}</div>,
});
const Numbers: Lazy<typeof import('./Numbers').default> = dynamic(() => import('./Numbers'), { ssr: false });
type Page = Kind | 'week' | 'graph' | 'sen' | 'game' | 'sirket' | 'inbox' | 'metrics' | 'all' | 'saved' | 'sources' | 'profile';
type Side = 'now' | 'notices' | 'detail' | 'ask' | 'saved' | 'history';
const labels: Record<Page, string> = {
  ...kinds,
  graph: either('Graph view', 'Grafik görünümü'),
sen: either('You', 'Sen'),
  week: either('This week', 'Bu hafta'),
  game: either('My world', 'Dünyam'),
  sirket: either('Company', 'Şirket'),
  inbox: either('Inbox', 'Gelen kutusu'),
  metrics: either('Metrics', 'Metrikler'),
  all: either('All records', 'Tüm kayıtlar'),
  saved: either('Saved', 'Kaydedilenler'),
  sources: either('Sources', 'Kaynaklar'),
  profile: either('Settings', 'Ayarlar'),
};
const icons: Record<Page, LucideIcon> = {
  career: BriefcaseBusiness,
  education: GraduationCap,
  skills: Shapes,
  graph: Waypoints,
  sen: UserRound,
  week: CalendarDays,
  game: Gamepad2,
  sirket: Building2,
  inbox: Inbox,
  metrics: Activity,
  all: Database,
  saved: Bookmark,
  sources: Link2,
  profile: Settings2,
  people: ContactRound,
  places: MapPin,
  groups: UsersRound,
  projects: Folder,
  goals: Goal,
  ideas: Lightbulb,
  decisions: ListChecks,
  events: CalendarDays,
  meetings: MessagesSquare,
  journal: NotebookPen,
  notes: FileText,
  plays: History,
};
const groups: [string, Page[]][] = [
  [either('My world', 'Dünyam'), ['people', 'places', 'groups', 'projects', 'goals']],
  [either('Memory', 'Hafıza'), ['meetings', 'events', 'journal', 'notes']],
  [either('Behaviour', 'Davranış'), ['decisions', 'ideas', 'plays', 'metrics']],
  [either('My past', 'Geçmişim'), ['career', 'education', 'skills']],
];
const right: [Side, string, LucideIcon][] = [
  ['now', either('Now', 'Şu an'), Compass],
  ['notices', either('Notifications', 'Bildirimler'), Bell],
  ['saved', either('Saved', 'Kaydedilenler'), Bookmark],
  ['history', either('Latest records', 'Son kayıtlar'), History],
  ['ask', either('Ask Forenod', 'Forenod’a sor'), MessageSquareText],
];
const initial: Page[] = ['graph', 'sen', 'game', 'week'];
function Icon({ page }: { page: Page }) {
  const C = icons[page];
  return <C />;
}
function fmt(n: number) {
  return n.toLocaleString(locale());
}
function Row({ n, onClick, as, why }: { n: Item; onClick: () => void; /** What it is to the one being looked at. */ as?: string; /** Where nobody said so: what it was worked out from. */ why?: string }) {
  return (
    <button className="rowItem" onClick={onClick}>
      <Icon page={shelfOf(n)} />
      <span>
        <strong>{worded(n.title)}</strong>
        <small>{worded(as || n.text) || kinds[shelfOf(n)]}{why && either(' · worked out by myself: ', ' · kendim çıkardım: ') + why.replace(/\.$/, '')}</small>
      </span>
      <small>{worded(broughtBy(n))}</small>
      <ChevronRight />
    </button>
  );
}
function Metrics({ p, go }: { p: Profile; go: (page: Page) => void }) {
  const plays = p.items.filter((n) => n.kind === 'plays' && n.choice !== undefined),
    results = p.items.filter((n) => n.result || n.actualChoice !== undefined),
    near = graphItems(p),
    by = touching(near);
  // What they really did is told of the thing itself, and not of the rehearsal.
  const really = (n: Item) => n.actualChoice ?? p.items.find((x) => x.kind !== 'plays' && (x.id === n.episode || n.links.includes(x.id)) && x.actualChoice !== undefined)?.actualChoice;
  const checked = plays.filter((n) => really(n) !== undefined);
  return (
    <div className="sheet">
      <h1>{either('Behaviour metrics', 'Davranış metrikleri')}</h1>
      <p>
        {plays.length}{either(' recorded rehearsals · ', ' kayıtlı prova · ')}{results.length}{either(' real outcomes', ' gerçek sonuç')}
      </p>
      <h2>{either('The ways you chose in rehearsals', 'Provalarda seçtiğin yollar')}</h2>
      {paths.map((label, i) => {
        const count = plays.filter((n) => n.choice === i).length;
        return (
          <button className="rowItem" onClick={() => go('plays')} key={label}>
            <span>
              {label}
              <i className="meter">
                <i style={{ width: (count / Math.max(1, plays.length)) * 100 + '%' }} />
              </i>
            </span>
            {count}
          </button>
        );
      })}
      <p>{either('Only the choices you saved in the game are counted.', 'Yalnızca kaydettiğin oyun seçimleri sayılır.')}</p>
      <h2>{either('Rehearsal and real life', 'Prova ve gerçek hayat')}</h2>
      <p>
        {checked.length
          ? either('In ' + checked.filter((n) => n.choice === really(n)).length + ' of ' + checked.length + ' comparisons you chose the way you rehearsed.', checked.length + ' karşılaştırmanın ' + checked.filter((n) => n.choice === really(n)).length + ' tanesinde provadaki yolu seçtin.')
          : either('When you tell me what you really did, I will compare it with the rehearsal.', 'Gerçekte ne yaptığını anlattığında provayla karşılaştıracağım.')}{' '}
        {either('The village’s neural network and your own decisions are used together. A real choice you tell of comes before the answer in the rehearsal. Automatic rounds are not in these numbers.', 'Köyün sinir ağı ve kişisel kararların birlikte kullanılır. Anlattığın gerçek seçim, provadaki yanıtın önüne geçer. Otomatik turlar bu sayılara girmez.')}
      </p>
      <button className="subtle" onClick={() => go('plays')}>
        {either('Open the game history', 'Oyun geçmişini aç')}
      </button>{' '}
      <button className="solid" onClick={() => go('game')}>
        {either('New rehearsal', 'Yeni prova')}
      </button>
      <h2>{either('By source', 'Kaynaklara göre dağılım')}</h2>
      {sources.map((s) => (
        <div key={s} className="rowItem">
          <span>{worded(s)}</span>
          {p.items.filter((n) => n.src === s).length}
        </div>
      ))}
      <h2>{either('Most connected', 'En çok bağlantısı olanlar')}</h2>
      {near
        .map((n) => ({ n, count: by.get(n.id)?.size ?? 0 }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5)
        .map(({ n, count }) => (
          <button key={n.id} onClick={() => go(n.kind)} className="rowItem">
            <Icon page={n.kind} />
            <span>{worded(n.title)}</span>
            {count}
          </button>
        ))}
    </div>
  );
}

const peopleOf = (p: Profile) => p.items.filter((n) => n.kind === 'people').map((n) => n.title);
export type DeskProps = { village: ComponentProps<typeof PersonalWorld>['village']; /** Whoever is signed in on the live site; nobody on one's own computer. */ me?: Me | null; /** Only looking at the example. */ guest?: boolean };
/** What it asks, as this desk says it (C186). */
const inOurs = <T extends Ask>(a: T): T => (tongue() === 'tr' ? a : { ...a, text: worded(a.text), why: worded(a.why), ...(a.pick ? { pick: a.pick.map(([k, v]) => [k, worded(v)]) } : {}) });
export default function Dashboard({ village, me: given = null, guest = false }: DeskProps) {
  const [acct, know] = useState(given), [trouble, setTrouble] = useState('');
  const [sample, setSample] = useState(false),
    [p, set] = useState<Profile>(() => empty('Ben')),
    [ready, loaded] = useState(false);
  const [tabs, tab] = useState<Page[]>(initial),
    [week, setWeek] = useState<{ idea?: Idea; focus?: string; at: number }>({ at: 0 }),
    [page, view] = useState<Page>('graph'),
    [past, trail] = useState<Page[]>([]),
    [future, next] = useState<Page[]>([]);
  const [side, sidebar] = useState<Side>('now'),
    [selected, mark] = useState(''),
    [scene, choose] = useState(''),
    [walking, walk] = useState(false),
    [wish, want] = useState<string>(),
    [weighing, weigh] = useState(''),
    [watched, watch] = useState<Watched[]>([]),
    [numbers, showNumbers] = useState(false);
  const [source, pick] = useState<Source | Kept>(),
    [modal, dialog] = useState<'' | 'search' | 'edit' | 'tabs' | 'remove' | 'reset'>(''),
    [query, search] = useState('');
  const [left, leftOpen] = useState(true),
    [rightOpen, expand] = useState(true),
    [compact, narrow] = useState(false),
    [collapsed, fold] = useState<string[]>([]),
    [filter, change] = useState('Tümü');
  const [toast, msg] = useState(''),
    [now, time] = useState(0),
    [sound, volume] = useState(false),
    [ask, question] = useState(''),
    [answer, send] = useState('');
  /** What was half said when the page was opened afresh. */
  const [half, halve] = useState<Half>();
  const el = useRef<HTMLDivElement>(null),
    noticeTimer = useRef(0),
    lent = useRef(false),
    came = useRef(false);
  /** The company they are in, if any; whether there is a door to one for them. */
  const { firm, own, again, invite, order, decline, look } = useFirm(acct, sample, know, () => open('sirket')),
    office = !!firm || !!invite || (!!acct && !sample && (!!acct.company || acct.plan === 'company' || acct.plan === 'unlimited'));
  const [passing, pass] = useState('');
  useEffect(() => workWith(sample ? null : firm, own), [firm, own, sample]);
  const { seed, k, seaLevel, peakElevation, radiusKm, commons } = village,
    place = useRef({ seed, k, seaLevel, peakElevation, radiusKm, commons }).current;
  const items = p.items,
    nodes = [owner(p), ...items],
    active = nodes.find((n) => n.id === selected);
  /** What their plan holds. The example shows all of it, and on one's own computer nothing is held back. */
  const may = (g: Gift) => sample || !acct || gives(acct.plan, g),
    plans = () => open('profile'),
    /** Straight to the page to pay on where it can be bought, and to the plans where it cannot yet. */
    buy = async (plan: Buy) => {
      if (!acct?.sells) return plans();
      alertUser(either('Opening the payment page…', 'Ödeme sayfası açılıyor…'), 9000);
      const r = await toStripe({ op: 'ode', plan });
      if (r) alertUser('me' in r ? DESK[r.me.plan].name + either(' is open.', ' açık.') : why(r.error));
      if (r && 'me' in r) know(r.me);
    };
  /** Listenings left to them; no end to it where nobody counts, or where there is no reader. */
  const leftOver = (m: Me | null) => (m?.reader && DESK[m.plan].credits !== null ? Math.max(0, DESK[m.plan].credits! - m.used) : Infinity),
    listens = leftOver(acct),
    out = !sample && listens <= 0;
  const personal = useRef(empty('Ben')),
    shown = useRef(sample);
  shown.current = sample;
  const notices = alerts(p, sample, now);
  const visible = notices.filter(
    (n) => filter === 'Tümü' || (filter === 'Prova' ? n.type === 'play' : n.type === 'task'),
  );
  const byPage = (id: Page) =>
    id === 'all'
      ? items
      : id === 'saved'
        ? items.filter((n) => p.saved.includes(n.id))
        : items.filter((n) => shelfOf(n) === id);
  const count = (id: Page) => (id === 'week' ? duePlans(p, now).length || null : id === 'metrics' || id === 'sen' || id === 'sirket' ? null : id === 'inbox' ? notices.length : ['events', 'meetings', 'goals', 'decisions', 'ideas', 'projects'].includes(id) ? (({ mine, next, loose }) => (id === 'meetings' ? mine : [...next, ...loose]).length)(coming(p, id as Kind, now)) : byPage(id).length);
  const mapped = useMemo(() => graphItems(p), [p]),
    drawn = useMemo(() => onMap(mapped), [mapped]),
    connections = drawn.reduce((s, n) => s + n.links.length, 0);
  function alertUser(text: string, ms = 3500) {
    msg(text);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => msg(''), ms);
  }
  function read(demo: boolean) {
    return keptAt(demo) ?? (demo ? example() : empty('Ben'));
  }
  useEffect(() => {
    let gone = false;
    async function wake() {
      let demo = false;
      try {
        demo = guest || (localStorage.getItem(key + 'mode') === 'example' && hash !== '#ben');
        if (!demo) localStorage.setItem(key + 'mode', 'self');
        personal.current = read(false);
      } catch {
        alertUser(either('The local memory could not be read.', 'Yerel hafıza okunamadı.'));
      }
      // On their own computer the desk is also a file, and any browser there opens onto the same person.
      signedIn(guest ? null : given, { elsewhere: (theirs) => { const [now, had] = meet(theirs, personal.current, ...(before.current ? [before.current] : [])); if (had) before.current = had; persist(now, false); }, trouble: setTrouble });
      hearBy(!guest && !!given?.ear);
      readBy(!guest && !!given?.reader, (used) => {
        know((m) => m && { ...m, used: used ?? DESK[m.plan].credits ?? m.used });
        if (used === null) alertUser(either('Your credit is used up. What you tell is kept.', 'Kredin bitti. Anlattıkların saklanıyor.'));
      });
      const { profile: file, first } = guest ? { profile: null, first: false } : await openAccount(keptAt(false));
if (gone) return;
      // Another of their browsers chose another language for it since.
      const speaks = guest ? undefined : ownTongue(file); if (speaks && speaks !== tongue() && turnTo(given?.id ?? 'bura', speaks)) return;
      learn(file?.words);
      personal.current = fill(file ?? empty('Ben'));
      if (given && personal.current.name === 'Ben') personal.current = { ...personal.current, name: given.name };
      // What an earlier reader read, or was interrupted at, is read again by the one there is now.
      if (nearby())
        personal.current = {
          ...personal.current,
          items: personal.current.items.map((n) =>
            (n.story || (n.kind === 'journal' && n.analysis === 'done')) && (n.read ?? 0) < READER
              ? { ...n, analysis: 'pending' }
              : n,
          ),
        };
      // What could not be read before is read now; so is what only the rules have read, before there was an account or while no reader stood by: the story and the last days.
      else if (given?.reader && leftOver(given) > 0) {
        const days = new Set(personal.current.items.filter((n) => n.kind === 'journal').slice(0, 5).map((n) => n.id));
        personal.current = {
          ...personal.current,
          items: personal.current.items.map((n) => (n.analysis === 'failed' || (n.analysis && (first || n.read === 0) && (n.story || days.has(n.id))) ? { ...n, analysis: 'pending', ...(n.waits ? { waits: undefined } : { read: undefined, todo: undefined }) } : n)),
        };
      }
      // A story that was being told when the page went is finished where it was cut; a day or an answer waits in its box.
      const cut = here.half && !here.half.typed && here.half.slot !== 'gun' && !here.half.slot.startsWith('soru.') ? here.half : undefined;
      if (cut) {
        personal.current = { ...personal.current, items: personal.current.items.map((n) => (n.story && n.analysis === undefined && !n.waits ? { ...n, analysis: 'pending', todo: (n.read ?? 0) >= READER ? [...(n.todo ?? []), cut.words] : undefined } : n)) };
        saying('', '');
      } else if (here.half && !demo) {
        halve(here.half);
        if (here.half.slot === 'gecmis') setTelling(true);
      }
      try {
        if (file) localStorage.setItem(key + 'self', JSON.stringify(personal.current));
      } catch {
        /* the file has it */
      }
      setSample(demo);
      set(demo ? read(true) : personal.current);
      if (hash === '#ben' && !personal.current.items.some((n) => n.story)) setTelling(true);
      loaded(true);
      if (given && paid) {
        const open = paid === 'evet' && given.plan !== 'free';
        alertUser(open ? either('Your payment came through. ', 'Ödemen geldi. ') + DESK[given.plan].name + either(' is open.', ' açık.') : paid === 'hayir' ? either('The payment was not completed.', 'Ödeme tamamlanmadı.') : either('I am checking your payment. Your plan will open in a moment.', 'Ödemene bakıyorum, planın birazdan açılır.'), 7000);
        // Paid, and Stripe had not answered yet: it is asked once more, and the desk opens with what they bought.
        if (!open && paid !== 'hayir') setTimeout(async () => { const r = await tell({ op: 'ben' }); if (!gone && r.ok && r.data.me && r.data.me.plan !== given.plan) location.reload(); }, 8000);
      }
    }
    // Said once, and not again when the page is opened afresh.
    const paid = new URLSearchParams(location.search).get('odeme');
    if (paid) window.history.replaceState(null, '', location.pathname + location.hash);
    // A page they were sent to comes first; then the one they were on.
    const here = resume(guest ? 'ornek' : (given?.id ?? 'ben')), hash = location.hash, to = ({ '#sen': 'sen', '#sirket': 'sirket', '#ayarlar': 'profile', '#hafta': 'week', '#week': 'week', '#dunyam': 'game' } as Record<string, Page>)[hash] ?? (hash === '#ben' ? 'graph' : (here.page as Page | undefined));
    if (['#sen', '#sirket', '#ayarlar', '#dunyam', '#ben', '#hafta', '#week'].includes(hash)) window.history.replaceState(null, '', location.pathname + location.search);
    void wake();
    if (to === 'game') {
      view('game');
      lent.current = true;
    } else if (to && to !== 'graph' && to in labels) open(to);
    const fit = () => {
      const width = window.innerWidth;
      const small = width < 930;
      el.current?.style.setProperty(
        '--deskScale',
        String(small ? 1 : Math.max(0.64, Math.min(width / 1600, 1.13))),
      );
      narrow(small);
      leftOpen(!small);
      expand(!small && !lent.current);
    };
    fit();
    window.addEventListener('resize', fit);
    time(Date.now());
    const t = window.setInterval(() => time(Date.now()), 30000);
    window.addEventListener('pagehide', flushAccount);
    // What was told with no line goes, and is read, when there is one again.
    const back = () => {
      againAccount();
      if (reads() && personal.current.items.some((n) => n.analysis === 'failed' && !n.waits)) persist({ ...personal.current, items: personal.current.items.map((n) => (n.analysis === 'failed' && !n.waits ? { ...n, analysis: 'pending' } : n)) }, false);
    };
    window.addEventListener('online', back);
    return () => {
      gone = true;
      window.removeEventListener('online', back);
      window.removeEventListener('pagehide', flushAccount);
      window.removeEventListener('resize', fit);
      clearInterval(t);
      clearTimeout(noticeTimer.current);
    };
  }, []);
  useEffect(() => stand(page), [page]);
  // It is in its box now, and is not laid there a second time.
  useEffect(() => {
    if (ready && half && (page === 'sen' || half.slot === 'gun' || half.slot === 'gecmis')) halve(undefined);
  }, [ready, half, page]);
/** On a desk that speaks English that is written on it, and what was put into English stays beside what it was made from (C186). */
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const spoke = (given: Profile, demo: boolean): Profile => { /* Where they are, for what is counted while the desk is closed (C190). */ const data = demo || !zone || given.zone === zone ? given : { ...given, zone }; return tongue() === 'tr' || demo ? data : { ...data, lang: data.lang ?? 'en', ...(learnt() ? { words: learnt() } : {}) }; };
  function persist(data: Profile, demo = sample) {
    // Whatever changed in the pages, the calendar and the shelves are what the pages now say.
    const fit = prunePlans(pruned(spoke(data, demo))), updated = newer(fill(fit.sealed ? { ...fit, sealed: unworded(fit.sealed, new Set(fit.items.map((n) => n.id))) } : fit));
    try {
      localStorage.setItem(key + (demo ? EXAMPLE : 'self'), JSON.stringify(updated));
      if (!demo) {
        personal.current = updated;
        keepAccount(updated);
      }
      // What is finished in the background while the example is open is kept, not shown over it.
      if (demo === shown.current) set(updated);
      return true;
    } catch {
      alertUser(either('Could not save to the browser. Check the free space.', 'Tarayıcıya kaydedilemedi. Boş alanı kontrol et.'));
      return false;
    }
  }
  function switchTo(demo: boolean) {
    setWeek({ at: 0 });
    const data = read(demo);
    set(data);
    setSample(demo);
    localStorage.setItem(key + 'mode', demo ? 'example' : 'self');
    mark('');
    choose('');
    weigh('');
    pick(undefined);
    view('graph');
    tab(initial);
    trail([]);
    next([]);
    sidebar('now');
    send('');
    question('');
    search('');
    dialog('');
    change('Tümü');
    expand(!compact);
    leftOpen(!compact);
  }
  /** A choice is closed where it was opened: on the map, if that is where they were. */
  function shut() {
    if (came.current && page === 'game' && past.length) back();
    else weigh('');
  }
  function openWeek(idea?: Idea, focus?: string) {
    setWeek({ idea, focus, at: Date.now() });
    open('week');
  }
  function open(id: Page, history = true) {
    if (id !== 'week' && page === 'week') setWeek({ at: 0 });
    if (id !== 'game' && page === 'game') {
      choose('');
      walk(false);
      weigh('');
    }
    if (id !== page && history) {
      trail([...past, page]);
      next([]);
    }
    if (id === 'sources') pick(undefined);
    // The worlds get the room of the panel beside them, and give it back.
    if (id === 'game' && page !== 'game' && rightOpen) {
      lent.current = true;
      expand(false);
    } else if (id !== 'game' && page === 'game' && lent.current) {
      lent.current = false;
      expand(true);
    }
    view(id);
    if (!tabs.includes(id)) tab([...tabs, id]);
    dialog('');
    if (compact) {
      leftOpen(false);
      expand(false);
    }
  }
  function back() {
    if (past.length) {
      next([page, ...future]);
      trail(past.slice(0, -1));
      open(past[past.length - 1], false);
    }
  }
  function forward() {
    if (future.length) {
      trail([...past, page]);
      next(future.slice(1));
      open(future[0], false);
    }
  }
  function closeTab(id: Page) {
    const rest = tabs.filter((t) => t !== id);
    tab(rest.length ? rest : ['graph']);
    if (id === page) open(rest.at(-1) ?? 'graph');
  }
  function panel(id: Side) {
    sidebar(id);
    expand(true);
    if (compact) leftOpen(false);
  }
  function detail(n: Item) {
    mark(n.id);
    panel('detail');
    dialog('');
  }
  function play(n?: Item) {
    choose(n?.id || '');
    weigh('');
    open('game');
  }
  function start(kind: 'search' | 'edit' | 'tabs') {
    search('');
    dialog(kind);
  }
  function note(n: Item) {
    if (!sample && n.analysis && n.text !== active?.text) {
      n.analysis = out ? 'failed' : 'pending';
      n.waits = out || undefined;
      n.links = n.links.filter((id) => !n.autoLinks?.includes(id));
      n.autoLinks = [];
      n.ties = [];
      n.parts = n.todo = n.read = n.news = undefined;
      n.plans = out ? undefined : ruled(n, peopleOf(p));
      n.autoTitle = n.autoTitle && n.title === active?.title;
    }
    if (n.derived) n.derived = false;
    if (persist(addBatch(p, [n]))) {
      detail(n);
      alertUser(either('Saved to memory', 'Hafızaya kaydedildi'));
    }
  }
  /** Put right where the desk got it wrong: a name everywhere it stands, a day on the calendar, or the words themselves. */
  function fix(n: Item, to: { title: string; text?: string; at?: number }) {
    if (n.filled) {
      if (persist(mend(p, n.id, to))) dialog('');
    } else if (n.derived && to.text === undefined) {
      if (persist(rename(p, n.id, to.title))) dialog('');
    } else note({ ...n, title: to.title, text: to.text ?? n.text, at: to.at ? new Date(to.at).toISOString() : n.at });
  }
  function toggleSave(id: string) {
    persist({ ...p, saved: p.saved.includes(id) ? p.saved.filter((x) => x !== id) : [...p.saved, id] });
  }
  const [recentDiary, rememberDiary] = useState(''),
    [telling, setTelling] = useState(false);
  // Read and lived again behind every change; nobody asks for it.
  const heard = useMemo(() => (p.items.some((n) => n.waits && !n.story) ? { ...p, items: p.items.filter((n) => !n.waits || n.story) } : p), [p]);
const mind = useAhead(heard, ready, sample);
  // Titles and questions that were written before this desk spoke English are put into it once, behind everything else.
  useEffect(() => {
    if (tongue() === 'tr' || !ready || sample || out || !reads()) return; const ctl = new AbortController(), t = setTimeout(() => { const now = personal.current, list = untaught(now); if (list.length) void putInto(list, now.items.filter((n) => n.story).map((n) => n.text).join('\n'), ctl.signal).then((ok) => { if (ok && !ctl.signal.aborted) persist({ ...personal.current }, false); }); }, 2500);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [p.items, p.hinges, ready, sample, out]);
  /** The language it speaks, chosen in the settings: the whole of it is made again in that one. */
  async function speak(t: 'en' | 'tr') {
    if (t === tongue()) return; setLang(t); if (guest) return location.reload();
    persist({ ...personal.current, lang: t }, false); await settleAccount(); keepTongue(given?.id ?? 'bura', t); turnTo(given?.id ?? 'bura', t, true);
  }
  // The day there is a listening again, everything that waited for one is read.
  useEffect(() => {
    if (ready && !sample && acct && !out && personal.current.items.some((n) => n.waits)) persist({ ...personal.current, items: personal.current.items.map((n) => (n.waits ? { ...n, waits: undefined, analysis: 'pending' } : n)) }, false);
  }, [out, ready, sample]);
  const pending = sample ? undefined : nextUp(items),
    // What is open in their life, and the months ahead of it: looked for once the pages themselves have been read.
    // Then the whole map is held against everything that was told, before anything is made of it.
    unsure = useStraight(p, ready && !sample, !!pending || telling, () => personal.current, (now) => persist(now, false)),
    worlds = useHinges(p, ready && !sample, /* The first time nobody waits for the pages: it is read beside them. */ ((!!pending || unsure) && !!p.hinges?.life) || telling, () => personal.current, (now) => persist(now, false)),
    opens = useMemo(() => (planOf(p, Date.now())?.hinges ?? []).filter((h) => !moot(p, h)), [p.hinges, p.items, p.deaf, p.words]),
    begun = useRef(new Map<string, number>());
  // What it holds of the coming months is closed before anybody knows, and opened once it is known.
  useSealed(p, ready && !sample && !telling, () => personal.current, (now) => persist(now, false));
  useEffect(() => {
    if (!pending) return;
    // Begun over and over without an end: it is left as it is, and read again when they press for it.
    const mark = pending.id + pending.text, times = (begun.current.get(mark) ?? 0) + 1;
    begun.current.set(mark, times > 8 ? 0 : times);
    if (times > 8) return void persist({ ...personal.current, items: personal.current.items.map((n) => (n.id === pending.id ? { ...n, analysis: 'failed' as const } : n)) }, false);
    const ctl = new AbortController();
    void readEntry(() => personal.current, pending.id, ctl.signal, (now) => persist(now, false));
    return () => ctl.abort();
  }, [pending?.id, pending?.text]);
  const story = sample ? undefined : items.find((n) => n.story);
  /** The desk as it was before this telling began. */
  const before = useRef<Profile | null>(null);
  /** Their life so far, as it is being told: every piece is kept, put on the map and lived at once. `topic` is where on the card it was said. */
  function tellStory(said: string, src: Item['src'], done: boolean, topic?: string) {
    const at = Date.now();
    before.current ??= personal.current;
    const old = before.current.items.find((n) => n.story),
      now = personal.current.items.find((n) => n.story),
      text = written(said.trim(), personal.current.fixes).slice(0, Math.max(0, 120000 - (old?.text.length ?? 0)));
    if (!text) return false;
    // Nothing is left to listen with: it is written down where it belongs, and waits.
    if (out) {
      const kept = added(old ?? { id: 'u-gecmis', kind: 'notes', links: [me], story: true, title: either('My past', 'Geçmişim'), src, text: '', at: '' }, text, topic, at),
        entry: Item = { ...kept, at: new Date(at).toISOString(), analysis: 'failed', waits: true, todo: (old?.read ?? 0) >= READER ? [...(old?.todo ?? []), text] : undefined };
      if (done) before.current = null;
      if (!persist({ ...personal.current, items: [entry, ...personal.current.items.filter((n) => n.id !== entry.id)] }, false)) return false;
      if (done) rememberDiary(entry.id);
      return true;
    }
    const whole = added(old ?? { id: 'u-gecmis', kind: 'notes', links: [me], story: true, title: either('My past', 'Geçmişim'), src, text: '', at: '' }, text, topic, at),
      entry: Item = { ...whole, at: new Date(at).toISOString(), links: now?.links ?? whole.links, autoLinks: now?.autoLinks, ties: now?.ties, analysis: undefined, waits: undefined },
      told = readPast(entry.text, new Date(at).getFullYear()),
      had = old ? remembered(before.current, old) : { things: [], ties: [] },
      base = { ...personal.current, items: [entry, ...personal.current.items.filter((n) => n.id !== entry.id)] };
    if (base.name === 'Ben' && told.name) base.name = told.name;
    const next = weave(base, entry, merge(had, glance(entry, text, met(base, entry))), told.people, false);
    if (done) {
      const kept = old?.seals ?? [],
        fresh = seal(next, told.aims.map((a) => a.quote).join(' '), at, entry.id, 45, { kept: told.kept.length, left: told.left.length });
      next.items = next.items.map((n) =>
        n.id === entry.id
          ? {
              ...n,
              analysis: 'pending',
              plans: [...(old?.plans ?? []), ...ruled({ text, at: entry.at, story: true }, peopleOf(next))],
              // Only what is new is read, where the rest has been.
              todo: (old?.read ?? 0) >= READER ? [...(old?.todo ?? []), text] : undefined,
              seals: [
                ...kept,
                ...fresh.filter((s) => !kept.some((k) => k.text === s.text)).map((s, i) => ({ ...s, id: s.id + '.' + at + '.' + i })),
              ],
            }
          : n,
      );
      before.current = null;
    }
    if (!persist(next, false)) return false;
    if (done) rememberDiary(entry.id);
    return true;
  }
  /** They thought better of it: as it was before they began. */
  function untell() {
    if (before.current) persist(before.current, false);
    before.current = null;
  }
  function saveDiary(said: string, src: Item['src'] = 'El ile') {
    const text = written(said, personal.current.fixes);
    const entry: Item = {
      id: 'u-' + uid(),
      title: (src === 'El ile' ? either('Diary · ', 'Günlük · ') : either('Voice diary · ', 'Sesli günlük · ')) + new Date().toLocaleDateString(locale()),
      kind: 'journal',
      text,
      src,
      at: new Date().toISOString(),
      links: [me],
      ...(out ? { analysis: 'failed' as const, waits: true as const } : { analysis: 'pending' as const }),
      autoTitle: true,
    };
    const life = personal.current.items.find((n) => n.story),
      told = life && readPast(life.text, new Date(life.at).getFullYear());
    // Whatever they say they will do gets its envelope here, before anything is known of it.
    if (!out) entry.plans = ruled(entry, peopleOf(personal.current));
    if (!out) entry.seals = seal(personal.current, text, Date.now(), entry.id, 14, told && { kept: told.kept.length, left: told.left.length });
    if (!persist(addBatch(personal.current, [entry]), false)) return false;
    if (sample) {
      switchTo(false);
      if (page === 'game') {
        view('game');
        choose('');
      }
    }
    rememberDiary(entry.id);
    return true;
  }
  /** What it could not work out by itself; what a choice of theirs waits for comes first. */
  // The same for everybody; who it matters to is worked out here, and nothing of theirs goes with the question.
  useEffect(() => {
    if (!ready || sample) return;
    let gone = false;
    let later: ReturnType<typeof setTimeout> | undefined;
    // Where a page was due it is being looked at now; what came of it is asked for once more.
    const ask = (again: boolean) => void fetch('/api/dashboard/disari').then((r) => (r.ok ? r.json() : null)).then((l) => { if (gone || !Array.isArray(l?.sources)) return; watch(l.sources); if (l.looking && again) later = setTimeout(() => ask(false), 12_000); }).catch(() => {});
    ask(true);
    return () => { gone = true; clearTimeout(later); };
  }, [ready, sample]);
  const news = useMemo(() => (sample ? [] : watched.map((s) => review(p, s, Date.now())).filter((r): r is Review => !!r).sort((a, b) => b.score - a.score)), [p, watched, sample]);
  const rules = useMemo(() => (sample || !watched.length ? [] : matters(p, watched, Date.now())), [p, watched, sample]), where_ = useMemo(() => (sample || !watched.length ? null : cover(p, watched, Date.now())), [p, watched, sample]);
  const going = useMemo(() => (sample ? [] : moves(p, Date.now(), homeCity(p, listen(p, Date.now())), Intl.DateTimeFormat().resolvedOptions().timeZone)), [p, sample]);
  const hours = useMemo(() => choices(p, Date.now()).filter((c) => !c.over), [p]),
    // How long the way is, only where the answer would change what fits.
    road = [askRoad(hours[0])].filter((a) => a && !p.deaf?.['soru.' + a.id]) as (Ask & { item: string })[];
  const options = useMemo(() => weekIdeas(p, now || Date.now(), hours, opens), [p, now, hours, opens]);
  const pendingWeek = duePlans(p, now)[0];
  const recentWeek = recentDiary && options.find((x) => x.draft.sources.includes(recentDiary));
  const weekPrompt = pendingWeek ? either('How did it go?', 'Nasıl geçti?') : either('Compare two paths', 'İki yolu karşılaştır');
  const weekTitle = pendingWeek?.title || options[0]?.draft.goal || either('Make room for a goal this week', 'Bu hafta bir hedefe zaman ayır');
  /** An open end whose day has come and gone. */
  const over = sample || !may('asks') ? undefined : owed(p, Date.now()), gone_ = over && { ...over, at: 0 }, late_ = sample || !may('asks') ? undefined : unheard(p, Date.now()), lost_ = sample || !may('asks') ? undefined : lost(p, Date.now()), crossed_ = sample || !may('asks') ? undefined : crossed(p, Date.now());
  const open3: (Ask & { item?: string })[] = sample || !may('asks') ? [] : [...(gone_ ? [gone_] : []), ...(late_ ? [{ ...late_, at: 0 }] : []), ...(lost_ ? [{ ...lost_, at: 0 }] : []), ...(crossed_ ? [{ ...crossed_, at: 0 }] : []), ...doubted(p), ...road, ...whose(p, firm, own), ...standing(p)].slice(0, FEW).map(inOurs),
    // An answer would only wait as well; one that is pressed needs no listening.
    asks = out ? open3.filter((a) => a.id === gone_?.id || a.id === late_?.id || a.id === lost_?.id || a.id === crossed_?.id || a.id.startsWith(DOUBT)) : open3,
    later = sample || out || !may('asks') ? undefined : expecting(p);
  /** Asked once, when there is a first day of theirs to write of (C190). */
  const asksMorning = acct && acct.letters && acct.yes && !acct.morning && !sample && !p.deaf?.['soru.sabah'] && ahead(p, Date.now(), 14).some((n) => n.filled) ? {
    yes: () => void (async () => { persist({ ...personal.current, deaf: { ...personal.current.deaf, ['soru.sabah']: Date.now() } }, false); await settleAccount(); const r = await tell({ op: 'mektup', hour: 8 }); if (r.ok) know(r.data.me); alertUser(r.ok ? either('I will write at 8. You can change it in Settings.', 'Sabah 8’de yazarım. Ayarlar’dan değiştirirsin.') : why(r.error)); })(),
    no: () => persist({ ...personal.current, deaf: { ...personal.current.deaf, ['soru.sabah']: Date.now() } }, false),
  } : undefined;
  /** What is at the top of the map on a phone: a question answered with one press before anything else, then what is next (C190). */
  const strip: Ask | undefined = gone_ ?? (late_ && { ...late_, at: 0 }) ?? (asksMorning && !out ? { id: 'sabah', at: 0, why: '', text: either('Shall I write to you in the morning when the day has something in it?', 'Günün bir işi varsa sabah sana yazayım mı?'), pick: [['1', either('Yes, at 8:00', 'Evet, 08.00’de')], ['0', either('No', 'Hayır')]] } : undefined), soon = sample ? [] : ahead(p, Date.now(), 3);
  /** Where their listenings end: what the desk has learned by then and what waits, in their own numbers. */
  const wall = out && acct ? { plan: acct.plan, asked: acct.asked, people: items.filter((n) => n.kind === 'people').length, plans: items.filter((n) => n.filled).length, asks: open3.length, waits: items.filter((n) => n.waits).length, sells: acct.sells, go: () => void buy(acct.plan === 'pro' ? 'ultra' : 'pro') } : undefined;
  /** Who somebody on their map is in the company, as they say it is. */
  const meanFor = (item: string, who: string) => persist({ ...personal.current, team: { ...personal.current.team, [item]: who } }, false);
  /** One of the answers there are was pressed. */
  function press(a: Ask & { item?: string }, what: string) {
    if (a.id.startsWith(DOUBT)) return persist(settled(personal.current, a.id, what, Date.now()), false);
    if (a.id.startsWith(MARK)) return persist(pressed(personal.current, a.id, what, Date.now()), false);
    if (a.id.startsWith(CROSSED)) return persist(uncrossed(personal.current, a.id, what === '1'), false);
    if (a.id.startsWith(HEARD)) {
      const h = heardOf(personal.current, a.id, what === '1'); if (!h) return false;
      if (what === '1') alertUser(either('Noted. Tell me how it went if you like.', 'Not ettim. İstersen nasıl geçtiğini anlat.'));
      return persist(addBatch({ ...personal.current, deaf: { ...personal.current.deaf, ['soru.' + a.id]: Date.now() } }, [{ id: 'u-' + uid(), title: either('Diary · ', 'Günlük · ') + new Date().toLocaleDateString(locale()), kind: 'journal', text: h.text, news: h.news, src: 'El ile', at: new Date().toISOString(), links: [me], analysis: 'done', read: READER, autoTitle: true }]), false);
    }
    if (!a.id.startsWith(OWED)) return a.item ? meanFor(a.item, what) : false;
    const due = owed(personal.current, Date.now()), now = Date.now();
    if (!due || due.id !== a.id) return false;
    if (what === '-') {
      alertUser(either('All right, I will ask again in two weeks.', 'Tamam, iki hafta sonra yine sorarım.'));
      return persist(notYet(personal.current, due.hinge, now), false);
    }
    // It is theirs, said with a press: it stands among their days in the same words, and what it changes is read from there.
    const side = what === '1' ? 1 : 0, name = due.pick[side][1], was = ended(personal.current, due.hinge, side, now, heldOf(personal.current, now, due.hinge, side));
    alertUser(either('Noted. I am making the months ahead again with this in mind.', 'Not ettim, önündeki ayları buna göre yeniden kuruyorum.'));
    return persist(addBatch(was, [{ id: 'u-' + uid(), title: either('Diary · ', 'Günlük · ') + new Date().toLocaleDateString(locale()), kind: 'journal', text: `${worded(due.text)} ${worded(name)}.`, src: 'El ile', at: new Date().toISOString(), links: [me], analysis: 'done', read: READER, autoTitle: true }]), false);
  }
  /** Asked since the desk was opened: one that is being answered may have left the list by the time the answer is there. */
  const asked = useRef(new Map<string, Ask & { item?: string }>());
  for (const a of asks) asked.current.set(a.id, a);
  /** What it asked to have cleared up, answered: kept with the question, where that came from, and not asked again. */
  function reply(id: string, said: string, src: Item['src']) {
    const a = asks.find((x) => x.id === id) ?? asked.current.get(id);
    if (!a || !said.trim()) return false;
    if (id.startsWith(DOUBT)) {
      const what = meantBy(personal.current, id, said);
      return !!what && persist(settled(personal.current, id, what, Date.now()), false);
    }
    if (a.pick && !a.id.startsWith(OWED) && !a.id.startsWith(HEARD)) {
      const who = firm && which(firm, own, items.find((n) => n.id === a.item)?.title ?? '', said);
      return !!who && !!a.item && meanFor(a.item, who);
    }
    const text = answered(a.text, said),
      ok = !a.id.startsWith(OWED) && !a.id.startsWith(HEARD) && (!a.item || personal.current.items.find((n) => n.id === a.item)?.story) ? tellStory(text, src, true) : saveDiary(text, src);
    if (ok) persist({ ...personal.current, deaf: { ...personal.current.deaf, ['soru.' + id]: Date.now() } }, false);
    return ok;
  }
  /** Where on the card what is being said will go. */
  const [at, setAt] = useState<Spoken | ''>(''),
    where = useRef<Spoken | ''>(''),
    [talking, setTalking] = useState(false);
  where.current = at;
  const mic = useVoice(
    (text, by) => {
      const ok = put(where.current, text, by);
      if (ok) setAt('');
      return ok;
    },
    (text) => {
      if (where.current !== 'gun' && !where.current.startsWith('soru.')) tellStory(text, 'Ses', false, where.current || undefined);
    },
    { names: () => vocabulary(personal.current), slot: () => where.current || 'gecmis' },
  );
  function put(a: Spoken | '', text: string, by: Item['src']) {
    return a === 'gun' ? saveDiary(text, by) : a.startsWith('soru.') ? reply(a.slice(5), text, by) : tellStory(text, by, true, a || undefined);
  }
  function hushCard() {
    mic.cancel();
    if (where.current !== 'gun' && !where.current.startsWith('soru.')) untell();
    setAt('');
  }
  // Going elsewhere with the microphone open is the end of what was being said, not the loss of it.
  useEffect(() => {
    if (page === 'sen' && !sample) return;
    if (mic.active) void mic.start();
    else if (mic.state === 'asking' || mic.state === 'error') hushCard();
    else if (mic.state === 'idle') setAt('');
  }, [page, sample]);
  function remove(n: Item) {
    if (persist(n.filled ? strike(p, n.id) : withoutItem(p, n.id))) {
      mark('');
      sidebar('now');
      dialog('');
    }
  }
  function importItems(list: Item[], name?: string) {
    const updated = addBatch(
      personal.current,
      list.map((n) =>
        (n.src === 'Granola' || n.src === 'Whisper') &&
        n.text &&
        ['meetings', 'journal', 'notes'].includes(n.kind)
          ? { ...n, analysis: 'pending' }
          : n,
      ),
    );
    if (name) updated.name = name.trim().slice(0, 48);
    if (!persist(updated, false)) return;
    const days = list.length > 0 && list.every((n) => n.src === 'Takvim');
    if (sample) switchTo(false);
    else open(days ? 'events' : 'graph');
    const last = list.at(-1);
    if (last && !compact && !days)
      detail(
        updated.items.find(
          (n) => n.id === last.id || (!!last.external && n.external === last.external && n.src === last.src),
        ) || last,
      );
    alertUser(new Set(list.map((n) => n.external || n.id)).size + either(' records went into your personal profile', ' kayıt kişisel profiline işlendi'));
  }
  function beep() {
    if (!sound) return;
    const audio = new AudioContext();
    const osc = audio.createOscillator(),
      gain = audio.createGain();
    osc.connect(gain);
    gain.connect(audio.destination);
    gain.gain.value = 0.025;
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.18);
    osc.start();
    osc.stop(audio.currentTime + 0.2);
    osc.onended = () => void audio.close();
  }
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (modal) dialog('');
        else if (compact) {
          leftOpen(false);
          expand(false);
        } else if (side === 'detail') {
          sidebar('now');
          mark('');
        }
        return;
      }
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        start('search');
      }
    }
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [modal, side, compact]);
  useEffect(() => {
    el.current?.querySelector('.chosenTab')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [page]);
  const tabList = (Object.keys(labels) as Page[]).filter((id) => office || id !== 'sirket');
  function nav(id: Page, amount = false) {
    return (
      <button key={id} className={'navItem ' + (page === id ? 'current' : '')} onClick={() => open(id)}>
        <Icon page={id} />
        <span>{labels[id]}</span>
        {amount && <small>{count(id)}</small>}
      </button>
    );
  }
  function activity(full = false) {
    return (
      <>
        <div className="segments">
          {['Tümü', 'Takip', 'Prova'].map((t) => (
            <button className={filter === t ? 'chosen' : ''} key={t} onClick={() => change(t)}>
              {worded(t)}
            </button>
          ))}
        </div>
        <section className="noticeList">
          {visible.map((a) => {
            const target = items.find((i) => i.id === a.target)!;
            return (
              <div className="notice" key={a.id}>
                <div className="nActions">
                  <button
                    title={either('Put off for 1 hour', "1 saat ertele")}
                    onClick={() => {
                      persist({ ...p, snooze: { ...p.snooze, [a.id]: Date.now() + 3600000 } });
                      alertUser(either('Put off for an hour', 'Bir saat ertelendi'));
                    }}
                  >
                    <Clock3 />
                  </button>
                  <button
                    title={either('Done', "Tamamla")}
                    onClick={() => {
                      persist({ ...p, done: [...p.done, a.id] });
                      beep();
                    }}
                  >
                    <Check />
                  </button>
                </div>
                <button className="nBody" onClick={() => detail(target)}>
                  <small>
                    {[a.label, shortDate(a.at)].filter(Boolean).join(' · ')}
                  </small>
                  <strong>{a.title}</strong>
                  <span>{a.detail}</span>
                </button>
                {a.type === 'play' && (
                  <button className="nLink" onClick={() => play(target)}>
                    {either('Open in my world', 'Dünyamda aç')}
                  </button>
                )}
              </div>
            );
          })}
          {!visible.length && <div className="blank">{either('No notifications waiting.', 'Bekleyen bildirim yok.')}</div>}
          {(p.done.length > 0 || Object.keys(p.snooze).length > 0) && (
            <button className="subtle" onClick={() => persist({ ...p, done: [], snooze: {} })}>
              {either('Bring the notifications back', 'Bildirimleri geri getir')}
            </button>
          )}
        </section>
      </>
    );
  }
  /** Their own unit, or the company where they sit in none: "Finans’a da", "Ürün’e de". */
  const seatedIn = firm && (unitName(firm, firm.people.find((m) => m.id === own)?.unit ?? null) || firm.name),
    team = seatedIn ? toward(seatedIn).replace(/([ae])$/, '$1 d$1') : '';
  /** Whatever of a day is about work is laid ready on the company's page; it goes nowhere until they press there. */
  function tellWork(text: string) {
    pass(text);
    open('sirket');
  }
  function inspector(n: Item) {
    const mate = colleague(p, firm, own, n),
      at = mate && ('one' in mate ? mate.one : 'maybe' in mate ? mate.maybe : null),
      work = n.kind === 'journal' && !sample ? forWork(firm, own, n.text) : '',
      // Where it was said stands apart from what it is tied to; of a telling itself, everything it was about.
      near = isTelling(n) ? undefined : touching(mapped).get(n.id),
      linked = isTelling(n) ? [...new Set([...neighbors(p, n), ...items.filter((x) => x.from?.includes(n.id))])].filter((x) => !isTelling(x) && x.id !== n.id) : nodes.filter((x) => near?.has(x.id)),
      told = n.id === me ? [] : [...new Set([...neighbors(p, n), ...items.filter((x) => n.from?.includes(x.id))])].filter((x) => x.id !== n.id && isTelling(x) && !x.story),
      ties = tieWords(p),
      why = thoughts(p);
    return (
      <div className="inside">
        <div className="flexLine">
          <small className="warm">{n.id === me ? either('Personal profile', 'Kişisel profil') : [kinds[shelfOf(n)], worded(broughtBy(n))].filter(Boolean).join(' · ')}</small>
          {n.id !== me && (
            <button className="end" title={either('Save', "Kaydet")} onClick={() => toggleSave(n.id)}>
              <Bookmark fill={p.saved.includes(n.id) ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
        <h2>{worded(n.title)}</h2>
        {n.decision && <button className="solid" onClick={() => openWeek(undefined, n.id)}>{either('See plan and outcome', 'Planı ve sonucu gör')}</button>}
        {options.some((x) => x.draft.sources.includes(n.id)) && <button className="solid" onClick={() => openWeek(options.find((x) => x.draft.sources.includes(n.id)))}>{either('Compare two paths', 'İki yolu karşılaştır')}</button>}
        <small>{n.filled ? [timed(n, now), n.who?.join(', ')].filter(Boolean).join(' · ') : n.at && new Date(n.at).toLocaleString(locale())}</small>
        <p className="wrapText">{n.filled ? '“' + n.text + '”' : worded(n.text)}</p>
        {n.kind === 'plays' && n.choice !== undefined && <div>{either('Rehearsal · ', 'Prova · ')}{paths[n.choice]}</div>}
        {n.actualChoice !== undefined && <p>{either('Real choice · ', 'Gerçek seçim · ')}{paths[n.actualChoice] || either('Another way', 'Başka bir yol')}</p>}
        {n.analysis === 'pending' && <small>{either('Working out people and relations…', 'Kişiler ve ilişkiler çıkarılıyor…')}</small>}
        {n.waits && <small>{either('Kept, not read yet. ', 'Saklandı, daha okunmadı. ')}{either('I will read it ' + (acct?.plan === 'free' ? 'once you move to Pro.' : 'on the first of the month.'), (acct?.plan === 'free' ? 'Pro’ya geçince' : 'Ayın birinde') + ' okurum.')}</small>}
        {n.analysis === 'failed' && !n.waits && (
          <button
            className="subtle"
            onClick={() =>
              persist({
                ...p,
                items: p.items.map((i) => (i.id === n.id ? { ...i, analysis: 'pending' } : i)),
              })
            }
          >
            {either('Work out the connections again', 'Bağlantıları tekrar çıkar')}
          </button>
        )}
        {!!n.ties?.length && <small>{either('Connections I think follow from what you told', 'Anlattıklarından çıkardığım olası bağlantılar')}</small>}
        {n.ties?.map((t, i) => (
          <div className="journalTie" key={t.a + t.b}>
            <strong>
              {worded(nodes.find((x) => x.id === t.a)?.title ?? '')} ↔ {worded(nodes.find((x) => x.id === t.b)?.title ?? '')}
              {t.as && ' · ' + worded(t.as)}
            </strong>
            <small>{t.thought ? either('Worked out by myself: ', 'Kendim çıkardım: ') + t.quote : t.quote}</small>
            <button
              title={either('Remove this tie', "Bu bağı kaldır")}
              onClick={() =>
                persist({
                  ...p,
                  items: items.map((x) =>
                    x.id === n.id ? { ...x, ties: x.ties?.filter((_, j) => j !== i) } : x,
                  ),
                })
              }
            >
              <X />
            </button>
          </div>
        ))}
        {firm && at && mate && (
          <section className="firmSays">
            {'maybe' in mate ? <h3>{either(firm.name + ': is it ' + at.name + '?', firm.name + ': ' + at.name + ' mı?')}<small>{placeOf(firm, at)}</small></h3> : <h3>{firm.name}<small>{[at.name !== n.title && at.name, placeOf(firm, at)].filter(Boolean).join(' · ')}</small></h3>}
            {'one' in mate && (doing(firm, at.id).length ? <Words words={doing(firm, at.id).slice(0, 3)} c={firm} now={now} /> : <p>{either('Has not told the company anything yet.', 'Şirkete henüz bir şey söylememiş.')}</p>)}
            {!sample && <div className="flexLine">{'maybe' in mate && <button className="solid" onClick={() => meanFor(n.id, at.id)}>{either('Yes, that is them', 'Evet, o')}</button>}<button className="subtle" onClick={() => meanFor(n.id, NOT)}>{either('No, somebody else', 'Bu o değil')}</button></div>}
          </section>
        )}
        {firm && mate && 'some' in mate && (
          <section className="firmSays">
            <h3>{either('Which one in the company?', 'Şirkette hangisi?')}</h3>
            {mate.some.map((m) => <button className="rowItem" key={m.id} disabled={sample} onClick={() => meanFor(n.id, m.id)}><span><strong>{m.name}</strong><small>{placeOf(firm, m)}</small></span></button>)}
            {!sample && <button className="subtle" onClick={() => meanFor(n.id, NOT)}>{either('Not from the company', 'Şirketten değil')}</button>}
          </section>
        )}
        {work && <button className="subtle" onClick={() => tellWork(work)}><Building2 />{either('Tell ' + team, team + ' söyle')}</button>}
        {n.result && <p>{n.state === 'olmadi' ? either('It did not happen', 'Olmadı') : either('What happened', 'Ne oldu')} · “{n.result}”</p>}
        <div className="flexLine">
          {canPlay(n) && (
            <button className="solid" onClick={() => play(n)}>
              <Gamepad2 />
              {either('Open in my world', 'Dünyamda aç')}
            </button>
          )}
          {!n.decision && <button className="subtle" onClick={() => (n.id === me ? open('profile') : start('edit'))}>
            {either('Correct', 'Düzelt')}
          </button>}
        </div>
        <h3>{either('Connections · ', 'Bağlantılar · ')}{linked.length}</h3>
        {linked.map((i) => (
          <Row key={i.id} n={i} as={ties.get(tieKey(n.id, i.id))} why={why.get(tieKey(n.id, i.id))} onClick={() => detail(i)} />
        ))}
        {told.length > 0 && <h3>{either('Where you said it · ', 'Nerede söyledin · ')}{told.length}</h3>}
        {told.map((i) => (
          <Row key={i.id} n={i} onClick={() => detail(i)} />
        ))}
      </div>
    );
  }
  const [unsent, warn] = useState(false);
  async function leave(closed = false) {
    // Going out empties this browser: what has not reached the account would be gone with it.
    if (!closed && !(await settleAccount()) && !unsent) {
      warn(true);
      return alertUser(either('The last things you wrote have not reached your account. If you sign out, they are deleted. Press again to sign out anyway.', 'Son yazdıkların hesabına gitmedi, çıkarsan silinir. Yine de çıkmak için bir daha bas.'), 9000);
    }
    await tell({ op: 'cik' });
    forget();
    leavePlace();
    location.assign('/start?in');
  }
  function settings() {
    return (
      <Settings
        me={acct}
        know={know}
        ready={async () => { if (zone && personal.current.zone !== zone) persist({ ...personal.current }, false); await settleAccount(); }}
        local={ready && nearby()}
        sample={sample}
        switchTo={(d) => {
          if (guest) return location.assign('/start');
          switchTo(d);
          view('profile');
          tab([...initial, 'profile']);
        }}
        name={p.name}
        rename={(name) => persist({ ...p, name })}
speak={(t) => void speak(t)}
        exportAll={() => {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' }));
          a.download = 'forenod-memory.json';
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        }}
        reset={() => dialog('reset')}
        leave={leave}
        firm={firm && !sample ? { name: firm.name, open: () => open('sirket') } : undefined}
        move={async (mail, password) => {
          const r = await moveUp(mail, password, personal.current);
          if (typeof r === 'string') return r;
          persist(r.profile, false);
          return '';
        }}
      />
    );
  }

  function center() {
    if (page === 'week') return ready && (
      <Decide key={String(sample) + week.at} profile={p} now={now || Date.now()} sample={sample}
        options={options} initial={week.idea} focus={week.focus}
        change={(fn) => { const current = sample ? p : personal.current, updated = fn(current);
          return !!updated && updated !== current && persist(updated); }}
        calendar={() => open('events')} />
    );
    if (page === 'graph')
      return (
        ready && (
          <Graph
            profile={p}
            selected={side === 'detail' && rightOpen ? selected : ''}
            open={(n) => (n.id === me ? open('sen') : detail(n))}
            ask={() => panel('ask')}
          />
        )
      );
    if (page === 'sen')
      return (
        ready && (
          <You
            key={String(sample)}
            profile={p}
            line={mind.ahead?.past?.line}
            voice={mic}
            at={at}
            turn={(a) => (a ? setAt(a) : hushCard())}
            say={(a) => {
              if (mic.state === 'idle' || mic.state === 'error') setAt(a);
              void mic.start();
            }}
            write={(a, text) => put(a, text, 'El ile')}
            asks={asks}
                  later={later}
            hush={(id) => persist({ ...p, deaf: { ...p.deaf, ['soru.' + id]: Date.now() } })}
            choose={press}
            checking={unsure && !pending}
            righted={sample ? [] : righted(p)}
            undo={(d) => persist(undone(personal.current, d), false)}
            amend={(l, to) => persist(amend(personal.current, l, to), false)}
            rename={(id, name) => persist(rename(personal.current, id, name), false)}
            drop={(id) => persist(drop(personal.current, id), false)}
            open={detail}
            map={(n) => {
              open('graph');
              detail(n);
            }}
            half={sample || half?.slot === 'gecmis' ? undefined : half}
            seals={envelopes(p, now)}
            reading={pending}
            again={() => persist({ ...personal.current, items: personal.current.items.map((n) => (n.story ? { ...n, analysis: 'pending' } : n)) }, false)}
            hold={talking}
            wall={wall}
            sample={sample}
          />
        )
      );
    // One choice of theirs, each way of it lived side by side.
    const away = weighing.startsWith('olay.') && watched.find((s) => 'olay.' + s.policy.sourceId === weighing);
    if (page === 'game' && !scene && !walking && away)
      return (
        <Away
          key={weighing}
          profile={p}
          source={away}
          place={place}
          home={homeCity(p, listen(p, Date.now()))}
          close={shut}
          show={(id: string) => {
            const n = items.find((x) => x.id === id);
            if (n) detail(n);
          }}
        />
      );
    if (page === 'game' && !scene && !walking && weighing.startsWith('tasin.')) {
      const l = listen(p, Date.now());
      return (
        ready && (
          <Moving
            key={weighing}
            profile={p}
            id={weighing}
            place={place}
            home={homeCity(p, l)}
            works={!!l.self.works}
            close={shut}
            show={(id: string) => {
              const n = items.find((x) => x.id === id);
              if (n) detail(n);
            }}
            save={(i: Item) => persist(addBatch(p, [i]))}
          />
        )
      );
    }
    if (page === 'game' && !scene && !walking && weighing)
      return (
        ready && (
          <Choose
            key={weighing}
            profile={p}
            id={weighing}
            place={place}
            home={homeCity(p, listen(p, Date.now()))}
            close={shut}
            show={(id: string) => {
              const n = items.find((x) => x.id === id);
              if (n) detail(n);
            }}
            save={(i: Item) => persist(addBatch(p, [i]))}
          />
        )
      );
    // Nobody in it: twenty of its futures go on by themselves.
    if (page === 'game' && !scene && !walking)
      return (
        ready && (
          <Parallel
            compare={openWeek}
            key={String(sample)}
            profile={p}
            sample={sample}
            place={place}
            wish={wish}
            home={homeCity(p, listen(p, Date.now()))}
            reading={worlds.state}
            again={worlds.again}
            tell={() => {
              open('graph');
              setTelling(true);
            }}
            show={(id: string) => {
              const n = items.find((x) => x.id === id);
              if (n) detail(n);
            }}
            deaf={(id: string) => {
              persist({ ...p, deaf: { ...p.deaf, ['uc.' + id]: Date.now() } });
              alertUser(either('Removed. It is gone from your worlds too.', 'Kaldırdım. Dünyalarından da çıktı.'));
            }}
            more={() => (may('roads') ? showNumbers(true) : plans())}
            dear={!may('roads')}
            most={may('worlds') ? 20 : DESK.free.worlds}
            enterAll={may('enter')}
            upgrade={plans}
            village={() => walk(true)}
            save={(i: Item) => persist(addBatch(p, [i]))}
            forget={(id: string) => persist(withoutItem(p, id))}
          />
        )
      );
    if (page === 'game')
      return (
        <PersonalWorld
          village={village}
          exit={() => {
            choose('');
            walk(false);
          }}
          sample={sample}
          profile={p}
          scene={scene}
          select={(id: string) => {
            choose(id);
            walk(true);
          }}
          save={(i: Item) => {
            const ok = persist(addBatch(p, [i]));
            if (ok) alertUser(either('Added to the game history', 'Oyun geçmişine eklendi'));
            return ok;
          }}
        />
      );
    if (page === 'sirket' && firm && weighing.startsWith('teslim.'))
      return (
        <Deliver
          key={weighing}
          c={firm}
          own={own}
          id={weighing.slice(7)}
          place={place}
          home={homeCity(p, listen(p, Date.now()))}
          now={now}
          sample={sample}
          close={shut}
          say={(text) => {
            weigh('');
            pass(text);
          }}
        />
      );
    if (page === 'sirket')
      return (
        ready && (
          <Firm
            key={sample ? 'ornek' : (firm?.id ?? 'yok')}
            c={firm}
            own={own}
            now={now}
            sample={sample}
            invite={invite}
            decline={() => {
              decline();
              if (!firm && !acct?.company) open('graph');
            }}
            order={order}
            again={again}
            name={p.name}
            words={passing ? { text: passing, used: () => pass('') } : null}
            ask={() => panel('ask')}
            look={look}
            deliver={(id) => weigh('teslim.' + id)}
            busy={sample ? [] : busy(p, firm, own, now)}
            hush={(id) => persist({ ...p, deaf: { ...p.deaf, ['mesgul.' + id]: Date.now() } })}
          />
        )
      );
    if (page === 'metrics') return <Metrics p={p} go={open} />;
    if (page === 'sources')
      return (
        <Connect
          key={source || 'list'}
          source={source}
          pick={pick}
          items={personal.current.items}
          save={importItems}
          drop={() => {
            if (persist(withoutCalendar(personal.current, Date.now()))) alertUser(either('Everything from your calendar, and what I worked out from it, is deleted.', 'Takvimden gelen her şey ve ondan çıkardıklarım silindi.'));
          }}
          sample={sample}
          upgrade={may('apps') ? undefined : plans}
        />
      );
    if (page === 'profile') return settings();
    if (page === 'inbox')
      return (
        <div className="sheet">
          <h1>{either('Inbox', 'Gelen kutusu')}</h1>
          {activity(true)}
        </div>
      );
    if (FILLED.includes(page as Kind))
      return (
        <Agenda
          key={page}
          kind={page as Kind}
          p={p}
          now={now}
          open={detail}
          connect={() => {
            open('sources');
            pick(page === 'events' ? 'Takvim' : 'Granola');
          }}
          phone={acct && !sample && !acct.feed ? () => { open('profile'); window.setTimeout(() => document.getElementById('kapaliyken')?.scrollIntoView({ block: 'start' }), 80); } : undefined}
        />
      );
    const rows = byPage(page);
    return (
      <div className="sheet">
        <div className="flexLine">
          <h1>
            {labels[page]} <small>{rows.length}</small>
          </h1>
        </div>
        {rows.map((n) => (
          <Row key={n.id} n={n} onClick={() => detail(n)} />
        ))}
        {!rows.length && (
          <p>
            {either('No records yet.', 'Henüz kayıt yok.')}{' '}
            {page === 'saved'
              ? either('Open a record and press the bookmark at the top right.', 'Bir kaydı açıp sağ üstteki yer imine bas.')
              : either('I write here as you tell me things.', 'Anlattıkça buraya ben yazarım.')}
          </p>
        )}
      </div>
    );
  }
  /** Whoever has something to use up here. */
  const ring = acct?.reader && !sample ? acct : null;
  const currentAlerts = notices.length;
  const matches = items.filter((n) => lower(n.title + ' ' + n.text + ' ' + n.src).includes(lower(query)));
  return (
    <div
      className={'forenodDesk' + (compact ? ' compact' : '') + (ready ? ' hydrated' : '')}
      ref={el}
lang={tongue()}
    >
      <div className="deskBody">
        {compact && (left || rightOpen) && (
          <button
            aria-label={either('Close the panel', "Paneli kapat")}
            className="shade"
            onClick={() => {
              leftOpen(false);
              expand(false);
            }}
          />
        )}
        <nav className="rail">
          <button title={either('Ask Forenod', "Forenod’a sor")} onClick={() => panel('ask')}>
            <MessageSquareText />
          </button>
          {(['graph', 'sen', 'game', 'week', ...(office ? ['sirket'] : []), 'metrics', 'events', 'inbox'] as Page[]).map((t) => (
            <button
              key={t}
              title={labels[t]}
              className={page === t ? 'highlight' : ''}
              onClick={() => open(t)}
            >
              <Icon page={t} />
            </button>
          ))}
          <div className="spacer" />
          <button title={either('Notifications', "Bildirimler")} onClick={() => panel('notices')}>
            <Bell />
            {currentAlerts > 0 && <em>{currentAlerts}</em>}
          </button>
          <button title={either('Manage sources', "Kaynakları yönet")} onClick={() => open('sources')}>
            <RefreshCw />
          </button>
          <button
            title={sound ? either('Turn sound off', 'Sesi kapat') : either('Turn sound on', 'Sesi aç')}
            onClick={() => {
              volume(!sound);
              alertUser(sound ? either('Sound off', 'Ses kapalı') : either('Notification sound on', 'Bildirim sesi açık'));
            }}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
          {ring && !compact && <Limit me={ring} plans={plans} />}
          {acct && !compact && <Out leave={() => void leave()} />}
        </nav>
        {left && (
          <aside className="deskLeft">
            <div className={brand.header + ' brandBar'}>
              <a href="/" className={brand.logo}>
                Forenod
              </a>
              <i />
              <Whose name={sample ? either('Example profile', 'Örnek profil') : p.name} me={acct} sample={sample} guest={guest} settings={() => open('profile')} leave={() => void leave()} />
            </div>
            <button className="searchBox" onClick={() => start('search')}>
              <Search />
              {either('Search', 'Ara')}
              <span>
                <Command />{either(' K', ' K')}
              </span>
            </button>
            <div className="folderBar">
              <button title={either('All records', "Tüm kayıtlar")} onClick={() => open('all')}>
                <Folder />
              </button>
              <div className="spacer" />
              <button
                title={either('Open or close the groups', "Grupları aç veya kapat")}
                onClick={() => fold(collapsed.length ? [] : groups.map((x) => x[0]))}
              >
                <ChevronsUpDown />
              </button>
              <button title={either('Hide the menu', "Menüyü gizle")} onClick={() => leftOpen(false)}>
                <PanelLeft />
              </button>
            </div>
            <div className="leftScroll">
              {nav('graph')}
              {nav('sen')}
              {nav('game')}
              {nav('week')}
              {office && nav('sirket')}
              {nav('inbox', true)}
              <a className="navItem" href="/dashboard/life">
                <Film />
                <span>{either('One life, five years', 'Bir hayat, beş yıl')}</span>
              </a>
              {groups.map(([label, ids]) => (
                <section key={label}>
                  <button
                    className="sectionLabel"
                    aria-expanded={!collapsed.includes(label)}
                    onClick={() =>
                      fold(
                        collapsed.includes(label)
                          ? collapsed.filter((x) => x !== label)
                          : [...collapsed, label],
                      )
                    }
                  >
                    {collapsed.includes(label) ? <ChevronRight /> : <ChevronDown />}
                    {label}
                  </button>
                  {!collapsed.includes(label) && ids.map((id) => nav(id, true))}
                </section>
              ))}
              <section>
                <button
                  className={'navItem ' + (page === 'sources' && !source ? 'current' : '')}
                  onClick={() => open('sources')}
                >
                  <Link2 />
                  <span>{either('Sources', 'Kaynaklar')}</span>
                </button>
                <button
                  className={'navItem ' + (page === 'sources' && source === 'LinkedIn' ? 'current' : '')}
                  onClick={() => {
                    open('sources');
                    pick('LinkedIn');
                  }}
                >
                  <BriefcaseBusiness />
                  <span>LinkedIn</span>
                  <small>{items.filter((n) => n.src === 'LinkedIn').length}</small>
                </button>
              </section>
            </div>
            {acct && compact && <Out wide leave={() => void leave()} />}
          </aside>
        )}
        <main className="deskMain">
          <div className="tabs">
            {!left && (
              <button
                className="soloTab"
                title={either('Open the menu', "Menüyü aç")}
                onClick={() => {
                  leftOpen(true);
                  if (compact) expand(false);
                }}
              >
                {compact ? <Menu /> : <PanelLeft />}
              </button>
            )}
            <div className="tabScroll">
              {tabs.map((id) => (
                <div key={id} className={'oneTab ' + (page === id ? 'chosenTab' : '')}>
                  <button onClick={() => open(id)}>
                    <Icon page={id} />
                    <span>{labels[id]}</span>
                  </button>
                  <button
                    className="closeTab"
                    onClick={() => closeTab(id)}
                    title={either('Close ' + labels[id], labels[id] + ' sekmesini kapat')}
                  >
                    <X />
                  </button>
                </div>
              ))}
            </div>
            <button className="soloTab" title={either('Open a tab', "Sekme aç")} onClick={() => start('tabs')}>
              <Plus />
            </button>
            {!rightOpen && (
              <button className="soloTab end" title={either('Open the right panel', "Sağ paneli aç")} onClick={() => panel('now')}>
                <PanelRight />
              </button>
            )}
          </div>
          <div className="crumb">
            <div>
              <button title={either('Back', "Geri")} onClick={back} disabled={!past.length}>
                <ArrowLeft />
              </button>
              <button title={either('Forward', "İleri")} onClick={forward} disabled={!future.length}>
                <ArrowRight />
              </button>
            </div>
            <span>
              <button onClick={() => open('graph')}>Forenod</button>
              <i>/</i>
              {labels[page]}
            </span>
            <div>
              <button title={either('Saved', "Kaydedilenler")} onClick={() => panel('saved')}>
                <Bookmark />
              </button>
              <button title={either('Right panel', "Sağ panel")} onClick={() => (rightOpen ? expand(false) : panel(side))}>
                <PanelRight />
              </button>
            </div>
          </div>
          <div key={page} className={'deskView view-' + page}>
            {compact && page === 'graph' && !left && !rightOpen && (pendingWeek || (!strip && options.length > 0)) && (
              <button className="nowStrip" onClick={() => openWeek(undefined, pendingWeek?.id)}><b>{weekPrompt}</b><span>{weekTitle}</span></button>
            )}
            {compact && page === 'graph' && !pendingWeek && strip && !rightOpen && !left && (
              <div className="nowStrip">
                <b>{strip.text}</b>
                <div className="youPick">{strip.pick?.map(([what, label]) => <button key={what} className="subtle" onClick={() => (strip.id === 'sabah' ? (what === '1' ? asksMorning?.yes() : asksMorning?.no()) : press(strip, what))}>{label}</button>)}</div>
              </div>
            )}
            {compact && page === 'graph' && !pendingWeek && !options.length && !strip && mind.ahead?.state.line && !rightOpen && !left && (
              <button className="nowStrip" onClick={() => panel('now')}>
                <b>{wall ? (wall.plan === 'free' ? either('Your free tellings are used up.', 'Ücretsiz anlatışların bitti.') : either('This month’s credit is used up.', 'Bu ayki kredin bitti.')) : soon[0] ? timed(soon[0], Date.now()) + ' · ' + worded(soon[0].title) : opens[0] ? opens[0].ask : mind.ahead.state.line}</b>
                <span>
                  {wall
                    ? wall.waits
                      ? wall.waits + either(wall.waits === 1 ? ' telling is waiting to be read.' : ' tellings are waiting to be read.', ' anlattığın okunmayı bekliyor.')
                      : either('What you write is kept.', 'Yazdıkların saklanır.')
                    : news[0]
                    ? news[0].source.entity.name + ': ' + heading(news[0])
                    : rules[0]?.lines[0].turn
                    ? rules[0].title + ': ' + headline(rules[0].lines[0], Date.now())
                    : hours[0]
                    ? (dayOf(hours[0]) ? dayOf(hours[0]) + ': ' : '') + verdict(hours[0])
                    : going[0]
                    ? moveName(going[0]) + ': ' + (gaps(going[0])[0] ?? dayIn(going[0].from, going[0].leave))
                    : soon[1]
                    ? timed(soon[1], Date.now()) + ' · ' + worded(soon[1].title)
                    : opens[0]
                    ? (soon[0] ? opens[0].ask + ' ' : '') + holds(opens[0], opens[0].odds).sure + ': ' + holds(opens[0], opens[0].odds).name
                    : mind.ahead.state.why[0]}
                </span>
              </button>
            )}
            {center()}
            {page === 'graph' && pending?.story && recentDiary !== pending.id && (
              <small className="readingNow" role="status">
                <LoaderCircle className="spinner" />
                {either('Reading what you told from start to end. The map will be put right in a moment.', 'Anlattığını baştan sona okuyorum. Harita birazdan düzelecek.')}
              </small>
            )}
          </div>
          {ready && (
            <Diary
              key={sample ? 'ornek' : 'ben'}
              save={saveDiary}
              planWeek={() => openWeek()}
              compare={recentWeek ? () => openWeek(recentWeek) : undefined}
              name={acct?.name}
              sent={!!acct?.reader}
              left={acct?.plan === 'free' && !sample ? listens : undefined}
              wall={wall}
              guest={guest ? () => location.assign('/start') : undefined}
              first={!sample && !story && !items.some((n) => n.kind === 'journal')}
              tell={sample ? undefined : tellStory}
              untell={untell}
              telling={telling}
              setTelling={setTelling}
              past={sample ? undefined : (mind.ahead?.past ?? undefined)}
              building={!sample && worlds.state === 'okuyor'}
              example={() => switchTo(true)}
              middle={page === 'graph'}
              quiet={compact && page === 'game'}
              undo={() => {
                const n = items.find((x) => x.id === recentDiary);
                if (n) remove(n);
                rememberDiary('');
              }}
              show={detail}
              entry={sample ? undefined : items.find((n) => n.id === recentDiary)}
              opens={sample ? [] : opens.filter((h) => h.on.some((q) => q.page === recentDiary))}
              more={() => panel('now')}
              work={(() => {
                const n = sample || !firm ? undefined : items.find((x) => x.id === recentDiary && x.kind === 'journal'),
                  text = n && forWork(firm, own, n.text);
                return text ? { label: either('Tell ' + team, team + ' söyle'), go: () => tellWork(text) } : undefined;
              })()}
              visible={!modal && page !== 'week' && page !== 'sen' && page !== 'sirket' && !(compact && (left || rightOpen))}
              card={() => open('sen')}
              people={items.filter((n) => n.kind === 'people').length}
              names={() => vocabulary(personal.current)}
              talking={setTalking}
              half={!sample && (half?.slot === 'gecmis' || (half?.slot === 'gun' && page !== 'sen')) ? half : undefined}
            />
          )}
        </main>
        {rightOpen && (
          <aside className="deskRight">
            <div className="rightControls">
              {right.map(([id, name, I]) => (
                <button key={id} className={side === id ? 'on' : ''} onClick={() => panel(id)} title={name}>
                  <I />
                  {id === 'notices' && !!currentAlerts && <i />}
                </button>
              ))}
              <button title={either('Sources', "Kaynaklar")} onClick={() => open('sources')}>
                <Link2 />
              </button>
              <div className="spacer" />
              <button title={either('Hide the right panel', "Sağ paneli gizle")} onClick={() => expand(false)}>
                <PanelRight />
              </button>
            </div>
            <h2>
              {side === 'detail' ? (
                <button
                  onClick={() => {
                    mark('');
                    panel('now');
                  }}
                >
                  <ArrowLeft />
                  {either('Record details', 'Kayıt ayrıntısı')}
                </button>
              ) : (
                right.find((r) => r[0] === side)?.[1]
              )}
            </h2>
            {side === 'now' ? (
              <div className="sideInner nowInner">
                {page !== 'week' && <button className="weekPrompt" onClick={() => openWeek(undefined, pendingWeek?.id)}>
                  <CalendarDays /><span><strong>{weekPrompt}</strong>{weekTitle}</span>
                </button>}
                <Now
                  morning={asksMorning}
                  news={news}
                  rules={rules}
                  where={where_}
                  hush={(ids) => {
                    persist({ ...p, deaf: { ...p.deaf, ...Object.fromEntries(ids.map((i) => [i, Date.now()])) } });
                    alertUser(either('Removed. If something new changes, I will say so again.', 'Kaldırdım. Yeni bir şey değişirse tekrar söylerim.'));
                  }}
                  hang={hours[0]}
                  going={going}
                  weigh={(id) => {
                    came.current = page !== 'game';
                    weigh(id);
                    choose('');
                    walk(false);
                    open('game');
                  }}
                  said={mind.ahead}
                  wall={wall}
                  opens={opens}
                  reading={worlds.state}
                  profile={p}
                  show={detail}
                  sample={sample}
                  more={() => {
                    if (story) return open('sen');
                    if (page !== 'graph') open('graph');
                    setTelling(true);
                  }}
                  calendar={() => open('events')}
                  asks={asks}
                  exam={{ all: p.sealed ?? [], due: may('asks') ? season_(p, Date.now()) : [], done: (yes, shown) => persist(seasonTold(sample ? p : personal.current, yes, Date.now(), shown)), rather: () => persist(unsaid(sample ? p : personal.current, Date.now())), guess: (id, own) => persist(guessed(sample ? p : personal.current, id, own)) }}
                  later={later}
                  reply={(id) => {
                    open('sen');
                    // It is only opened there; nothing is listened to before they press.
                    if (!asks.find((a) => a.id === id)?.pick && !mic.active && !mic.busy) setAt(`soru.${id}`);
                  }}
                  choose={press}
                  watch={(w) => {
                    want(w);
                    weigh('');
                    choose('');
                    walk(false);
                    open('game');
                  }}
                  deaf={(w) => {
                    persist({ ...p, deaf: { ...p.deaf, [w]: Date.now() } });
                    alertUser(w.startsWith('uc.') ? either('Removed. It is gone from your worlds too.', 'Kaldırdım. Dünyalarından da çıktı.') : w.startsWith('soru.') ? either('All right, I will not ask this.', 'Tamam, bunu sormam.') : w.startsWith('oneri.') ? either('I removed the suggestion.', 'Öneriyi kaldırdım.') : w.startsWith('karar.') || w.startsWith('tasin.') ? either('Removed. If you tell me something new, I will look again.', 'Kaldırdım. Yeni bir şey anlatırsan tekrar bakarım.') : w.startsWith('olay.') ? either('Removed. If it changes again, I will say so.', 'Kaldırdım. Yeniden değişirse söylerim.') : either('All right, you are not thinking of this. If you write of it again, I will look again.', 'Tamam, bunu düşünmüyorsun. Yeniden yazarsan tekrar bakarım.'));
                  }}
                />
              </div>
            ) : side === 'notices' ? (
              activity()
            ) : (
              <div key={selected + side} className="sideInner">
                {side === 'detail' && active ? (
                  inspector(active)
                ) : side === 'ask' ? (
                  <Asking p={p} firm={firm} own={own} now={now} text={ask} type={question} sent={answer} send={send} detail={detail} metrics={() => open('metrics')} Row={Row} />
                ) : (
                  <div className="inside">
                    {(side === 'saved' ? byPage('saved') : items.slice(0, 20)).map((n) => (
                      <Row key={n.id} n={n} onClick={() => detail(n)} />
                    ))}
                    {side === 'saved' && !p.saved.length && <p>{either('Add a record here with the bookmark button.', 'Bir kaydı yer imi düğmesiyle buraya ekle.')}</p>}
                  </div>
                )}
              </div>
            )}
          </aside>
        )}
      </div>
      <footer>
        {ring && compact && <Limit me={ring} plans={plans} wide />}
        <button onClick={() => (trouble === 'giris' ? location.assign('/start?in') : open('profile'))}>
          <i className={trouble && !sample ? 'off' : ''} />
          {sample ? either('Example data', 'Örnek veriler') : ready && nearby() ? either('This computer', 'Bu bilgisayar') : trouble === 'giris' ? either('You are signed out, sign in again', 'Oturumun kapanmış, yeniden gir') : trouble === 'buyuk' ? either('Your account is full, the record is in this browser', 'Hesabın doldu, kayıt bu tarayıcıda') : trouble ? either('No connection, kept in this browser', 'Bağlantı yok, bu tarayıcıda duruyor') : acct ? either('In your account', 'Hesabında') : either('This browser', 'Bu tarayıcı')}
          {p.updated
            ? ' · ' + new Date(p.updated).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })
            : ''}
        </button>
        <div className="spacer" />
        <span>{fmt(drawn.length + 1)}{either(drawn.length ? ' dots' : ' dot', ' düğüm')}</span>
        <span>{fmt(connections)}{either(connections === 1 ? ' tie' : ' ties', ' bağlantı')}</span>
      </footer>
      {acct && !acct.yes && !sample && page !== 'profile' && <Yours leave={() => void leave()} settings={() => open('profile')} />}
      {modal && (
        <div
          className="shade modalBg"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) dialog('');
          }}
        >
          <div className="pop modal" role="dialog" aria-modal="true">
            <button title={either('Close', "Kapat")} className="cross" onClick={() => dialog('')}>
              <X />
            </button>
            {modal === 'edit' && active && <Fix base={active} save={(to) => fix(active, to)} remove={() => dialog('remove')} cancel={() => dialog('')} />}
            {(modal === 'reset' || modal === 'remove') && (
              <>
                <h2>
                  {modal === 'remove'
                    ? active?.title
                    : sample
                      ? either('Reset the example profile', 'Örnek profili sıfırla')
                      : either('Delete the personal memory', 'Kişisel hafızayı sil')}
                </h2>
                <p>
                  {modal === 'remove'
                    ? either('The record and its links on the map will be deleted.', 'Kayıt ve haritadaki bağlantıları silinecek.')
                    : either('Everything you added to this profile, rehearsals in the game included, will be deleted from ' + (sample ? 'this browser' : nearby() ? 'this browser and your account file on this computer' : acct ? 'your account' : 'this browser') + '.', 'Bu profilde eklediğin tüm kayıtlar ve oyun provaları ' + (sample ? 'bu tarayıcıdan' : nearby() ? 'bu tarayıcıdan ve bu bilgisayardaki hesap dosyandan' : acct ? 'hesabından' : 'bu tarayıcıdan') + ' silinecek.')}
                </p>
                <button className="subtle" onClick={() => dialog('')}>
                  {either('Cancel', 'Vazgeç')}
                </button>{' '}
                <button
                  className="solid"
                  onClick={() => {
                    if (modal === 'remove' && active) remove(active);
                    else {
                      localStorage.removeItem(key + (sample ? EXAMPLE : 'self'));
                      if (!sample) {
                        measure({ sleep: undefined, place: undefined });
                        persist({ ...empty(p.name), ...(p.lang ? { lang: p.lang } : {}), wiped: Date.now() }, false);
                      }
                      switchTo(sample);
                    }
                  }}
                >
                  {either('Delete', 'Sil')}
                </button>
              </>
            )}
            {(modal === 'tabs' || modal === 'search') && (
              <>
                <h2>{modal === 'search' ? either('Search the memory', 'Hafızada ara') : either('Open a tab', 'Sekme aç')}</h2>
                <input
                  autoFocus
                  value={query}
                  placeholder={either('Name or topic…', "Ad veya konu…")}
                  onChange={(e) => search(e.target.value)}
                />
                {modal === 'search' &&
                  matches.slice(0, 24).map((n) => (
                    <Row
                      key={n.id}
                      n={n}
                      onClick={() => {
                        open('graph');
                        detail(n);
                      }}
                    />
                  ))}
                {tabList
                  .filter((id) => lower(labels[id]).includes(lower(query)))
                  .map((id) => (
                    <button className="rowItem" key={id} onClick={() => open(id)}>
                      <Icon page={id} />
                      {labels[id]}
                    </button>
                  ))}
                {!matches.length && !tabList.some((id) => lower(labels[id]).includes(lower(query))) && (
                  <p>{either('Nothing found.', 'Sonuç bulunamadı.')}</p>
                )}
              </>
            )}
          </div>
        </div>
      )}
      {numbers && <Numbers profile={p} close={() => showNumbers(false)} />}
      {toast && (
        <div className="deskToast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

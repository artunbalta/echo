'use client';
import { Diary } from './Diary';
import { Say } from './Say';
import { organize, understand, withoutItem } from './journal';
import { graphItems } from './memory';
import { Now } from './Now';
import { useAhead } from './useAhead';
import { KEY as key, read as keptAt } from './stored';
import { useEffect, useState, useRef, type ComponentProps, type ComponentType, type FormEvent, type JSXElementConstructor } from 'react';
import dynamic from 'next/dynamic';
import brand from '@/components/Site.module.css';
import {
  BriefcaseBusiness,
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
  FilePlus2,
  FileText,
  Folder,
  Gamepad2,
  Goal,
  History,
  Inbox,
  Lightbulb,
  Link2,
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
  SquarePen,
  Trash2,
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
  kinds,
  lower,
  me,
  neighbors,
  owner,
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

/** next's own type for this has no React types to stand on here, and lets any prop through. */
type Lazy<T extends JSXElementConstructor<any>> = ComponentType<ComponentProps<T>>; // eslint-disable-line @typescript-eslint/no-explicit-any
const PersonalWorld: Lazy<typeof import('./PersonalWorld').default> = dynamic(
  () => import('./PersonalWorld'),
  {
    ssr: false,
    loading: () => <div className="vLoading">Köy açılıyor…</div>,
  },
);
const Parallel: Lazy<typeof import('./Parallel').default> = dynamic(() => import('./Parallel'), {
  ssr: false,
  loading: () => <div className="vLoading">Dünyalar kuruluyor…</div>,
});
const Numbers: Lazy<typeof import('./Numbers').default> = dynamic(() => import('./Numbers'), { ssr: false });
type Page = Kind | 'graph' | 'game' | 'inbox' | 'metrics' | 'all' | 'saved' | 'sources' | 'profile';
type Side = 'now' | 'notices' | 'detail' | 'ask' | 'saved' | 'history';
const labels: Record<Page, string> = {
  ...kinds,
  graph: 'Grafik görünümü',
  game: 'Dünyam',
  inbox: 'Gelen kutusu',
  metrics: 'Metrikler',
  all: 'Tüm kayıtlar',
  saved: 'Kaydedilenler',
  sources: 'Kaynaklar',
  profile: 'Profil ve gizlilik',
};
const icons: Record<Page, LucideIcon> = {
  career: BriefcaseBusiness,
  education: GraduationCap,
  skills: Shapes,
  graph: Waypoints,
  game: Gamepad2,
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
  ['Dünyam', ['people', 'places', 'groups', 'projects', 'goals']],
  ['Hafıza', ['meetings', 'events', 'journal', 'notes']],
  ['Davranış', ['decisions', 'ideas', 'plays', 'metrics']],
  ['Geçmişim', ['career', 'education', 'skills']],
];
const right: [Side, string, LucideIcon][] = [
  ['now', 'Şu an', Compass],
  ['notices', 'Bildirimler', Bell],
  ['saved', 'Kaydedilenler', Bookmark],
  ['history', 'Son kayıtlar', History],
  ['ask', 'Forenod’a sor', MessageSquareText],
];
const initial: Page[] = ['graph', 'game', 'meetings'];
function Icon({ page }: { page: Page }) {
  const C = icons[page];
  return <C />;
}
function fmt(n: number) {
  return n.toLocaleString('tr-TR');
}
function Row({ n, onClick }: { n: Item; onClick: () => void }) {
  return (
    <button className="rowItem" onClick={onClick}>
      <Icon page={n.kind} />
      <span>
        <strong>{n.title}</strong>
        <small>{n.text || kinds[n.kind]}</small>
      </span>
      <small>{n.src}</small>
      <ChevronRight />
    </button>
  );
}
function Editor({
  profile,
  base,
  link,
  save,
  cancel,
  starting,
}: {
  profile: Profile;
  base?: Item;
  link?: string;
  save: (n: Item) => void;
  cancel: () => void;
  starting: Kind;
}) {
  const [kind, change] = useState<Kind>(base?.kind || starting);
  const [links, update] = useState<string[]>(base?.links || [link || me]);
  const [q, search] = useState('');
  const candidates = [owner(profile), ...profile.items].filter((i) => i.id !== base?.id);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const title = String(f.get('title')).trim();
    if (!title) return;
    const raw = String(f.get('at'));
    const actual = f.get('actual');
    save({
      ...base,
      actualChoice: actual == null || actual === '' ? undefined : Number(actual),
      id: base?.id || 'u-' + uid(),
      kind,
      title,
      text: String(f.get('text')).trim(),
      links: links.length ? links : [me],
      at: raw ? new Date(raw).toISOString() : base?.at || new Date().toISOString(),
      src: base?.src || 'El ile',
      result: String(f.get('result') || '').trim(),
    });
  }
  const at = base?.at ? new Date(base.at) : new Date();
  return (
    <form className="itemEdit" onSubmit={submit}>
      <h2>{base ? 'Kaydı düzenle' : 'Bağlantı ekle'}</h2>
      <label>
        Başlık
        <input
          autoFocus
          required
          maxLength={120}
          name="title"
          defaultValue={base?.title}
          placeholder="Bir kişi, yer veya anı"
        />
      </label>
      <div className="formPair">
        <label>
          Kategori
          <select value={kind} onChange={(e) => change(e.target.value as Kind)}>
            {Object.entries(kinds).map(([v, k]) => (
              <option key={v} value={v}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tarih
          <input
            type="datetime-local"
            name="at"
            defaultValue={new Date(+at - at.getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
          />
        </label>
      </div>
      <label>
        Not
        <textarea
          rows={3}
          name="text"
          defaultValue={base?.text}
          placeholder="Ne oldu? Ne yapmak istedin?"
          maxLength={16000}
        />
      </label>
      {((kind === 'plays' && base?.choice !== undefined) ||
        ['decisions', 'journal', 'meetings', 'events', 'notes'].includes(kind) ||
        base?.actualChoice !== undefined) && (
        <label>
          Gerçekte hangi yolu seçtin?
          <select name="actual" defaultValue={base?.actualChoice ?? ''}>
            <option value="">Henüz kaydetmedim</option>
            {[...paths, 'Başka bir yol'].map((label, i) => (
              <option value={i} key={label}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      {['decisions', 'plays', 'meetings', 'events'].includes(kind) && (
        <label>
          Gerçek sonuç
          <input name="result" defaultValue={base?.result} maxLength={1000} placeholder="Biliyorsan ekle" />
        </label>
      )}
      <label>
        Bağlantılar · {links.length}
        <input placeholder="Kişi veya kayıt ara" value={q} onChange={(e) => search(e.target.value)} />
      </label>
      <div className="checkList">
        {candidates
          .filter((n) => lower(n.title).includes(lower(q)))
          .map((n) => (
            <label key={n.id}>
              <input
                type="checkbox"
                checked={links.includes(n.id)}
                onChange={() =>
                  update(links.includes(n.id) ? links.filter((id) => id !== n.id) : [...links, n.id])
                }
              />
              {n.title}
            </label>
          ))}
      </div>
      <div className="flexLine">
        <button type="button" onClick={cancel} className="subtle">
          Vazgeç
        </button>
        <button className="solid end">Kaydet</button>
      </div>
    </form>
  );
}
function Metrics({ p, go }: { p: Profile; go: (page: Page) => void }) {
  const plays = p.items.filter((n) => n.kind === 'plays' && n.choice !== undefined),
    results = p.items.filter((n) => n.result || n.actualChoice !== undefined);
  const checked = plays.filter((n) => n.actualChoice !== undefined);
  return (
    <div className="sheet">
      <h1>Davranış metrikleri</h1>
      <p>
        {plays.length} kayıtlı prova · {results.length} gerçek sonuç
      </p>
      <h2>Provalarda seçtiğin yollar</h2>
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
      <p>Yalnızca kaydettiğin oyun seçimleri sayılır.</p>
      <h2>Prova ve gerçek hayat</h2>
      <p>
        {checked.length
          ? checked.length +
            ' karşılaştırmanın ' +
            checked.filter((n) => n.choice === n.actualChoice).length +
            ' tanesinde provadaki yolu seçtin.'
          : 'Oyun geçmişinden bir prova aç ve gerçekte hangi yolu seçtiğini ekle.'}{' '}
        Köyün sinir ağı ve kişisel kararların birlikte kullanılır. Gerçek seçimini eklersen model o provada
        verdiğin yanıtın yerine bu seçimi öğrenir. Otomatik turlar bu sayılara girmez.
      </p>
      <button className="subtle" onClick={() => go('plays')}>
        Oyun geçmişini aç
      </button>{' '}
      <button className="solid" onClick={() => go('game')}>
        Yeni prova
      </button>
      <h2>Kaynaklara göre dağılım</h2>
      {sources.map((s) => (
        <div key={s} className="rowItem">
          <span>{s}</span>
          {p.items.filter((n) => n.src === s).length}
        </div>
      ))}
      <h2>En çok bağlantısı olanlar</h2>
      {p.items
        .map((n) => ({ n, count: neighbors(p, n).length }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5)
        .map(({ n, count }) => (
          <button key={n.id} onClick={() => go(n.kind)} className="rowItem">
            <Icon page={n.kind} />
            <span>{n.title}</span>
            {count}
          </button>
        ))}
    </div>
  );
}

export default function Dashboard({ village }: { village: ComponentProps<typeof PersonalWorld>['village'] }) {
  const [sample, setSample] = useState(true),
    [p, set] = useState(example),
    [ready, loaded] = useState(false);
  const [tabs, tab] = useState<Page[]>(initial),
    [page, view] = useState<Page>('graph'),
    [past, trail] = useState<Page[]>([]),
    [future, next] = useState<Page[]>([]);
  const [side, sidebar] = useState<Side>('now'),
    [selected, mark] = useState(''),
    [scene, choose] = useState(''),
    [walking, walk] = useState(false),
    [wish, want] = useState<string>(),
    [numbers, showNumbers] = useState(false);
  const [source, pick] = useState<Source>(),
    [modal, dialog] = useState<'' | 'search' | 'edit' | 'new' | 'tabs' | 'remove' | 'reset'>(''),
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
  const el = useRef<HTMLDivElement>(null),
    noticeTimer = useRef(0),
    lent = useRef(false);
  const { seed, k, seaLevel, peakElevation, radiusKm, commons } = village,
    place = useRef({ seed, k, seaLevel, peakElevation, radiusKm, commons }).current;
  const items = p.items,
    nodes = [owner(p), ...items],
    active = nodes.find((n) => n.id === selected);
  const personal = useRef(empty('Ben'));
  const notices = alerts(p, sample, now);
  const visible = notices.filter(
    (n) => filter === 'Tümü' || (filter === 'Prova' ? n.type === 'play' : n.type === 'task'),
  );
  const byPage = (id: Page) =>
    id === 'all'
      ? items
      : id === 'saved'
        ? items.filter((n) => p.saved.includes(n.id))
        : items.filter((n) => n.kind === id);
  const count = (id: Page) => (id === 'metrics' ? null : id === 'inbox' ? notices.length : byPage(id).length);
  const connections = graphItems(p).reduce((s, n) => s + n.links.length, 0);
  function alertUser(text: string) {
    msg(text);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => msg(''), 3500);
  }
  function read(demo: boolean) {
    return keptAt(demo) ?? (demo ? example() : empty('Ben'));
  }
  useEffect(() => {
    try {
      const demo = localStorage.getItem(key + 'mode') !== 'self';
      personal.current = read(false);
      setSample(demo);
      set(read(demo));
    } catch {
      alertUser('Yerel hafıza okunamadı. Örnek açık.');
    }
    if (location.hash === '#dunyam') {
      view('game');
      lent.current = true;
    }
    loaded(true);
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
    return () => {
      window.removeEventListener('resize', fit);
      clearInterval(t);
      clearTimeout(noticeTimer.current);
    };
  }, []);
  function persist(data: Profile, demo = sample) {
    const updated = { ...data, updated: Date.now() };
    try {
      localStorage.setItem(key + (demo ? 'example' : 'self'), JSON.stringify(updated));
      if (!demo) personal.current = updated;
      set(updated);
      return true;
    } catch {
      alertUser('Tarayıcıya kaydedilemedi. Boş alanı kontrol et.');
      return false;
    }
  }
  function switchTo(demo: boolean) {
    const data = read(demo);
    set(data);
    setSample(demo);
    localStorage.setItem(key + 'mode', demo ? 'example' : 'self');
    mark('');
    choose('');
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
  function open(id: Page, history = true) {
    if (id !== 'game' && page === 'game') {
      choose('');
      walk(false);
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
    open('game');
  }
  function start(kind: 'new' | 'search' | 'edit' | 'tabs') {
    search('');
    dialog(kind);
  }
  function note(n: Item) {
    if (!sample && n.analysis && n.text !== active?.text) {
      n.analysis = 'pending';
      n.links = n.links.filter((id) => !n.autoLinks?.includes(id));
      n.autoLinks = [];
      n.ties = [];
      n.autoTitle = n.autoTitle && n.title === active?.title;
    }
    if (n.derived) n.derived = false;
    if (persist(addBatch(p, [n]))) {
      if (modal === 'new') open('graph');
      detail(n);
      alertUser('Hafızaya kaydedildi');
    }
  }
  function toggleSave(id: string) {
    persist({ ...p, saved: p.saved.includes(id) ? p.saved.filter((x) => x !== id) : [...p.saved, id] });
  }
  const [recentDiary, rememberDiary] = useState('');
  // Read and lived again behind every change; nobody asks for it.
  const mind = useAhead(p, ready, sample);
  const pending = sample ? undefined : items.findLast((n) => n.analysis === 'pending');
  useEffect(() => {
    if (!pending) return;
    const ctl = new AbortController();
    const target = pending;
    async function index() {
      try {
        const records = await understand(
          target.text,
          ctl.signal,
          personal.current.items.filter((n) => n.kind === 'people').map((n) => n.title),
        );
        const now = personal.current,
          entry = now.items.find((n) => n.id === target.id);
        if (entry && !ctl.signal.aborted && entry.text === target.text)
          persist(organize(now, entry, records), false);
      } catch {
        if (!ctl.signal.aborted) {
          const now = personal.current;
          persist(
            { ...now, items: now.items.map((n) => (n.id === target.id ? { ...n, analysis: 'failed' } : n)) },
            false,
          );
        }
      }
    }
    void index();
    return () => ctl.abort();
  }, [pending?.id, pending?.text]);
  function saveDiary(text: string, src: Item['src'] = 'El ile') {
    const entry: Item = {
      id: 'u-' + uid(),
      title: (src === 'El ile' ? 'Günlük · ' : 'Sesli günlük · ') + new Date().toLocaleDateString('tr-TR'),
      kind: 'journal',
      text,
      src,
      at: new Date().toISOString(),
      links: [me],
      analysis: 'pending',
      autoTitle: true,
    };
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
  function remove(n: Item) {
    if (persist(withoutItem(p, n.id))) {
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
    if (sample) switchTo(false);
    else open('graph');
    const last = list.at(-1);
    if (last && !compact)
      detail(
        updated.items.find(
          (n) => n.id === last.id || (!!last.external && n.external === last.external && n.src === last.src),
        ) || last,
      );
    alertUser(new Set(list.map((n) => n.external || n.id)).size + ' kayıt kişisel profiline işlendi');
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
  const tabList = Object.keys(labels) as Page[];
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
              {t}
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
                    title="1 saat ertele"
                    onClick={() => {
                      persist({ ...p, snooze: { ...p.snooze, [a.id]: Date.now() + 3600000 } });
                      alertUser('Bir saat ertelendi');
                    }}
                  >
                    <Clock3 />
                  </button>
                  <button
                    title="Tamamla"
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
                    {a.label} · {shortDate(a.at)}
                  </small>
                  <strong>{a.title}</strong>
                  <span>{a.detail}</span>
                </button>
                {a.type === 'play' && (
                  <button className="nLink" onClick={() => play(target)}>
                    Dünyamda aç
                  </button>
                )}
              </div>
            );
          })}
          {!visible.length && <div className="blank">Bekleyen bildirim yok.</div>}
          {(p.done.length > 0 || Object.keys(p.snooze).length > 0) && (
            <button className="subtle" onClick={() => persist({ ...p, done: [], snooze: {} })}>
              Bildirimleri geri getir
            </button>
          )}
          {full && (
            <button className="solid" onClick={() => start('new')}>
              Kayıt ekle
            </button>
          )}
        </section>
      </>
    );
  }
  function askView() {
    const words = lower(answer)
      .split(/\s+/)
      .filter((s) => s.length >= 3);
    const hits = items
      .map((n) => ({
        n,
        s: words.reduce(
          (v, w) => v + Number(lower(n.title + ' ' + n.text + ' ' + n.src + ' ' + kinds[n.kind]).includes(w)),
          0,
        ),
      }))
      .filter((x) => x.s)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.n);
    const choices = items.filter((i) => i.kind === 'plays' && i.choice !== undefined);
    return (
      <div className="inside">
        <p>Kişisel hafızanda ara veya oyun seçimlerini incele. Bu yanıtlar yerel kayıtlardan derlenir.</p>
        <form
          className="askForm"
          onSubmit={(e) => {
            e.preventDefault();
            send(ask.trim());
          }}
        >
          <input
            autoFocus
            value={ask}
            onChange={(e) => question(e.target.value)}
            placeholder="Kişi, karar veya konu…"
          />
          <Say
            done={(text) => {
              question(text);
              send(text);
            }}
          />
          <button className="solid">Hafızada ara</button>
        </form>
        <button className="rowItem" onClick={() => send('Oyun seçimlerim')}>
          Provalarda neyi seçtim?
          <ChevronRight />
        </button>
        {answer === 'Oyun seçimlerim' ? (
          <>
            <p>
              {choices.length} prova. {choices.filter((n) => n.choice === 0).length} kez üstlendin,{' '}
              {choices.filter((n) => n.choice === 1).length} kez devrettin veya erteledin,{' '}
              {choices.filter((n) => n.choice === 2).length} kez birlikte denedin.
            </p>
            <button className="solid" onClick={() => open('metrics')}>
              Metriklere git
            </button>
          </>
        ) : (
          answer && (
            <>
              <p>
                “{answer}” · {hits.length} ilgili kayıt
              </p>
              {hits.slice(0, 12).map((n) => (
                <Row key={n.id} n={n} onClick={() => detail(n)} />
              ))}
            </>
          )
        )}
      </div>
    );
  }
  function inspector(n: Item) {
    const linked = neighbors(p, n);
    return (
      <div className="inside">
        <div className="flexLine">
          <small className="warm">{n.id === me ? 'Kişisel profil' : kinds[n.kind] + ' · ' + n.src}</small>
          {n.id !== me && (
            <button className="end" title="Kaydet" onClick={() => toggleSave(n.id)}>
              <Bookmark fill={p.saved.includes(n.id) ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
        <h2>{n.title}</h2>
        <small>{n.at && new Date(n.at).toLocaleString('tr-TR')}</small>
        <p className="wrapText">{n.text}</p>
        {n.kind === 'plays' && n.choice !== undefined && <div>Prova · {paths[n.choice]}</div>}
        {n.actualChoice !== undefined && <p>Gerçek seçim · {paths[n.actualChoice] || 'Başka bir yol'}</p>}
        {n.analysis === 'pending' && <small>Kişiler ve ilişkiler çıkarılıyor…</small>}
        {n.analysis === 'failed' && (
          <button
            className="subtle"
            onClick={() =>
              persist({
                ...p,
                items: p.items.map((i) => (i.id === n.id ? { ...i, analysis: 'pending' } : i)),
              })
            }
          >
            Bağlantıları tekrar çıkar
          </button>
        )}
        {!!n.ties?.length && <small>Anlattıklarından çıkardığım olası bağlantılar</small>}
        {n.ties?.map((t, i) => (
          <div className="journalTie" key={t.a + t.b}>
            <strong>
              {nodes.find((x) => x.id === t.a)?.title} ↔ {nodes.find((x) => x.id === t.b)?.title}
            </strong>
            <small>{t.quote}</small>
            <button
              title="Bu bağı kaldır"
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
        {n.result && <p>Gerçek sonuç · {n.result}</p>}
        <div className="flexLine">
          {canPlay(n) && (
            <button className="solid" onClick={() => play(n)}>
              <Gamepad2 />
              Dünyamda aç
            </button>
          )}
          <button className="subtle" onClick={() => (n.id === me ? open('profile') : start('edit'))}>
            Düzenle
          </button>
          {n.id.startsWith('u-') && (
            <button className="subtle" title="Kaydı sil" onClick={() => dialog('remove')}>
              <Trash2 />
            </button>
          )}
        </div>
        <button className="rowItem" onClick={() => start('new')}>
          <Plus />
          Bağlantı ekle
        </button>
        <h3>Bağlantılar · {linked.length}</h3>
        {linked.map((i) => (
          <Row key={i.id} n={i} onClick={() => detail(i)} />
        ))}
      </div>
    );
  }
  function settings() {
    return (
      <div className="sheet">
        <h1>Profil ve gizlilik</h1>
        <div className="flexLine">
          {[true, false].map((d) => (
            <button
              key={String(d)}
              className={sample === d ? 'solid' : 'subtle'}
              onClick={() => {
                if (sample !== d) {
                  switchTo(d);
                  view('profile');
                  tab([...initial, 'profile']);
                }
              }}
            >
              {d ? 'Örnek profil' : 'Kişisel profil'}
            </button>
          ))}
        </div>
        <p>
          {sample
            ? 'Kurgusal profil açık. Denemeler bu örnekte saklanır. Kendi verilerin için kişisel profile geç.'
            : 'Bu tarayıcıdaki kişisel profilin açık.'}
        </p>
        <form
          key={String(sample)}
          onSubmit={(e) => {
            e.preventDefault();
            const name = String(new FormData(e.currentTarget).get('name')).trim();
            if (name && persist({ ...p, name })) {
              open('graph');
            }
          }}
        >
          <label>
            Haritadaki adın
            <input name="name" maxLength={48} defaultValue={p.name} required />
          </label>
          <button className="solid">Profili kaydet</button>
        </form>
        <h2>Veri kontrolü</h2>
        <p>
          Pano kayıtları bu tarayıcının yerel depolamasında şifresiz tutulur. Ortak cihazda hassas içerik
          ekleme. 3B köy kendi izinleriyle çalışır. Pano notların köye gönderilmez.
        </p>
        <div className="flexLine">
          <button
            className="subtle"
            onClick={() => {
              const a = document.createElement('a');
              a.href = URL.createObjectURL(
                new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' }),
              );
              a.download = 'forenod-memory.json';
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 1000);
            }}
          >
            <Download />
            Dışa aktar
          </button>
          <button className="subtle" onClick={() => dialog('reset')}>
            <Trash2 />
            {sample ? 'Örneği sıfırla' : 'Kişisel kayıtları sil'}
          </button>
        </div>
      </div>
    );
  }

  function center() {
    if (page === 'graph')
      return (
        ready && (
          <Graph
            profile={p}
            selected={side === 'detail' && rightOpen ? selected : ''}
            open={detail}
            add={() => start('new')}
            ask={() => panel('ask')}
          />
        )
      );
    // Nobody in it: twenty of its futures go on by themselves.
    if (page === 'game' && !scene && !walking)
      return (
        ready && (
          <Parallel
            key={String(sample)}
            profile={p}
            sample={sample}
            place={place}
            wish={wish}
            more={() => showNumbers(true)}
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
          report={(i: Item) => {
            detail(i);
            start('edit');
          }}
          save={(i: Item) => {
            const ok = persist(addBatch(p, [i]));
            if (ok) alertUser('Oyun geçmişine eklendi');
            return ok;
          }}
          add={() => start('new')}
        />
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
          sample={sample}
        />
      );
    if (page === 'profile') return settings();
    if (page === 'inbox')
      return (
        <div className="sheet">
          <h1>Gelen kutusu</h1>
          {activity(true)}
        </div>
      );
    const rows = byPage(page);
    return (
      <div className="sheet">
        <div className="flexLine">
          <h1>
            {labels[page]} <small>{rows.length}</small>
          </h1>
          <button className="subtle end" onClick={() => start('new')}>
            <Plus />
            Ekle
          </button>
        </div>
        {rows.map((n) => (
          <Row key={n.id} n={n} onClick={() => detail(n)} />
        ))}
        {!rows.length && (
          <p>
            Henüz kayıt yok.{' '}
            {page === 'saved'
              ? 'Bir kaydı açıp sağ üstteki yer imine bas.'
              : 'İlk kaydını ekle veya kaynaklarından içe aktar.'}
          </p>
        )}
      </div>
    );
  }
  const currentAlerts = notices.length;
  const matches = items.filter((n) => lower(n.title + ' ' + n.text + ' ' + n.src).includes(lower(query)));
  return (
    <div
      className={'forenodDesk' + (compact ? ' compact' : '') + (ready ? ' hydrated' : '')}
      ref={el}
      lang="tr"
    >
      <div className="deskBody">
        {compact && (left || rightOpen) && (
          <button
            aria-label="Paneli kapat"
            className="shade"
            onClick={() => {
              leftOpen(false);
              expand(false);
            }}
          />
        )}
        <nav className="rail">
          <button title="Forenod’a sor" onClick={() => panel('ask')}>
            <MessageSquareText />
          </button>
          <button title="Yeni kayıt" onClick={() => start('new')}>
            <SquarePen />
          </button>
          {(['graph', 'game', 'metrics', 'events', 'inbox'] as Page[]).map((t) => (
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
          <button title="Bildirimler" onClick={() => panel('notices')}>
            <Bell />
            {currentAlerts > 0 && <em>{currentAlerts}</em>}
          </button>
          <button title="Kaynakları yönet" onClick={() => open('sources')}>
            <RefreshCw />
          </button>
          <button
            title={sound ? 'Sesi kapat' : 'Sesi aç'}
            onClick={() => {
              volume(!sound);
              alertUser(sound ? 'Ses kapalı' : 'Bildirim sesi açık');
            }}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
        </nav>
        {left && (
          <aside className="deskLeft">
            <div className={brand.header + ' brandBar'}>
              <a href="/" className={brand.logo}>
                Forenod
              </a>
              <i />
              <button onClick={() => open('profile')}>
                <span>{sample ? 'Örnek profil' : p.name}</span>
                <ChevronsUpDown />
              </button>
            </div>
            <button className="searchBox" onClick={() => start('search')}>
              <Search />
              Ara
              <span>
                <Command /> K
              </span>
            </button>
            <div className="folderBar">
              <button title="Tüm kayıtlar" onClick={() => open('all')}>
                <Folder />
              </button>
              <button title="Not ekle" onClick={() => start('new')}>
                <FilePlus2 />
              </button>
              <div className="spacer" />
              <button
                title="Grupları aç veya kapat"
                onClick={() => fold(collapsed.length ? [] : groups.map((x) => x[0]))}
              >
                <ChevronsUpDown />
              </button>
              <button title="Menüyü gizle" onClick={() => leftOpen(false)}>
                <PanelLeft />
              </button>
            </div>
            <div className="leftScroll">
              {nav('graph')}
              {nav('game')}
              {nav('inbox', true)}
              <a className="navItem" href="/dashboard/life">
                <Film />
                <span>Bir hayat, beş yıl</span>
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
                  <span>Kaynaklar</span>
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
          </aside>
        )}
        <main className="deskMain">
          <div className="tabs">
            {!left && (
              <button
                className="soloTab"
                title="Menüyü aç"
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
                    title={labels[id] + ' sekmesini kapat'}
                  >
                    <X />
                  </button>
                </div>
              ))}
            </div>
            <button className="soloTab" title="Sekme aç" onClick={() => start('tabs')}>
              <Plus />
            </button>
            {!rightOpen && (
              <button className="soloTab end" title="Sağ paneli aç" onClick={() => panel('now')}>
                <PanelRight />
              </button>
            )}
          </div>
          <div className="crumb">
            <div>
              <button title="Geri" onClick={back} disabled={!past.length}>
                <ArrowLeft />
              </button>
              <button title="İleri" onClick={forward} disabled={!future.length}>
                <ArrowRight />
              </button>
            </div>
            <span>
              <button onClick={() => open('graph')}>Forenod</button>
              <i>/</i>
              {labels[page]}
            </span>
            <div>
              <button title="Kaydedilenler" onClick={() => panel('saved')}>
                <Bookmark />
              </button>
              <button title="Sağ panel" onClick={() => (rightOpen ? expand(false) : panel(side))}>
                <PanelRight />
              </button>
            </div>
          </div>
          <div key={page} className={'deskView view-' + page}>
            {compact && page === 'graph' && mind.ahead && !rightOpen && !left && (
              <button className="nowStrip" onClick={() => panel('now')}>
                <b>{mind.ahead.state.line}</b>
                <span>
                  {mind.ahead.cards[0]
                    ? mind.ahead.cards[0].name + ': ' + mind.ahead.cards[0].head
                    : mind.ahead.state.why[0]}
                </span>
              </button>
            )}
            {center()}
          </div>
          {ready && (
            <Diary
              save={saveDiary}
              undo={() => {
                const n = items.find((x) => x.id === recentDiary);
                if (n) remove(n);
                rememberDiary('');
              }}
              show={detail}
              entry={sample ? undefined : items.find((n) => n.id === recentDiary)}
              cards={mind.ahead?.cards.filter((c) => c.id === recentDiary) ?? []}
              more={() => panel('now')}
              visible={!modal && !(compact && (left || rightOpen))}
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
              <button title="Kaynaklar" onClick={() => open('sources')}>
                <Link2 />
              </button>
              <div className="spacer" />
              <button title="Sağ paneli gizle" onClick={() => expand(false)}>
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
                  Kayıt ayrıntısı
                </button>
              ) : (
                right.find((r) => r[0] === side)?.[1]
              )}
            </h2>
            {side === 'now' ? (
              <div className="sideInner nowInner">
                <Now
                  said={mind.ahead}
                  lives={mind.lives}
                  busy={mind.busy}
                  moved={mind.moved}
                  profile={p}
                  show={detail}
                  watch={(w) => {
                    want(w);
                    choose('');
                    walk(false);
                    open('game');
                  }}
                  deaf={(w) => {
                    persist({ ...p, deaf: { ...p.deaf, [w]: Date.now() } });
                    alertUser('Tamam, bunu düşünmüyorsun. Yeniden yazarsan tekrar bakarım.');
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
                  askView()
                ) : (
                  <div className="inside">
                    {(side === 'saved' ? byPage('saved') : items.slice(0, 20)).map((n) => (
                      <Row key={n.id} n={n} onClick={() => detail(n)} />
                    ))}
                    {side === 'saved' && !p.saved.length && <p>Bir kaydı yer imi düğmesiyle buraya ekle.</p>}
                  </div>
                )}
              </div>
            )}
          </aside>
        )}
      </div>
      <footer>
        <button onClick={() => open('profile')}>
          <i />
          {sample ? 'Örnek veriler' : 'Bu tarayıcı'}
          {p.updated
            ? ' · ' + new Date(p.updated).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
            : ''}
        </button>
        <div className="spacer" />
        <span>{fmt(nodes.length)} düğüm</span>
        <span>{fmt(connections)} bağlantı</span>
      </footer>
      {modal && (
        <div
          className="shade modalBg"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) dialog('');
          }}
        >
          <div className="pop modal" role="dialog" aria-modal="true">
            <button title="Kapat" className="cross" onClick={() => dialog('')}>
              <X />
            </button>
            {(modal === 'new' || modal === 'edit') && (
              <Editor
                profile={p}
                link={side === 'detail' ? selected : undefined}
                base={modal === 'edit' ? active : undefined}
                starting={page in kinds ? (page as Kind) : 'notes'}
                save={note}
                cancel={() => dialog('')}
              />
            )}
            {(modal === 'reset' || modal === 'remove') && (
              <>
                <h2>
                  {modal === 'remove'
                    ? active?.title
                    : sample
                      ? 'Örnek profili sıfırla'
                      : 'Kişisel hafızayı sil'}
                </h2>
                <p>
                  {modal === 'remove'
                    ? 'Kayıt ve haritadaki bağlantıları silinecek.'
                    : 'Bu profilde eklediğin tüm pano kayıtları ve oyun provaları bu tarayıcıdan silinecek.'}
                </p>
                <button className="subtle" onClick={() => dialog('')}>
                  Vazgeç
                </button>{' '}
                <button
                  className="solid"
                  onClick={() => {
                    if (modal === 'remove' && active) remove(active);
                    else {
                      localStorage.removeItem(key + (sample ? 'example' : 'self'));
                      if (!sample) personal.current = empty('Ben');
                      switchTo(sample);
                    }
                  }}
                >
                  Sil
                </button>
              </>
            )}
            {(modal === 'tabs' || modal === 'search') && (
              <>
                <h2>{modal === 'search' ? 'Hafızada ara' : 'Sekme aç'}</h2>
                <input
                  autoFocus
                  value={query}
                  placeholder="Ad veya konu…"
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
                  <p>Sonuç bulunamadı.</p>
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

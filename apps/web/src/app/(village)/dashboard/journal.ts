import { lower, uid, type Item, type Profile } from './memory';
import { names } from './hear';
import { askNearby, nearby } from './nearby';

export type Extracted = {
  baslik: string;
  kisiler: string[];
  yerler: string[];
  projeler: string[];
  baglar: { a: string; b: string; cumle: string }[];
};
const clean = (text: string) =>
  lower(text)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\d]+/gu, ' ')
    .trim();
const ignored = new Set([
  'ben',
  'beni',
  'biz',
  'kendim',
  'oyuncu',
  'bugun',
  'yarin',
  'dun',
  'bizim',
  'o',
  'sen',
  'benim',
  'herkes',
  'biri',
  'kendisi',
  'i',
  'me',
]);
const denied =
  /tanimaz|tanisti mi|tanistirmay|tanismadik|tanimam|tanisabilir|taniyor mu|arkadas mi|dost degil|arkadaslar mi|arkadaslar degil|tanimiyor|tanimadi|tanismadi|tanismiyor|tanistirmadi|tanismay|tanistiracak|tanistiracag|tanisacak|tanismak ist|arkadas degil|hic gormedi|never met|does not know/;
const relation =
  /tanist|tanisiy|taniyor|arkadas|dost|kardes|akraba|kuzen|ortagi|ortaklar|birlikte calis|beraber calis|bir araya gel|tanidig|bulustu|introduced|friends|knows|works with/;
const mentioned = (words: string[], key: string) =>
  words.some((_, i) => {
    const candidate = words.slice(i, i + key.split(' ').length).join(' ');
    return (
      candidate.startsWith(key) &&
      /^(?:y?[aei]|[dt][ae]n?|[ni]n?|[iy]?la|[iy]?le|[uioe]|nun|nin|un|in|nde|nda|nden|ndan)?$/.test(
        candidate.slice(key.length),
      )
    );
  });
const contains = (s: string, part: string) => (' ' + clean(s) + ' ').includes(' ' + clean(part) + ' ');

export async function understand(text: string, signal: AbortSignal, known: string[] = []): Promise<Extracted[]> {
  // On the live site there is no model beside the page, so the rules read the names and nothing is sent.
  if (!nearby()) {
    const n = names(text, known);
    return [{ baslik: '', kisiler: n.people, yerler: n.places, projeler: [], baglar: [] }];
  }
  const rows: Extracted[] = [];
  let rest = text.trim();
  while (rest) {
    const end =
      rest.length <= 4600
        ? rest.length
        : Math.max(rest.slice(0, 4600).lastIndexOf('. ') + 1, rest.slice(0, 4600).lastIndexOf('\n'), 4100);
    const part = rest.slice(0, end);
    rest = rest.slice(end).trim();
    const response = await askNearby('journal', {
      headers: { 'Content-Type': 'application/json', 'x-forenod': 'local' },
      cache: 'no-store',
      body: JSON.stringify({ text: part }),
      signal,
    });
    if (!response.ok) throw Error('journal');
    rows.push(await response.json());
  }
  return rows;
}

// A mention belongs to this entry. A person-to-person edge additionally needs
// a sentence in the actual transcript. Graph edges keep that provenance.
export function organize(p: Profile, entry: Item, parts: Extracted[]): Profile {
  const created: Item[] = [],
    used = new Map<string, Item>(),
    people = new Map<string, Item>();
  const sentences = entry.text
    .split(/(?<=[.!?])\s+|\n+/u)
    .map((s) => s.trim())
    .filter(Boolean);
  const words = clean(entry.text).split(' ');
  const add = (name: string, kind: Item['kind']) => {
    const title = name
        .trim()
        .replace(/[’'].*$/, '')
        .trim()
        .slice(0, 80),
      key = clean(title);
    if (key.length < 2 || ignored.has(key) || key === clean(p.name) || key === clean(p.name.split(' ')[0]))
      return;
    if (!mentioned(words, key)) return;
    const candidates = [...p.items, ...created].filter((i) => i.kind === kind);
    const alias = candidates.filter((i) => kind === 'people' && clean(i.title).startsWith(key + ' '));
    if (alias.length > 1 && !candidates.some((i) => clean(i.title) === key)) return;
    let node = candidates.find((i) => clean(i.title) === key) || alias[0];
    if (!node) {
      node = {
        id: 'u-' + uid(),
        title,
        kind,
        text: '',
        links: [],
        src: entry.src,
        at: entry.at,
        derived: true,
      };
      created.push(node);
    }
    used.set(node.id, node);
    if (kind === 'people') people.set(key, node);
  };
  for (const r of parts) {
    for (const name of r.yerler) add(name, 'places');
    for (const name of r.projeler) add(name, 'projects');
    for (const name of [...r.kisiler, ...r.baglar.flatMap((b) => [b.a, b.b])]) add(name, 'people');
  }
  const ties: NonNullable<Item['ties']> = [];
  for (const line of sentences) {
    if (line.endsWith('?')) continue;
    const s = clean(line);
    if (denied.test(s)) continue;
    const entities = [...people].filter(([name]) => mentioned(s.split(' '), name));
    const connect = (a: Item, b: Item) => {
      if (a.id === b.id || ties.some((t) => [t.a, t.b].includes(a.id) && [t.a, t.b].includes(b.id))) return;
      ties.push({ a: a.id, b: b.id, quote: line.slice(0, 460) });
    };
    if (entities.length === 2 && relation.test(s)) connect(entities[0][1], entities[1][1]);
    for (const { a, b, cumle } of parts.flatMap((r) => r.baglar)) {
      const first = entities.find(([key]) => key === clean(a))?.[1],
        second = entities.find(([key]) => key === clean(b))?.[1];
      if (first && second && clean(cumle).length > 6 && contains(line, cumle) && relation.test(clean(cumle)))
        connect(first, second);
    }
  }
  const name = parts[0]?.baslik?.trim().slice(0, 90);
  const fixed = entry.links.filter((id) => !entry.autoLinks?.includes(id));
  const autoLinks = [...used.keys()].filter((id) => !fixed.includes(id));
  const updated: Item = {
    ...entry,
    analysis: 'done',
    ties,
    title: entry.autoTitle && name ? name : entry.title,
    autoLinks,
    links: [...fixed, ...autoLinks],
  };
  return prune({ ...p, items: [updated, ...created, ...p.items.filter((n) => n.id !== entry.id)] });
}

export function withoutItem(p: Profile, id: string) {
  return prune(p, id);
}
function prune(p: Profile, id?: string) {
  const gone = new Set(id ? [id] : []);
  const referenced = new Set(p.items.filter((n) => n.id !== id).flatMap((n) => n.links));
  for (const n of p.items)
    if (n.derived && !referenced.has(n.id) && !p.saved.includes(n.id) && !n.links.length) gone.add(n.id);
  return {
    ...p,
    items: p.items
      .filter((n) => !gone.has(n.id))
      .map((n) => ({
        ...n,
        links: n.links.filter((i) => !gone.has(i)),
        autoLinks: n.autoLinks?.filter((i) => !gone.has(i)),
        ties: n.ties?.filter((t) => !gone.has(t.a) && !gone.has(t.b)),
      })),
    saved: p.saved.filter((i) => !gone.has(i)),
    done: p.done.filter((i) => !gone.has(i)),
  };
}

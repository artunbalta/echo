/**
 * What the world has written about a crossroads: research (OpenAlex, over 250 million works) and Wikipedia. The news is
 * read whole by `news.py`. Only the general questions below leave this computer. Not one word of anybody's diary does.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
export type Doc = { id: string; kind: 'arastirma' | 'ansiklopedi'; title: string; text: string; year: number; cited?: number; url: string; topic: string };
export const TOPICS: Record<string, { papers: string[]; wiki: string[] }> = {
  doktora: { papers: ['doctoral completion rate time to degree attrition', 'PhD students mental health depression anxiety prevalence', 'economic returns to a doctorate earnings premium', 'PhD graduates careers outside academia job satisfaction', 'doctoral student supervisor relationship dropout', 'PhD applicants admission predictors success graduate school', 'opportunity cost of a PhD lifetime earnings'], wiki: ['Doctor of Philosophy', 'Graduate school', 'Postgraduate education', 'Impostor syndrome'] },
  yukseklisans: { papers: ["returns to a master's degree earnings", "taught master's graduates labour market outcomes", "master's degree admission value career change"], wiki: ["Master's degree", 'Credentialism'] },
  is: { papers: ['entry level labour market graduates artificial intelligence exposure employment', 'early career job switching wage growth', 'graduating in a recession long term earnings effects', 'job satisfaction meaningful work young graduates', 'first job after university quality later career'], wiki: ['Graduate unemployment', 'Youth unemployment', 'Labour economics'] },
  girisim: { papers: ['new firm survival rate five years', 'entrepreneurship earnings compared with paid employment', 'self-employment well-being job satisfaction', 'startup founder age experience success', 'returning to wage employment after failed venture earnings penalty', 'entrepreneurship training randomized trial firm survival'], wiki: ['Startup company', 'Entrepreneurship', 'Survivorship bias'] },
  yarisma: { papers: ['winning business plan competition randomized effect firm survival', 'new venture competitions feedback effect', 'hackathon participation outcomes continuation', 'student competition participation employability skills', 'competition participation learning motivation losing', 'prize awards early career productivity effect'], wiki: ['Hackathon', 'Business plan competition', 'Kaggle'] },
  arkadas: { papers: ['time spent with friends happiness experience sampling', 'social relationships mortality risk meta-analysis', 'loneliness young adults working hours', 'how many hours to make a friend', 'friendship decline early adulthood longitudinal'], wiki: ['Friendship', 'Loneliness', 'Social connection'] },
  tasinma: { papers: ['moving away friends well-being longitudinal migration', 'residential mobility subjective well-being', 'international students returning home career outcomes'], wiki: ['Human migration', 'Brain drain'] },
  kararsizlik: { papers: ['coin toss major life decisions happiness', 'regret action inaction long term', 'affective forecasting errors life decisions', 'decision making under uncertainty career choice option value', 'predictability of life outcomes'], wiki: ['Affective forecasting', 'Opportunity cost', 'Regret (decision theory)', 'Real options valuation'] },
};
const [, , dir] = process.argv, cache = dir + '/evidence/cache', UA = { 'user-agent': 'research-reader/1.0' }, wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function get(url: string, gap: number, tries = 3): Promise<any> {
  const f = `${cache}/${createHash('sha1').update(url).digest('hex')}.json`; if (existsSync(f)) return JSON.parse(readFileSync(f, 'utf8'));
  for (let i = 0; i < tries; i++) { await wait(gap * (i + 1)); try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(40000) }), t = await r.text(); if (!r.ok) { console.log(r.status, url.slice(0, 90), t.slice(0, 120).replace(/\s+/g, ' ')); continue; } const o = JSON.parse(t); writeFileSync(f, JSON.stringify(o)); return o; } catch (e) { console.log('!', String(e).slice(0, 90), url.slice(0, 80)); } }
  return null;
}
const unfold = (ix?: Record<string, number[]>) => { if (!ix) return ''; const w: string[] = []; for (const [k, at] of Object.entries(ix)) for (const i of at) w[i] = k; return w.join(' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); };
async function papers(topic: string, q: string) {
  const out: Doc[] = [];
  for (const sort of ['relevance_score:desc', 'cited_by_count:desc']) {
    const o = await get(`https://api.openalex.org/works?${sort[0] === 'r' ? 'search' : 'filter=title_and_abstract.search'}${sort[0] === 'r' ? '=' : ':'}${encodeURIComponent(q)}&sort=${sort}&per-page=100&select=id,doi,title,publication_year,cited_by_count,abstract_inverted_index,type`, 250);
    for (const w of o?.results ?? []) { const text = unfold(w.abstract_inverted_index); if (w.title && text.length > 200) out.push({ id: w.id, kind: 'arastirma', title: w.title.replace(/<[^>]+>/g, ''), text: text.slice(0, 2600), year: w.publication_year, cited: w.cited_by_count, url: w.doi ?? w.id, topic }); }
  }
  return out;
}
async function wiki(topic: string, page: string) { const o = await get(`https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=${encodeURIComponent(page)}`, 8000, 5), p = Object.values(o?.query?.pages ?? {})[0] as { title: string; extract?: string } | undefined; return p?.extract ? [{ id: 'wiki:' + p.title, kind: 'ansiklopedi', title: p.title, text: p.extract, year: 2026, url: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(p.title.replace(/ /g, '_')), topic } as Doc] : []; }
if (dir) {
  mkdirSync(cache, { recursive: true }); const all = new Map<string, Doc>(), add = (d: Doc[]) => d.forEach((x) => all.has(x.id) || all.set(x.id, x)), T = Object.entries(TOPICS);
  await Promise.all([
    (async () => { for (const [t, v] of T) for (const q of v.papers) { add(await papers(t, q)); } console.log('papers in'); })(),
    (async () => { for (const [t, v] of T) for (const p of v.wiki) add(await wiki(t, p)); console.log('encyclopedia in'); })(),
  ]);
  const docs = [...all.values()]; writeFileSync(dir + '/evidence/docs.json', JSON.stringify(docs)); const n: Record<string, Record<string, number>> = {}; for (const d of docs) (n[d.topic] ??= {})[d.kind] = (n[d.topic][d.kind] ?? 0) + 1; console.log(docs.length, JSON.stringify(n));
}

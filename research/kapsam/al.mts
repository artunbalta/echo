/**
 * Fetches the watched pages once, through the same door as the live site (C160, C161), and keeps what the tests need of them:
 *   cd apps/web && node --import tsx ../../research/kapsam/al.mts [a word in the name of the source]
 * This is the only thing in the research folder that goes out to a network. Of a page only the part that is read is kept, without its pictures and scripts.
 */
import { lookup } from 'node:dns/promises';
import { writeFileSync } from 'node:fs';
import { door } from '../../apps/web/src/lib/disari/getir';
import { fresh, LIST } from '../../apps/web/src/lib/disari/izin';
import { PARTS } from '../../apps/web/src/lib/disari/resmi';

const only = process.argv[2], spent = { day: '', asked: 0, bytes: 0 }, get = door({ fetch: (u, i) => fetch(u, i), resolve: async (h) => (await lookup(h, { all: true })).map((a) => a.address), pause: (ms) => new Promise((r) => setTimeout(r, ms)) }, spent, Date.now);
const put = (name: string, text: string) => writeFileSync(new URL('./kaynak/' + name, import.meta.url), text.trim() + '\n');
/** The page itself: what stands in `main`, tags without anything in them. */
export const bare = (html: string) => { const a = html.search(/<main\b/i), b = html.search(/<\/main>/i); return '<main>\n' + (a >= 0 && b > a ? html.slice(a, b) : html).replace(/<!--[\s\S]*?-->|<(script|style|svg|noscript|form|template|picture|button)\b[\s\S]*?<\/\1>/gi, '').replace(/<(?!\/?(?:a|p|li|ul|ol|h[1-6]|table|thead|tbody|tr|td|th|div|dl|dt|dd|section|br|strong)\b)[^>]*>/gi, '').replace(/<(\w+)\b(?![^>]*\bhref=)[^>]*>/g, '<$1>').replace(/<div>|<\/div>/g, '\n').replace(/\s*\n\s*/g, '\n').replace(/<main>/, '') + '\n</main>'; };
/** Days of the gazette that are kept: a wage, a wage the year before, a rate, a holiday, and one that touches nobody. */
const DAYS = ['20251226', '20261029', '20261110', '20261218', '20261224', '20261225', '20261226'];
for (const w of LIST) {
  const id = w.policy.sourceId; if (only && !id.includes(only)) continue; if (!w.read && !w.leaves) { console.log(id.padEnd(16), 'bakılmıyor:', w.policy.why); continue; }
  if (w.leaves) { for (const d of DAYS) { const a = await get(fresh(w), d), day = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`; if (a.ok !== true) { console.log(id, d, a); continue; } put(`${id}.${d}.html`, bare(a.body)); const r = w.leaves.find(a.body, day); console.log(id.padEnd(16), d, typeof r === 'string' ? r : r.map((h) => h.topic + ' ' + h.title.slice(0, 60)).join(' | ') || '-'); } continue; }
  const a = await get(fresh(w)); if (a.ok !== true) { console.log(id.padEnd(16), a); continue; }
  if (w.policy.takes === 'html') put(id + '.html', bare(a.body));
  else {
    const d = JSON.parse(a.body), page = w.policy.paths![0].split('/').at(-1)!, keep = PARTS(page) ?? (d.details?.parts ? ['deadlines'] : null), { title, base_path, schema_name, updated_at, public_updated_at, withdrawn_notice, content } = d, details = d.details;
    const out = content ? { title, content } : { title, base_path, schema_name, updated_at, public_updated_at, withdrawn_notice, details: keep ? { parts: details.parts.filter((p: { slug: string }) => keep.includes(p.slug)).map(({ slug, title, body }: Record<string, string>) => ({ slug, title, body })) } : { body: details.body, ...(details.change_history ? { change_history: details.change_history } : {}) }, ...(d.links?.documents && page.startsWith('immigration') ? { links: { documents: d.links.documents.map(({ content_id, title, base_path, public_updated_at, withdrawn }: Record<string, unknown>) => ({ content_id, title, base_path, public_updated_at, withdrawn })) } } : {}) };
    put(id + '.json', JSON.stringify(out, null, 1));
  }
  const r = w.read!(a.body); console.log(id.padEnd(16), Math.round(a.body.length / 1024) + ' KB', typeof r === 'string' ? r : [Object.entries(r.fields.facts!).filter(([k]) => !k.startsWith('duyuru.')).map(([k, v]) => k + '=' + v).join(' '), Object.keys(r.fields.facts!).filter((k) => k.startsWith('duyuru.')).length || '', r.lost?.length ? 'EKSİK ' + r.lost : ''].join(' '));
}
console.log(spent);

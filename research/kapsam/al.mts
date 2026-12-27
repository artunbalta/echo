/**
 * Fetches the watched pages once, through the same door as the live site (C160), and keeps what the tests need of them:
 *   cd apps/web && node --import tsx ../../research/kapsam/al.mts
 * This is the only thing in the research folder that goes out to a network. Of a visa's page only the parts that are read are kept.
 */
import { lookup } from 'node:dns/promises';
import { writeFileSync } from 'node:fs';
import { door } from '../../apps/web/src/lib/disari/getir';
import { fresh, LIST } from '../../apps/web/src/lib/disari/izin';
import { PARTS } from '../../apps/web/src/lib/disari/resmi';

const spent = { day: '', asked: 0, bytes: 0 }, get = door({ fetch: (u, i) => fetch(u, i), resolve: async (h) => (await lookup(h, { all: true })).map((a) => a.address), pause: (ms) => new Promise((r) => setTimeout(r, ms)) }, spent, Date.now);
for (const w of LIST) {
  if (!w.read) { console.log(w.policy.sourceId.padEnd(16), 'bakılmıyor:', w.policy.why); continue; }
  const a = await get(fresh(w)); if (a.ok !== true) { console.log(w.policy.sourceId.padEnd(16), a); continue; }
  const d = JSON.parse(a.body), page = w.policy.paths![0].split('/').at(-1)!, keep = PARTS(page), { title, base_path, schema_name, updated_at, public_updated_at, withdrawn_notice } = d, details = d.details;
  const out = { title, base_path, schema_name, updated_at, public_updated_at, withdrawn_notice, details: keep ? { parts: details.parts.filter((p: { slug: string }) => keep.includes(p.slug)).map(({ slug, title, body }: Record<string, string>) => ({ slug, title, body })) } : { body: details.body, ...(details.change_history ? { change_history: details.change_history } : {}) }, ...(d.links?.documents && page.startsWith('immigration') ? { links: { documents: d.links.documents.map(({ content_id, title, base_path, public_updated_at, withdrawn }: Record<string, unknown>) => ({ content_id, title, base_path, public_updated_at, withdrawn })) } } : {}) };
  writeFileSync(new URL(`./kaynak/${w.policy.sourceId}.json`, import.meta.url), JSON.stringify(out, null, 1) + '\n');
  const r = w.read(a.body); console.log(w.policy.sourceId.padEnd(16), Math.round(a.body.length / 1024) + ' KB', a.etag ?? '', typeof r === 'string' ? r : [Object.entries(r.fields.facts!).filter(([k]) => !k.startsWith('duyuru.')).map(([k, v]) => k + '=' + v).join(' '), Object.keys(r.fields.facts!).filter((k) => k.startsWith('duyuru.')).length || '', r.lost?.length ? 'EKSİK ' + r.lost : ''].join(' '));
}
console.log(spent);

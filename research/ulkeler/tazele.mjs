/**
 * Looks again, every quarter, at the numbers that move fast (C182): what AI changes of somebody's work, which nobody counts and which is a
 * guess built from what is counted, and beside it how work begins and ends and how the lira moves. `node tazele.mjs` says how each stands
 * against the last look and fails when one has moved by more than its bound or when nobody has looked for a quarter; GitHub then sends the
 * owner a mail (`.github/workflows/oranlar.yml`). `node tazele.mjs --yaz` keeps today's as the last look. It changes no number of the
 * product: what to change is said at the end, and that is done by hand in `oranlar.csv`, then `node tablo.mjs`.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const FILE = new URL('son.json', import.meta.url), TURN = 85, B = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/';
const get = async (url, how) => { for (let i = 0; ; i++) { try { const r = await fetch(url, { signal: AbortSignal.timeout(60_000) }); if (!r.ok) throw new Error(r.status + ' ' + url); return await r[how](); } catch (e) { if (i === 2) throw e; await new Promise((f) => setTimeout(f, 4000 * (i + 1))); } } };
/** One line of a Eurostat table, oldest first: every dimension but time is held to one value. */
async function line(table, q) { const j = await get(B + table + '?' + new URLSearchParams({ format: 'JSON', lang: 'EN', ...q }), 'json'), t = Object.keys(j.dimension.time.category.index); if (j.size.reduce((a, b) => a * b, 1) !== t.length) throw new Error(table + ': more than one line'); return t.flatMap((k, i) => (j.value[i] === undefined ? [] : [[k, j.value[i]]])); }
const three = (x) => 1 - (1 - x / 100) ** (1 / 3), mean = (x) => x.reduce((a, b) => a + b, 0) / x.length, pct = (x) => (100 * x).toFixed(2);
/** Of those who did not use it at work a year ago some begin, and for half of them it changes something; of those who did, one in eight sees something change again; and for one in fifty it is somebody else's. The last three are judgement (`oranlar.csv`, the note of each row). */
const changed = (a, b) => { const net = (b - a) / (1 - a), gross = (b - 0.8 * a) / (1 - a), year = (1 - a) * ((net + gross) / 2) * 0.5 + a * 0.13 + (1 - b) * 0.02; return 1 - (1 - year) ** (1 / 12); };
const now = {};
for (const [name, geo] of [['TR', 'TR'], ['AB', 'EU27_2020']]) {
  for (const [who, type] of [['ekran', 'ISCO0_5'], ['eller', 'ISCO6_9']]) { const x = await line('isoc_ai_iaiu', { geo, indic_is: 'I_IUAIWP', unit: 'PC_IND', ind_type: type }), [a, b] = x.slice(-2); now[`yz.${name}.${who}`] = { ne: `Yapay zekâ işini değiştirdi, ${who === 'ekran' ? 'ekran başı' : 'ötekiler'}, ${name}, ayda yüzde`, v: +pct(changed(a[1] / 100, b[1] / 100)), when: b[0], by: 0.15 }; }
  for (const [id, wstatus, unit, ne] of [['cikti', 'EMP_UNE', 'PC_EMP', 'İşten işsizliğe'], ['birakti', 'EMP_INAC', 'PC_EMP', 'İşten evde kalmaya'], ['buldu', 'UNE_EMP', 'PC_UNE', 'İşsizlikten işe']]) { const x = await line('lfsi_long_q', { geo, wstatus, unit, sex: 'T', s_adj: 'NSA', sinceTimePeriod: '2024-Q4' }), four = x.slice(-4); now[`is.${name}.${id}`] = { ne: `${ne}, ${name}, ayda yüzde`, v: +pct(three(mean(four.map((r) => r[1])))), when: four.at(-1)[0], by: 0.2 }; }
}
const lira = (await get('https://data-api.ecb.europa.eu/service/data/EXR/M.TRY.EUR.SP00.A?format=csvdata&startPeriod=2005-01&detail=dataonly', 'text')).trim().split('\n').slice(1).map((l) => l.split(',')).map((c) => [c.at(-2), +c.at(-1)]);
now.kur = { ne: 'Avro bir ayda onda bir pahalandı, ayların yüzdesi', v: +pct(lira.slice(1).filter((r, i) => r[1] / lira[i][1] >= 1.1).length / (lira.length - 1)), when: lira.at(-1)[0], by: 0.3 };
const today = new Date().toISOString().slice(0, 10);
if (process.argv.includes('--yaz')) { writeFileSync(FILE, JSON.stringify({ at: today, values: now }, null, 1) + '\n'); console.log('Yazıldı:', today); }
const last = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : { at: '2000-01-01', values: {} }, days = Math.round((Date.parse(today) - Date.parse(last.at)) / 864e5), moved = [];
for (const [id, x] of Object.entries(now)) { const was = last.values[id], off = was ? Math.abs(x.v - was.v) / Math.max(was.v, 0.05) : 1; if (off > x.by) moved.push(x.ne); console.log(`${off > x.by ? 'OYNADI ' : 'aynı   '} ${x.ne}: ${was?.v ?? '-'} (${was?.when ?? '-'}) → ${x.v} (${x.when})`); }
console.log(`Son bakış ${last.at}, ${days} gün önce.`);
if (moved.length || days > TURN) { console.error(`\n${moved.length ? 'Oynayan: ' + moved.join('; ') + '.' : `${TURN} günden uzun süredir bakılmadı.`}\nYapılacak: research/ulkeler/oranlar.csv içindeki satırları yenile, node research/ulkeler/tazele.mjs --yaz, sonra node research/ulkeler/tablo.mjs, sonra testler.`); process.exit(1); }

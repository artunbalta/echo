/**
 * The numbers by country (C182): out of the 1,300 rows of `oranlar.csv`, each with its own definition, year and link, the table the worlds
 * are lived by. `node tablo.mjs` writes `landrates.ts` in the dashboard folder and changes nothing else. What a row could not be used for
 * as it stands is written out here, one line each, with why.
 */
import { readFileSync, writeFileSync } from 'node:fs';
const here = (f) => new URL(f, import.meta.url), OUT = here('../../apps/web/src/app/(village)/dashboard/landrates.ts');
function csv(text) { const rows = []; let row = [], cell = '', q = false; for (let i = 0; i < text.length; i++) { const c = text[i]; if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c; } const [head, ...rest] = rows; return rest.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]]))); }
const rows = csv(readFileSync(here('oranlar.csv'), 'utf8')).map((r) => ({ ...r, from: +r.age_from, to: +r.age_to, v: r.monthly === '' ? null : +r.monthly, top: r.high === '' ? null : +r.high, low: r.low === '' ? null : +r.low, lent: r.borrow_monthly === '' ? null : +r.borrow_monthly }));
const LANDS = ['TR', 'GB', 'DE', 'NL', 'FR', 'ES', 'IT', 'PL', 'EU', 'US', 'CA', 'AU', 'BR', 'IN'], BANDS = [[18, 24], [25, 34], [35, 44], [45, 54], [55, 64]];
const NAMES = { 'ec.europa.eu': 'Eurostat', 'sdmx.oecd.org': 'OECD', 'ons.gov.uk': 'ONS, İngiltere', 'api.beta.ons.gov.uk': 'ONS, İngiltere', 'www150.statcan.gc.ca': 'Kanada İstatistik Kurumu', 'www2.census.gov': 'ABD nüfus sayımı', 'apisidra.ibge.gov.br': 'IBGE, Brezilya', 'servicodados.ibge.gov.br': 'IBGE, Brezilya', 'ftp.ibge.gov.br': 'IBGE, Brezilya', 'demographic-research.org': 'Andersson ve ark.', 'karar.com': 'TÜİK, basından', 'alomaliye.com': 'TÜİK, basından', 'iskur.gov.tr': 'İŞKUR', 'wido.de': 'WIdO, Almanya', 'opendata.cbs.nl': 'CBS, Hollanda', 'servicios.ine.es': 'INE, İspanya', 'federalreserve.gov': 'ABD Merkez Bankası', 'bgsu.edu': 'NCFMR, ABD', 'insee.fr': 'INSEE, Fransa', 'eshoje.com.br': 'Brezilya, basından', 'static.pib.gov.in': 'Hindistan İstatistik Bakanlığı', 'skid.bka.de': 'BKA, Almanya', 'istat.it': 'ISTAT, İtalya', 'publicacoes.forumseguranca.org.br': 'FBSP, Brezilya', 'ftp.cdc.gov': 'CDC, ABD', 'archive.cdc.gov': 'CDC, ABD', 'aydinlik.com.tr': 'Bakanlık yanıtı, basından', 'officeforstudents.org.uk': 'OfS, İngiltere', 'marriagefoundation.org.uk': 'Marriage Foundation, İngiltere', 'bildungsbericht.de': 'Bildungsbericht, Almanya', 'vereniginghogescholen.nl': 'Vereniging Hogescholen, Hollanda', 'enseignementsup-recherche.gouv.fr': 'Fransa Yükseköğretim Bakanlığı', 'diaridetarragona.com': 'İspanya, basından', 'tecnicadellascuola.it': 'İtalya, basından', 'arxiv.org': 'Ön baskı', 'gov.br': 'Brezilya hükümeti', 'hcamag.com': 'ABS, basından', 'brokerdaily.au': 'Avustralya, basından', 'bjs.ojp.gov': 'BJS, ABD', 'prod.cipd.org': 'CIPD, İngiltere', 'gallup.com': 'Gallup, ABD', 'fred.stlouisfed.org': 'ABD Çalışma İstatistikleri', 'mospi.gov.in': 'Hindistan İstatistik Bakanlığı', 'fca.org.uk': 'FCA, İngiltere' };
/** Who counted it and when, and a page to look at: of Eurostat the table itself and not the file. */
const SRC = [], srcOf = (url, year) => { const host = url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0], y = (year.match(/\d{4}/g) ?? []).at(-1), [who, how] = (NAMES[host] ?? host).split(', basından'), name = who + (y ? ' ' + y : '') + (how === undefined ? '' : ', basından'), code = host === 'ec.europa.eu' ? url.match(/(?:data|view)\/([a-z_0-9]+)/)?.[1] : '', page = code ? 'https://ec.europa.eu/eurostat/databrowser/view/' + code : url, same = host === 'sdmx.oecd.org' ? url.match(/DF_\w+/)?.[0] : page, at = SRC.findIndex((s) => s[0] === name && s[2] === same); if (!NAMES[host]) console.error('no name for', host); return at >= 0 ? at : SRC.push([name, page, same]) - 1; };
/** m counted there, b borrowed from elsewhere, g a guess. */
const cell = (v, base, src) => ({ v, base, src });
/** A country's own number for an age: the narrowest row that holds it, over the years of the band. */
function own(kind, land, [a, b], take = (r) => r.v) {
  const all = rows.filter((r) => r.kind === kind && r.country === land), got = []; let lent = null;
  for (let y = a; y <= b; y++) { const x = all.filter((r) => r.from <= y && y <= r.to).sort((p, q) => p.to - p.from - (q.to - q.from)), has = x.find((r) => r.v !== null); if (has) got.push(has); else lent ??= x.find((r) => r.lent !== null) ?? null; }
  if (got.length) { const r = got[Math.floor(got.length / 2)]; return cell(got.reduce((s, x) => s + take(x), 0) / got.length, got.some((x) => x.basis === 'guess') ? 'g' : got.some((x) => x.basis === 'borrowed') ? 'b' : 'm', srcOf(r.url, r.year)); }
  return lent ? cell(lent.lent, 'b', -1) : null;
}
const flip = (c, k, base) => (c ? { ...c, v: c.v * k, base: base ?? c.base } : c), median = (x) => { const s = [...x].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
// Who left work and was not looking for any three months later, a month (`akis.py`, ONS X02 for Britain): half of it is taken for people who left by themselves.
const FLOWS = { TR: 0.02294, EU: 0.00747, DE: 0.01019, NL: 0.00697, FR: 0.00773, ES: 0.00993, IT: 0.00435, PL: 0.00293, GB: 0.00482 };
const redundant = BANDS.map((b) => { const r = rows.filter((x) => x.kind === 'job_loss' && x.country === 'GB' && x.to - x.from < 40 && x.from <= b[1] && x.to >= b[0] && x.v !== null); return r.length ? r.reduce((s, x) => s + x.v, 0) / r.length : null; }), evenly = redundant.filter(Boolean).reduce((s, x) => s + x, 0) / redundant.filter(Boolean).length;
const KINDS = {
  degisti: (l, b) => own('change_employer', l, b),
  // Britain counts all reasons for all ages together, and by age only who was made redundant: the first gives how often, the second how it goes with age.
  cikarildi: (l, b, i) => { if (l !== 'GB') return own('job_loss', l, b); const r = rows.find((x) => x.kind === 'job_loss' && x.country === 'GB' && x.to - x.from > 40); return cell(r.v * ((redundant[i] ?? evenly) / evenly), 'm', srcOf(r.url, r.year)); },
  birakti: (l) => (FLOWS[l] ? cell(FLOWS[l] / 2, 'g', l === 'GB' ? srcOf('https://www.ons.gov.uk/employmentandlabourmarket/peopleinwork/employmentandemployeetypes/datasets/labourforcesurveyflows', '2026') : srcOf('https://ec.europa.eu/eurostat/databrowser/view/lfsi_long_q', '2026')) : null),
  // Where it was not counted by how long they had been without: the count of all of them.
  buldu: (l, b) => { const x = own('job_finding_under_12m', l, b), all = own('job_finding', l, b); return (!x || x.base === 'b') && all && all.base !== 'b' ? all : x; }, buldu12: (l, b) => own('job_finding_12m_plus', l, b),
  kapandi: (l, b) => own('business_close', l, b),
  // Two in three who begin in Türkiye begin by distance, many of them a second time: a third of the count.
  okul: (l, b, i) => flip(own(i ? 'back_to_study' : 'start_studies', l, b), l === 'TR' ? 1 / 3 : 1, l === 'TR' ? 'g' : undefined),
  // The Polish number is one spoken remark.
  ara: (l) => (l === 'PL' ? null : own('leave_studies', l, [20, 22])),
  ev: (l, b) => own('move_within_city', l, b),
  // In Britain every line between two boroughs counts: half of it.
  sehir: (l, b) => flip(own('move_other_city', l, b), l === 'GB' ? 0.5 : 1, l === 'GB' ? 'g' : undefined),
  bosanma: (l) => own('separation_married', l, [30, 40]), ayrilma: (l) => own('separation_unmarried', l, [25, 34]),
  // Written off sick for flu or a cold, six days on average: half of it is taken for the week in bed.
  grip: (l, b) => (l === 'US' ? own('flu_week_in_bed', l, b) : flip(own('flu_week_in_bed', l, b), 0.5, 'b')),
  // All who were hurt, not only those a doctor saw.
  kaza: (l, b) => own('accident_care', l, b, (r) => r.top ?? r.v),
  hastane: (l, b) => own('hospital_stay', l, b), kart: (l, b) => own('card_fraud', l, b), hirsiz: (l) => own('theft_phone_wallet', l, [25, 34]),
  durgun: (l) => own('recession_start', l, [30, 30]),
  ekran: (l, b) => own('ai_changed_work_screen', l, b), eller: (l, b) => own('ai_changed_work_other', l, b),
};
const lines = [];
for (const [id, f] of Object.entries(KINDS)) {
  const got = Object.fromEntries(LANDS.map((l) => [l, BANDS.map((b, i) => f(l, b, i))]));
  // For a country that is not here, and where a country has no number and none to borrow: the middle one of those who counted.
  const mid = BANDS.map((_, i) => { const x = LANDS.filter((l) => l !== 'EU').flatMap((l) => (got[l][i] && got[l][i].base !== 'b' ? [got[l][i].v] : [])); return x.length ? cell(median(x), 'b', -1) : null; });
  const said = (c) => Math.round(c.v * 1e5) + c.base + (c.src >= 0 ? c.src : ''), pack = (x) => { const s = x.map((c, i) => said(c ?? mid[i])); return s.every((y) => y === s[0]) ? s[0] : s.join(' '); };
  lines.push(`  ${id}: { ${[...LANDS.map((l) => [l, pack(got[l])]), ['any', pack(mid)]].map(([l, s]) => `${l}: '${s}'`).join(', ')} },`);
}
const quakes = new Map(); for (const r of rows.filter((x) => x.kind === 'earthquake_strong_near')) { const name = r.note.match(/^place=TR-\d+ ([^.]+)\./)?.[1]; if (!name) { console.error('no place', r.note.slice(0, 60)); continue; } const v = Math.round(r.v * 1e5); quakes.set(v, [...(quakes.get(v) ?? []), name]); }
const lira = rows.find((r) => r.kind === 'currency_shock');
writeFileSync(OUT, `/** Written by \`research/ulkeler/tablo.mjs\` out of \`oranlar.csv\`, not by hand (C182). A cell is how many of a hundred thousand in a month, then where that is from
 * (m counted there, b borrowed, g a guess) and which of SRC; one for all ages, or five: 18 to 24, 25 to 34, 35 to 44, 45 to 54, 55 to 64. */
export const SRC: readonly (readonly [string, string])[] = [\n${SRC.map((s) => '  ' + JSON.stringify(s.slice(0, 2))).join(',\n')},\n];
export const CELLS: Record<string, Record<string, string>> = {\n${lines.join('\n')}\n};
/** A strong earthquake near the middle of the province, of a hundred thousand in a month: counted since 1900 (USGS). */
export const QUAKES: readonly (readonly [number, string])[] = [\n${[...quakes].sort((a, b) => b[0] - a[0]).map(([v, n]) => `  [${v}, ${JSON.stringify(n.join(' '))}]`).join(',\n')},\n];
/** The euro a tenth dearer in lira within a month: 7 of 262 months since 2005 (European Central Bank). */
export const LIRA = ${Math.round(lira.v * 1e5)};
/** When all of this was last looked at. What AI changes is a guess and moves fast: \`tazele.mjs\` looks again every quarter. */
export const RENEWED = '${JSON.parse(readFileSync(here('son.json'), 'utf8')).at.slice(0, 7)}';
`);
console.log(lines.length, 'kinds', SRC.length, 'sources', [...quakes.values()].flat().length, 'provinces');

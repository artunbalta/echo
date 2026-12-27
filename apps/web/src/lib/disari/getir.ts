/**
 * GOING OUT AND COMING BACK (C160). The only door there is. It opens to a public https address that stands in the list, and to nothing else: not to a
 * machine of our own, not to an address with a name and a password in it, not to wherever a page would like to send us. It says what it is, keeps the
 * house rules the publisher writes at the door, asks one thing at a time, and turns back when what comes is too much or not what was asked for.
 * Nothing of anybody's desk is within its reach.
 */
import { BlockList, isIP } from 'node:net';
import type { Policy, Source } from '@/app/(village)/dashboard/outside';
import type { Answer } from './kaynak';

/** Says that it is a machine and what it does, and nothing of who runs it or for whom. */
export const AGENT = 'public-page-watcher', MOST = { bytes: 2 * 1024 * 1024, wait: 10_000, day: 200, dayBytes: 100 * 1024 * 1024 };
export type Net = { fetch: (url: string, init: RequestInit) => Promise<Response>; resolve: (host: string) => Promise<string[]>; pause?: (ms: number) => Promise<void> };
export type Spent = { day: string; asked: number; bytes: number };

const OWN = new BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]] as const) OWN.addSubnet(a, n, 'ipv4');
const OPEN6 = new BlockList(); OPEN6.addSubnet('2000::', 3, 'ipv6');
for (const [a, n] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]] as const) OWN.addSubnet(a, n, 'ipv6');
/** An address of the public network. Whatever is not known to be one is not one. */
export const isPublic = (ip: string): boolean => { const v = isIP(ip.split('%')[0]); return v === 4 ? !OWN.check(ip, 'ipv4') : v === 6 ? !ip.includes('%') && OPEN6.check(ip, 'ipv6') && !OWN.check(ip, 'ipv6') : false; };

/** Why this address is not gone to, or nothing. */
export function refused(address: string, p: Pick<Policy, 'origin' | 'paths'>): string | null {
  let u: URL; try { u = new URL(address); } catch { return 'adres bozuk'; }
  if (u.protocol !== 'https:') return 'https değil'; if (u.username || u.password) return 'adreste kimlik bilgisi var'; if (u.port) return 'alışılmadık kapı'; if (isIP(u.hostname.replace(/^\[|\]$/g, ''))) return 'ad yerine sayı';
  if (u.hostname !== p.origin) return 'başka bir yer'; if (u.search || u.hash) return 'adreste ek var'; return (p.paths ?? []).includes(u.pathname) ? null : 'izinli yollardan değil';
}

/** The rules at the door (RFC 9309): the group that names us, else the one for everybody; the longest line that fits decides, and where two are as long, leave does. */
export function robots(txt: string, path: string, agent = AGENT): boolean {
  const groups: { who: string[]; rules: [boolean, string][] }[] = []; let open = false;
  for (const raw of txt.slice(0, 512 * 1024).split(/\r\n|\r|\n/)) {
    const m = /^\s*([\w-]+)\s*:\s*(.*?)\s*$/.exec(raw.replace(/#.*/, '')); if (!m) continue; const k = m[1].toLowerCase();
    if (k === 'user-agent') { if (!open) groups.push({ who: [], rules: [] }); groups.at(-1)!.who.push(m[2].toLowerCase()); open = true; } else if (k === 'allow' || k === 'disallow') { open = false; if (m[2]) groups.at(-1)?.rules.push([k === 'allow', m[2]]); }
  }
  const mine = groups.filter((g) => g.who.includes(agent)), rules = (mine.length ? mine : groups.filter((g) => g.who.includes('*'))).flatMap((g) => g.rules);
  const fits = (r: string) => new RegExp('^' + r.replace(/\$$/, '').split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + (r.endsWith('$') ? '$' : '')).test(path);
  const best = rules.filter(([, r]) => fits(r)).sort((a, b) => b[1].length - a[1].length || Number(b[0]) - Number(a[0]))[0]; return best ? best[0] : true;
}
/** How long the publisher asks us to stay away, in seconds. */
const later = (r: Response, now: number): number | undefined => { const h = r.headers.get('retry-after'); if (!h) return undefined; const s = /^\d+$/.test(h.trim()) ? +h : (Date.parse(h) - now) / 1000; return Number.isFinite(s) ? Math.min(30 * 86400, Math.max(60, s)) : undefined; };

/** One round's way out. `spent` is counted here and kept by whoever called. */
export function door(net: Net, spent: Spent, clock: () => number) {
  const rules = new Map<string, string | null>(), sure = new Map<string, string | null>();
  /** Every address the name stands for has to be a public one. */
  const known = async (host: string) => { if (!sure.has(host)) { const l = await net.resolve(host).catch(() => []); sure.set(host, !l.length ? 'ad çözülemedi' : l.every(isPublic) ? null : 'iç ağ adresi'); } return sure.get(host)!; };
  async function ask(url: string, headers: Record<string, string>): Promise<{ r: Response; body: string } | string> {
    const today = new Date(clock()).toISOString().slice(0, 10); if (spent.day !== today) Object.assign(spent, { day: today, asked: 0, bytes: 0 }); if (spent.asked >= MOST.day || spent.bytes >= MOST.dayBytes) return 'günlük sınır doldu';
    if (spent.asked) await net.pause?.(300); spent.asked++;
    // It is never let to follow by itself: where it is sent is looked at first, and nobody is sent on from here.
    const r = await net.fetch(url, { redirect: 'manual', credentials: 'omit', cache: 'no-store', headers: { 'User-Agent': AGENT + '/1.0', ...headers }, signal: AbortSignal.timeout(MOST.wait) });
    if (Number(r.headers.get('content-length')) > MOST.bytes) { await r.body?.cancel().catch(() => {}); return 'sayfa çok büyük'; }
    const parts: Uint8Array[] = []; let n = 0; if (r.body) { const read = r.body.getReader(); for (;;) { const { done, value } = await read.read(); if (done) break; n += value.length; spent.bytes += value.length; if (n > MOST.bytes) { await read.cancel().catch(() => {}); return 'sayfa çok büyük'; } parts.push(value); } }
    return { r, body: Buffer.concat(parts).toString('utf8') };
  }
  return async (s: Source): Promise<Answer> => {
    const p = s.policy, url = `https://${p.origin}${p.paths?.[0] ?? ''}`, no = refused(url, p) ?? (await known(p.origin)); if (no) return { ok: false, why: no };
    if (!rules.has(p.origin)) { const a = await ask(`https://${p.origin}/robots.txt`, {}).catch(() => 'kapı kuralları okunamadı'); rules.set(p.origin, typeof a === 'string' ? null : a.r.status === 200 ? a.body : a.r.status >= 400 && a.r.status < 500 && a.r.status !== 429 ? '' : null); }
    const at = rules.get(p.origin); if (at === null || at === undefined) return { ok: false, why: 'kapı kuralları okunamadı' }; if (!robots(at, p.paths![0])) return { ok: false, why: '403 kapı kuralı istemiyor' };
    // Where a line could not be found last time, or is read another way now, the page is asked for whole.
    const whole = !!s.checks.findLast((c) => c.result !== 'failed')?.lost || s.checks.findLast((c) => c.result !== 'failed')?.result === 'parser' || s.readBy !== p.version;
    const a = await ask(url, { Accept: 'application/json', ...(!whole && s.etag ? { 'If-None-Match': s.etag } : {}), ...(!whole && s.modified ? { 'If-Modified-Since': s.modified } : {}) }); if (typeof a === 'string') return { ok: false, why: a };
    const { r, body } = a, code = r.status; if (code === 304) return { ok: 'same' }; if (code >= 300 && code < 400) return { ok: false, why: `${code} başka adrese yolluyor` }; if (code !== 200) return { ok: false, why: String(code), ...((w) => (w ? { wait: w } : {}))(later(r, clock())) };
    if (!/^application\/(?:[\w.+-]*\+)?json\b/i.test(r.headers.get('content-type') ?? '')) return { ok: false, why: 'beklenen biçim değil' };
    return { ok: true, body, ...((e) => (e ? { etag: e } : {}))(r.headers.get('etag')), ...((m) => (m ? { modified: m } : {}))(r.headers.get('last-modified')) };
  };
}

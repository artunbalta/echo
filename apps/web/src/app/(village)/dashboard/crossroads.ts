/**
 * A crossroads, lived many times over (C143): "a doctorate, or a job, or my own thing?" Each road is walked a
 * thousand times, a year at a time, by somebody like the one who asks. How a year follows a year was learned from
 * real people, not from a language model: 2,400 graduates asked again and again for 27 years, and what 57,000 graduates earn, field by
 * field (`research/crossroads`). Everything here is arithmetic on a 6 KB file, in the browser; nothing is sent.
 */
export const ROADS = ['is', 'yukseklisans', 'doktora', 'kendi'] as const;
export type Road = (typeof ROADS)[number];
export const FIELDS = ['muhendislik', 'bilgisayar', 'fizik', 'yasam', 'saglik', 'toplum', 'isletme', 'egitim', 'diger'] as const;
export type Field = (typeof FIELDS)[number];
type Odds = { w: number[]; b: number }; type Scores = { p: number[]; q: number[][] }; type Level = { w: number[]; b: number; s: Scores; k: number[] };
export type Model = { H: number; fields: string[]; field: Record<Field, { aile: string; fark: number; yukseklisans: number; doktora: number }>; mean: { ab: number; pa: number }; money: Level; study: { w: number[]; b: number; same: number }; joy: Level; odds: Record<'doc_fin' | 'doc_out' | 'mas_fin' | 'mas_out' | 'work' | 'own_stay' | 'own_go' | 'enter_doc' | 'enter_mas' | 'meet' | 'part' | 'birth', Odds>; typical: Record<string, number>; hours: Record<string, number[]>; people: Record<Road, number>; graduates: number };
/** Who stands there. `pay` is what they earn against somebody their age with a degree (1 = the same); `mood` is 0-100. */
export type Who = { age: number; field: Field; partner: boolean; kids: number; ma?: boolean; pay?: number; mood?: number; ab?: number; pa?: number };
/** One year of one life, for the eye: where they are. */
export const PLACES = ['is', 'yukseklisans', 'doktora', 'kendi', 'bos'] as const;
export type Lives = { road: Road; n: number; years: number; place: Uint8Array; pay: Float32Array; mood: Float32Array; pair: Uint8Array; kids: Uint8Array; done: Uint8Array; left: Uint8Array; master: Uint8Array };

export function dice(seed: number) {
  let a = (seed * 2654435761) >>> 0, spare: number | null = null;
  const u = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const g = () => { if (spare !== null) { const x = spare; spare = null; return x; } const r = Math.sqrt(-2 * Math.log(u() || 1e-12)), f = 2 * Math.PI * u(); spare = r * Math.sin(f); return r * Math.cos(f); };
  return { u, g };
}
const dot = (w: number[], x: number[]) => { let s = 0; for (let i = 0; i < x.length; i++) s += w[i] * x[i]; return s; };
const odds = (o: Odds, x: number[]) => 1 / (1 + Math.exp(-(dot(o.w, x) + o.b)));
const between = (x: number, a: number[], b: number[]) => { if (x <= a[0]) return b[0]; const n = a.length - 1; if (x >= a[n]) return b[n]; let i = 1; while (a[i] < x) i++; const d = a[i] - a[i - 1]; return d > 0 ? b[i - 1] + ((x - a[i - 1]) / d) * (b[i] - b[i - 1]) : b[i]; };
/** Luck that lasts: a part that never leaves, a part that fades, a part gone by next year; and what the past already gives away of it. */
function luck(k: number[], H: number, seen: { at: number; z: number } | null) {
  const c = (a: number, b: number) => k[0] + k[1] * k[2] ** Math.abs(a - b) + (a === b ? k[3] - k[0] - k[1] : 0), n = H + 1, L: number[][] = [], pull = Array.from({ length: n }, (_, i) => (seen ? c(seen.at, i) / (k[3] + 1e-6) : 0));
  for (let i = 0; i < n; i++) { L.push(new Array(n).fill(0)); for (let j = 0; j <= i; j++) { let s = c(i, j) - pull[i] * c(seen?.at ?? 0, j) * (seen ? 1 : 0) + (i === j ? 1e-6 : 0); for (let q = 0; q < j; q++) s -= L[i][q] * L[j][q]; L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-9)) : s / L[j][j]; } }
  return (g: () => number) => { const e = Array.from({ length: n }, g); return L.map((row, i) => { let s = pull[i] * (seen?.z ?? 0); for (let j = 0; j <= i; j++) s += row[j] * e[j]; return s; }); };
}
const at = (x: boolean | number) => Number(x);
/** Where a doctorate is three or four years long, its years count for more; `lift` sets how many finish to that country's own figure. */
export type Pace = { skip: number; lift: number };
export function live(m: Model, who: Who, road: Road, n = 1000, seed = 1, premium = true, pace: Pace = { skip: 0, lift: 0 }): Lives {
  const H = m.H, Y = H + 1, { u, g } = dice(seed * 31 + ROADS.indexOf(road)), ab = who.ab ?? m.mean.ab, pa = who.pa ?? m.mean.pa, f = m.field[who.field], F = m.fields.map((x) => at(x === f.aile)), B = m.odds;
  const money = (age: number, D: number, M: number, W: number, S: number, C: number, K: number) => { const a = (age - 30) / 6; return dot(m.money.w, [a, a * a, Math.min(a, 0) ** 2, ab, ab * a, pa, 0, 0, 0, 0, D, M, 0, 0, D * W, 1 - W, S, S * a, C, at(K > 0), ...F, F[2] * a, 0]) + m.money.b + (premium ? f.fark : 0); };
  // In a doctorate one lives on a stipend, which does not know what the field pays outside.
  const stipend = (age: number) => dot(m.study.w, [(age - 30) / 6, ab, F[2]]) + m.study.b, same = m.study.same, rest = Math.sqrt((1 - same * same) / 2);
  const degree = (ma: number, dd: number) => (premium ? (dd ? f.doktora : ma ? f.yukseklisans : 0) : 0);
  const joy = (age: number, D: number, M: number, W: number, S: number, C: number, K: number, li: number) => dot(m.joy.w, [(age - 30) / 6, ab, D, M, 1 - W, S, C, at(K > 0), Math.min(12.5, Math.max(8, li)) - 10.5, C * at(K > 0)]) + m.joy.b;
  const group = (W: number, S: number) => (W ? (S ? 1 : 0) : 2), typical = (age: number) => m.typical[Math.min(40, Math.max(22, Math.round(age)))];
  const ma0 = at(!!who.ma), li0 = who.pay ? Math.log(Math.max(2000, who.pay * typical(who.age))) : null, C0 = at(who.partner), K0 = who.kids;
  // What they earn and how they feel now already says something of how lucky they are.
  const zPay = li0 === null ? null : { at: -1, z: between(li0 - money(who.age - 1, 0, 0, 1, 0, C0, K0) - degree(ma0, 0), m.money.s.q[0], m.money.s.p) };
  const zJoy = who.mood === undefined ? null : { at: 0, z: between(who.mood - joy(who.age, 0, 0, 1, 0, C0, K0, li0 ?? Math.log(typical(who.age))), m.joy.s.q[0], m.joy.s.p) };
  const drawPay = luck(m.money.k, H, zPay), drawJoy = luck(m.joy.k, H, zJoy), deg = (k: number, age: number) => [at(k === 1), at(k === 2), at(k === 3), Math.min(k, 9), Math.max(k - 4, 0), ab, (age - 27) / 5];
  const o: Lives = { road, n, years: Y, place: new Uint8Array(n * Y), pay: new Float32Array(n * Y), mood: new Float32Array(n * Y), pair: new Uint8Array(n * Y), kids: new Uint8Array(n * Y), done: new Uint8Array(n * Y), left: new Uint8Array(n * Y), master: new Uint8Array(n * Y) };
  for (let i = 0; i < n; i++) {
    const pl = drawPay(g), jl = drawJoy(g), mine = g(); let W = 1, S = 0, C = C0, K = K0, ma = ma0, dd = 0, D = at(road === 'doktora'), M = at(road === 'yukseklisans'), kd = D, km = M, run = 0, left = 0, triedD = D, triedM = Math.max(M, ma);
    for (let h = 0; h < Y; h++) {
      const age = who.age + h; let studied = 0;
      if (h === 0) { if (road === 'kendi') S = run = 1; else if (D || M) W = at(u() < odds(B.work, [(age - 30) / 6, ab, 1, 0, D, M, C, at(K > 0), at(K > 0 && !C)])); }
      else {
        if (D) { const k = kd + 1, late = k > 3, x = deg(late ? k + pace.skip : k, age), fin = late && pace.lift ? 1 / (1 + Math.exp(-(dot(B.doc_fin.w, x) + B.doc_fin.b + pace.lift))) : odds(B.doc_fin, x); if (u() < fin) { dd = 1; D = 0; studied = 1; } else if (u() < odds(B.doc_out, x)) { left = 1; D = 0; } else kd++; }
        if (M) { const x = deg(km + 1, age); if (u() < odds(B.mas_fin, x)) { ma = 1; M = 0; studied = 1; } else if (u() < odds(B.mas_out, x)) { M = 0; } else km++; }
        const e = [(age - 28) / 6, ((age - 28) / 6) ** 2, ab, ma, ...F];
        if (!D && !M && !triedD && !dd && u() < odds(B.enter_doc, e)) { D = kd = triedD = 1; }
        if (!D && !M && !triedM && !ma && !dd && u() < odds(B.enter_mas, e)) { M = km = triedM = 1; }
        W = at(u() < odds(B.work, [(age - 30) / 6, ab, W, S, D, M, C, at(K > 0), at(K > 0 && !C)]));
        const x = [(age - 30) / 6, ab, at(run === 1), at(run === 2), Math.min(run, 8)]; S = W && !D ? at(u() < odds(S ? B.own_stay : B.own_go, x)) : 0; run = S ? run + 1 : 0;
        const a = (age - 31) / 6, born = u() < odds(B.birth, [a, a * a, C, at(K === 1), at(K >= 2), C * a, D]), b = (age - 30) / 6, pair = [b, b * b, at(K > 0), D, W]; C = C ? at(u() >= odds(B.part, pair)) : at(u() < odds(B.meet, pair)); K += at(born);
      }
      const q = group(W, S), li = D ? stipend(age) + between(same * pl[h] + rest * (mine + g()), m.money.s.p, m.money.s.q[3]) : money(age, D, M, W, S, C, K) + between(pl[h], m.money.s.p, m.money.s.q[q]), full = D ? li : li + degree(ma, dd), c = i * Y + h;
      o.place[c] = D ? 2 : M ? 1 : S ? 3 : W ? 0 : 4; o.pay[c] = li <= Math.log(2000.5) ? 0 : Math.exp(full); o.mood[c] = Math.min(100, Math.max(0, joy(age, D, M, W, S, C, K, full) + between(jl[h], m.joy.s.p, m.joy.s.q[q]))); o.pair[c] = C; o.kids[c] = K; o.done[c] = dd; o.left[c] = left; o.master[c] = ma; void studied;
    }
  }
  return o;
}
/** One year across all the lives. */
export const column = (l: Lives, k: 'pay' | 'mood' | 'pair' | 'kids' | 'done' | 'left' | 'master' | 'place', h: number) => Array.from({ length: l.n }, (_, i) => l[k][i * l.years + h]);
export const share = (v: number[], ok: (x: number) => boolean = (x) => x > 0) => v.filter(ok).length / v.length;
export const middle = (v: number[], q = 0.5) => { const s = [...v].sort((a, b) => a - b), p = q * (s.length - 1), i = Math.floor(p); return s[i] + (p - i) * ((s[i + 1] ?? s[i]) - s[i]); };

"""The engine: every month each of nine things may happen, by a rate that depends on how somebody stands then. Worlds are lived month by month.

python dunya.py <data folder> dene|sinav     fitted on the practice half; `dene` tests on held-out people of it
Writes hiz.json, the rates the product draws from: numbers of a fitted curve, nothing of anybody's life.
"""
import json, sys, time, warnings; import numpy as np; from sklearn.linear_model import LogisticRegression; from joblib import Parallel, delayed; from aylar import *
warnings.filterwarnings('ignore'); D, mode = sys.argv[1], sys.argv[2]; T0 = time.time(); L = load(D); S = {k: since(L[k]) for k in ('firm', 'pair', 'study')}; NEAR = ['isten_cikti', 'is_degisti', 'ise_girdi', 'ayrildi', 'birlesti', 'tasindi', 'cocuk']
married = (np.stack([L['raw'][f'MAR_STATUS_{Y0 + m // 12}.{m % 12 + 1:02d}@XRND'].to_numpy() for m in range(M)], 1) == 2).astype(int); kids = L['ev'][6].cumsum(1)
NAMES = ['yas', 'yas2', 'kadin', 'calisiyor', 'biriyle', 'evli', 'okuyor', 'is_suresi', 'birlikte_suresi', 'okul_suresi', 'cocuk_var', 'okul_acilisi', 'okul_kapanisi', 'okuyor_kapanis'] + ['son6_' + e for e in NEAR]
def feats(age, woman, w, p, mar, s, dw, dp, ds, kid, month, last):
    """`last[e]`: months since each of NEAR happened, 99 where not in sight. `month` is the month that is entered, 0 January."""
    a = (age - 26) / 5; opens, shuts = np.isin(month, (0, 7, 8)).astype(float), np.isin(month, (4, 5, 11)).astype(float); lg = lambda x: np.log1p(np.minimum(x, 60)) / 2
    return np.stack([a, a * a, woman, w, p, mar, s, lg(dw), lg(dp), lg(ds), kid, opens, shuts, s * shuts] + [(last[e] < 6).astype(float) for e in NEAR], -1).astype(np.float64)
RISK = {'ise_girdi': lambda w, p, s: w == 0, 'isten_cikti': lambda w, p, s: w == 1, 'is_degisti': lambda w, p, s: w == 1, 'birlesti': lambda w, p, s: p == 0, 'ayrildi': lambda w, p, s: p == 1, 'tasindi': lambda w, p, s: w > -5, 'cocuk': lambda w, p, s: w > -5, 'okula_basladi': lambda w, p, s: s == 0, 'okul_bitti': lambda w, p, s: s == 1}
ago = np.full((9, L['n'], M), 99, np.int16)
for m in range(1, M): ago[:, :, m] = np.where(L['ev'][:, :, m], 0, np.minimum(99, ago[:, :, m - 1] + 1))
def state(i, t): return dict(age=(t - L['born'][i]) / 12, woman=L['woman'][i], w=L['work'][i, t], p=L['pair'][i, t], mar=married[i, t], s=L['study'][i, t], dw=S['firm'][i, t], dp=S['pair'][i, t], ds=S['study'][i, t], kid=(kids[i, t] > 0).astype(int), last={e: ago[EVENTS.index(e)][i, t] for e in NEAR})
def fit(who):
    ok = np.zeros_like(L['known']); ok[who, 24:M - 1] = True; age = (np.arange(M)[None] - L['born'][:, None]) / 12; ok &= L['known'] & (age >= 19) & (age < 35); ok[:, :-1] &= L['known'][:, 1:]; i, t = np.nonzero(ok); x = state(i, t); X = feats(**x, month=(t + 1) % 12); C = {}
    for e in EVENTS:
        r = RISK[e](x['w'], x['p'], x['s']); y = L['ev'][EVENTS.index(e)][i, t + 1]; q = LogisticRegression(C=2.0, max_iter=400).fit(X[r], y[r]); C[e] = np.r_[q.intercept_, q.coef_[0]]
    return C, len(i)
def live(C, i, t, months, N, seed=1, ties=True):
    """N worlds for each of the anchors; the month each thing first happened (99: it did not)."""
    r = np.random.default_rng(seed); x = state(np.repeat(i, N), np.repeat(t, N)); x['last'] = {e: v.copy() for e, v in x['last'].items()}; tt = np.repeat(t, N); first = np.full((9, len(tt)), 99, np.int16); count = np.zeros(len(tt), np.int16); x = {k: (v.copy() if isinstance(v, np.ndarray) else v) for k, v in x.items()}
    for h in range(1, months + 1):
        X = feats(**x, month=(tt + h) % 12); hit = {}
        for e in EVENTS: p = 1 / (1 + np.exp(-(C[e][0] + X @ C[e][1:]))); hit[e] = RISK[e](x['w'], x['p'], x['s']) & (r.random(len(tt)) < p)
        hit['is_degisti'] &= ~hit['isten_cikti']
        for k, e in enumerate(EVENTS): first[k] = np.where(hit[e] & (first[k] == 99), h, first[k]); count += hit[e]
        w, p, s = x['w'].copy(), x['p'].copy(), x['s'].copy(); w[hit['ise_girdi']] = 1; w[hit['isten_cikti']] = 0; p[hit['birlesti']] = 1; p[hit['ayrildi']] = 0; s[hit['okula_basladi']] = 1; s[hit['okul_bitti']] = 0; x['mar'] = np.where(hit['ayrildi'] | hit['birlesti'], 0, x['mar'])
        x['dw'] = np.where(hit['ise_girdi'] | hit['isten_cikti'] | hit['is_degisti'], 0, x['dw'] + 1); x['dp'] = np.where(p != x['p'], 0, x['dp'] + 1); x['ds'] = np.where(s != x['s'], 0, x['ds'] + 1); x['kid'] = np.maximum(x['kid'], hit['cocuk']); x['w'], x['p'], x['s'] = w, p, s; x['age'] = x['age'] + 1 / 12
        for e in NEAR: x['last'][e] = np.where(hit[e], 0, np.minimum(99, x['last'][e] + 1))
    return first.reshape(9, len(i), N), count.reshape(len(i), N)
dev = np.flatnonzero(L['id'] % 2 == 0); A0 = anchors(L, 0)
if mode == 'dene': train, A = dev[dev // 2 % 5 != 0], A0[A0[:, 0] // 2 % 5 == 0]
else: train, A = dev, anchors(L, 1)
C, months = fit(train); i, t = A.T; real = np.stack([L['ev'][:, i, t + k] for k in range(1, 13)], -1)
print(mode, 'öğrenilen ay', months, 'an', len(A), 'kişi', len(set(i)), round(time.time() - T0), 's')
N = 1000; cut = np.array_split(np.arange(len(i)), max(1, len(i) // 800)); parts = Parallel(6)(delayed(live)(C, i[c], t[c], 12, N, seed=k + 1) for k, c in enumerate(cut)); first, count = np.concatenate([a for a, _ in parts], 1), np.concatenate([b for _, b in parts]); res = {}
for h in (3, 6, 12):
    for k, e in enumerate(EVENTS):
        y = real[k, :, :h].any(-1).astype(float); w = first[k] <= h; p = w.mean(1); b = np.stack([L['ev'][k][A0[:, 0], A0[:, 1] + j] for j in range(1, h + 1)], -1).any(-1).mean(); bs = lambda q: ((q - y) ** 2).mean(); g = lambda n: np.mean([bs(w[:, s * n:(s + 1) * n].mean(1)) for s in range(min(5, N // n))])
        cut = np.argsort(p); bins = [(p[c].mean(), y[c].mean()) for c in np.array_split(cut, 5)]; res[e, h] = dict(olay=e, ay=h, soylenen=round(100 * p.mean(), 1), olan=round(100 * y.mean(), 1), beceri=round(1 - bs(p) / bs(np.full(len(y), b)), 3), b20=round(1 - g(20) / bs(np.full(len(y), b)), 3), b100=round(1 - g(100) / bs(np.full(len(y), b)), 3), besli=[(round(100 * a, 1), round(100 * c, 1)) for a, c in bins])
        if h != 6: print(f"{e:14s} {h:2d} ay  söylenen %{res[e, h]['soylenen']:5.1f} olan %{res[e, h]['olan']:5.1f}  beceri {res[e, h]['beceri']:.3f} (20 dünya {res[e, h]['b20']:.3f}, 100 dünya {res[e, h]['b100']:.3f})  beşte birler {res[e, h]['besli']}")
for h in (1, 2, 3, 6, 12): print(h, 'ay en az bir olay: dünyalarda %', round(100 * (first <= h).any(0).mean(), 1), 'gerçekte %', round(100 * real[:, :, :h].any((0, 2)).mean(), 1))
rc = np.minimum(real.sum((0, 2)), 6); print('12 ayda kaç olay, dünyalarda', np.round(np.bincount(np.minimum(count, 6).ravel(), minlength=7) / count.size, 3), 'gerçekte', np.round(np.bincount(rc, minlength=7) / len(rc), 3))
# Is the life that was lived among the worlds: the same things within three months and within a year, first and last aside.
for h in (3, 12):
    key = lambda f: (np.moveaxis(f <= h, 0, -1) * (1 << np.arange(9))).sum(-1); kr = (real[:, :, :h].any(-1).T * (1 << np.arange(9))).sum(-1); kw = key(first); share = (kw == kr[:, None]).mean(1); top = []
    for a in range(len(kr)): v, c = np.unique(kw[a], return_counts=True); o = v[np.argsort(-c)]; top.append(np.flatnonzero(o == kr[a])[0] if (o == kr[a]).any() else 999)
    top = np.array(top); one = [np.mean([(kw[a, :n] == kr[a]).any() for a in range(len(kr))]) for n in (5, 20, 100, 1000)]; print(h, 'ay, yaşanan hayat dünyaların içinde: 5, 20, 100, 1000 dünyada', np.round(one, 3), '| en sık 1, 3, 5, 20 türün içinde', [round((top < n).mean(), 3) for n in (1, 3, 5, 20)])
# Ten thousand worlds against a thousand and twenty, the same people.
few = np.random.default_rng(5).choice(len(i), min(800, len(i)), replace=False); many = np.concatenate([live(C, i[c], t[c], 12, 10000, seed=99 + k)[0] for k, c in enumerate(np.array_split(few, 4))], 1); gap = {}
for h in (3, 12):
    y = real[:, few, :h].any(-1).astype(float); w = many <= h; b = lambda n: np.mean([((w[:, :, s * n:(s + 1) * n].mean(2) - y) ** 2).mean() for s in range(min(8, 10000 // n))]); gap[h] = {n: b(n) for n in (20, 100, 1000, 10000)}; spread = {n: 100 * np.abs(w[:, :, :n].mean(2) - w.mean(2)).max() for n in (20, 100, 1000)}
    print(h, 'ay, Brier', {n: round(v, 5) for n, v in gap[h].items()}, '10.000 dünyadan en büyük sapma, puan', {n: round(v, 1) for n, v in spread.items()})
# One brings another: the same months, people alike in everything else that is known here.
print('altı ay içinde olduysa kaç katı:'); 
for a in NEAR: print('  ', a, {e: round(float(np.exp(C[e][1 + NAMES.index('son6_' + a)])), 2) for e in EVENTS})
# Those who said they did not expect to move within a year, and moved (asked so from 1998 on; in 1997 it was two years, left out).
said = {}; 
for c in [c for c in L['raw'].columns if c.startswith('YLOC-1500@')]:
    y = int(c[-4:])
    if y == 1997: continue
    v = L['raw'][c].to_numpy(); im, iy = (L['raw'][f'CV_INTERVIEW_DATE~{z}@{y}'].to_numpy() if f'CV_INTERVIEW_DATE~{z}@{y}' in L['raw'] else np.full(L['n'], -9) for z in 'MY'); at = (iy - Y0) * 12 + im - 1
    for j in np.flatnonzero((v >= 0) & (at >= 0) & (at + 12 < M) & (iy > 1990) & np.isin(L['id'] % 2, (0,) if mode == 'dene' else (1,))):
        if L['known'][j, at[j]:at[j] + 12].all() and (at[j] - L['born'][j]) / 12 >= 19: said.setdefault(int(v[j]), []).append(bool(L['ev'][5][j, at[j] + 1:at[j] + 13].any()))
print('bir yıl içinde taşınmayı bekliyor musun (0 hayır, 1 evet) → taşınan', {k: (len(v), round(np.mean(v), 3)) for k, v in sorted(said.items())})
json.dump(dict(kaynak='NLSY97, public use, U.S. Bureau of Labor Statistics', adlar=NAMES, olaylar={e: [round(float(x), 4) for x in C[e]] for e in EVENTS}), open('hiz.json' if mode == 'sinav' else 'hiz-dene.json', 'w'), indent=0); json.dump(list(res.values()), open(f'{mode}-dunya.json', 'w'), indent=0, ensure_ascii=False); print(round(time.time() - T0), 's')

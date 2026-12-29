"""Does how somebody feels, sleeps and stands for money change what happens to them in the year after they were asked?

Curves with and without the three, everything known of them held alike; and the same person in a bad year against a good one.
Run: python iter.py <data> <0 build | 1 exam>     The exam half is only scored: its curves are the ones of the build half.
"""
import os, sys, json, warnings
import numpy as np, pandas as pd
from sklearn.linear_model import LogisticRegression
from hal import panel, marks, A
warnings.filterwarnings('ignore'); D, HALF = sys.argv[1], int(sys.argv[2]); OUT = os.path.dirname(os.path.abspath(__file__))
L, P, E = panel(D); ev = marks(L, E); S = {k: A.since(L[k]) for k in ('firm', 'pair', 'study')}; kids = L['ev'][6].cumsum(1); M = A.M
P = P[(P.age >= 19) & (P.age < 38) & (P.t < M - 13) & (P.t > 13)].copy(); i, t = P.i.to_numpy(), P.t.to_numpy(); P = P[L['known'][i, t] & L['known'][i, t + 12]].copy(); i, t = P.i.to_numpy(), P.t.to_numpy()
married = lambda i, t: np.array([L['raw'][f'MAR_STATUS_{A.Y0 + b // 12}.{b % 12 + 1:02d}@XRND'].iat[a] == 2 for a, b in zip(i, t)], float)
lg = lambda x: np.log1p(np.minimum(x, 60)) / 2; a = (P.age.to_numpy() - 26) / 5; w, p, s = (L[k][i, t].astype(float) for k in ('work', 'pair', 'study'))
near = {k: np.array([ev[k][x, max(0, y - 5):y + 1].any() for x, y in zip(i, t)], float) for k in ('isten_cikti', 'is_degisti', 'ise_girdi', 'ayrildi', 'birlesti', 'tasindi', 'cocuk')}
base = np.stack([a, a * a, P.woman.to_numpy(), w, p, married(i, t), s, lg(S['firm'][i, t]), lg(S['pair'][i, t]), lg(S['study'][i, t]), (kids[i, t] > 0).astype(float), *near.values()], 1)
def fut(k, h): return np.array([ev[k][x, y + 1:y + h + 1].any() for x, y in zip(i, t)])
RISK = {'ise_girdi': w == 0, 'isten_cikti': w == 1, 'cikarildi': w == 1, 'birakti': w == 1, 'is_degisti': w == 1, 'birlesti': p == 0, 'ayrildi': p == 1, 'tasindi': w > -5, 'cocuk': w > -5, 'okula_basladi': s == 0, 'okul_bitti': s == 1}
z = lambda c: ((P[c] - {'mood': 71.6, 'sleep': 6.8, 'money': 2.58}[c]) / {'mood': 16.65, 'sleep': 1.36, 'money': 1.05}[c]).to_numpy(); ADD = {'mood': z('mood'), 'sleep': z('sleep'), 'money': z('money')}
half = (P.id % 2).to_numpy(); who = P.i.to_numpy(); res = {}; bits = np.random.default_rng(1)
for h in (12,):
    for name, x in ADD.items():
        print(f'\n{name}, {h} ay: bir sapma iyi olmak ihtimali kaç katına çıkarıyor (eşit kişiler arasında) | aynı kişi iyi ve kötü yılında | beceriye katkısı')
        for k, risk in RISK.items():
            ok = risk & np.isfinite(x); y = fut(k, h) & ok; tr = ok & (half == 0); te = ok & (half == HALF)
            if y[tr].sum() < 60: continue
            X1 = np.c_[base, x, x * x]; m0 = LogisticRegression(C=2., max_iter=800).fit(base[tr], y[tr]); m1 = LogisticRegression(C=2., max_iter=800).fit(np.c_[base, x][tr], y[tr])
            # Between: refitted on the half asked for, errors by resampling people.
            use = te
            # Sandwich, by person.
            Z = np.c_[np.ones(use.sum()), base[use], x[use]]; f = LogisticRegression(C=1e4, max_iter=800).fit(Z[:, 1:], y[use]); q = f.predict_proba(Z[:, 1:])[:, 1]; H = np.linalg.pinv((Z * (q * (1 - q))[:, None]).T @ Z); g = pd.factorize(who[use])[0]; sc = np.stack([np.bincount(g, Z[:, j] * (y[use] - q)) for j in range(Z.shape[1])], 1); V = H @ (sc.T @ sc) @ H; b, se = f.coef_[0][-1], np.sqrt(V[-1, -1])
            # The same person: a straight line with a constant of their own, given as a share of how often it happens at all.
            cnt = np.bincount(g); many = cnt[g] > 1; yy, xx = y[use][many].astype(float), Z[many][:, 1:]; gg = pd.factorize(g[many])[0]; c = np.bincount(gg); wi = lambda v: v - np.bincount(gg, v)[gg] / c[gg]; Xw = np.stack([wi(xx[:, j]) for j in range(xx.shape[1])], 1); yw = wi(yy); XX = np.linalg.pinv(Xw.T @ Xw); bw = XX @ Xw.T @ yw; e = yw - Xw @ bw; sc = np.stack([np.bincount(gg, Xw[:, j] * e) for j in range(Xw.shape[1])], 1); sw = np.sqrt((XX @ (sc.T @ sc) @ XX)[-1, -1]); r = yy.mean()
            q0, q1 = m0.predict_proba(base[te])[:, 1], m1.predict_proba(np.c_[base, x][te])[:, 1]; d = (q0 - y[te]) ** 2 - (q1 - y[te]) ** 2; dg = np.bincount(pd.factorize(who[te])[0], d); boot = [dg[bits.integers(0, len(dg), len(dg))].sum() / len(d) for _ in range(300)]; v = y[te].mean() * (1 - y[te].mean())
            res[f'{k}|{name}'] = dict(n=int(use.sum()), oran=round(float(r), 4), kat=round(float(np.exp(b)), 3), alt=round(float(np.exp(b - 1.96 * se)), 3), ust=round(float(np.exp(b + 1.96 * se)), 3), kendi=round(float(1 + bw[-1] / r), 3), kendi_se=round(float(sw / r), 3), katki=round(float(d.mean() / v), 5), katki_alt=round(float(np.percentile(boot, 2.5) / v), 5), katki_ust=round(float(np.percentile(boot, 97.5) / v), 5))
            q = res[f'{k}|{name}']; print(f"{k:14s} n {q['n']:6d} oran {100 * q['oran']:5.1f}  {q['kat']:.2f} ({q['alt']:.2f}-{q['ust']:.2f}) | {q['kendi']:.2f} ±{1.96 * q['kendi_se']:.2f} | {100 * q['katki']:.2f} ({100 * q['katki_alt']:.2f}, {100 * q['katki_ust']:.2f})")
# All things that happen together, each against how spread it is: is the mean gain above nothing, people drawn again and again.
for name in ADD:
    x = ADD[name]; tot = np.zeros(L['n']); cnt = 0
    for k, risk in RISK.items():
        ok = risk & np.isfinite(x); y = fut(k, 12) & ok; tr, te = ok & (half == 0), ok & (half == HALF)
        if y[tr].sum() < 60: continue
        q0 = LogisticRegression(C=2., max_iter=800).fit(base[tr], y[tr]).predict_proba(base[te])[:, 1]; q1 = LogisticRegression(C=2., max_iter=800).fit(np.c_[base, x][tr], y[tr]).predict_proba(np.c_[base, x][te])[:, 1]; v = y[te].mean() * (1 - y[te].mean()); np.add.at(tot, who[te], ((q0 - y[te]) ** 2 - (q1 - y[te]) ** 2) / v / te.sum()); cnt += 1
    own = tot[np.unique(who[half == HALF])] / cnt; b = [own[bits.integers(0, len(own), len(own))].sum() for _ in range(2000)]; res['hepsi|' + name] = dict(katki=round(100 * float(own.sum()), 3), alt=round(100 * float(np.percentile(b, 2.5)), 3), ust=round(100 * float(np.percentile(b, 97.5)), 3)); print('hepsi', name, res['hepsi|' + name])
json.dump(res, open(f'{OUT}/{"kur" if HALF == 0 else "sinav"}-iter.json', 'w'), indent=1)

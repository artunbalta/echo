"""What happenings do to a person: how they feel, sleep and stand for money in the months after, against the same person at other times.

Person fixed effects and calendar year, all happenings in one equation, errors by person. Run: python olay.py <data> <0 build | 1 exam>
"""
import os, sys, json
import numpy as np, pandas as pd
from hal import panel, marks, A
D, HALF = sys.argv[1], int(sys.argv[2]); OUT = os.path.dirname(os.path.abspath(__file__))
L, P, E = panel(D); ev = marks(L, E)
KINDS = ['cikarildi', 'birakti', 'aile', 'saglik', 'ise_girdi', 'is_degisti', 'birlesti', 'ayrildi', 'tasindi', 'cocuk', 'okula_basladi', 'okul_bitti']; BINS = [('once', -12, -1), ('0-3', 0, 3), ('4-6', 4, 6), ('7-12', 7, 12), ('13-24', 13, 24), ('25-48', 25, 48)]
P = P[P.id % 2 == HALF].copy(); names = [f'{k}|{b[0]}' for k in KINDS for b in BINS]
X = np.zeros((len(P), len(names)), np.float32); i, t = P.i.to_numpy(), P.t.to_numpy()
for a, k in enumerate(KINDS):
    c = np.concatenate([np.zeros((L['n'], 1), int), ev[k].cumsum(1)], 1)
    for b, (_, lo, hi) in enumerate(BINS):
        # The happening lay between hi and lo months before the asking; `once` is a happening still to come.
        u, v = np.clip(t - hi, 0, A.M), np.clip(t - lo + 1, 0, A.M); X[:, a * len(BINS) + b] = c[i, v] - c[i, u] > 0
year = pd.get_dummies(P.year, drop_first=True).to_numpy(np.float32); res = {}
for y in ('mood', 'sleep', 'money', 'logincome'):
    v = np.log(P.income.clip(lower=1000)) if y == 'logincome' else P[y]; ok = v.notna().to_numpy() & (P.age >= 18).to_numpy(); g = pd.factorize(P.i[ok])[0]; many = np.bincount(g)[g] > 1; ok[np.flatnonzero(ok)[~many]] = False
    g = pd.factorize(P.i[ok])[0]; yy = v[ok].to_numpy(float); sd = yy.std(); Z = np.concatenate([X[ok], year[ok]], 1).astype(float); Z = Z[:, np.r_[np.arange(len(names)), len(names) + np.flatnonzero(year[ok].sum(0) > 0)]]
    cnt = np.bincount(g).astype(float)
    def within(x): return x - np.stack([np.bincount(g, x[:, j]) for j in range(x.shape[1])], 1)[g] / cnt[g, None]
    Zw, yw = within(Z), within(yy[:, None])[:, 0]; XX = np.linalg.pinv(Zw.T @ Zw); b = XX @ Zw.T @ yw; e = yw - Zw @ b
    S = np.stack([np.bincount(g, Zw[:, j] * e) for j in range(Zw.shape[1])], 1); V = XX @ (S.T @ S) @ XX; se = np.sqrt(np.diag(V)); within_sd = yw.std()
    res[y] = dict(n=int(ok.sum()), people=int(len(cnt)), mean=float(yy.mean()), sd=float(sd), sd_within=float(within_sd), eff={nm: dict(b=round(float(b[j]), 4), se=round(float(se[j]), 4), n=int(Z[:, j].sum())) for j, nm in enumerate(names)})
    print(f"\n{y}: {ok.sum()} asked, {len(cnt)} people, mean {yy.mean():.2f}, sd {sd:.2f}, within {within_sd:.2f}"); print('%-15s' % '', *['%14s' % b[0] for b in BINS])
    for k in KINDS: print('%-15s' % k, *['%7.2f%s%5.2f' % (b[j] / sd, '*' if abs(b[j]) > 1.96 * se[j] else ' ', se[j] / sd) + '  ' for j in range(KINDS.index(k) * 6, KINDS.index(k) * 6 + 6)])
json.dump(res, open(f'{OUT}/{"kur" if HALF == 0 else "sinav"}-olay.json', 'w'), indent=1)

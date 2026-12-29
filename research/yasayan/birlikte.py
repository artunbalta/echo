"""Mood and money held at the same time, so that neither is counted for the other. For the engine: everybody, after the exam was counted.

Run: python birlikte.py <data>     Writes birlikte.json. No test is made of it.
"""
import os, sys, json, warnings
import numpy as np, pandas as pd
from sklearn.linear_model import LogisticRegression
warnings.filterwarnings('ignore'); D = sys.argv[1]; OUT = os.path.dirname(os.path.abspath(__file__)); sys.argv = [sys.argv[0], D, '0']
src = open(OUT + '/iter.py').read().split("half = (P.id % 2)")[0]; exec(compile(src, 'iter', 'exec'))
m, y = ADD['mood'], ADD['money']; both = np.isfinite(m) & np.isfinite(y); r = np.corrcoef(m[both], y[both])[0, 1]; res = {'baglanti': round(float(r), 3), 'n': int(both.sum())}; print('ruh hali ile para', res)
who = P.i.to_numpy()
for k, risk in RISK.items():
    ok = risk & both; f = fut(k, 12)
    if f[ok].sum() < 150: continue
    X = np.c_[base, m, y][ok]; v = f[ok]; q = LogisticRegression(C=1e4, max_iter=1500).fit(X, v); g = pd.factorize(who[ok])[0]; pr = q.predict_proba(X)[:, 1]; Z = np.c_[np.ones(len(X)), X]; H = np.linalg.pinv((Z * (pr * (1 - pr))[:, None]).T @ Z); sc = np.stack([np.bincount(g, Z[:, j] * (v - pr)) for j in range(Z.shape[1])], 1); V = H @ (sc.T @ sc) @ H; b, se = q.coef_[0][-2:], np.sqrt(np.diag(V)[-2:])
    # The same person against themselves, both at once.
    c = np.bincount(g); many = c[g] > 1; gg = pd.factorize(g[many])[0]; cc = np.bincount(gg); wi = lambda x: x - np.bincount(gg, x)[gg] / cc[gg]; Xw = np.stack([wi(X[many][:, j]) for j in range(X.shape[1])], 1); yw = wi(v[many].astype(float)); bw = np.linalg.pinv(Xw.T @ Xw) @ Xw.T @ yw; e = yw - Xw @ bw; XX = np.linalg.pinv(Xw.T @ Xw); s2 = np.stack([np.bincount(gg, Xw[:, j] * e) for j in range(Xw.shape[1])], 1); sw = np.sqrt(np.diag(XX @ (s2.T @ s2) @ XX))[-2:]; rate = v[many].mean()
    res[k] = {n: dict(kisiler=round(float(np.exp(b[j])), 3), z=round(float(b[j] / se[j]), 1), kendi=round(float(1 + bw[-2 + j] / rate), 3), kendi_z=round(float(bw[-2 + j] / sw[j]), 1)) for j, n in enumerate(('mood', 'money'))}; res[k]['oran'] = round(float(v.mean()), 4); res[k]['n'] = int(ok.sum()); print(f'{k:14s}', res[k])
json.dump(res, open(OUT + '/birlikte.json', 'w'), indent=1)

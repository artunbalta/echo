"""What leads to what: of each pair three guesses side by side. Rough: people of one age it happened to against those it did not. Alike: everything
known of them three months before held the same. Own: the same person in the year after it against their other years. Where nobody chose the
cause (the place closed, they were let go, whoever they live with lost their work) the last two may be read as a cause; elsewhere they may not.
Run: python neden.py <data> <0 build | 1 exam>
"""
import os, sys, json, warnings
import numpy as np, pandas as pd
from sklearn.linear_model import LogisticRegression
from hal import panel, marks, A
warnings.filterwarnings('ignore'); D, HALF = sys.argv[1], int(sys.argv[2]); OUT = os.path.dirname(os.path.abspath(__file__))
L, P, E = panel(D); ev = marks(L, E); S = {k: A.since(L[k]) for k in ('firm', 'pair', 'study')}; kids = L['ev'][6].cumsum(1); M = A.M
mar = np.stack([L['raw'][f'MAR_STATUS_{A.Y0 + m // 12}.{m % 12 + 1:02d}@XRND'].to_numpy() for m in range(M)], 1) == 2
# Whoever they live with lost most of their work: from 45 weeks a year or more to 30 or fewer, the same home. Put at the asking that told of it.
lost = np.zeros((L['n'], M), bool); Q = P.sort_values(['i', 't']); same = Q.i.eq(Q.i.shift()) & (Q.t - Q.t.shift() <= 30); drop = Q[same & (Q.partner_weeks.shift() >= 45) & (Q.partner_weeks <= 30)]
for i, t in zip(drop.i, drop.t):
    if t < M and S['pair'][i, t] >= 24: lost[i, t] = True
ev['esi_isini_kaybetti'] = lost
CAUSES = ['kapandi', 'cikarildi', 'esi_isini_kaybetti', 'birakti', 'is_degisti', 'ise_girdi', 'ayrildi', 'birlesti', 'tasindi', 'cocuk', 'okula_basladi', 'okul_bitti']; ENDS = ['ise_girdi', 'isten_cikti', 'is_degisti', 'birlesti', 'ayrildi', 'tasindi', 'cocuk', 'okula_basladi', 'okul_bitti']
RISK = {'ise_girdi': ('work', 0), 'isten_cikti': ('work', 1), 'is_degisti': ('work', 1), 'birlesti': ('pair', 0), 'ayrildi': ('pair', 1), 'okula_basladi': ('study', 0), 'okul_bitti': ('study', 1)}
r = np.random.default_rng(3); rows = np.flatnonzero(L['id'] % 2 == HALF); ii, tt = [], []
for i in rows:
    t = np.arange(24 + r.integers(0, 3), M - 13, 3); age = (t - L['born'][i]) / 12; ok = (age >= 19) & (age < 38) & L['known'][i, t] & L['known'][i, t - 3] & L['known'][i, t + 12]; ii.append(np.full(ok.sum(), i)); tt.append(t[ok])
i, t = np.concatenate(ii), np.concatenate(tt); u = t - 3; lg = lambda x: np.log1p(np.minimum(x, 60)) / 2; a = ((u - L['born'][i]) / 12 - 26) / 5; print(len(i), 'person-quarters', len(set(i)), 'people')
within = lambda k, lo, hi: np.stack([ev[k][i, t + j] for j in range(lo, hi)], 1).any(1); recent = {k: np.stack([ev[k][i, np.maximum(0, u - j)] for j in range(6)], 1).any(1).astype(float) for k in ('isten_cikti', 'is_degisti', 'ise_girdi', 'ayrildi', 'birlesti', 'tasindi', 'cocuk')}
state = np.stack([a, a * a, L['woman'][i], L['work'][i, u], L['pair'][i, u], mar[i, u], L['study'][i, u], lg(S['firm'][i, u]), lg(S['pair'][i, u]), lg(S['study'][i, u]), kids[i, u] > 0, np.isin(t % 12, (6, 7, 8)), *recent.values()], 1).astype(float); plain = state[:, :3]; res = {}
hit = {c: np.stack([ev[c][i, t - j] for j in range(3)], 1).any(1) for c in CAUSES}; after = {e: within(e, 1, 13) for e in ENDS}
def logit(X, y, g):
    Z = np.c_[np.ones(len(X)), X]; f = LogisticRegression(C=100., max_iter=600).fit(X, y); q = f.predict_proba(X)[:, 1]; H = np.linalg.pinv((Z * (q * (1 - q))[:, None]).T @ Z); sc = np.stack([np.bincount(g, Z[:, j] * (y - q)) for j in range(Z.shape[1])], 1); V = H @ (sc.T @ sc) @ H
    # As a ratio of chances, not of odds: with and without the cause, for those it happened to.
    on = X[:, -1] > 0; X0 = X[on].copy(); X0[:, -1] = 0; return f.predict_proba(X[on])[:, 1].mean() / f.predict_proba(X0)[:, 1].mean(), f.coef_[0][-1], np.sqrt(V[-1, -1])
for c in CAUSES:
    print(f'\n{c}: {int(hit[c].sum())} kez. Sonraki on iki ayda, kaç kat: kaba | eşitlenmiş | aynı kişi')
    for e in ENDS:
        if e == c: continue
        ok = np.ones(len(i), bool) if e not in RISK else L[RISK[e][0]][i, t] == RISK[e][1]; n1 = int((hit[c] & ok).sum()); y = after[e][ok]
        if n1 < 80 or y[hit[c][ok]].sum() < 12: continue
        x = hit[c][ok].astype(float); g = pd.factorize(i[ok])[0]; k0, *_ = logit(np.c_[plain[ok], x], y, g); k1, b1, s1 = logit(np.c_[state[ok], x], y, g)
        cnt = np.bincount(g); w = lambda v: v - np.bincount(g, v)[g] / cnt[g]; X = np.c_[state[ok], x]; Xw = np.stack([w(X[:, j]) for j in range(X.shape[1])], 1); yw = w(y.astype(float)); XX = np.linalg.pinv(Xw.T @ Xw); bw = XX @ Xw.T @ yw; er = yw - Xw @ bw; sc = np.stack([np.bincount(g, Xw[:, j] * er) for j in range(Xw.shape[1])], 1); sw = np.sqrt((XX @ (sc.T @ sc) @ XX)[-1, -1]); p0 = max(1e-4, y[x > 0].mean() - bw[-1])
        q = res[f'{c}>{e}'] = dict(n=n1, sonra=round(float(y[x > 0].mean()), 4), kaba=round(float(k0), 2), esit=round(float(k1), 2), alt=round(float(k1 * np.exp(-1.96 * s1)), 2), ust=round(float(k1 * np.exp(1.96 * s1)), 2), kendi=round(float(y[x > 0].mean() / p0), 2), kendi_fark=round(float(bw[-1]), 4), kendi_se=round(float(sw), 4))
        print(f"   {e:14s} n {n1:5d} sonra %{100 * q['sonra']:5.1f}  {q['kaba']:.2f} | {q['esit']:.2f} ({q['alt']:.2f}-{q['ust']:.2f}) | {q['kendi']:.2f}  fark {100 * bw[-1]:+.1f} ±{196 * sw:.1f} puan")
json.dump(res, open(f'{OUT}/{"kur" if HALF == 0 else "sinav"}-neden.json', 'w'), indent=1)

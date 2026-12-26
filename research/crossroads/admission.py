"""Getting in. Who applied where and what came back: 19,000 people who posted their doctoral results with their grades
(GradCafe, 2010-15), told apart by their own scores. They say how much luck is the person's and how much the place's, and
how much a grade moves it. People post good news more readily, so the level is not theirs: it is the official share of
applications accepted in 2024 (Council of Graduate Schools, table B.1). admission.py apps.parquet out.json"""
import json, sys, numpy as np, pandas as pd
from scipy.optimize import minimize
from scipy.special import expit, roots_hermitenorm, gammaln
OFFICIAL = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
g = pd.read_parquet(sys.argv[1]); z, wz = roots_hermitenorm(25); wz = wz / wz.sum(); res = {}
for deg, name in (('PhD', 'doktora'), ('MS', 'yukseklisans')):
    P = g[g.degree == deg].groupby('who').agg(n=('uni', 'size'), k=('decision', lambda s: (s == 'Accepted').sum()), gpa=('gpa', 'first'), field=('field', 'first'), gre=('q', 'first')).reset_index()
    P = P[P.n <= 20]; mu, sd = P.gpa.mean(), P.gpa.std(); P['x'] = (P.gpa - 3.7) / 0.2; P['half'] = [hash(w) % 2 if False else sum(map(ord, w)) % 2 for w in P.who]; F = sorted(P.field.unique()); fi = {f: i for i, f in enumerate(F)}
    def nll(t, d):
        a = t[:len(F)][[fi[f] for f in d.field]] + t[-2] * d.x.values; s = np.exp(t[-1]); p = expit(a[:, None] + s * z); L = (p ** d.k.values[:, None] * (1 - p) ** (d.n - d.k).values[:, None]) @ wz; return -np.log(np.maximum(L, 1e-300)).sum() + 0.5 * (t[:len(F)] ** 2).sum() / 4
    fit = lambda d: minimize(nll, np.r_[np.zeros(len(F)), 0.1, 0.0], args=(d,), method='L-BFGS-B').x
    t = fit(P[P.half == 0]); d = P[(P.half == 1) & (P.n >= 2)]; a = t[:len(F)][[fi[f] for f in d.field]] + t[-2] * d.x.values; anyp = 1 - ((1 - expit(a[:, None] + np.exp(t[-1]) * z)) ** d.n.values[:, None]) @ wz; y = (d.k > 0).values.astype(float); tr = P[(P.half == 0)]; flat = 1 - (1 - tr.k.sum() / tr.n.sum()) ** d.n.values
    print(name, 'people', len(P), 'exam', len(d), 'any offer: said', round(anyp.mean(), 3), 'true', round(y.mean(), 3), 'brier', round(((anyp - y) ** 2).mean(), 4), 'if every answer were its own coin', round(flat.mean(), 3), round(((flat - y) ** 2).mean(), 4), 'constant', round(((y.mean() - y) ** 2).mean(), 4))
    for lo, hi in ((2, 2), (3, 4), (5, 7), (8, 20)): m = (d.n >= lo).values & (d.n <= hi).values; print('  ', lo, hi, m.sum(), 'said', round(anyp[m].mean(), 3), 'true', round(y[m].mean(), 3))
    t = fit(P); res[name] = {'gpa': round(float(t[-2]), 4), 'spread': round(float(np.exp(t[-1])), 4), 'people': int(len(P)), 'applications': int(P.n.sum()), 'said': round(float(anyp.mean()), 3), 'true': round(float(y.mean()), 3)}; print('   gpa per 0.2:', res[name]['gpa'], 'person spread', res[name]['spread'], {f: round(float(expit(t[fi[f]])), 2) for f in F})
json.dump(res, open(sys.argv[2], 'w'), indent=1)

"""Five years on: what was said beforehand, against what became of them. `deneme` may be run at will, `sinav` once."""
import json, sys
import numpy as np, pandas as pd
from panel import load, crossroads, Y0, T, PATHS
from lives import prepare, Lives, H
D, half, out = sys.argv[1:4]; N = 400
P = prepare(load(D)); X = crossroads(P); even = P['id'] % 2 == 0; mine = even if half == 'deneme' else ~even; pool = even if half == 'deneme' else np.ones(P['n'], bool)
lastSeen = np.where(P['seen'].any(1), T - 1 - P['seen'][:, ::-1].argmax(1), 0)
def truth(i, y, p):
    t = y - Y0; o = {}
    for k, near in (('inc', (5, 6, 4)), ('mood', (5, 4, 6, 3, 7))):
        for h in near:
            if t + h < T and np.isfinite(P[k][i, t + h]): o[k] = (h, float(P[k][i, t + h])); break
    if t + 5 < T:
        if np.isfinite(P['W'][i, t + 5]): o['calisiyor'] = (5, float(P['W'][i, t + 5]))
        if np.isfinite(P['part'][i, t + 5]): o['birlikte'] = (5, float(P['part'][i, t + 5]))
        if p == 'kendi' and np.isfinite(P['se'][i, t + 5]): o['kendi_isi'] = (5, float(P['se'][i, t + 5] >= 26))
    if p == 'doktora':
        g = np.fmin(P['phd'][i], P['prof'][i]) if max(np.nan_to_num(P['phd'][i]), np.nan_to_num(P['prof'][i])) >= y else np.nan; q = [x for x in (P['phd'][i], P['prof'][i]) if x >= y]; g = min(q) if q else np.nan
        if g < y + 9 or lastSeen[i] >= t + 8: o['bitirdi'] = (8, float(g < y + 9))
    return o
rng = np.random.default_rng(7); X = X[X.year <= 2018]; one = X.sample(frac=1, random_state=7).drop_duplicates(['i', 'path']); one = one[mine[one.i]]
allp = X[pool[X.i]].sample(frac=1, random_state=9).drop_duplicates(['i', 'path']); base = [(r.i, r.path, truth(r.i, r.year, r.path)) for r in allp.itertuples()]
fold = rng.integers(0, 10, P['n']); rows = []
crps = lambda s, v: np.abs(s - v).mean() - 0.5 * np.abs(s[: len(s) // 2 * 2][::2, None] - s[: len(s) // 2 * 2][None, 1::2]).mean()
key = {'calisiyor': 'W', 'birlikte': 'C', 'kendi_isi': 'S', 'bitirdi': 'dd'}
for k in range(10):
    L = Lives(P, np.flatnonzero(pool & ~(mine & (fold == k)))); seen = [(p, o) for i, p, o in base if not (mine[i] and fold[i] == k)]
    for r in one[fold[one.i] == k].itertuples():
        o = truth(r.i, r.year, r.path)
        if not o: continue
        R = L.live(P, r.i, r.year, r.path, N)
        for q, (h, v) in o.items():
            sim = R[key.get(q, q)][:, h]; ev = np.array([b[q][1] for _, b in seen if q in b]); pa = np.array([b[q][1] for p, b in seen if q in b and p == r.path]); row = dict(i=int(P['id'][r.i]), year=r.year, path=r.path, q=q, h=h, v=v)
            if q in key: row.update(p=sim.mean(), p_all=ev.mean(), p_path=pa.mean())
            else:
                tr = (lambda x: x / 1000) if q == 'inc' else (lambda x: x); s = rng.choice(sim, 400, replace=False); row.update(p=crps(tr(s), tr(v)), p_all=crps(tr(rng.choice(ev, 800)), tr(v)), p_path=crps(tr(rng.choice(pa, 800)), tr(v)), lo=np.quantile(sim, 0.1), hi=np.quantile(sim, 0.9), med=np.median(sim), pit=(sim < v).mean() + 0.5 * (sim == v).mean())
            rows.append(row)
    print('fold', k, len(rows), flush=True)
R = pd.DataFrame(rows); R.to_parquet(out)
def boot(d, f, n=400): g = [f(d.iloc[rng.integers(0, len(d), len(d))]) for _ in range(n)]; return np.quantile(g, [0.025, 0.975])
for q, d in R.groupby('q', sort=False):
    s = (lambda c: (lambda e: ((e[c] - e.v) ** 2).mean())) if q in key else (lambda c: (lambda e: e[c].mean()))
    gain = lambda b: (lambda e: 1 - s('p')(e) / s(b)(e)); a, b = boot(d, gain('p_all')); c, f = boot(d, gain('p_path'))
    print(f"{q:10} n={len(d):5} gerçek={d.v.mean():9.2f}  Forenod={s('p')(d):8.3f} yol={s('p_path')(d):8.3f} ortalama={s('p_all')(d):8.3f} | ortalamaya karşı %{100*gain('p_all')(d):.1f} ({100*a:.1f},{100*b:.1f}) yola karşı %{100*gain('p_path')(d):.1f} ({100*c:.1f},{100*f:.1f})" + (f" | söylediği {d.p.mean():.2f}" if q in key else f" | %80 aralık %{100*((d.v>=d.lo)&(d.v<=d.hi)).mean():.0f} tuttu"))
print(R[R.q.isin(['inc', 'mood'])].groupby(['q', 'path']).apply(lambda d: pd.Series(dict(n=len(d), cover=((d.v >= d.lo) & (d.v <= d.hi)).mean(), forenod=d.p.mean(), yol=d.p_path.mean(), hepsi=d.p_all.mean(), pit=d.pit.mean(), gercek=d.v.median(), soylenen=d.med.median()))).round(2))

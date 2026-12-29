"""The reader's chance against what became of the group. `kur`: a curve (two numbers) is fitted on half of the groups. `sinav`: the other half of the
groups, with the shares of the half of the people nothing was fitted on. Run: python okuyucu.py kur|sinav [readings.json]
"""
import json, os, sys; import numpy as np
from sklearn.linear_model import LogisticRegression
D = os.path.dirname(os.path.abspath(__file__)) + '/'; mode = sys.argv[1]; R = json.load(open(sys.argv[2] if len(sys.argv) > 2 else D + 'okudu-kur.json')); K = {c['id']: c for c in json.load(open(D + 'kur-hucre.json'))}; lo = lambda p: np.log(np.clip(p, .02, .98) / (1 - np.clip(p, .02, .98)))
def table(cells): return [(c['id'], R[c['id']]['p'], c['pay'], c['n']) for c in cells if R.get(c['id'], {}).get('p') is not None]
def fit(T):
    p, y = np.array([t[1] for t in T]), np.array([t[2] for t in T]); X = np.r_[lo(p), lo(p)][:, None]; f = LogisticRegression(C=3., max_iter=500).fit(X, np.r_[np.ones(len(p)), np.zeros(len(p))], sample_weight=np.r_[y, 1 - y] * 10); return float(f.intercept_[0]), float(f.coef_[0][0])
fix = lambda p, a, s: 1 / (1 + np.exp(-(a + s * lo(np.asarray(p))))); err = lambda T, g=lambda p: p: 100 * np.mean([abs(g(t[1]) - t[2]) for t in T])
kur = table([c for c in K.values() if c['kume'] == 'kur']); a, s = fit(kur)
if mode == 'kur':
    allk = table(K.values())
    for t in sorted(allk, key=lambda t: t[0]): print(f'{t[0]:32s} okuyucu %{100 * t[1]:3.0f}  olan %{100 * t[2]:5.1f}  fark {100 * (t[1] - t[2]):+5.0f}  {K[t[0]]["kume"]}')
    print('boş', [k for k in K if R.get(k, {}).get('p') is None]); print(f'kurma grupları {len(kur)}: ortalama uzaklık {err(kur):.1f}, yanlılık {100 * np.mean([t[1] - t[2] for t in kur]):+.1f}; eğri a {a:.2f} s {s:.2f} → {err(kur, lambda p: fix(p, a, s)):.1f}')
else:
    # The groups the rules were not written from, and those nobody had looked at; the old reader and the new one, the shares of the untouched half of the people.
    P = {c['id']: c for c in json.load(open(D + 'sinav-hucre.json'))}; K |= {c['id']: c for c in json.load(open(D + 'yeni-hucre.json'))}; read = lambda n: {k: v['p'] for f in ('kur', 'dene', 'yeni') for k, v in json.load(open(D + f'{n}-{f}.json')).items() if v['p'] is not None}; new, old = read('okudu'), read('eski'); out = dict(a=round(a, 3), s=round(s, 3))
    for f in ('dene', 'yeni', 'ikisi'):
        ids = [k for k in P if k in K and (K[k]['kume'] == f or f == 'ikisi' and K[k]['kume'] != 'kur') and k in new and k in old]; y = np.array([P[k]['pay'] for k in ids]); n, o = np.array([new[k] for k in ids]), np.array([old[k] for k in ids]); d = np.abs(o - y) - np.abs(n - y); r = np.random.default_rng(1); b = [d[r.integers(0, len(d), len(d))].mean() for _ in range(4000)]
        out[f] = dict(grup=len(ids), eski=round(100 * np.abs(o - y).mean(), 1), yeni=round(100 * np.abs(n - y).mean(), 1), egriyle=round(100 * np.abs(fix(n, a, s) - y).mean(), 1), egilim_eski=round(100 * (o - y).mean(), 1), egilim_yeni=round(100 * (n - y).mean(), 1), kazanc=[round(100 * float(np.percentile(b, q)), 1) for q in (2.5, 97.5)]); print('d.', f, out[f])
        if f != 'ikisi': [print(f'   {k:28s} eski %{100 * old[k]:3.0f} yeni %{100 * new[k]:3.0f} olan %{100 * P[k]["pay"]:5.1f} (n {P[k]["n"]})') for k in ids]
    json.dump(out, open(D + 'sinav-okuyucu.json', 'w'), indent=1)

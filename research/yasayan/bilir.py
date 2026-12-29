"""What people themselves thought the chance was, in per cent, that within a year they would be at school, work, marry, have a child on the way, move;
and what came. And of those who said they expected to move, how many did. Then the life of whoever they live with: finding work and losing it.
Run: python bilir.py <data> <0 build | 1 exam>
"""
import os, sys, json, warnings
import numpy as np, pandas as pd
from sklearn.linear_model import LogisticRegression
from hal import panel, marks, A
warnings.filterwarnings('ignore'); D, HALF = sys.argv[1], int(sys.argv[2]); OUT = os.path.dirname(os.path.abspath(__file__))
L, P, E = panel(D); ev = marks(L, E); h = pd.read_parquet(D + '/hal.parquet'); M = A.M
mar = np.stack([L['raw'][f'MAR_STATUS_{A.Y0 + m // 12}.{m % 12 + 1:02d}@XRND'].to_numpy() for m in range(M)], 1) == 2
at = {y: P[P.year == y].set_index('i').t for y in (2000, 2001)}; rows = []
def ask(what, code, y, come, risk=None):
    v = h[f'{code}@{y}'].to_numpy(); t = at[y]
    for i, m in t.items():
        if v[i] < 0 or v[i] > 100 or m + 12 >= M or not L['known'][i, m:m + 13].all(): continue
        if risk is not None and not risk(i, m): continue
        rows.append((what, i, m, L['id'][i] % 2, v[i], bool(come(i, m)), (m - L['born'][i]) / 12, L['woman'][i], L['work'][i, m], L['pair'][i, m], L['study'][i, m]))
# At school or not a year on: the state then. A birth lies nine months after the pregnancy it was asked of.
# Only college is known month by month: asked of those who are past high school by then.
ask('okulda', 'YEXP-500', 2000, lambda i, m: L['study'][i, m + 12] == 1, lambda i, m: (m - L['born'][i]) / 12 >= 19); ask('calismak', 'YEXP-700', 2000, lambda i, m: L['work'][i, m + 12] == 1, lambda i, m: (m - L['born'][i]) / 12 >= 19 and L['study'][i, m + 12] == 0); ask('evlenmek', 'YEXP-750', 2000, lambda i, m: mar[i, m + 1:m + 13].any(), lambda i, m: not mar[i, m]); ask('evlenmek', 'YEXP-750A', 2001, lambda i, m: mar[i, m + 1:m + 13].any(), lambda i, m: not mar[i, m])
ask('tasinmak', 'YEXP-210', 2001, lambda i, m: ev['tasindi'][i, m + 1:m + 13].any())
for c, y in (('YEXP-900', 2000), ('YEXP-900A', 2001)): ask('cocuk', c, y, lambda i, m: ev['cocuk'][i, min(M - 1, m + 9):min(M, m + 22)].any())
R = pd.DataFrame(rows, columns='what i t half p came age woman work pair study'.split()); R = R[R.half == HALF]; res = {}; lo = lambda p: np.log(np.clip(p, .01, .99) / (1 - np.clip(p, .01, .99)))
print('kişinin kendi söylediği ile olan'); old = json.load(open(f'{OUT}/kur-bilir.json')) if HALF else None
for w, d in R.groupby('what'):
    d = d.reset_index(drop=True); cut = pd.cut(d.p, [-1, 0, 10, 30, 49, 50, 70, 90, 99, 100]); g = d.groupby(cut, observed=True).agg(n=('came', 'size'), said=('p', 'mean'), came=('came', 'mean')); base = d.came.mean(); b = lambda q: ((q - d.came) ** 2).mean(); X = np.c_[(d.age - 19) / 3, d.woman, d.work > 0, d.pair > 0, d.study > 0]
    half = np.arange(len(d)) % 2 == 0; cv = lambda Z: np.where(half, LogisticRegression(max_iter=500).fit(Z[~half], d.came[~half]).predict_proba(Z)[:, 1], LogisticRegression(max_iter=500).fit(Z[half], d.came[half]).predict_proba(Z)[:, 1]); st, both = cv(X), cv(np.c_[X, lo(d.p / 100), d.p == 0, d.p == 100, d.p == 50])
    f = LogisticRegression(C=1e3).fit(lo(d.p / 100).to_numpy()[:, None], d.came); a, s = float(f.intercept_[0]), float(f.coef_[0][0]); fix = lambda q, a, s: 1 / (1 + np.exp(-(a + s * lo(q)))); gap = lambda q: float(np.abs(pd.Series(q).groupby(cut).mean() - d.came.groupby(cut).mean()).mul(cut.value_counts(normalize=True)).sum()); use = (old[w]['a'], old[w]['s']) if HALF else (a, s)
    res[w] = dict(n=len(d), taban=round(float(base), 4), a=round(a, 3), s=round(s, 3), brier=dict(taban=b(base), soylenen=b(d.p / 100), bilinen=b(st), ikisi=b(both), duzeltilmis=b(fix(d.p / 100, *use))), fark_once=gap(d.p / 100), fark_sonra=gap(fix(d.p / 100, *use)), dilim=[(int(r.n), round(r.said, 1), round(100 * r.came, 1)) for r in g.itertuples()])
    k = res[w]['brier']; print(f"\n{w}: n {len(d)}, olan %{100 * base:.1f}; beceri: söylenen {1 - k['soylenen'] / k['taban']:.3f}, yaş-iş-ev {1 - k['bilinen'] / k['taban']:.3f}, ikisi {1 - k['ikisi'] / k['taban']:.3f}, düzeltilmiş söylenen {1 - k['duzeltilmis'] / k['taban']:.3f}; fark {100 * res[w]['fark_once']:.1f} → {100 * res[w]['fark_sonra']:.1f} puan; a {a:.2f} s {s:.2f}"); print('  söylenen → olan (n):', '  '.join(f'{x}→{y} ({n})' for n, x, y in res[w]['dilim']))
# Expecting to move, said yes or no.
said = {}
for y in range(1998, 2009):
    c = f'YLOC-1500@{y}'
    if c not in h: continue
    t = P[P.year == y].set_index('i').t; v = h[c].to_numpy()
    for i, m in t.items():
        if v[i] in (0, 1) and L['id'][i] % 2 == HALF and m + 12 < M and L['known'][i, m:m + 13].all() and (m - L['born'][i]) / 12 >= 19: said.setdefault(int(v[i]), []).append(ev['tasindi'][i, m + 1:m + 13].any())
res['tasinmayi_bekleyen'] = {k: (len(v), round(float(np.mean(v)), 4)) for k, v in sorted(said.items())}; print('\nbir yıl içinde taşınmayı bekliyor musun → başka yere taşınan', res['tasinmayi_bekleyen'])
# Whoever they live with, from one asking to the next, the same home.
Q = P[(P.id % 2 == HALF)].sort_values(['i', 't']); gap = Q.groupby('i').t.diff(-1).mul(-1); nxt = Q.groupby('i').shift(-1); same = np.array([m + int(g) < M and L['pair'][i, m:m + int(g) + 1].min() == 1 if g == g else False for i, m, g in zip(Q.i, Q.t, gap)]); ok = same & (gap <= 15) & (gap >= 9) & Q.partner_job.notna() & nxt.partner_job.notna(); q = Q[ok]; n = nxt[ok]
for nm, on in (('kadının eşi', q.woman == 1), ('erkeğin eşi', q.woman == 0)):
    was, now = q[on].partner_weeks, n[on].partner_weeks; full = was >= 45; none = was == 0; res[nm] = dict(n=int(on.sum()), calisan=round(float((was > 0).mean()), 3), isini_kaybeden=round(float((now[full] <= 30).mean()), 4), tamamen=round(float((now[full] == 0).mean()), 4), ise_giren=round(float((now[none] > 0).mean()), 4)); print(nm, res[nm])
pay, pay2 = q.partner_pay, n.partner_pay; m = (pay > 5000) & (pay2 > 5000); r = np.log(pay2[m] / pay[m]); res['esin_geliri'] = dict(n=int(m.sum()), yuzde10_artis=round(float((r > np.log(1.1)).mean()), 3), yuzde20_dusus=round(float((r < np.log(.8)).mean()), 3)); print('eşin geliri bir yılda', res['esin_geliri'])
json.dump(res, open(f'{OUT}/{"kur" if HALF == 0 else "sinav"}-bilir.json', 'w'), indent=1, ensure_ascii=False)

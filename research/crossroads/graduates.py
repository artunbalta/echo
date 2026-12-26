"""What each degree pays, field by field, and whether people like the work: NSCG 2023, 94,606 graduates (NCSES, public use)."""
import json, sys
import numpy as np, pandas as pd
D, out = sys.argv[1:3]
d = pd.read_parquet(D + '/nscg23.parquet'); F = {'1': 'bilgisayar', '2': 'yasam', '3': 'fizik', '4': 'toplum', '5': 'muhendislik', '6': 'saglik', '7': 'diger'}; G = {'1': 'lisans', '2': 'yukseklisans', '3': 'doktora', '4': 'meslek'}
d = d[(d.LFSTAT == '1') & d.NBAMEMG.isin(list(F)) & (d.SALARY > 0) & (d.SALARY < 9e6) & (d.AGE < 60)].assign(f=lambda x: x.NBAMEMG.map(F), g=lambda x: x.DGRDG.map(G), own=lambda x: (x.EMSECDT == '22') * 1.0)
full = d[(d.HRSWK >= 35)]
def wq(v, w, q): o = np.argsort(v); c = np.cumsum(w[o]); return float(v[o][np.searchsorted(c, q * c[-1])])
rows = {}
for f in F.values():
    rows[f] = {}
    for g in G.values():
        for a, b in ((25, 30), (30, 35), (35, 45)):
            x = full[(full.f == f) & (full.g == g) & (full.AGE >= a) & (full.AGE < b)]
            if len(x) < 60: continue
            s, w = x.SALARY.to_numpy(), x.WTSURVY.to_numpy(); very = ((x.JOBSATIS == '1') * w).sum() / w.sum(); rows[f].setdefault(g, {})[f'{a}'] = dict(n=len(x), mid=round(wq(s, w, .5)), lo=round(wq(s, w, .1)), hi=round(wq(s, w, .9)), very=round(float(very), 3), hours=round(wq(x.HRSWK.to_numpy(), w, .5)), free=round(float((((x.SATIND == '1') * w).sum() / w.sum())), 3), secure=round(float((((x.SATSEC == '1') * w).sum() / w.sum())), 3), chal=round(float((((x.SATCHAL == '1') * w).sum() / w.sum())), 3))
# What the day itself is like, 25 to 45: working for themselves beside working for others. A field with too few of them borrows everybody's.
def day(x): w = x.WTSURVY.to_numpy(); s = lambda c: round(float(((x[c] == '1') * w).sum() / w.sum()), 3); return dict(n=len(x), very=s('JOBSATIS'), free=s('SATIND'), chal=s('SATCHAL'), secure=s('SATSEC'), hours=round(wq(x.HRSWK.to_numpy(), w, .5)), long=round(float(((x.HRSWK >= 50) * w).sum() / w.sum()), 3))
y = full[(full.AGE >= 25) & (full.AGE < 45)]; feel = {}
for f in F.values():
    a = y[y.f == f]; feel[f] = {'is': day(a[(a.g == 'lisans') & (a.own == 0)]), 'yukseklisans': day(a[(a.g == 'yukseklisans') & (a.own == 0)]), 'doktora': day(a[(a.g == 'doktora') & (a.own == 0)])}; o = a[a.own == 1]; feel[f]['kendi'] = day(o) if len(o) >= 100 else {**day(y[y.own == 1]), 'borrowed': True}
for f, v in feel.items(): print(f, {k: (x['n'], x['very'], x['free'], x['chal'], x['secure'], x['hours'], x['long']) for k, x in v.items()})
# The same age, the same parents' schooling, a woman or a man alike: what the degree itself goes with, field by field.
x = full.assign(y=np.log(full.SALARY.clip(15000, 1.2e6)), fem=(full.SEX_2023 == 'F') * 1.0 if 'SEX_2023' in full else 0.0, dad=full.EDDAD.isin(['5', '6', '7']) * 1.0, mom=full.EDMOM.isin(['5', '6', '7']) * 1.0); x = x[(x.AGE >= 24) & (x.AGE < 50)]
a = (x.AGE - 35) / 10; C = np.stack([a, a * a, a ** 3, x.fem, x.dad, x.mom, np.ones(len(x))], 1); K = [(f, g) for f in F.values() for g in G.values()]; Z = np.stack([((x.f == f) & (x.g == g)) * 1.0 for f, g in K if (f, g) != ('diger', 'lisans')], 1)
A = np.concatenate([C, Z], 1); w = np.sqrt(x.WTSURVY.to_numpy() / x.WTSURVY.mean())[:, None]; w = np.minimum(w, 4); b, *_ = np.linalg.lstsq(A * w, x.y.to_numpy() * w[:, 0], rcond=None); e = dict(zip([k for k in K if k != ('diger', 'lisans')], b[7:])); e[('diger', 'lisans')] = 0.0
premium = {f: {'alan': round(float(e[(f, 'lisans')]), 3), 'yukseklisans': round(float(e[(f, 'yukseklisans')] - e[(f, 'lisans')]), 3), 'doktora': round(float(e[(f, 'doktora')] - e[(f, 'lisans')]), 3), 'n': int(((x.f == f) & (x.g == 'doktora')).sum())} for f in F.values()}
print({f: (v['alan'], v['yukseklisans'], v['doktora'], v['n']) for f, v in premium.items()})
json.dump({'source': 'NSCG 2023, NCSES (U.S. National Science Foundation)', 'n': len(full), 'pay': rows, 'premium': premium, 'feel': feel}, open(out, 'w'), separators=(',', ':'))
for f, v in rows.items():
    for a in ('25', '30', '35'): print(f.ljust(12), a, '  '.join(f"{g}: {v[g][a]['mid']:>7} ({v[g][a]['n']}, çok memnun {v[g][a]['very']:.2f}, özerk {v[g][a]['free']:.2f}, güvence {v[g][a]['secure']:.2f}, saat {v[g][a]['hours']})" for g in ('lisans', 'yukseklisans', 'doktora') if g in v and a in v[g]))

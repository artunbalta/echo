"""The model, small enough for a page: what was learned from everybody, a few hundred numbers. No person is in it."""
import json, sys
import numpy as np, pandas as pd
from panel import load, crossroads, Y0, T, PATHS, CPI
from lives import prepare, Lives, H, FIELDS, LI, SAME, group
D, out = sys.argv[1:3]
P = load(D); prof = np.isfinite(P['prof'])  # doctors, lawyers and pharmacists walked another road and were paid for it
P = prepare(P); G = json.load(open(sys.argv[3])); prem = G['premium']; FAM = {'fen': ('bilgisayar', 'yasam', 'fizik', 'muhendislik'), 'toplum': ('toplum',), 'saglik': ('saglik',), 'isletme': ('diger',), 'egitim': ('diger',), 'bilinmiyor': ('diger',)}
off = np.zeros_like(P['inc'])
for f, k in FAM.items():
    n = np.array([prem[x]['n'] for x in k], float); avg = {d: float(sum(prem[x][d] * m for x, m in zip(k, n)) / n.sum()) for d in ('yukseklisans', 'doktora')}; m = P['field'] == f
    off[m] = np.where(P['has_doc'][m] > 0, avg['doktora'], np.where(P['has_ma'][m] > 0, avg['yukseklisans'], 0))
off[P['m_doc'] >= 1] = 0  # a stipend does not pay for the degree before it
P['inc'] = P['inc'] * np.exp(-off); P['ba'][prof] = np.nan; g = np.isfinite(P['ba']); L = Lives(P, np.flatnonzero(g)); r = lambda x, k=5: np.round(np.asarray(x, float), k).tolist(); pick = np.linspace(0, 249, 51).round().astype(int)
sc = lambda s: {'p': r(s.p[pick], 3), 'q': [r(s.q[k][pick], 3) for k in sorted(s.q)]}
yr = Y0 + np.arange(T); post = g[:, None] & (P['ba'][:, None] < yr + 0.5) & (P['age'] >= 22) & (P['age'] < 41)
# Hours a week in the weeks they worked, by how they lived that year.
hw = np.where(P['wks'] > 25, P['hrs'] / P['wks'], np.nan); hours = {k: r(np.nanquantile(hw[post & m], [0.25, 0.5, 0.75]), 1) for k, m in dict(is_=(P['S'] == 0) & (P['D'] + P['M'] == 0), kendi=P['S'] == 1, doktora=P['D'] == 1, yukseklisans=P['M'] == 1).items()}
typ = {int(a): round(float(np.nanmedian(np.where(post & (np.floor(P['age']) == a) & (P['W'] == 1) & (P['has_ma'] + P['has_doc'] == 0), P['inc'], np.nan)))) for a in range(22, 41)}
X = crossroads(P); X['p'] = X.path; people = {p: int(X[X.path == p].i.nunique()) for p in PATHS}
fam = {'bilgisayar': 'fen', 'yasam': 'fen', 'fizik': 'fen', 'muhendislik': 'fen', 'toplum': 'toplum', 'saglik': 'saglik', 'isletme': 'isletme', 'egitim': 'egitim', 'diger': 'toplum'}
base = sum(prem[x]['alan'] * prem[x]['n'] for x in FAM['fen']) / sum(prem[x]['n'] for x in FAM['fen'])
field = {f: {'aile': fam[f], 'fark': round(prem[f]['alan'] - base, 3) if fam[f] == 'fen' else 0, **{d: prem[f if f in prem else 'diger'][d] for d in ('yukseklisans', 'doktora')}} for f in fam}
for j in (6, 7, 8, 9, 26): L.money[0][j] = 0  # what a degree pays comes from the 94,606, field by field
mean = {'ab': round(float(P['ab'][g].mean()), 2), 'pa': round(float(P['pa'][g].mean()), 2)}
m = {'field': field, 'mean': mean, 'source': 'NLSY97, U.S. Bureau of Labor Statistics, 1997-2023', 'graduates': int(g.sum()), 'people': people, 'fields': list(FIELDS), 'H': H, 'money': {'w': r(L.money[0]), 'b': r(L.money[1]), 's': sc(L.ms), 'k': r(L.km)}, 'study': {'w': r(L.study[0]), 'b': r(L.study[1]), 'same': SAME}, 'joy': {'w': r(L.joy[0]), 'b': r(L.joy[1]), 's': sc(L.js), 'k': r(L.kj)}, 'odds': {k: {'w': r(v[0]), 'b': r(v[1])} for k, v in L.par.items() if v}, 'hours': hours, 'typical': typ}
json.dump(m, open(out, 'w'), separators=(',', ':')); print(len(json.dumps(m)), 'bytes', people, hours, {k: typ[k] for k in (23, 25, 28, 32, 36, 40)}, 'missing', [k for k, v in L.par.items() if not v])
# Three made-up people down every road, for the page's own copy to be held against.
def made(age, ab, pa, field, C, K, inc, mood):
    Q = {k: (np.zeros((1, T)) if isinstance(v, np.ndarray) and v.ndim == 2 and k != 'F' else v) for k, v in P.items()}; y = 2010; Q['birth'] = np.array([y + 0.5 - age]); Q['age'] = yr[None] + 0.5 - Q['birth'][:, None]
    Q['ab'], Q['pa'], Q['F'] = np.array([ab]), np.array([pa]), np.array([[float(f == field) for f in FIELDS]]); Q['W'] = np.ones((1, T)); Q['part'] = np.full((1, T), float(C)); Q['kids'] = np.full((1, T), float(K)); Q['inc'] = np.full((1, T), np.nan); Q['mood'] = np.full((1, T), np.nan); Q['inc'][0, y - 1 - Y0] = inc; Q['mood'][0, y - Y0] = mood; return Q, y
exp = []
for a in ((25, 0.4, 0.5, 'fen', 0, 0, 50000, 60), (30, 0.0, 0.0, 'toplum', 1, 1, 45000, 85), (27, 0.7, 1.0, 'isletme', 1, 0, 90000, 40)):
    Q, y = made(*a)
    for p in PATHS:
        R = L.live(Q, 0, y, p, 20000, 1); exp.append(dict(who=a, path=p, inc5=float(np.median(R['inc'][:, 5])), inc10=float(np.median(R['inc'][:, 10])), lo=float(np.quantile(R['inc'][:, 5], .1)), hi=float(np.quantile(R['inc'][:, 5], .9)), mood5=float(R['mood'][:, 5].mean()), W5=float(R['W'][:, 5].mean()), S5=float(R['S'][:, 5].mean()), C5=float(R['C'][:, 5].mean()), K10=float(R['K'][:, 10].mean()), dd8=float(R['dd'][:, 8].mean()), ma5=float(R['ma'][:, 5].mean()), quit5=float(R['quit'][:, 5].mean())))
json.dump(exp, open(out.replace('.json', '-check.json'), 'w')); print(pd.DataFrame(exp).drop(columns='who').round(2).to_string())

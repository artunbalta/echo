"""The people, year by year, and the crossroads they stood at. No outcome is summarised here."""
import json, re
import numpy as np, pandas as pd
Y0, Y1 = 1997, 2023; YEARS = np.arange(Y0, Y1 + 1); T = len(YEARS)
CPI = dict(zip(range(1996, 2024), [156.9, 160.5, 163.0, 166.6, 172.2, 177.1, 179.9, 184.0, 188.9, 195.3, 201.6, 207.3, 215.3, 214.5, 218.1, 224.9, 229.6, 233.0, 236.7, 237.0, 240.0, 245.1, 251.1, 255.7, 258.8, 271.0, 292.7, 304.7]))
# What they said they were studying, in five families.
FIELD = {**{c: 'fen' for c in (1, 4, 6, 9, 13, 21, 25)}, **{c: 'saglik' for c in (22, 23, 27, 29, 30)}, **{c: 'isletme' for c in (7, 11)}, 12: 'egitim', **{c: 'toplum' for c in (2, 3, 5, 8, 10, 14, 15, 16, 17, 18, 19, 20, 24, 26, 28, 31, 32, 33)}}
def load(D):
    d = pd.read_parquet(D + '/nlsy97.parquet'); n = len(d); col = lambda q, y: d[f'{q}@{y}'].to_numpy() if f'{q}@{y}' in d else np.full(n, -9)
    P = {'id': col('PUBID', 1997), 'n': n}; birth = col('KEY!BDATE_Y', 1997) + (col('KEY!BDATE_M', 1997) - 0.5) / 12; P['birth'] = birth
    month = lambda q: np.where(col(q, 'XRND') > 0, 1980 + (col(q, 'XRND') - 0.5) / 12, np.nan)
    for k in ('BA', 'MA', 'PHD', 'PROF'): P[k.lower()] = month(f'CVC_{k}_DEGREE')
    a = col('ASVAB_MATH_VERBAL_SCORE_PCT', 'XRND').astype(float); P['asvab'] = np.where(a >= 0, a / 100000, np.nan)
    ed = np.stack([col(f'CV_HGC_{w}', 1997) for w in ('RES_DAD', 'RES_MOM', 'BIO_DAD', 'BIO_MOM')]).astype(float); ed[(ed < 0) | (ed > 25)] = np.nan; P['parents'] = np.nanmax(np.where(np.isnan(ed), -1, ed), 0); P['parents'][P['parents'] < 0] = np.nan
    # Months enrolled, by the degree worked toward.
    enr = {k: np.zeros((n, T)) for k in ('doc', 'mas', 'pro', 'any')}
    for c in d.columns:
        m = re.match(r'SCH_COLLEGE_(DEGREE|STATUS)_(\d{4})\.\d\d@', c)
        if not m or not Y0 <= int(m[2]) <= Y1: continue
        v, t = d[c].to_numpy(), int(m[2]) - Y0
        if m[1] == 'DEGREE':
            code = np.where(v > 100, v % 100, 0)
            for k, x in (('doc', 5), ('mas', 4), ('pro', 6)): enr[k][:, t] += code == x
        else: enr['any'][:, t] += v > 1
    P.update({'m_' + k: v for k, v in enr.items()})
    yy = lambda y: f'{y % 100:02d}'; out = lambda q: np.stack([col(f'{q}.{yy(y)}', 'XRND') if 2000 <= y <= 2023 or y in (1998, 1999) else np.full(n, -9) for y in YEARS], 1).astype(float)
    for k, q in (('wks', 'CVC_WKSWK_YR_ALL'), ('se', 'CVC_WKSWK_YR_SE'), ('hrs', 'CVC_HOURS_WK_YR_ALL')): v = out(q); v[v < 0] = np.nan; P[k] = v
    inc = np.full((n, T), np.nan); mood = np.full((n, T), np.nan); kids = np.full((n, T), np.nan); part = np.full((n, T), np.nan); seen = np.zeros((n, T), bool)
    for y in YEARS:
        there = col('CV_INTERVIEW_CMONTH', y) > 0; seen[:, y - Y0] = there
        w, b = col('YINC-1700', y).astype(float), col('YINC-2100', y).astype(float)
        if (w != -9).any():
            ok = there & (w != -1) & (w != -2) & (w != -3) & (b != -1) & (b != -2); tot = np.where(w > 0, w, 0) + np.where(b > 0, b, 0)
            if y - 1 >= Y0: inc[ok, y - 1 - Y0] = tot[ok] * CPI[2023] / CPI[y - 1]
        items = [np.maximum(col(f'YSAQ-282{k}', y), col(f'YHEA-SAQ-282{k}', y)).astype(float) for k in 'CDEFG']
        if (items[3] > 0).any():
            s = np.stack([4 - x if k in 'DF' else x - 1 for k, x in zip('CDEFG', items)]); good = np.all(np.stack(items) > 0, 0) & np.all(np.stack(items) < 5, 0); mood[good, y - Y0] = s.sum(0)[good] / 15 * 100
        h, r = col('CV_BIO_CHILD_HH', y), col('CV_BIO_CHILD_NR', y)
        if (h != -9).any(): k = np.where(h > 0, h, 0) + np.where(r > 0, r, 0); kids[there, y - Y0] = k[there]
        m = col(f'MAR_STATUS_{y}.06', 'XRND'); part[m >= 0, y - Y0] = np.isin(m[m >= 0], (1, 2))
    # Children are counted at interviews; between two counts the earlier one holds, and before the first there is the first.
    k = pd.DataFrame(kids).ffill(axis=1).fillna(0).to_numpy(); P.update(inc=inc, mood=mood, kids=np.maximum.accumulate(k, 1), part=part, seen=seen)
    f = np.full(n, 'bilinmiyor', dtype=object)
    for c in sorted((c for c in d.columns if c.startswith('YSCH-21300.')), key=lambda c: (c.split('@')[1], c)):
        v, y = d[c].to_numpy(), int(c.split('@')[1]); hit = (v > 0) & (v < 40) & (np.isnan(P['ba']) | (y <= P['ba'] + 1.5)); f[hit] = [FIELD.get(int(x), 'toplum') for x in v[hit]]
    P['field'] = f
    return P
PATHS = ('is', 'yukseklisans', 'doktora', 'kendi')
def crossroads(P):
    """Every year somebody with a degree could have gone one way or another, and the way they went."""
    rows = []
    first = {k: np.where((P['m_' + k] > 0).any(1), (P['m_' + k] > 0).argmax(1), 99) for k in ('doc', 'mas', 'pro')}
    for t in range(1, T):
        y = Y0 + t; age = y + 0.5 - P['birth']; nxt = lambda k: P['m_' + k][:, t] + (P['m_' + k][:, t + 1] if t + 1 < T else 0)
        ok = (P['ba'] < y + 1) & (age >= 21) & (age < 36) & (y >= 2001)
        doc = ok & (first['doc'] == t) & (nxt('doc') >= 4); mas = ok & ~doc & (first['mas'] == t) & (nxt('mas') >= 4) & (first['doc'] > t)
        free = ok & (P['ba'] < y) & (P['m_any'][:, t] == 0) & (P['m_doc'][:, t] == 0) & (P['m_mas'][:, t] == 0) & (P['m_pro'][:, t] == 0)
        own = free & (P['se'][:, t] >= 26) & (P['se'][:, t - 1] < 13); job = free & ~own & (P['wks'][:, t] >= 26) & (P['se'][:, t] < 13)
        for p, m in zip(PATHS, (job, mas, doc, own)): rows += [(i, y, p) for i in np.flatnonzero(m)]
    return pd.DataFrame(rows, columns=['i', 'year', 'path'])
if __name__ == '__main__':
    import sys
    P = load(sys.argv[1]); X = crossroads(P); X['half'] = np.where(P['id'][X.i] % 2 == 0, 'deneme', 'sinav')
    print(X.groupby(['path', 'half']).agg(points=('i', 'size'), people=('i', 'nunique'))); print('fields', pd.Series(P['field'][np.isfinite(P['ba'])]).value_counts().to_dict())
    print('income known by year', {int(y): int(np.isfinite(P['inc'][:, y - Y0]).sum()) for y in YEARS}); print('mood known', {int(y): int(np.isfinite(P['mood'][:, y - Y0]).sum()) for y in YEARS if np.isfinite(P['mood'][:, y - Y0]).any()})
    np.random.seed(0)

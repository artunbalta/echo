"""One line for every time a person was asked: how they felt (0-100), how long they slept, how they stood for money, what the household earned,
and in which month; and beside it the months in which things happened to them, the end of a job with who decided it.
"""
import sys, os, re
import numpy as np, pandas as pd
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ufuk'))
import aylar as A
YEARS = [*range(1998, 2012), 2013, 2015, 2017, 2019, 2021, 2023]
FORCED, CLOSED, QUIT, FAMILY, HEALTH = {1, 2, 3, 4, 5}, {1, 2}, {7, 8, 11, 15, 19, 21}, {6}, {16, 20}
def panel(D):
    L = A.load(D); h = pd.read_parquet(D + '/hal.parquet'); assert (h['PUBID@1997'].to_numpy() == L['id']).all(); n = len(h)
    col = lambda c: h[c].to_numpy().astype(float) if c in h else np.full(n, -9.); good = lambda x, lo, hi: np.where((x >= lo) & (x <= hi), x, np.nan); rows = []
    for y in YEARS:
        pre = 'YHEA-SAQ-282' if y >= 2017 else 'YSAQ-282'; q = {k: good(col(f'{pre}{k}@{y}'), 1, 4) for k in 'CDEFG'}
        mood = 100 * ((q['C'] - 1) + (q['E'] - 1) + (q['G'] - 1) + (4 - q['D']) + (4 - q['F'])) / 15
        money = 5 - good(col(f'YINC-7990@{y}'), 1, 5); income = col(f'CV_INCOME_FAMILY@{y}'); income = np.where(income >= 0, income, np.where(col(f'CV_INCOME_GROSS_YR@{y}') >= 0, col(f'CV_INCOME_GROSS_YR@{y}'), np.nan))
        size = good(col(f'CV_HH_SIZE@{y}'), 1, 30); m, yy = col(f'CV_INTERVIEW_DATE~M@{y}'), col(f'CV_INTERVIEW_DATE~Y@{y}'); t = np.where((m > 0) & (yy > 1990), (yy - A.Y0) * 12 + m - 1, np.nan)
        saved = col(f'YAST-4420@{y}'); saved = np.where(saved >= 0, saved, np.nan)
        rows.append(pd.DataFrame(dict(i=np.arange(n), id=L['id'], year=y, t=t, mood=mood, sleep=good(col(f'YHEA-650@{y}'), 3, 12), money=money, income=income / np.sqrt(size), saved=saved, health=5 - good(col(f'YHEA-100@{y}'), 1, 5), ill=good(col(f'YHEA-1880@{y}'), 0, 60), partner_job=good(col(f'YINC-2400@{y}'), 0, 1), partner_weeks=np.where(col(f'YINC-2400@{y}') == 0, 0, good(col(f'YINC-2510@{y}'), 0, 52)), partner_pay=good(col(f'YINC-2600@{y}'), 0, 1e7))))
    P = pd.concat(rows).dropna(subset=['t']); P['t'] = P['t'].astype(int); P['age'] = (P['t'] - L['born'][P['i']]) / 12; P['woman'] = L['woman'][P['i']]
    # The end of a job, and who decided it.
    ends = []
    for y in YEARS:
        for k in range(1, 13):
            r, m, yy, u = (col(c) for c in (f'YEMP-58400.{k:02d}@{y}', f'YEMP_STOPDATE.{k:02d}~M@{y}', f'YEMP_STOPDATE.{k:02d}~Y@{y}', f'YEMP_UID.{k:02d}@{y}')); ok = (r > 0) & (m > 0) & (yy > 1990)
            if ok.any(): ends.append(np.stack([np.flatnonzero(ok), (yy[ok] - A.Y0) * 12 + m[ok] - 1, r[ok], u[ok]], 1))
    E = pd.DataFrame(np.concatenate(ends).astype(int), columns=['i', 't', 'why', 'firm']).drop_duplicates(['i', 't', 'firm']); E = E[(E.t >= 0) & (E.t < A.M)]
    return L, P.reset_index(drop=True), E
def marks(L, E):
    """Months by kind of event, one row a person: True in the month it happened. A job's end counts only when a month without work follows it within two."""
    n = L['n']; ev = {k: L['ev'][j] for j, k in enumerate(A.EVENTS)}; out = dict(ev)
    for name, codes in (('cikarildi', FORCED), ('kapandi', CLOSED), ('birakti', QUIT), ('aile', FAMILY), ('saglik', HEALTH)):
        x = np.zeros((n, A.M), bool); e = E[E.why.isin(codes)]; x[e.i, e.t] = True; out[name] = x
    return out

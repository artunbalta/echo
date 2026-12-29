"""The months of each life as arrays: who they worked for, who they lived with, whether they studied, and what happened in which month.

Month 0 is January 2000. Codes are those of the survey: a week's work is an employer number from 9701 up, 0-6 is something else; living with
somebody is 1 (together) or 2 (married); college is 2, 3 or 4.
"""
import numpy as np, pandas as pd
Y0, Y1 = 1998, 2021
M = (Y1 - Y0 + 1) * 12
EVENTS = ['ise_girdi', 'isten_cikti', 'is_degisti', 'birlesti', 'ayrildi', 'tasindi', 'cocuk', 'okula_basladi', 'okul_bitti']
def load(D):
    d = pd.read_parquet(D + '/aylik.parquet'); n = len(d); col = lambda c: d[c].to_numpy() if c in d else np.full(n, -9)
    job, home, school = (np.full((n, M), -1, np.int32) for _ in range(3))
    for m in range(M):
        y, k = Y0 + m // 12, m % 12
        # The second week of the month stands for it.
        job[:, m] = col(f'EMP_STATUS_{y}.{min(52, round(k * 52 / 12) + 2):02d}@XRND'); home[:, m] = col(f'MAR_STATUS_{y}.{k + 1:02d}@XRND'); school[:, m] = col(f'SCH_COLLEGE_STATUS_{y}.{k + 1:02d}@XRND')
    work = np.where(job >= 9701, 1, np.where(job == 6, 1, np.where(np.isin(job, (1, 2, 3, 4, 5)), 0, -1))); firm = np.where(job >= 9701, job, np.where(job == 6, 6, 0))
    pair = np.where(home < 0, -1, np.isin(home, (1, 2)).astype(int)); study = np.where(school < 0, -1, (school >= 2).astype(int))
    born = (d['KEY!BDATE_Y@1997'].to_numpy() - Y0) * 12 + d['KEY!BDATE_M@1997'].to_numpy() - 1; woman = (d['KEY!SEX@1997'].to_numpy() == 2).astype(int)
    move, kid = np.zeros((n, M), bool), np.zeros((n, M), bool); rows = np.arange(n)
    for c in d.columns:
        if c.startswith('YHHI-4100') and '~M@' in c:
            y, m = d[c.replace('~M@', '~Y@')].to_numpy(), d[c].to_numpy(); t = (y - Y0) * 12 + m - 1; ok = (y > 1990) & (m >= 1) & (m <= 12) & (t >= 0) & (t < M); move[rows[ok], t[ok]] = True
        if c.startswith('CV_CHILD_BIRTH_DATE') and '~M@' in c:
            y, m = d[c.replace('~M@', '~Y@')].to_numpy(), d[c].to_numpy(); t = (y - Y0) * 12 + m - 1; ok = (y > 1990) & (m >= 1) & (m <= 12) & (t >= 0) & (t < M); kid[rows[ok], t[ok]] = True
    # The last month anything is known of: the last interview.
    last = np.full(n, -1)
    for c in d.columns:
        if c.startswith('CV_INTERVIEW_DATE~M@'): y, m = d[c.replace('~M@', '~Y@')].to_numpy(), d[c].to_numpy(); last = np.maximum(last, np.where((y > 1990) & (m > 0), (y - Y0) * 12 + m - 1, -1))
    ev = np.zeros((len(EVENTS), n, M), bool)
    a, b = work[:, :-1], work[:, 1:]; f, g = firm[:, :-1], firm[:, 1:]; ev[0][:, 1:] = (a == 0) & (b == 1); ev[1][:, 1:] = (a == 1) & (b == 0); ev[2][:, 1:] = (a == 1) & (b == 1) & (f != g)
    a, b = pair[:, :-1], pair[:, 1:]; ev[3][:, 1:] = (a == 0) & (b == 1); ev[4][:, 1:] = (a == 1) & (b == 0); ev[5], ev[6] = move, kid
    a, b = study[:, :-1], study[:, 1:]; ev[7][:, 1:] = (a == 0) & (b == 1); ev[8][:, 1:] = (a == 1) & (b == 0)
    known = (work >= 0) & (pair >= 0) & (study >= 0) & (np.arange(M)[None] <= last[:, None])
    return dict(n=n, id=d['PUBID@1997'].to_numpy(), born=born, woman=woman, work=work, firm=firm, pair=pair, study=study, ev=ev, known=known, raw=d)
def anchors(L, half, back=24, ahead=60, each=3, seed=7):
    """`half` 0 is even PUBID, 1 is odd. Three months a person, with everything known behind and ahead."""
    r = np.random.default_rng(seed + half); cum = np.concatenate([np.zeros((L['n'], 1), int), L['known'].cumsum(1)], 1); out = []
    for i in np.flatnonzero(L['id'] % 2 == half):
        t = np.arange(max(back, L['born'][i] + 20 * 12), min(M - ahead - 1, L['born'][i] + 31 * 12)); t = t[cum[i, t + ahead + 1] - cum[i, t - back] == ahead + back + 1]
        if len(t): out += [(i, x) for x in r.choice(t, min(each, len(t)), replace=False)]
    return np.array(out)
def since(x):
    """For how many months the state has been what it is, at every month."""
    d = np.zeros_like(x); run = np.zeros(len(x), int)
    for m in range(1, x.shape[1]): run = np.where(x[:, m] == x[:, m - 1], run + 1, 0); d[:, m] = run
    return d

"""What became of real people who did it, beside people like them who did not: another city, another employer, a home shared.
Each is held against others of the same age, pay, mood, home and field the year before. They chose it themselves, so this is
what went with it, not what it did. turns.py DATA OUT.json"""
import json, sys
import numpy as np, pandas as pd
sys.path.insert(0, __file__.rsplit('/', 2)[0] + '/crossroads'); import panel
D, out = sys.argv[1], sys.argv[2]; P = panel.load(D); M = pd.read_parquet(D + '/moves.parquet'); Y0, T, n = panel.Y0, panel.T, P['n']
assert (M['PUBID@1997'].to_numpy() == P['id']).all()
far = np.full((n, T), np.nan)
for t in range(T):
    c = [x for x in M.columns if x.startswith('CV_MIGRATE') and x.endswith('@' + str(Y0 + t))]
    if c: far[:, t] = np.where(P['seen'][:, t], (M[c].to_numpy() >= 2).any(1), np.nan)
jobs = np.full((n, T), np.nan)
for t in range(T):
    c = f'CVC_TTL_JOB_YR_ALL.{(Y0 + t) % 100:02d}@XRND'
    if c in M: v = M[c].to_numpy().astype(float); jobs[:, t] = np.where(v >= 0, v, np.nan)
inc, mood, part, kids, wks = P['inc'], P['mood'], P['part'], P['kids'], P['wks']; print('job years', np.isfinite(jobs).sum(), 'move years', np.isfinite(far).sum())
def last(a, i, t, back):
    for k in range(back + 1):
        if t - k >= 0 and np.isfinite(a[i, t - k]): return a[i, t - k]
    return np.nan
def nxt(a, i, lo, hi):
    for t in range(lo, min(hi, T - 1) + 1):
        if np.isfinite(a[i, t]): return a[i, t]
    return np.nan
rows = []
for i in range(n):
    if not np.isfinite(P['ba'][i]): continue
    for t in range(5, T - 1):
        y = Y0 + t; age = y + 0.5 - P['birth'][i]
        if not 22 <= age < 37 or y < P['ba'][i]: continue
        school = any(P['m_' + k][i, max(0, t - 1):t + 2].sum() > 0 for k in ('doc', 'mas', 'pro'))
        r = dict(i=i, t=t, age=age, school=school, inc0=last(inc, i, t - 1, 2), mood0=last(mood, i, t - 1, 3), part0=last(part, i, t - 1, 1), kids0=kids[i, t - 1], field=P['field'][i], far=far[i, t],
                 inc1=nxt(inc, i, t + 1, t + 2), inc5=nxt(inc, i, t + 5, t + 6), mood1=nxt(mood, i, t + 1, t + 2), mood5=nxt(mood, i, t + 5, t + 6), part5=nxt(part, i, t + 5, t + 6), part2=nxt(part, i, t + 2, t + 2), part10=nxt(part, i, t + 10, t + 10), partn=part[i, t])
        j = jobs[i, t - 1:t + 2]; w = wks[i, t - 1:t + 2]; full = np.isfinite(j).all() and np.isfinite(w).all() and (w >= 44).all()
        r['job'] = 1.0 if full and j[0] == 1 and j[1] == 2 and j[2] == 1 else 0.0 if full and (j == 1).all() else np.nan
        rows.append(r)
d = pd.DataFrame(rows); print(len(d), 'person-years', d.i.nunique(), 'people')
def effect(d, what, y, log=False):
    """The gap that goes with it, with people like them held beside; and how far it could be off, by drawing the people again."""
    d = d[np.isfinite(d[what]) & np.isfinite(d[y]) & np.isfinite(d.inc0) & np.isfinite(d.mood0) & np.isfinite(d.part0) & ~d.school]
    if log: d = d[(d.inc0 > 5000) & (d[y] > 5000)]
    Y = np.log(d[y]).to_numpy() if log else d[y].to_numpy(); a = (d.age.to_numpy() - 29) / 4; li = np.log(np.maximum(d.inc0.to_numpy(), 2000)) - 10.8; F = pd.get_dummies(d.field).to_numpy(float)[:, 1:]
    X = np.column_stack([d[what].to_numpy(), np.ones(len(d)), a, a * a, li, li * li, d.mood0.to_numpy() / 15, d.part0, d.kids0 > 0, F]).astype(float); ids, pos = np.unique(d.i.to_numpy(), return_inverse=True); by = [np.flatnonzero(pos == k) for k in range(len(ids))]
    fit = lambda ix: np.linalg.lstsq(X[ix], Y[ix], rcond=None)[0][0]; b = fit(np.arange(len(d))); R = np.random.default_rng(1); bs = [fit(np.concatenate([by[k] for k in R.integers(0, len(ids), len(ids))])) for _ in range(300)]; lo, hi = np.percentile(bs, [2.5, 97.5])
    g = (lambda v: float(np.exp(v) - 1)) if log else float; return dict(n=int(d[what].sum()), people=int(d[d[what] > 0].i.nunique()), beside=int((d[what] == 0).sum()), gap=round(g(b), 3), lo=round(g(lo), 3), hi=round(g(hi), 3))
R = {}
for k, what in (('tasinma', 'far'), ('degistir', 'job')): R[k] = {'pay1': effect(d, what, 'inc1', True), 'pay5': effect(d, what, 'inc5', True), 'mood1': effect(d, what, 'mood1'), 'mood5': effect(d, what, 'mood5')}
# A home shared: those who began, and those still alone.
s = d[(d.part0 == 0)].copy(); s['home'] = s.partn; R['birlikte'] = {'mood1': effect(s, 'home', 'mood1'), 'mood5': effect(s, 'home', 'mood5'), **{f'still{k}': round(float(s[(s.partn == 1)][f'part{k}'].mean()), 3) for k in (2, 5, 10)}, 'n': int((s.partn == 1).sum())}
m = d[(d.far == 1) & ~d.school]; R['tasinma']['share'] = round(float(d[~d.school].far.mean()), 3); json.dump(R, open(out, 'w'), indent=1); print(json.dumps(R, indent=1))

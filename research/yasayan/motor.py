"""People as the product's own engine is given them, and what then happened to them. The file with single lives stays in `_local`.

python motor.py <data> yaz <0|1>          one moment of each person, to <data>/motor.json
python motor.py <data> say <said.json>    what the engine said beside what happened, in points
"""
import sys, json, os, warnings
import numpy as np, pandas as pd
from hal import panel, marks, A
warnings.filterwarnings('ignore'); D, what = sys.argv[1], sys.argv[2]; EV = ['bul', 'cik', 'degis', 'okul', 'ayril']
if what == 'yaz':
    half = int(sys.argv[3]); L, P, E = panel(D); ev = L['ev']; S = {k: A.since(L[k]) for k in ('firm', 'pair', 'study')}; kids = ev[6].cumsum(1); r = np.random.default_rng(11)
    Q = P[(P.id % 2 == half) & (P.age >= 20) & (P.age < 32) & (P.t > 25) & (P.t < A.M - 13)].copy(); ok = np.array([L['known'][i, t - 24:t + 13].all() for i, t in zip(Q.i, Q.t)]); Q = Q[ok]; Q['z'] = r.random(len(Q)); Q = Q.sort_values('z').drop_duplicates('i'); out = []
    for q in Q.itertuples():
        i, t = q.i, q.t; m = L['raw'][f'MAR_STATUS_{A.Y0 + t // 12}.{t % 12 + 1:02d}@XRND'].iat[i] == 2; three = lambda v, mu, sd: None if not np.isfinite(v) else int(np.sign(v - mu)) if abs(v - mu) > .8 * sd else 0
        hap = {k: [bool(ev[j][i, t + 1:t + h + 1].any()) for h in (3, 12)] for k, j in zip(EV, (0, 1, 2, 7, 4))}
        out.append(dict(age=round(float(q.age), 1), woman=int(q.woman), works=int(L['work'][i, t]), studies=int(L['study'][i, t]), pair=int(L['pair'][i, t]), married=int(m), kids=int(kids[i, t]), month=int(t), job=int(S['firm'][i, t]), school=int(S['study'][i, t]), couple=int(S['pair'][i, t]), mood=three(q.mood, 71.6, 16.65), money=three(q.money, 2.58, 1.05), hap=hap))
    json.dump(out, open(D + '/motor.json', 'w')); print(len(out), 'kişi, birer an')
else:
    said, P = json.load(open(sys.argv[3])), json.load(open(D + '/motor.json')); worst = 0; rows = {}
    for k in EV:
        risk = [n for n, p in enumerate(P) if (dict(bul=not p['works'], cik=p['works'], degis=p['works'], okul=not p['studies'], ayril=p['pair'])[k])]
        for h in (0, 1):
            real, got = np.mean([P[n]['hap'][k][h] for n in risk]), np.mean([said['p'][n][k][h] for n in risk]); d = 100 * (got - real); worst = max(worst, abs(d)); rows[f'{k}-{(3, 12)[h]}'] = [round(100 * float(got), 1), round(100 * float(real), 1)]; print(f'{k:6s} {(3, 12)[h]:2d} ay  dünyalarda %{100 * got:5.1f}  gerçekte %{100 * real:5.1f}  fark {d:+.1f}  ({len(risk)} kişi)')
    # Whether whoever the engine holds likelier is whom it happened to more.
    for k in ('ayril', 'cik', 'bul'):
        risk = [n for n, p in enumerate(P) if dict(bul=not p['works'], cik=p['works'], ayril=p['pair'])[k]]; q = np.array([said['p'][n][k][1] for n in risk]); y = np.array([P[n]['hap'][k][1] for n in risk], float); cut = np.quantile(q, [.33, .67]); g = np.digitize(q, cut); print(k, 'üçte birlik dilimler, 12 ay:', ', '.join(f'%{100 * q[g == j].mean():.0f} dedi %{100 * y[g == j].mean():.0f} oldu' for j in range(3)))
    print('en büyük fark', round(worst, 2), 'puan;', 'ruh hali en uç', said['uc']); json.dump(dict(satir=rows, en_buyuk=round(float(worst), 2), uc=said['uc'], n=len(P)), open(os.path.dirname(os.path.abspath(__file__)) + '/motor.json', 'w'), indent=1)

"""How long a good or a bad time lasts: the same person asked again after so many years, what is left of how they stood.

Three parts add up: who they are (does not fade), a time they go through (fades), and what is of the day of asking or of the question itself.
Run: python suren.py <data>     Only the build half. Nothing of it is a test.
"""
import sys, json, os, warnings
import numpy as np, pandas as pd
from scipy.optimize import least_squares
from hal import panel
warnings.filterwarnings('ignore'); D = sys.argv[1]; OUT = os.path.dirname(os.path.abspath(__file__)); L, P, E = panel(D); P = P[(P.id % 2 == 0) & (P.age >= 19) & (P.age < 40)]; res = {}
for c in ('mood', 'sleep', 'money'):
    Q = P.dropna(subset=[c]).copy(); Q['z'] = Q[c] - Q.groupby(['year', 'woman'])[c].transform('mean'); sd = Q.z.std(); Q['z'] /= sd; a = Q[['i', 't', 'z']]; m = a.merge(a, on='i'); m = m[m.t_y > m.t_x]; m['gap'] = ((m.t_y - m.t_x) / 12).round().astype(int)
    g = m.groupby('gap').apply(lambda x: pd.Series(dict(r=(x.z_x * x.z_y).mean(), n=len(x)))); g = g[(g.n > 800) & (g.index > 0)]
    f = lambda p: (p[0] + p[1] * np.exp(-g.index.to_numpy() / p[2]) - g.r.to_numpy()) * np.sqrt(g.n.to_numpy() / g.n.sum()); s = least_squares(f, [.3, .2, 3.], bounds=([0, 0, .3], [1, 1, 12])); w, b, tau = s.x
    res[c] = dict(sapma=round(float(sd), 3), ortalama=round(float(Q[c].mean()), 3), kisi=round(w, 3), donem=round(b, 3), yil=round(tau, 2), gun=round(1 - w - b, 3), noktalar={int(k): [round(float(v.r), 3), int(v.n)] for k, v in g.iterrows()}); print(c, res[c])
json.dump(res, open(OUT + '/suren.json', 'w'), indent=1)

"""The engine in the browser against the one that was tested on real lives: the same four invented people, the same shares?

python motor.py <what the browser's engine said, json>      Reads hiz.json, the fitted curves. No data of anybody is needed.
"""
import json, sys; import numpy as np
H = json.load(open(__file__.replace('motor.py', 'hiz.json'))); C = H['olaylar']; EV = list(C); NEAR = [a[5:] for a in H['adlar'] if a.startswith('son6_')]; said = json.load(open(sys.argv[1])); N = 40000; r = np.random.default_rng(3); lg = lambda x: np.log1p(np.minimum(x, 60)) / 2
WHO = dict(ogrenci22=(22, .5, 0, 0, 0, 1), calisan25=(25, .5, 1, 0, 0, 0), evli29=(29, 1, 1, 1, 1, 0), issiz33=(33, 0, 0, 0, 0, 0)); worst = 0
for name, (age, woman, w, p, mar, s) in WHO.items():
    f = lambda v: np.full(N, float(v)); w, p, mar, s = map(f, (w, p, mar, s)); dw, dp, ds, kid = f(14), f(30), f(18), f(0); last = {e: f(99) for e in NEAR}; first = {e: f(99) for e in EV}; a = (min(35, max(19, age)) - 26) / 5
    for h in range(1, 13):
        m = (11 + h) % 12; o, z = float(m in (0, 7, 8)), float(m in (4, 5, 11)); X = np.stack([f(a), f(a * a), f(woman), w, p, mar, s, lg(dw), lg(dp), lg(ds), kid, f(o), f(z), s * z] + [(last[e] < 6).astype(float) for e in NEAR], -1); pr = {e: 1 / (1 + np.exp(-(np.array(C[e])[0] + X @ np.array(C[e])[1:]))) for e in EV}
        risk = dict(ise_girdi=w == 0, isten_cikti=w == 1, is_degisti=w == 1, birlesti=p == 0, ayrildi=p == 1, okula_basladi=s == 0, okul_bitti=s == 1); hit = {e: risk.get(e, w > -5) & (r.random(N) < pr[e]) for e in EV}; hit['is_degisti'] &= ~hit['isten_cikti']
        # What the product does not let happen by itself: a child, a home shared, a couple parting, school ending. Those are told, or have a rate of their own there.
        for e in EV:
            if e not in ('ise_girdi', 'isten_cikti', 'is_degisti', 'okula_basladi', 'tasindi'): hit[e][:] = False
        for e in EV: first[e] = np.where(hit[e] & (first[e] == 99), h, first[e])
        w = np.where(hit['ise_girdi'], 1, np.where(hit['isten_cikti'], 0, w)); s = np.where(hit['okula_basladi'], 1, s); dw = np.where(hit['ise_girdi'] | hit['isten_cikti'] | hit['is_degisti'], 0, dw + 1); ds = np.where(hit['okula_basladi'], 0, ds + 1); dp = dp + 1
        for e in NEAR: last[e] = np.where(hit[e], 0, last[e] + 1)
    row = []
    for k, e in dict(bul='ise_girdi', cik='isten_cikti', degis='is_degisti', okul='okula_basladi').items():
        for h, v in zip((3, 12), said[name][k]): q = (first[e] <= h).mean(); worst = max(worst, abs(q - v)); row.append(f'{e} {h} ay {100 * q:.1f}/{100 * v:.1f}')
    print(name, 'Python/tarayıcı:', ', '.join(row))
print('en büyük fark, puan', round(100 * worst, 2))

"""Both halves together, for what passed on both; each number drawn towards nothing by how unsure it is. Writes etki.json, what the engine reads. python birlestir.py"""
import json, os, sys; from math import log, exp
D = os.path.dirname(os.path.abspath(__file__)) + '/'; J = lambda n: json.load(open(D + n)); S = J('sinav.json'); out = dict(kaynak='NLSY97, public use, U.S. Bureau of Labor Statistics', olay={}, iter={}, neden={}, iten_bos=[])
def pool(a, sa, b, sb): w, v = 1 / sa ** 2, 1 / sb ** 2; m, se = (a * w + b * v) / (w + v), (w + v) ** -.5; return m * max(0, 1 - se ** 2 / m ** 2), se
a, b = J('kur-olay.json'), J('sinav-olay.json')
for n in S['olay']['kalan']:
    y, k, t = n.split('|'); m, se = pool(a[y]['eff'][f'{k}|{t}']['b'], a[y]['eff'][f'{k}|{t}']['se'], b[y]['eff'][f'{k}|{t}']['b'], b[y]['eff'][f'{k}|{t}']['se']); sd = (a[y]['sd'] + b[y]['sd']) / 2; out['olay'].setdefault(k, {}).setdefault(y, {})[t] = round(m / sd, 3)
a, b = J('kur-iter.json'), J('sinav-iter.json')
for n in S['iter']['kalan']:
    k, y = n.split('|'); s = lambda q: (log(q['ust']) - log(q['alt'])) / 3.92; m, _ = pool(log(a[n]['kat']), s(a[n]), log(b[n]['kat']), s(b[n])); w, sw = pool(a[n]['kendi'] - 1, a[n]['kendi_se'], b[n]['kendi'] - 1, b[n]['kendi_se']); out['iter'].setdefault(k, {})[y] = dict(kisiler=round(exp(m), 3), kendi=round(1 + w, 3), kendi_se=round(sw, 3))
a, b = J('kur-neden.json'), J('sinav-neden.json')
for n in a:
    if n not in b: continue
    p, q = a[n], b[n]; m, se = pool(p['kendi_fark'], p['kendi_se'], q['kendi_fark'], q['kendi_se']); base = (p['sonra'] + q['sonra']) / 2; c, e = n.split('>'); sure = n in S['neden']['kalan']; forced = c in ('kapandi', 'cikarildi', 'esi_isini_kaybetti'); out['neden'].setdefault(c, {})[e] = dict(sonra=round(base, 3), fark=round(m, 3), se=round(se, 4), kat=round(base / max(1e-3, base - m), 2), bilgi=('biliniyor' if forced else 'zayif') if sure else 'bilinmiyor')
json.dump(out, open(D + 'etki.json', 'w'), indent=1, ensure_ascii=False)
for k, v in out['olay'].items(): print(k, v)
for k, v in out['iter'].items(): print(k, v)
for k, v in out['neden'].items(): print(k, {e: (q['kat'], q['bilgi'][:3]) for e, q in v.items()})

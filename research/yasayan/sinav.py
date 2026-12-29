"""The exam, once: what the build half said against the half nothing was fitted on. Reads the json files the other programs wrote. python sinav.py"""
import json, os, sys; D = os.path.dirname(os.path.abspath(__file__)) + '/'; J = lambda n: json.load(open(D + n)); out = {}
def pairs(kur, sinav, val, se):
    k = {n: (val(q), se(q)) for n, q in kur.items() if val(q) is not None}; got = [(n, *k[n], val(sinav[n]), se(sinav[n])) for n in k if n in sinav and val(sinav[n]) is not None and abs(k[n][0]) > 1.96 * k[n][1]]
    same = [g for g in got if g[1] * g[3] > 0]; kept = [g for g in same if abs(g[1] - g[3]) <= 1.96 * (g[2] + g[4])]; return len(got), len(same), [g[0] for g in kept]
flat = lambda f: {f'{y}|{n}': q for y, r in J(f).items() if y != 'logincome' for n, q in r['eff'].items() if q['n'] >= 60}; from math import log
a = pairs(flat('kur-olay.json'), flat('sinav-olay.json'), lambda q: q['b'], lambda q: q['se']); out['olay'] = dict(bulunan=a[0], ayni_isaret=a[1], kalan=a[2]); print('a. olayların etkisi: çift yarıda', a[0], 'etki, tek yarıda aynı işarette', a[1], f'(%{100 * a[1] / a[0]:.0f}), aralıkları değen', len(a[2]))
i0, i1 = J('kur-iter.json'), J('sinav-iter.json'); lg = lambda q: log(q['kat']) if 'kat' in q else None; sl = lambda q: (log(q['ust']) - log(q['alt'])) / 3.92; b = pairs(i0, i1, lg, sl); out['iter'] = dict(bulunan=b[0], ayni_isaret=b[1], kalan=b[2]); print('a. halin olayları itmesi:', b[0], b[1], len(b[2])); 
for n in ('mood', 'sleep', 'money'): q = i1['hepsi|' + n]; print(f"b. {n}: beceriye katkı yüzde {q['katki']} ({q['alt']}, {q['ust']}) →", 'tuttu' if q['alt'] > 0 else 'tutmadı'); out['b_' + n] = q
c = pairs(J('kur-neden.json'), J('sinav-neden.json'), lambda q: q['kendi_fark'], lambda q: q['kendi_se']); out['neden'] = dict(bulunan=c[0], ayni_isaret=c[1], kalan=c[2]); print('a. neyin neye yol açtığı (aynı kişi):', c[0], c[1], len(c[2]))
for w, q in J('sinav-bilir.json').items():
    if 'fark_once' in q: print(f"c. {w}: söylenen ile olan arası {100 * q['fark_once']:.1f} → {100 * q['fark_sonra']:.1f} puan", 'tuttu' if q['fark_sonra'] < q['fark_once'] * 2 / 3 else 'tutmadı'); out['c_' + w] = [q['fark_once'], q['fark_sonra']]
json.dump(out, open(D + 'sinav.json', 'w'), indent=1, ensure_ascii=False)

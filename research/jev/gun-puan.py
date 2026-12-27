"""The rows of `duyulan.mts puan` (YAZ=…) held against each other: shares, and what drawing the conversations again says.
python3 gun-puan.py <arm: ask|mend> jev=rows.json haiku=rows.json …   (the same rows in the same order in every file)"""
import json, random, sys

way = sys.argv[1]; R = {a.split('=')[0]: json.load(open(a.split('=')[1])) for a in sys.argv[2:]}; F = next(iter(R.values())); V = {'bugün': [r['before'] for r in F], **{n: [r[way] for r in d] for n, d in R.items()}}; assert all(len(v) == len(F) for v in V.values())
C = sorted({r['case'] for r in F}); at = {c: [i for i, r in enumerate(F) if r['case'] == c] for c in C}; N = len(F)
val = {'doğru': lambda x: x == 'ayni', 'yanlış': lambda x: x == 'yanlis', 'net': lambda x: (x == 'ayni') - (x == 'yanlis')}
def between(a, b, f):
    r = random.Random(7); d = [f(x) - f(y) for x, y in zip(V[a], V[b])]; per = [(sum(d[i] for i in at[c]), len(at[c])) for c in C]; s = []
    for _ in range(4000): p = [per[r.randrange(len(C))] for _ in C]; s.append(sum(x for x, _ in p) / sum(n for _, n in p))
    s.sort(); return [round(100 * x, 1) for x in (sum(d) / N, s[100], s[3899])]
print(N, 'teslim okuması,', len(C), 'konuşma')
for n, v in V.items(): print(f"{n:16s} doğru {v.count('ayni'):4d}  sordu {v.count('sordu'):4d}  yanlış {v.count('yanlis'):4d}   söylediği günlerin yanlışı %{100 * v.count('yanlis') / max(1, N - v.count('sordu')):.0f}")
for n in R: print(f'{n} − bugün:', {k: between(n, 'bugün', f) for k, f in val.items()})
for n in list(R)[1:]: print(f'{list(R)[0]} − {n}:', {k: between(list(R)[0], n, f) for k, f in val.items()})

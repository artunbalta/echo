"""How often each of them heard it right.   python3 kulak-puan.py questions.json name=answers.json …   (add --hata to see the misses: never on the kept ones before they are done with)"""
import json, random, sys

Q = json.load(open(sys.argv[1], encoding='utf8')); A = {}
for a in sys.argv[2:]:
    if '=' in a:
        n, f = a.split('=', 1); d = json.load(open(f, encoding='utf8')); A[n] = {k: (v['got'] or {'thought': False}) if 'got' in v else v for k, v in d.items()}
ok = {n: [(int((d[q['id']].get('rel') or None) == q['rel']), int(bool(d[q['id']].get('thought')) == q['thought'])) for q in Q] for n, d in A.items()}; near = [i for i, q in enumerate(Q) if q['rel'] is None]
def between(a, b, k):
    r = random.Random(5); n = len(Q); d = [ok[a][i][k] - ok[b][i][k] for i in range(n)] if k < 2 else [ok[a][i][0] * ok[a][i][1] - ok[b][i][0] * ok[b][i][1] for i in range(n)]; s = sorted(sum(d[r.randrange(n)] for _ in range(n)) / n for _ in range(4000)); return [round(100 * x, 1) for x in (sum(d) / n, s[100], s[3899])]
for n in A: print(f"{n:10s} konu {100 * sum(x for x, _ in ok[n]) / len(Q):5.1f}  sanı {100 * sum(y for _, y in ok[n]) / len(Q):5.1f}  ikisi {100 * sum(x * y for x, y in ok[n]) / len(Q):5.1f}  'hiçbiri' {100 * sum(ok[n][i][0] for i in near) / max(1, len(near)):5.1f}  ({len(Q)})")
F = list(A)[0]
for n in list(A)[1:]: print(f'{F} eksi {n}: konu', between(F, n, 0), 'sanı', between(F, n, 1), 'ikisi', between(F, n, 2))
for n, d in A.items():
    if 'p' in d[Q[0]['id']]:
        for t in (.5, .7, .8, .9): c = [i for i, q in enumerate(Q) if min(d[q['id']]['p'], max(d[q['id']]['pt'], 1 - d[q['id']]['pt'])) >= t]; print(f"{n}: en az {t} emin olduğu %{100 * len(c) / len(Q):.0f}, orada ikisi birden doğru %{100 * sum(ok[n][i][0] * ok[n][i][1] for i in c) / max(1, len(c)):.1f}")
if '--hata' in sys.argv:
    for n in A: [print(n, '|', q['text'], '|', q['rel'], q['thought'], '→', A[n][q['id']].get('rel'), A[n][q['id']].get('thought'), A[n][q['id']].get('p'), A[n][q['id']].get('pt')) for i, q in enumerate(Q) if not ok[n][i][0] * ok[n][i][1]]

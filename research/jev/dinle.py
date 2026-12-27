"""Jev as the second listener: of every sentence, how likely it is so by what was said.   TYPESAFE_API_KEY=… python3 dinle.py in.json out.json"""
import json, sys
from jev import MODEL, ask, bill, many

src, dst = sys.argv[1:3]; X = json.load(open(src, encoding='utf8'))
def one(x):
    a, ms = ask({'konuşma': x['told'], 'bugün': x['now'], 'duyulanlar listesi': x['heard']}, {f's{i}': {'type': 'noul', 'instructions': f'`konuşma` içinde en son söylenenlere göre şu cümle doğru mu? {t}'} for i, t in enumerate(x['asked'])})
    return x['id'], [a[f's{i}']['noul'] for i in range(len(x['asked']))], ms
R = many(one, X); json.dump({i: p for i, p, _ in R}, open(dst, 'w', encoding='utf8'), indent=0); ms = sorted(m for *_, m in R); print(MODEL, len(X), 'istek, ortanca', round(ms[len(ms) // 2]), 'ms, %95', round(ms[int(len(ms) * .95)]), 'ms;', bill())

"""The same unseen people, put straight to a language model on this computer: what will have become of them?"""
import json, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np, pandas as pd
from panel import load, crossroads, Y0, T
from lives import prepare, LI
D, out = sys.argv[1:3]; P = prepare(load(D)); E = pd.read_parquet(D + '/exam.parquet'); at = {int(p): i for i, p in enumerate(P['id'])}; rng = np.random.default_rng(3)
C = E[['i', 'year', 'path']].drop_duplicates(); C = pd.concat([C[C.path.isin(['doktora', 'kendi'])], C[C.path == 'yukseklisans'].sample(150, random_state=3), C[C.path == 'is'].sample(200, random_state=3)])
SAY = {'is': 'is working in a job as an employee and carries on', 'yukseklisans': "starts a master's degree", 'doktora': 'starts a doctorate', 'kendi': 'starts working for themselves (self-employed, own business)'}
FLD = {'fen': 'science, engineering or computing', 'isletme': 'business or economics', 'toplum': 'social science, arts or humanities', 'egitim': 'education', 'saglik': 'nursing or health', 'bilinmiyor': 'unknown'}
num = {'type': 'number'}; S = {'type': 'object', 'properties': {k: num for k in ('income_p10', 'income_p50', 'income_p90', 'mood_p10', 'mood_p50', 'mood_p90', 'p_working', 'p_partner', 'p_degree_within_8_years', 'p_still_own_business')}, 'additionalProperties': False}; S['required'] = list(S['properties'])
SYS = """You forecast real lives. A real person in the United States stands at a crossroads. From what is known that year, forecast how they are five years later. Give honest, well-calibrated numbers.
income: yearly income from work, in 2023 US dollars (10th, 50th, 90th percentile of what could happen). mood: a 0-100 score from a five-question survey (100 = happy and calm all of the time, never nervous or down; university graduates average about 75). p_working: chance of working at least half of that year. p_partner: chance of living with a spouse or partner. p_degree_within_8_years: chance of having the doctorate eight years on (0 if they did not start one). p_still_own_business: chance of being self-employed at least half of that year five years on. Chances are between 0 and 1."""
def info(i, y):
    t = y - Y0; inc = [(Y0 + a, int(P['inc'][i, a])) for a in range(max(0, t - 6), t) if np.isfinite(P['inc'][i, a])]; mo = [(Y0 + a, round(float(P['mood'][i, a]))) for a in range(max(0, t - 8), t + 1) if np.isfinite(P['mood'][i, a])]
    a = P['asvab'][i]; pa = P['parents'][i]
    return f"Year {y}. Age {P['age'][i, t]:.0f}. University graduate, field: {FLD[P['field'][i]]}. {'Has a master’s degree. ' if P['has_ma'][i, t-1] else ''}School aptitude test: {'better than ' + str(round(a * 100)) + '% of their age group' if np.isfinite(a) else 'unknown'}. Better educated parent: {str(int(pa)) + ' years of schooling' if np.isfinite(pa) else 'unknown'}. Income in earlier years (2023 dollars): {', '.join(f'{a}: {b}' for a, b in inc) or 'unknown'}. Mood scores so far: {', '.join(f'{a}: {b}' for a, b in mo) or 'unknown'}. {'Lives with a partner' if P['part'][i, t-1] == 1 else 'No partner'}, {int(P['kids'][i, t-1])} children."
def ask(r):
    b = json.dumps({'messages': [{'role': 'system', 'content': SYS}, {'role': 'user', 'content': info(at[r.i], r.year) + f' This year the person {SAY[r.path]}.'}], 'max_tokens': 300, 'temperature': 0, 'seed': 1, 'cache_prompt': True, 'chat_template_kwargs': {'enable_thinking': False}, 'response_format': {'type': 'json_schema', 'json_schema': {'name': 'r', 'schema': S}}}).encode()
    try: return json.loads(json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:8392/v1/chat/completions', b, {'content-type': 'application/json'}), timeout=120).read())['choices'][0]['message']['content'])
    except Exception as e: return None
L = list(C.itertuples()); print(info(at[L[0].i], L[0].year), flush=True); A = []
with ThreadPoolExecutor(2) as ex:
    for n, a in enumerate(ex.map(ask, L)):
        A.append(a)
        if n % 50 == 0: print(n, a, flush=True)
def draw(lo, mid, hi, log): z = rng.standard_normal(800); f = (lambda x: np.log(max(x, 1000))) if log else float; lo, mid, hi = sorted(map(f, (lo, mid, hi))); s = np.where(z < 0, mid + z * (mid - lo) / 1.2816, mid + z * (hi - mid) / 1.2816); return np.exp(s) if log else np.clip(s, 0, 100)
crps = lambda s, v: np.abs(s - v).mean() - 0.5 * np.abs(s[::2, None] - s[None, 1::2]).mean()
rows = []
for r, a in zip(L, A):
    if not a: continue
    for e in E[(E.i == r.i) & (E.year == r.year) & (E.path == r.path)].itertuples():
        if e.q in ('inc', 'mood'):
            k = 'income' if e.q == 'inc' else 'mood'; s = draw(a[k + '_p10'], a[k + '_p50'], a[k + '_p90'], e.q == 'inc'); d = 1000 if e.q == 'inc' else 1; rows.append((e.q, e.path, crps(s / d, e.v / d), e.p, e.p_path, float(a[k + '_p10'] <= e.v <= a[k + '_p90']), float(e.lo <= e.v <= e.hi)))
        else: q = float(np.clip(a[{'calisiyor': 'p_working', 'birlikte': 'p_partner', 'bitirdi': 'p_degree_within_8_years', 'kendi_isi': 'p_still_own_business'}[e.q]], 0, 1)); rows.append((e.q, e.path, (q - e.v) ** 2, (e.p - e.v) ** 2, (e.p_path - e.v) ** 2, q, e.p))
R = pd.DataFrame(rows, columns=['q', 'path', 'model', 'forenod', 'yol', 'said_model', 'said_forenod']); R.to_parquet(out); print('answered', sum(a is not None for a in A), 'of', len(A))
g = R.groupby('q').agg(n=('model', 'size'), model=('model', 'mean'), forenod=('forenod', 'mean'), yol=('yol', 'mean'), said_model=('said_model', 'mean'), said_forenod=('said_forenod', 'mean')); g['fark%'] = 100 * (1 - g.forenod / g.model); print(g.round(3).to_string())
for q in g.index: d = R[R.q == q]; b = [(lambda s: 1 - s.forenod.mean() / s.model.mean())(d.sample(len(d), replace=True, random_state=k)) for k in range(400)]; print(q, np.round(100 * np.quantile(b, [.025, .975]), 1))

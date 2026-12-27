"""Asking Jev (TypeSafe), and nothing else: one request holds what is known and several small questions, each answer comes back with how likely it is.
Only invented people are ever sent. The key is read from the environment and never written down. What was spent is counted from `usage`.
"""
import json, os, threading, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor

URL, MODEL, USD = 'https://api.typesafe.ai/v1/systemone', os.environ.get('JEV_MODEL', 'jev-1.16.0'), 0.042
CAP = float(os.environ.get('JEV_CAP_USD', '0.50')); spent = {'tokens': 0, 'calls': 0}; lock = threading.Lock()

def ask(state, questions, model=MODEL):
    if spent['tokens'] * USD / 1e6 > CAP: raise SystemExit('tavan doldu')
    body = json.dumps({'model': model, 'state': state, 'questions': questions}, ensure_ascii=False).encode()
    for n in range(6):
        t = time.perf_counter()
        try:
            r = json.load(urllib.request.urlopen(urllib.request.Request(URL, body, {'Authorization': 'Bearer ' + os.environ['TYPESAFE_API_KEY'], 'Content-Type': 'application/json', 'User-Agent': 'python-client'}), timeout=30)); ms = (time.perf_counter() - t) * 1000
            with lock: spent['tokens'] += r['usage']['input_tokens']; spent['calls'] += 1
            return r['answers'], ms
        except urllib.error.HTTPError as e:
            if e.code not in (429, 529, 500, 502, 503): raise RuntimeError(f'{e.code} {e.read()[:300]!r}') from None
            time.sleep(min(8, float(e.headers.get('retry-after') or 0.5 * 2 ** n)))
        except (urllib.error.URLError, TimeoutError): time.sleep(0.5 * 2 ** n)
    raise RuntimeError('cevap yok')

def many(f, items, at_once=8):
    with ThreadPoolExecutor(at_once) as p: return list(p.map(f, items))

def bill(): return f"{spent['calls']} çağrı, {spent['tokens']} jeton, en çok ${spent['tokens'] * USD / 1e6:.4f}"

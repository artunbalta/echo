"""Was the life they really lived among the twenty they would have been shown? `deneme` may be run at will, `sinav` once."""
import sys, json, os
for k in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS', 'VECLIB_MAXIMUM_THREADS'): os.environ[k] = '1'
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'crossroads'))
import numpy as np
from collections import Counter
from multiprocessing import get_context
from panel import load, crossroads, Y0, T
from lives import prepare, Lives
N, TEN, SHOWN = 2000, 10, 20
def home(c, k): return np.where(c > 0, np.where(k > 0, 'cocuk', 'cift'), np.where(k > 0, 'tekcocuk', 'tek'))
def way(path, D, M, W, S, dd, ma, had):
    """Rows are lives, columns years 0..10; the same rule as `traits` in worlds.ts."""
    y = slice(1, TEN + 1); d, m = D[:, y].sum(1), M[:, y].sum(1); s = ((S > 0) & (D == 0) & (M == 0))[:, y].sum(1); u = ((W < 0.5) & (D == 0) & (M == 0))[:, y].sum(1)
    if path == 'doktora': return np.where(dd > 0, 'bitti', np.where(D[:, TEN] > 0, 'suruyor', 'yarim'))
    if path == 'yukseklisans': return np.where((ma > 0) & (not had), 'bitti', 'yarim')
    if path == 'kendi': return np.where(S[:, TEN] > 0, 'duruyor', 'kapandi')
    return np.where(d > 0, 'doktora', np.where(m > 0, 'yukseklisans', np.where(s > 1, 'kendi', np.where(u > 1, 'bos', 'is'))))
def pay(x, cut): return np.where(x < cut[0], 'az', np.where(x > cut[1], 'cok', 'orta'))
def real(P, i, y, path):
    t = y - Y0; a = slice(t, t + TEN + 1); W, S = P['W'][i, a], P['S'][i, a]
    if t + TEN >= T or not (np.isfinite(W[1:]).all() and np.isfinite(S[1:]).all() and np.isfinite(P['part'][i, t + TEN])): return None
    inc = next((P['inc'][i, t + h] for h in (10, 11, 9) if t + h < T and np.isfinite(P['inc'][i, t + h])), np.nan)
    if not np.isfinite(inc): return None
    r = lambda v: np.nan_to_num(v)[None, :]
    return str(way(path, r(P['D'][i, a]), r(P['M'][i, a]), r(W), r(S), P['has_doc'][i, t + TEN:t + TEN + 1], P['has_ma'][i, t + TEN:t + TEN + 1], P['has_ma'][i, t - 1] > 0)[0]), str(home(P['part'][i, t + TEN:t + TEN + 1], P['kids'][i, t + TEN:t + TEN + 1])[0]), inc
def deal(keys):
    """The page's rule: as little as will give twenty kinds, each more than four in a thousand."""
    for k in (2, 3):
        c = Counter('/'.join(x[:k]) for x in keys)
        if sum(v > len(keys) * 0.004 for v in c.values()) >= SHOWN: break
    return k, c
def fold(job):
    D, half, k = job; P = prepare(load(D)); X = crossroads(P); X = X[X.year <= 2013]; even = P['id'] % 2 == 0; mine = even if half == 'deneme' else ~even; pool = even if half == 'deneme' else np.ones(P['n'], bool)
    lab = {(r.i, r.year, r.path): v for r in X[pool[X.i]].itertuples() if (v := real(P, r.i, r.year, r.path))}; fd = np.random.default_rng(7).integers(0, 10, P['n'])
    X['ok'] = [(r.i, r.year, r.path) in lab for r in X.itertuples()]; one = X[X.ok].sample(frac=1, random_state=7).drop_duplicates(['i', 'path']); test = one[mine[one.i] & (fd[one.i] == k)]; hid = mine & (fd == k)
    L = Lives(P, np.flatnonzero(pool & ~hid)); known = one[pool[one.i] & ~hid[one.i]]; cut = np.quantile([lab[(r.i, r.year, r.path)][2] for r in known.itertuples()], [1 / 3, 2 / 3]); rows = []
    base = {p: [(a, b, str(pay(np.array(c), cut))) for r in d.itertuples() for a, b, c in [lab[(r.i, r.year, r.path)]]] for p, d in known.groupby('path')}
    for r in test.itertuples():
        a, b, c = lab[(r.i, r.year, r.path)]; me = (a, b, str(pay(np.array(c), cut))); R = L.live(P, r.i, r.year, r.path, N); had = P['has_ma'][r.i, r.year - Y0 - 1] > 0
        keys = list(zip(way(r.path, R['D'], R['M'], R['W'], R['S'], R['dd'][:, TEN], R['ma'][:, TEN], had), home(R['C'][:, TEN], R['K'][:, TEN]), pay(R['inc'][:, TEN], cut))); n, mineC = deal(keys); top = mineC.most_common(SHOWN); s = '/'.join(me[:n])
        baseC = Counter('/'.join(x[:n]) for x in base[r.path]); bt = baseC.most_common(SHOWN); kinds = len(set(mineC) | set(baseC)); rank = lambda t: next((j for j, (q, _) in enumerate(t) if q == s), 99); B = len(base[r.path])
        rows.append(dict(id=int(P['id'][r.i]), path=r.path, n=n, said=sum(v for _, v in top) / N, rank=rank(top), said1=top[0][1] / N, brank=rank(bt), bsaid=sum(v for _, v in bt) / B, p=(mineC[s] + 0.5) / (N + 0.5 * kinds), q=(baseC[s] + 0.5) / (B + 0.5 * kinds), kinds=kinds))
    return rows
if __name__ == '__main__':
    D, half, out = sys.argv[1:4]
    with get_context('spawn').Pool(5) as pool: R = sum(pool.map(fold, [(D, half, k) for k in range(10)], chunksize=1), [])
    json.dump(R, open(out, 'w')); g = lambda f: np.array([f(r) for r in R], float); r = np.random.default_rng(1); ids = np.array([x['id'] for x in R]); who = np.unique(ids); at = {i: np.flatnonzero(ids == i) for i in who}
    draws = [np.concatenate([at[i] for i in r.choice(who, len(who))]) for _ in range(1000)]
    def show(name, v, f=lambda x: x): lo, hi = np.quantile([f(v[d].mean()) for d in draws], [0.025, 0.975]); print(f'{name:44} {f(v.mean()):.3f}  ({lo:.3f}, {hi:.3f})')
    print(half, 'an', len(R), 'kişi', len(who), dict(Counter(x['path'] for x in R)), 'türe bakılan', dict(Counter(x['n'] for x in R)), 'tür sayısı', np.median([x['kinds'] for x in R]))
    show('yirminin payı, söylenen', g(lambda x: x['said'])); show('yirminin içindeydi', g(lambda x: x['rank'] < 20)); show('  herkese aynı yirmi, içindeydi', g(lambda x: x['brank'] < 20))
    show('birinci dünya, söylenen', g(lambda x: x['said1']))
    for m in (1, 3, 5): show(f'ilk {m} içinde', g(lambda x: x['rank'] < m)); show(f'  herkese aynı, ilk {m}', g(lambda x: x['brank'] < m))
    show('yaşanan hayata verilen olasılık, kaç kat', g(lambda x: np.log(x['p'] / x['q'])), np.exp)
    for p in ('is', 'yukseklisans', 'doktora', 'kendi'):
        d = [x for x in R if x['path'] == p]
        if d: print(f"  {p:13} n={len(d):4} söylenen {np.mean([x['said'] for x in d]):.2f} içinde {np.mean([x['rank'] < 20 for x in d]):.2f} ilk 1 {np.mean([x['rank'] < 1 for x in d]):.2f} kat {np.exp(np.mean([np.log(x['p'] / x['q']) for x in d])):.2f}")

"""How many months does knowing somebody last, how much happens, does one thing bring another, and are ten thousand worlds right?

python olc.py <data folder> dene     the practice half, in five folds of people
python olc.py <data folder> sinav    learnt on the practice half, counted once on the other
"""
import json, sys, time, warnings; import numpy as np; from joblib import Parallel, delayed
from sklearn.ensemble import HistGradientBoostingClassifier as GB; from sklearn.metrics import roc_auc_score; from aylar import *
warnings.filterwarnings('ignore'); D, mode = sys.argv[1], sys.argv[2]; T = time.time(); L = load(D); H = [1, 2, 3, 6, 9, 12, 18, 24, 36, 48, 60]
S = {k: since(L[k]) for k in ('work', 'firm', 'pair', 'study')}; score = L['raw']['ASVAB_MATH_VERBAL_SCORE_PCT@XRND'].to_numpy()
def look(A):
    i, t = A.T; age = (t - L['born'][i]) / 12; g = lambda k, o=0: L[k][i, t - o]; back = lambda e, n: np.stack([L['ev'][e][i, t - k] for k in range(n)], -1).sum(-1); kids = np.array([L['ev'][6][a, :b + 1].sum() for a, b in A])
    base = np.c_[age, L['woman'][i]]; today = np.c_[base, g('work'), g('pair'), g('study')]; month = t % 12
    return {'taban': base, 'bugun': today, 'kisi': np.c_[today, *[np.minimum(S[k][i, t], 90) for k in S], *[back(e, 24) for e in range(9)], *[back(e, 6) for e in range(9)], kids, score[i], month, np.stack([L['work'][i, t - k] for k in range(24)], -1).mean(-1), g('pair', 12), g('study', 12)]}
def learn(X, y, W, seed=0):
    if y.sum() < 8: return np.full(len(W), y.mean())
    return GB(max_iter=70, max_depth=3, learning_rate=0.08, min_samples_leaf=60, l2_regularization=5, random_state=seed).fit(X, y).predict_proba(W)[:, 1]
dev = anchors(L, 0); test = anchors(L, 1) if mode == 'sinav' else dev; XD, XT = look(dev), look(test)
folds = [(np.arange(len(dev)), np.arange(len(test)))] if mode == 'sinav' else [(np.flatnonzero(dev[:, 0] // 2 % 5 != f), np.flatnonzero(dev[:, 0] // 2 % 5 == f)) for f in range(5)]
def guess(kind, yD):
    p = np.zeros(len(test));
    for tr, te in folds: p[te] = learn(XD[kind][tr], yD[tr], XT[kind][te])
    return p
def out(A, what, h):
    i, t = A.T
    if what == 'calisiyor': return L['work'][i, t + h] == 1
    if what == 'biriyle': return L['pair'][i, t + h] == 1
    if what == 'okuyor': return L['study'][i, t + h] == 1
    if what == 'ayni_isyeri': return (L['firm'][i, t + h] == L['firm'][i, t]) & (L['work'][i, t] == 1)
    if what.startswith('o_ay:'): return L['ev'][EVENTS.index(what[5:])][i, t + h]
    if what.startswith('kadar:'): return np.stack([L['ev'][EVENTS.index(what[6:])][i, t + k] for k in range(1, h + 1)], -1).any(-1)
def row(what, h):
    yD, y = out(dev, what, h), out(test, what, h).astype(int); r = {'ne': what, 'h': h, 'n': len(y), 'olan': round(float(y.mean()), 4)}; P = {k: guess(k, yD) for k in ('taban', 'bugun', 'kisi')}; b = ((P['taban'] - y) ** 2).mean(); ll = lambda p: -(y * np.log(np.clip(p, 1e-6, 1)) + (1 - y) * np.log(np.clip(1 - p, 1e-6, 1))).mean(); lb = ll(P['taban'])
    for k in ('bugun', 'kisi'): r[k] = round(float(1 - ((P[k] - y) ** 2).mean() / b), 4); r[k + '_bilgi'] = round(float(1 - ll(P[k]) / lb), 4)
    for k in P: r[k + '_auc'] = round(float(roc_auc_score(y, P[k])), 3) if 0 < y.sum() < len(y) else None
    r['soylenen'] = round(float(P['kisi'].mean()), 4); return r
jobs = [(w, h) for w in ('calisiyor', 'biriyle', 'okuyor', 'ayni_isyeri') for h in H] + [('o_ay:' + e, h) for e in EVENTS for h in H[:9]] + [('kadar:' + e, h) for e in EVENTS for h in (1, 2, 3, 6, 12)]
R = Parallel(8)(delayed(row)(*j) for j in jobs); json.dump(R, open(f'{mode}-ufuk.json', 'w'), indent=0, ensure_ascii=False)
get = {(r['ne'], r['h']): r for r in R}; print('an', len(test), 'kişi', len(set(test[:, 0])), round(time.time() - T), 's')
for w in ('calisiyor', 'biriyle', 'okuyor', 'ayni_isyeri'): print(f'{w:12s}', ' '.join(f"{h}:{get[w, h]['bugun']:.2f}/{get[w, h]['kisi']:.2f}" for h in H))
print('o ayda olan olay, dokuz olayın ortalaması (kişi bilgisi, AUC taban/bugün/kişi)'); 
for h in H[:9]: q = [get['o_ay:' + e, h] for e in EVENTS]; print(h, 'bilgi', round(np.mean([x['kisi_bilgi'] for x in q]), 4), 'Brier', round(np.mean([x['kisi'] for x in q]), 4), 'AUC', *[round(np.mean([x[k] for x in q]), 3) for k in ('taban_auc', 'bugun_auc', 'kisi_auc')])
print('h ay içinde (AUC kişi, bilgi)'); 
for e in EVENTS: print(f'{e:14s}', ' '.join(f"{h}:%{100 * get['kadar:' + e, h]['olan']:.1f}→{100 * get['kadar:' + e, h]['soylenen']:.1f} auc {get['kadar:' + e, h]['kisi_auc']}" for h in (1, 3, 6, 12)))

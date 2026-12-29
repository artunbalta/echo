import sys, numpy as np; from aylar import *
L = load(sys.argv[1]); A = anchors(L, 0); print('deneme: an', len(A), 'kişi', len(set(A[:, 0]))); i, t = A.T
print('yaş ort', ((t - L['born'][i]) / 12).mean().round(1), 'çalışan', (L['work'][i, t] == 1).mean().round(3), 'biriyle', (L['pair'][i, t] == 1).mean().round(3), 'okuyan', (L['study'][i, t] == 1).mean().round(3))
for h in (1, 2, 3, 6, 12, 24):
    w = np.stack([L['ev'][:, i, t + k] for k in range(1, h + 1)], -1).any(-1); print(h, 'ay: en az biri', w.any(0).mean().round(3), dict(zip(EVENTS, w.mean(1).round(3))))
c = np.stack([L['ev'][:, i, t + k] for k in range(1, 13)], -1).sum((0, 2)); print('12 ayda olay sayısı', np.bincount(np.minimum(c, 8)) / len(c))

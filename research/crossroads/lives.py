"""A life goes on a year at a time: finishing or leaving a degree, being out of work, a business that lasts, somebody
moving in or out, children, money, mood. Learned from real people (`panel.py`), then lived many times over from one crossroads."""
import numpy as np
from scipy.stats import norm
from scipy.optimize import nnls
from sklearn.linear_model import LogisticRegression, Ridge
from panel import Y0, T, PATHS
H = 10
FEW = np.array([1, 1, 1, 1, 1, 0.1, 0.1])  # a hundred doctorates say little of who finishes; the two columns about the person are held down
FIELDS = ('toplum', 'isletme', 'fen', 'egitim', 'saglik')
clip = lambda x, a, b: np.minimum(np.maximum(x, a), b)
def spells(P, which, degrees):
    """First stretch in a programme: when it began, its last year, and whether the degree came (within two years of leaving)."""
    m = P['m_' + which] > 0; n = P['n']; start = np.where(m.any(1), m.argmax(1), -1); last = np.where(m.any(1), T - 1 - m[:, ::-1].argmax(1), -1)
    got = np.full(n, np.nan)
    for k in degrees: g = P[k]; late = np.isfinite(g) & (g >= Y0 + start) & ((np.isnan(got)) | (g < got)); got = np.where(late & (start >= 0), g, got)
    end = np.where(np.isfinite(got), np.floor(np.nan_to_num(got)).astype(int) - Y0, last + 1)
    lastSeen = np.where(P['seen'].any(1), T - 1 - P['seen'][:, ::-1].argmax(1), 0)
    return dict(start=start, end=np.minimum(np.maximum(end, start), T - 1), done=np.isfinite(got), known=np.isfinite(got) | (last < lastSeen - 1), last=last)
def prepare(P):
    """What does not depend on who is learned from."""
    a = np.where(np.isnan(P['asvab']), np.nanmean(P['asvab'][np.isfinite(P['ba'])]), P['asvab']); pa = np.where(np.isnan(P['parents']), 14.0, P['parents'])
    P['ab'] = (a - 0.6) * 2; P['pa'] = (pa - 14) / 4; P['F'] = np.stack([(P['field'] == f).astype(float) for f in FIELDS], 1)
    P['doc'], P['mas'] = spells(P, 'doc', ('phd', 'prof')), spells(P, 'mas', ('ma', 'prof', 'phd'))
    yr = Y0 + np.arange(T); P['D'] = (P['m_doc'] >= 1).astype(float); P['M'] = ((P['m_mas'] >= 1) & (P['m_doc'] < 1)).astype(float); P['L'] = ((P['m_pro'] >= 1)).astype(float)
    P['U'] = ((P['m_any'] >= 4) & (P['D'] + P['M'] + P['L'] == 0)).astype(float)
    P['W'] = np.where(np.isnan(P['wks']), np.nan, P['wks'] >= 26); P['S'] = np.where(np.isnan(P['se']), np.nan, P['se'] >= 26); P['S'] = np.where(P['W'] == 0, 0, P['S'])
    P['has_ma'] = (P['ma'][:, None] < yr + 0.5).astype(float); P['has_doc'] = ((np.fmin(P['phd'], P['prof'])[:, None]) < yr + 0.5).astype(float); P['age'] = yr + 0.5 - P['birth'][:, None]
    S = P['S'] == 1; run = np.zeros((P['n'], T))
    for t in range(1, T): run[:, t] = np.where(S[:, t], run[:, t - 1] + 1, 0)
    P['runS'] = run
    return P
def x_money(age, ab, pa, F, ma, dd, D, M, L, U, W, S, C, K):
    a = (age - 30) / 6; k = (K > 0) * 1.0
    return np.stack([a, a * a, np.minimum(a, 0) ** 2, ab, ab * a, pa, ma, dd, ma * a, dd * a, D, M, L, U, D * W, 1 - W, S, S * a, C, k, *[F[..., j] for j in range(5)], F[..., 2] * a, F[..., 2] * dd], -1)
def x_study(age, ab, F):
    """In a doctorate one lives on a stipend: it does not know what the field pays outside."""
    return np.stack([(age - 30) / 6, ab, F[..., 2]], -1)
def x_mood(age, ab, D, M, L, U, W, S, C, K, li):
    return np.stack([(age - 30) / 6, ab, D, M + L + U, 1 - W, S, C, (K > 0) * 1.0, clip(li, 8, 12.5) - 10.5, C * (K > 0)], -1)
LI = lambda inc: np.log(np.maximum(inc, 2000))
def group(W, S, D=0): return np.where(np.asarray(D) > 0.5, 3, np.where(W < 0.5, 2, np.where(S > 0.5, 1, 0)))
class Scores:
    """A residual's place among its like, as a normal score, and back."""
    def __init__(s, r, g): s.q = {k: np.quantile(r[g == k], np.linspace(0.002, 0.998, 250)) for k in (0, 1, 2, 3) if (g == k).any()}; s.p = norm.ppf(np.linspace(0.002, 0.998, 250))
    def to(s, r, g): z = np.full_like(r, np.nan); [z.__setitem__(g == k, np.interp(r[g == k], s.q[k] + np.arange(250) * 1e-9, s.p)) for k in s.q]; return z
    def back(s, z, g): r = np.empty_like(z); [r.__setitem__(g == k, np.interp(z[g == k], s.p, s.q[k])) for k in s.q]; return r
def kernel(z):
    """How long luck lasts: a part that never leaves, a part that fades, a part gone next year."""
    lag, cov, w = [], [], []
    for h in range(1, 13):
        a, b = z[:, :-h], z[:, h:]; ok = np.isfinite(a) & np.isfinite(b)
        if ok.sum() > 300: lag.append(h); cov.append((a[ok] * b[ok]).mean()); w.append(np.sqrt(ok.sum()))
    lag, cov, w = map(np.array, (lag, cov, w)); v = np.nanmean(z ** 2); best = None
    for rho in np.linspace(0.3, 0.95, 27):
        A = np.stack([np.ones(len(lag)), rho ** lag], 1); c, e = nnls(A * w[:, None], cov * w)
        if best is None or e < best[0]: best = (e, c[0], c[1], rho)
    _, a, b, rho = best; s = min(1, 0.97 * v / max(a + b, 1e-9)); return a * s, b * s, rho, v
SAME = 0.6  # how much of one's luck with money goes into a stipend: pay before and during a doctorate go together by 0.35, two years of a job by far more
def cov(k, s, t): h = np.abs(np.subtract.outer(s, t)); return k[0] + k[1] * k[2] ** h + (k[3] - k[0] - k[1]) * (h == 0)
def logit(X, y, C=1.0, held=None):
    m = X.mean(0), (X.std(0) + 1e-9) / (1 if held is None else held)
    if y.min() == y.max(): return lambda x: np.full(x.shape[:-1], float(y.mean())), None
    f = LogisticRegression(C=C, max_iter=500).fit((X - m[0]) / m[1], y); w = f.coef_[0] / m[1]; b = f.intercept_[0] - (w * m[0]).sum()
    return lambda x: 1 / (1 + np.exp(-(x @ w + b))), (w, b)
class Lives:
    def __init__(s, P, who):
        """`who`: the people it may learn from."""
        s.par = {}; g = np.zeros(P['n'], bool); g[who] = True; g &= np.isfinite(P['ba']); yr = Y0 + np.arange(T)
        on = g[:, None] & (P['age'] >= 20) & (yr >= 2000); post = on & (P['ba'][:, None] < yr + 0.5)
        pick = lambda m, *v: [x[m] if x.ndim == 2 else np.broadcast_to(x[:, None], m.shape)[m] for x in v]
        def fit(name, X, y, C=1.0, held=None): f, p = logit(X, y.astype(int), C, held); setattr(s, name, f); s.par[name] = p
        # A degree: the chance, each year in, of finishing and of leaving.
        for name, q in (('doc', P['doc']), ('mas', P['mas'])):
            rows, fin, out = [], [], []
            for i in np.flatnonzero(g & (q['start'] >= 3)):
                if P['m_' + name][i, q['start'][i]] + (P['m_' + name][i, q['start'][i] + 1] if q['start'][i] + 1 < T else 0) < 4: continue
                for t in range(q['start'][i], q['end'][i] + 1):
                    last = t == q['end'][i]
                    if last and not q['known'][i]: break
                    rows.append(s.x_deg(t - q['start'][i] + 1, P['ab'][i], P['age'][i, t])); fin.append(last and q['done'][i]); out.append(last and not q['done'][i])
            X, fin, out = np.array(rows), np.array(fin), np.array(out); fit(name + '_fin', X, fin, held=FEW); fit(name + '_out', X[~fin], out[~fin], held=FEW)
        nxt = lambda a: np.concatenate([a[:, 1:], np.full((P['n'], 1), np.nan)], 1); Dn, Mn, Wn, Sn, Cn, Kn = map(nxt, (P['D'], P['M'], P['W'], P['S'], P['part'], P['kids']))
        quiet = post & (P['U'] == 0) & (P['L'] == 0)
        m = quiet & np.isfinite(Wn) & np.isfinite(P['W']) & np.isfinite(P['part']) & np.isfinite(P['S']); v = pick(m, P['age'], P['ab'], P['W'], P['S'], Dn, Mn, P['part'], P['kids']); fit('work', s.x_work(*v), Wn[m])
        m = quiet & (Wn == 1) & np.isfinite(Sn) & np.isfinite(P['S']) & (Dn == 0); stay = m & (P['S'] == 1); go = m & (P['S'] == 0)
        fit('own_stay', s.x_own(*pick(stay, P['age'], P['ab'], P['runS'])), Sn[stay]); fit('own_go', s.x_own(*pick(go, P['age'], P['ab'], P['runS'])), Sn[go])
        free = quiet & (P['D'] == 0) & (P['M'] == 0) & np.isfinite(Dn); nd = free & (P['has_doc'] == 0) & (P['doc']['start'][:, None] > np.arange(T)) | free & (P['doc']['start'][:, None] < 0); nm = free & (P['has_ma'] == 0) & (P['has_doc'] == 0)
        F = np.broadcast_to(P['F'][:, None, :], (P['n'], T, 5)); xe = lambda m: s.x_enter(*pick(m, P['age'], P['ab'], P['has_ma']), F[m])
        fit('enter_doc', xe(nd), Dn[nd]); fit('enter_mas', xe(nm), Mn[nm])
        m = post & np.isfinite(P['part']) & np.isfinite(Cn) & np.isfinite(P['W']); alone, both = m & (P['part'] == 0), m & (P['part'] == 1); xp = lambda m: s.x_pair(*pick(m, P['age'], P['kids'], P['D'], P['W']))
        fit('meet', xp(alone), Cn[alone]); fit('part', xp(both), 1 - Cn[both])
        m = m & (yr < 2020); fit('birth', s.x_kid(*pick(m, P['age'], P['kids'], P['part'], P['D'])), Kn[m] > P['kids'][m])
        # Money and mood: a level that follows how one lives, and luck that lasts.
        s.F = P['F']; li = LI(P['inc']); part = np.where(np.isnan(P['part']), 0, P['part']); ok = on & np.isfinite(P['inc']) & np.isfinite(P['W']) & np.isfinite(P['S'])
        val = lambda m: pick(m, P['age'], P['ab'], P['pa']); st = lambda m: pick(m, P['has_ma'], P['has_doc'], P['D'], P['M'], P['L'], P['U'], P['W'], P['S'], part, P['kids'])
        X = x_money(*val(ok), F[ok], *st(ok)); inD = P['D'][ok] > 0; f = Ridge(3.0).fit(X[~inD], li[ok][~inD]); s.money = (f.coef_, f.intercept_); Q = x_study(*pick(ok, P['age'], P['ab']), F[ok]); real = inD & (post & (P['m_doc'] >= 4))[ok]; e = Ridge(3.0).fit(Q[real], li[ok][real]); s.study = (e.coef_, e.intercept_)
        r = li[ok] - np.where(inD, e.predict(Q), f.predict(X)); gr = group(P['W'][ok], P['S'][ok], P['D'][ok]); gr[inD & ~real] = 4; s.ms = Scores(r, gr); Z = np.full(li.shape, np.nan); Z[ok] = s.ms.to(r, gr); s.zm = Z; s.km = kernel(Z[g])
        ok = on & np.isfinite(P['mood']) & np.isfinite(P['W']) & np.isfinite(P['S']); lf = s.fill(li)
        ok &= np.isfinite(lf); X = x_mood(*pick(ok, P['age'], P['ab'], P['D'], P['M'], P['L'], P['U'], P['W'], P['S'], part, P['kids'], lf)); f = Ridge(3.0).fit(X, P['mood'][ok]); s.joy = (f.coef_, f.intercept_); r = P['mood'][ok] - f.predict(X); s.js = Scores(r, group(P['W'][ok], P['S'][ok])); Z = np.full(li.shape, np.nan); Z[ok] = s.js.to(r, group(P['W'][ok], P['S'][ok])); s.kj = kernel(Z[g])
    @staticmethod
    def fill(li):
        """In odd years after 2010 nobody was asked; the nearest year stands in."""
        o = li.copy()
        for h in (1, -1, 2, -2): r = np.roll(li, h, 1); o = np.where(np.isnan(o), r, o)
        return o
    @staticmethod
    def x_deg(k, ab, age): k = np.asarray(k, float); return np.stack(np.broadcast_arrays(k == 1, k == 2, k == 3, np.minimum(k, 9), np.maximum(k - 4, 0), ab, (age - 27) / 5), -1).astype(float)
    @staticmethod
    def x_work(age, ab, W, S, D, M, C, K): return np.stack([(age - 30) / 6, ab, W, S, D, M, C, (K > 0) * 1.0, (K > 0) * (C == 0)], -1).astype(float)
    @staticmethod
    def x_own(age, ab, run): return np.stack([(age - 30) / 6, ab, run == 1, run == 2, np.minimum(run, 8)], -1).astype(float)
    @staticmethod
    def x_enter(age, ab, ma, F): return np.concatenate([np.stack([(age - 28) / 6, ((age - 28) / 6) ** 2, ab, ma], -1), F], -1).astype(float)
    @staticmethod
    def x_pair(age, K, D, W): return np.stack([(age - 30) / 6, ((age - 30) / 6) ** 2, (K > 0) * 1.0, D, W], -1).astype(float)
    @staticmethod
    def x_kid(age, K, C, D): a = (age - 31) / 6; return np.stack([a, a * a, C, K == 1, K >= 2, C * a, D], -1).astype(float)
    def past(s, P, i, y):
        """What had been said by the morning of the crossroads: money up to the year before, mood up to then."""
        t = y - Y0; L = LI(P['inc'][i]); lf = s.fill(L[None])[0]; part = np.nan_to_num(P['part'][i]); a = np.arange(T); W, S = P['W'][i], P['S'][i]; out = []
        for v, w, b, sc, last in ((L, 'money', s.money, s.ms, t - 1), (P['mood'][i], 'joy', s.joy, s.js, t)):
            ok = np.isfinite(v) & np.isfinite(W) & np.isfinite(S) & (a <= last) & (P['age'][i] >= 20) & np.isfinite(lf)
            q = np.flatnonzero(ok)[-6:]
            if not len(q): out.append((q, np.zeros(0))); continue
            o = np.ones(len(q)); F = np.broadcast_to(P['F'][i], (len(q), 5)); z = [P[k][i, q] for k in ('D', 'M', 'L', 'U', 'W', 'S')]
            X = x_money(P['age'][i, q], o * P['ab'][i], o * P['pa'][i], F, P['has_ma'][i, q], P['has_doc'][i, q], *z, part[q], P['kids'][i, q]) if w == 'money' else x_mood(P['age'][i, q], o * P['ab'][i], *z, part[q], P['kids'][i, q], lf[q])
            m = X @ b[0] + b[1]; g = group(W[q], S[q], z[0] if w == 'money' else 0)
            if w == 'money': m = np.where(z[0] > 0, x_study(P['age'][i, q], o * P['ab'][i], F) @ s.study[0] + s.study[1], m)
            out.append((q, sc.to(v[q] - m, g)))
        return out
    def luck(s, k, q, z, t, n, r):
        f = t + np.arange(H + 1)
        if len(q): A = np.linalg.solve(cov(k, q, q) + 1e-6 * np.eye(len(q)), cov(k, q, f)); mu, V = A.T @ z, cov(k, f, f) - cov(k, f, q) @ A
        else: mu, V = np.zeros(H + 1), cov(k, f, f)
        return mu + r.standard_normal((n, H + 1)) @ np.linalg.cholesky(V + 1e-6 * np.eye(H + 1)).T
    def live(s, P, i, y, path, n=400, seed=0, person=None):
        """`n` lives from the crossroads of year `y` down one road. Column 0 is the first year on it."""
        r = np.random.default_rng([seed, i, y, PATHS.index(path)]); t = y - Y0; o = np.ones(n); ab, pa, age0 = P['ab'][i], P['pa'][i], P['age'][i, t]; F = np.broadcast_to(P['F'][i], (n, 5))
        (qm, zm), (qj, zj) = person or s.past(P, i, y); Lm, Lj = s.luck(s.km, qm, zm, t, n, r), s.luck(s.kj, qj, zj, t, n, r)
        W = o * np.nan_to_num(P['W'][i, t - 1], nan=1); S = o * np.nan_to_num(P['S'][i, t - 1]); C = o * np.nan_to_num(P['part'][i, t - 1]); K = o * P['kids'][i, t - 1]; ma = o * P['has_ma'][i, t - 1]; dd = o * P['has_doc'][i, t - 1]
        D, M = np.zeros(n), np.zeros(n); kd, km, run = np.zeros(n), np.zeros(n), o * P['runS'][i, t - 1]; quitD, triedD, triedM = np.zeros(n), np.zeros(n), np.zeros(n); R = {k: np.zeros((n, H + 1)) for k in ('inc', 'mood', 'W', 'S', 'C', 'K', 'D', 'M', 'dd', 'ma', 'quit')}; u = lambda: r.random(n)
        own = r.standard_normal(n); inD = lambda z: SAME * z + np.sqrt(1 - SAME ** 2) * np.sqrt(0.5) * (own + r.standard_normal(n))
        for h in range(H + 1):
            age = age0 + h
            if h == 0:
                D, M = o * (path == 'doktora'), o * (path == 'yukseklisans'); kd, km = D.copy(), M.copy(); triedD, triedM = D.copy(), np.maximum(M, ma)
                if path == 'is': W, S = o.copy(), 0 * o
                elif path == 'kendi': W, S, run = o.copy(), o.copy(), o.copy()
                else: W = (u() < s.work(s.x_work(age * o, ab * o, W, S, D, M, C, K))) * 1.0; S = S * W
            else:
                # Who finishes this year, who leaves.
                f = (D > 0) & (u() < s.doc_fin(s.x_deg(kd + 1, ab, age))); q = (D > 0) & ~f & (u() < s.doc_out(s.x_deg(kd + 1, ab, age))); dd = np.maximum(dd, f); quitD = np.maximum(quitD, q); D = D * ~(f | q); kd += D
                f = (M > 0) & (u() < s.mas_fin(s.x_deg(km + 1, ab, age))); q = (M > 0) & ~f & (u() < s.mas_out(s.x_deg(km + 1, ab, age))); ma = np.maximum(ma, f); M = M * ~(f | q); km += M
                e = (D + M == 0) & (triedD == 0) & (dd == 0) & (u() < s.enter_doc(s.x_enter(age * o, ab * o, ma, F))); D = np.maximum(D, e); kd = np.where(e, 1, kd); triedD = np.maximum(triedD, e)
                e = (D + M == 0) & (triedM == 0) & (ma + dd == 0) & (u() < s.enter_mas(s.x_enter(age * o, ab * o, ma, F))); M = np.maximum(M, e); km = np.where(e, 1, km); triedM = np.maximum(triedM, e)
                W = (u() < s.work(s.x_work(age * o, ab * o, W, S, D, M, C, K))) * 1.0
                x = s.x_own(age * o, ab * o, run); S = np.where((W > 0) & (D == 0), u() < np.where(S > 0, s.own_stay(x), s.own_go(x)), 0) * 1.0; run = np.where(S > 0, run + 1, 0)
                b = u() < s.birth(s.x_kid(age * o, K, C, D)); xp = s.x_pair(age * o, K, D, W); C = np.where(C > 0, u() >= s.part(xp), u() < s.meet(xp)) * 1.0; K = K + b
            z = np.zeros(n); g = group(W, S); li = np.where(D > 0, x_study(age * o, ab * o, F) @ s.study[0] + s.study[1], x_money(age * o, ab * o, pa * o, F, ma, dd, D, M, z, z, W, S, C, K) @ s.money[0] + s.money[1]) + s.ms.back(np.where(D > 0, inD(Lm[:, h]), Lm[:, h]), group(W, S, D))
            jo = x_mood(age * o, ab * o, D, M, z, z, W, S, C, K, li) @ s.joy[0] + s.joy[1] + s.js.back(Lj[:, h], g)
            for k, v in (('inc', np.where(li <= np.log(2000.5), 0, np.exp(li))), ('mood', clip(jo, 0, 100)), ('W', W), ('S', S), ('C', C), ('K', K), ('D', D), ('M', M), ('dd', dd), ('ma', ma), ('quit', quitD)): R[k][:, h] = v
        return R

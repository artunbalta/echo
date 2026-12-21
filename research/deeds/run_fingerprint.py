"""
Is a person told apart by what they do (PREREG-FINGERPRINT.md): the Self-Regulation Ontology, 150 people retested
about 111 days later.

    /opt/anaconda3/bin/python3.13 research/deeds/run_fingerprint.py [--perms 1000] [--boots 2000] [--sims 200]

Writes out/fingerprint/results.json. Identification compares each person's retest profile with everyone's time-1
profile. Nothing is fitted on the 150 except where the pre-registration says so: F5's second moments, and the
cross-fitted weights of the exploratory weighted rule. F3's components are fitted on the 372 never retested.
"""
import deeds  # noqa: F401  (pins the BLAS threads before numpy loads)

import argparse
import json
import math
import pathlib
import time

import numpy as np
import pandas as pd
from scipy.special import gammaln
from scipy.stats import norm

HERE = pathlib.Path(__file__).resolve().parent
DATA = HERE / "data" / "sro"
OUT = HERE / "out" / "fingerprint"
DEED_SURVEYS = ("holt_laury_survey", "cognitive_reflection_survey")  # behaviour delivered as a form
GAME_TASKS = {
    "angling_risk_task_always_sunny": "balloon",
    "columbia_card_task_hot": "balloon",
    "information_sampling_task": "boxes",
    "kirby": "orchard",
    "discount_titrate": "orchard",
    "bickel_titrator": "orchard",
    "tower_of_london": "towers",
    "spatial_span": "lanterns",
    "stop_signal": "stop",
    "shift_task": "sorting",
}
NS = (2, 5, 10, 25, 50, 100, 150)
KS = (1, 2, 3, 5, 10, 20, 30, 50, 75, 100, 138)


def task(col: str) -> str:
    return col.split(".")[0]


def kind(col: str) -> str:
    t = task(col)
    return "word" if t.endswith("_survey") and t not in DEED_SURVEYS else "deed"


def load():
    t1 = pd.read_csv(DATA / "Complete_meaningful_variables.csv").set_index("Unnamed: 0")
    t2 = pd.read_csv(DATA / "Retest_meaningful_variables.csv").set_index("Unnamed: 0")
    t1, t2 = t1.apply(pd.to_numeric, errors="coerce"), t2.apply(pd.to_numeric, errors="coerce")
    both = [p for p in t2.index if p in t1.index]
    return t1, t2.loc[both], both


def zclip(a: np.ndarray) -> np.ndarray:
    """z within the session, then ±4 at most (missing values are handled by prep)."""
    return np.clip((a - np.nanmean(a, 0)) / np.nanstd(a, 0, ddof=1), -4, 4)


def prep(df: pd.DataFrame) -> pd.DataFrame:
    """z within the session, ±4 at most, a missing value its session's mean (PREREG-FINGERPRINT §2)."""
    return pd.DataFrame(np.nan_to_num(zclip(df.to_numpy()), nan=0.0), index=df.index, columns=df.columns)


def rows(a: np.ndarray) -> np.ndarray:
    """Each profile centred and scaled to length one, so that a dot product is the Pearson correlation."""
    c = a - a.mean(axis=1, keepdims=True)
    n = np.linalg.norm(c, axis=1, keepdims=True)
    n[n == 0] = 1.0
    return c / n


def sim_corr(y: np.ndarray, x: np.ndarray) -> np.ndarray:
    """Rows are retest profiles (probes), columns time-1 profiles (the gallery)."""
    return rows(y) @ rows(x).T


def sim_dist(y: np.ndarray, x: np.ndarray) -> np.ndarray:
    """The negative squared Euclidean distance: larger is more alike."""
    return -(np.sum(y**2, 1)[:, None] - 2 * y @ x.T + np.sum(x**2, 1)[None, :])


def hits(s: np.ndarray) -> np.ndarray:
    """Whether each probe's own (the diagonal) is strictly the most similar in the whole gallery; a tie is a miss."""
    own = np.diag(s).copy()
    o = s.copy()
    np.fill_diagonal(o, -np.inf)
    return own > o.max(axis=1)


def curve(s: np.ndarray, rng: np.random.Generator, draws: int = 200) -> dict[int, float]:
    """A(N) as pre-registered: galleries of N that include the probe, drawn at random, 200 per probe; N = 150 exact."""
    n = s.shape[0]
    own = np.diag(s)
    out: dict[int, float] = {}
    for N in NS:
        if N >= n:
            out[N] = float(hits(s).mean())
            continue
        got = 0.0
        for i in range(n):
            others = np.delete(np.arange(n), i)
            pick = np.argsort(rng.random((draws, n - 1)), axis=1)[:, : N - 1]
            got += float((own[i] > s[i, others[pick]].max(axis=1)).mean())
        out[N] = got / n
    return out


def exact(s: np.ndarray) -> dict[int, float]:
    """What the random galleries estimate, without the draws: a probe with m rivals strictly below its own
    similarity is identified in a gallery of N with probability C(m, N−1) / C(n−1, N−1)."""
    n = s.shape[0]
    own = np.diag(s)
    o = s.copy()
    np.fill_diagonal(o, np.inf)
    m = (o < own[:, None]).sum(axis=1).astype(float)
    out: dict[int, float] = {}
    for N in NS:
        k = N - 1
        if N >= n:
            out[N] = float((m == n - 1).mean())
            continue
        ok = m >= k
        lp = np.where(
            ok,
            gammaln(m + 1) - gammaln(np.maximum(m - k + 1, 1)) - (gammaln(n) - gammaln(n - k)),
            -np.inf,
        )
        out[N] = float(np.exp(lp).mean())
    return out


def drawn(s: np.ndarray, d: np.ndarray) -> float:
    """A(gallery of the people drawn): copies of the probe's own person are not its rivals."""
    sub = s[np.ix_(d, d)]
    rival = np.where(d[:, None] == d[None, :], -np.inf, sub)
    return float((np.diag(sub) > rival.max(axis=1)).mean())


def boot(mats: list[np.ndarray], rng: np.random.Generator, b: int) -> np.ndarray:
    """The pre-registered bootstrap over people (the gallery is the people drawn), the same draws for every matrix."""
    n = mats[0].shape[0]
    out = np.empty((b, len(mats)))
    for r in range(b):
        d = rng.integers(0, n, n)
        out[r] = [drawn(s, d) for s in mats]
    return out


def ci(v: np.ndarray) -> list[float]:
    return [float(np.quantile(v, 0.025)), float(np.quantile(v, 0.975))]


def perm_p(s: np.ndarray, rng: np.random.Generator, perms: int) -> float:
    """Who is who at the retest, shuffled: permuting the probes is permuting the rows of the similarity matrix."""
    obs = hits(s).mean()
    ge = sum(hits(s[rng.permutation(len(s))]).mean() >= obs for _ in range(perms))
    return (1 + ge) / (1 + perms)


def psd(m: np.ndarray) -> np.ndarray:
    w, v = np.linalg.eigh((m + m.T) / 2)
    return (v * np.clip(w, 0, None)) @ v.T


def true_part(sigma: np.ndarray, c: np.ndarray) -> tuple[np.ndarray, int]:
    """C made symmetric, its negative eigenvalues set to 0, and shrunk where needed so that Σ − C has none (F5):
    in Σ's own metric, any direction where C reaches Σ is brought to 0.999 of it. Returns C and how many were."""
    c = psd(c)
    w, v = np.linalg.eigh(sigma)
    w = np.clip(w, 1e-9, None)
    half, inv = (v * np.sqrt(w)) @ v.T, (v / np.sqrt(w)) @ v.T
    lam, u = np.linalg.eigh(inv @ c @ inv)
    shrunk = int((lam > 0.999).sum())
    lam = np.clip(lam, 0, 0.999)
    return half @ ((u * lam) @ u.T) @ half, shrunk


def simulate(sigma: np.ndarray, c: np.ndarray, n1: int, n2: int, rng: np.random.Generator):
    """A fixed point seen twice through independent noise: n1 people at time 1, the first n2 of them again,
    each session prepared as the real one (z within the session, ±4)."""
    p = sigma.shape[0]
    lt = np.linalg.cholesky(c + 1e-9 * np.eye(p))
    le = np.linalg.cholesky(sigma - c + 1e-9 * np.eye(p))
    t = rng.standard_normal((n1, p)) @ lt.T
    x = t + rng.standard_normal((n1, p)) @ le.T
    y = t[:n2] + rng.standard_normal((n2, p)) @ le.T
    return zclip(x), zclip(y)


def tail_curve(own: np.ndarray, rivals: np.ndarray, N: float) -> float:
    """A(N) for any N from each probe's own similarity and a normal fitted to its rivals' Fisher z."""
    zr = np.arctanh(np.clip(rivals, -0.999999, 0.999999))
    m, sd = zr.mean(axis=1), zr.std(axis=1, ddof=1)
    q = norm.sf((np.arctanh(np.clip(own, -0.999999, 0.999999)) - m) / sd)  # one rival beats the own one
    return float(np.mean(np.exp((N - 1) * np.log1p(-np.minimum(q, 1 - 1e-15)))))


def n50(at, lo: float = 1.0, hi: float = 60.0) -> float:
    """The gallery size at which half are identified, by bisection on log2 N; inf where even 2^60 keeps half."""
    if at(2.0**hi) > 0.5:
        return math.inf
    for _ in range(60):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if at(2.0**mid) > 0.5 else (lo, mid)
    return 2.0 ** ((lo + hi) / 2)


def own_and_rivals(s: np.ndarray, own_col: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    r = np.arange(len(s))
    mask = np.ones_like(s, dtype=bool)
    mask[r, own_col] = False
    return s[r, own_col], s[mask].reshape(len(s), s.shape[1] - 1)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--perms", type=int, default=1000)
    ap.add_argument("--boots", type=int, default=2000)
    ap.add_argument("--sims", type=int, default=200)
    a = ap.parse_args()
    rng = np.random.default_rng(20261221)
    began = time.time()

    t1, t2, both = load()
    cols = list(t1.columns)
    sets = {
        "deeds": [c for c in cols if kind(c) == "deed"],
        "words": [c for c in cols if kind(c) == "word"],
        "five traits": [c for c in cols if task(c) == "ten_item_personality_survey"],
        "game tasks": [c for c in cols if task(c) in GAME_TASKS],
    }
    sizes = {k: len(v) for k, v in sets.items()}
    assert sizes["deeds"] == 138 and sizes["words"] == 66 and sizes["five traits"] == 5, sizes
    z1, z2 = prep(t1), prep(t2)
    pos = {p: i for i, p in enumerate(t1.index)}
    never = [p for p in t1.index if p not in set(both)]
    assert len(both) == 150 and len(never) == 372

    res: dict = {"n": {"time1": len(t1), "retest": len(both), "never": len(never)}, "sets": {}}
    sims: dict[str, np.ndarray] = {}
    for name, vs in sets.items():
        x, y = z1.loc[both, vs].to_numpy(), z2.loc[both, vs].to_numpy()
        s = sim_corr(y, x)
        sims[name] = s
        own, rivals = own_and_rivals(sim_corr(y, z1[vs].to_numpy()), np.array([pos[p] for p in both]))
        rank = (s > np.diag(s)[:, None]).sum(axis=1) + 1
        res["sets"][name] = {
            "variables": len(vs),
            "tasks": sorted({task(c) for c in vs}),
            "A": curve(s, rng),
            "A_exact": exact(s),
            "A150": float(hits(s).mean()),
            "A522": float((own > rivals.max(axis=1)).mean()),
            "median_rank_of_150": float(np.median(rank)),
            "mean_own_r": float(np.diag(s).mean()),
            "mean_other_r": float((s.sum() - np.trace(s)) / (150 * 149)),
            "p_perm": perm_p(s, rng, a.perms),
            "chance150": 1 / 150,
        }
        print(f"{name:12s} p={len(vs):3d}  A150={res['sets'][name]['A150']:.3f}  A522={res['sets'][name]['A522']:.3f}"
              f"  p={res['sets'][name]['p_perm']:.4f}  ({time.time() - began:.0f}s)", flush=True)

    # bootstrap over people, the same draws for every set (F1, F2, F4 and the intervals of each A150)
    names = list(sets)
    bs = boot([sims[k] for k in names], rng, a.boots)
    for j, k in enumerate(names):
        res["sets"][k]["A150_ci"] = ci(bs[:, j])
    d, f = names.index("deeds"), names.index("five traits")
    res["F2"] = {"diff": res["sets"]["deeds"]["A150"] - res["sets"]["five traits"]["A150"], "ci": ci(bs[:, d] - bs[:, f])}
    print(f"F2 {res['F2']}  ({time.time() - began:.0f}s)", flush=True)

    # F3: the deeds' components, fitted on the 372 never retested, each divided by its sd there
    vs = sets["deeds"]
    x0 = z1.loc[never, vs].to_numpy()
    mu = x0.mean(0)
    w, v = np.linalg.eigh(np.cov(x0 - mu, rowvar=False))
    order = np.argsort(w)[::-1]
    w, v = w[order], v[:, order]
    x, y = z1.loc[both, vs].to_numpy() - mu, z2.loc[both, vs].to_numpy() - mu
    f3: dict = {"A": {}, "A_distance": {}, "explained_in_372": {}}
    mats: dict[int, np.ndarray] = {}
    for k in KS:
        px, py = (x @ v[:, :k]) / np.sqrt(w[:k]), (y @ v[:, :k]) / np.sqrt(w[:k])
        mats[k] = sim_corr(py, px)
        f3["A"][k] = float(hits(mats[k]).mean())
        f3["A_distance"][k] = float(hits(sim_dist(py, px)).mean())
        f3["explained_in_372"][k] = float(w[:k].sum() / w.sum())
    top = max(f3["A"].values())
    f3["k90"] = min(k for k in KS if f3["A"][k] >= 0.9 * top)
    topd = max(f3["A_distance"].values())
    f3["k90_distance"] = min(k for k in KS if f3["A_distance"][k] >= 0.9 * topd)
    b3 = boot([mats[138], mats[5]], rng, a.boots)
    f3["all_minus_5"] = {"diff": f3["A"][138] - f3["A"][5], "ci": ci(b3[:, 0] - b3[:, 1])}
    res["F3"] = f3
    print(f"F3 {f3['A']}  k90={f3['k90']}  dist {f3['A_distance']}  ({time.time() - began:.0f}s)", flush=True)

    # F5: a fixed point seen through noise, predicted from second moments alone
    f5: dict = {"sets": {}}
    pred, obs = [], []
    for name, vs in sets.items():
        sigma = np.corrcoef(z1.loc[never, vs].to_numpy(), rowvar=False)
        assert np.isfinite(sigma).all(), name
        xx, yy = z1.loc[both, vs].to_numpy(), z2.loc[both, vs].to_numpy()
        c, shrunk = true_part(sigma, (xx - xx.mean(0)).T @ (yy - yy.mean(0)) / 149)
        acc = {N: [] for N in NS}
        for _ in range(a.sims):
            sx, sy = simulate(sigma, c, len(t1), 150, rng)
            for N, A in exact(sim_corr(sy, sx[:150])).items():
                acc[N].append(A)
        model = {N: float(np.mean(v_)) for N, v_ in acc.items()}
        f5["sets"][name] = {"A": model, "A_sd_over_samples": {N: float(np.std(v_)) for N, v_ in acc.items()},
                            "directions_shrunk": shrunk}
        for N in NS:
            pred.append(model[N])
            obs.append(res["sets"][name]["A"][N])
        # exploratory: how many people, the model's own curve far past what was seen
        sx, sy = simulate(sigma, c, 4000, 400, rng)
        m_own, m_riv = own_and_rivals(sim_corr(sy, sx), np.arange(400))
        r_own, r_riv = own_and_rivals(sim_corr(yy, z1[vs].to_numpy()), np.array([pos[p] for p in both]))
        m50 = n50(lambda N: tail_curve(m_own, m_riv, N))
        d50 = n50(lambda N: tail_curve(r_own, r_riv, N))
        f5["sets"][name].update({
            "N50_model": m50, "bits_model": math.log2(m50) if math.isfinite(m50) else None,
            "N50_seen_tails": d50, "bits_seen_tails": math.log2(d50) if math.isfinite(d50) else None,
            "tails_at_150": {"model": tail_curve(m_own, m_riv, 150), "seen": tail_curve(r_own, r_riv, 150),
                             "seen_A150": res["sets"][name]["A150"]},
            "tails_at_522": {"model": tail_curve(m_own, m_riv, 522), "seen": tail_curve(r_own, r_riv, 522),
                             "seen_A522": res["sets"][name]["A522"]},
        })
        print(f"F5 {name:12s} model {[round(model[N], 3) for N in NS]}  seen {[round(res['sets'][name]['A'][N], 3) for N in NS]}"
              f"  N50 model {m50:.3g} seen-tails {d50:.3g}  ({time.time() - began:.0f}s)", flush=True)
    pa, oa = np.array(pred), np.array(obs)
    f5["r"] = float(np.corrcoef(pa, oa)[0, 1])
    f5["mean_abs_diff_points"] = float(np.mean(np.abs(pa - oa)) * 100)
    f5["max_abs_diff_points"] = float(np.max(np.abs(pa - oa)) * 100)
    res["F5"] = f5

    # exploratory: each task alone, and each left out of the deeds
    base = res["sets"]["deeds"]["A150"]
    one, drop = {}, {}
    for t in sorted({task(c) for c in sets["deeds"]}):
        vs_t = [c for c in sets["deeds"] if task(c) == t]
        if len(vs_t) >= 2:
            one[t] = float(hits(sim_corr(z2.loc[both, vs_t].to_numpy(), z1.loc[both, vs_t].to_numpy())).mean())
        rest = [c for c in sets["deeds"] if task(c) != t]
        drop[t] = base - float(hits(sim_corr(z2.loc[both, rest].to_numpy(), z1.loc[both, rest].to_numpy())).mean())
    ex: dict = {"task_alone_A150": one, "task_left_out_drop_in_A150": drop}
    dw = sets["deeds"] + sets["words"]
    ex["deeds_and_words_A150"] = float(hits(sim_corr(z2.loc[both, dw].to_numpy(), z1.loc[both, dw].to_numpy())).mean())
    # weighted by reliability ρ/(1 − ρ) on each variable's product, ρ from the other half (cross-fitted)
    vs = sets["deeds"]
    xx, yy = z1.loc[both, vs].to_numpy(), z2.loc[both, vs].to_numpy()
    half = rng.permutation(150)
    halves = (half[:75], half[75:])
    wt, pl = [], []
    for k in (0, 1):
        tr, te = halves[1 - k], halves[k]
        rho = np.array([np.corrcoef(xx[tr, j], yy[tr, j])[0, 1] for j in range(len(vs))])
        rho = np.nan_to_num(np.clip(rho, 0, 0.95))
        root = np.sqrt(rho / (1 - rho))
        wt.append(hits(sim_corr(yy[te] * root, xx[te] * root)))
        pl.append(hits(sim_corr(yy[te], xx[te])))
    ex["weighted_vs_plain_in_halves_of_75"] = {"weighted": float(np.concatenate(wt).mean()),
                                               "plain": float(np.concatenate(pl).mean()), "chance": 1 / 75}
    res["exploratory"] = ex

    res["seconds"] = round(time.time() - began, 1)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "results.json").write_text(json.dumps(res, indent=2, default=float))
    print(f"done in {res['seconds']}s -> {OUT / 'results.json'}")


if __name__ == "__main__":
    main()

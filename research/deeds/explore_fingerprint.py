"""
After the results of run_fingerprint.py, NOT pre-registered: why F3's first prediction and F5 failed, and how many
stable directions a person has, asked in a way that cannot overfit.

    /opt/anaconda3/bin/python3.13 research/deeds/explore_fingerprint.py

Writes out/fingerprint/explore.json. Every number here was chosen after seeing results.json and is reported as such.
"""
import deeds  # noqa: F401

import json

import numpy as np
from scipy.stats import kurtosis

from run_fingerprint import (KS, NS, OUT, hits, load, own_and_rivals, prep, sim_corr, simulate, task, kind, true_part,
                             GAME_TASKS, exact)


def main() -> None:
    rng = np.random.default_rng(7)
    t1, t2, both = load()
    cols = list(t1.columns)
    sets = {
        "deeds": [c for c in cols if kind(c) == "deed"],
        "words": [c for c in cols if kind(c) == "word"],
        "five traits": [c for c in cols if task(c) == "ten_item_personality_survey"],
        "game tasks": [c for c in cols if task(c) in GAME_TASKS],
    }
    z1, z2 = prep(t1), prep(t2)
    never = [p for p in t1.index if p not in set(both)]
    out: dict = {"note": "after the pre-registered results; not pre-registered", "sets": {}}
    for name, vs in sets.items():
        x, y = z1.loc[both, vs].to_numpy(), z2.loc[both, vs].to_numpy()
        s = sim_corr(y, x)
        h = hits(s).astype(float)
        # (a) the gallery fixed at 150, only the probes resampled
        idx = rng.integers(0, 150, (2000, 150))
        m = h[idx].mean(1)
        # (b) why the fixed point under-predicts: the spread of own-person similarity, real against the model
        sigma = np.corrcoef(z1.loc[never, vs].to_numpy(), rowvar=False)
        c, _ = true_part(sigma, (x - x.mean(0)).T @ (y - y.mean(0)) / 149)
        own_m, riv_sd_m = [], []
        for _ in range(50):
            sx, sy = simulate(sigma, c, len(t1), 150, rng)
            sm = sim_corr(sy, sx[:150])
            o, r = own_and_rivals(sm, np.arange(150))
            own_m.append(o)
            riv_sd_m.append(r.std(axis=1).mean())
        own_m = np.concatenate(own_m)
        o, r = own_and_rivals(s, np.arange(150))
        # (c) each component fitted on the 372 never retested: does its order of people hold 111 days later?
        x0 = z1.loc[never, vs].to_numpy()
        mu = x0.mean(0)
        w, v = np.linalg.eigh(np.cov(x0 - mu, rowvar=False))
        order = np.argsort(w)[::-1]
        w, v = w[order], v[:, order]
        px, py = (x - mu) @ v, (y - mu) @ v
        rel = np.array([np.corrcoef(px[:, j], py[:, j])[0, 1] for j in range(len(vs))])
        # (d) the components without dividing by their sd: how many carry the identification of the raw profile
        unwhite = {}
        for k in KS:
            if k <= len(vs):
                unwhite[k] = float(hits(sim_corr(py[:, :k], px[:, :k])).mean())
        out["sets"][name] = {
            "A150_ci_probes_only": [float(np.quantile(m, 0.025)), float(np.quantile(m, 0.975))],
            "own_r": {"real_mean": float(o.mean()), "real_sd": float(o.std()), "model_mean": float(own_m.mean()),
                      "model_sd": float(own_m.std())},
            "rival_r_sd": {"real": float(r.std(axis=1).mean()), "model": float(np.mean(riv_sd_m))},
            "excess_kurtosis_of_variables_median": float(np.median(kurtosis(t1[vs].to_numpy(), nan_policy="omit"))),
            "smallest_eigenvalues_in_372": [float(e) for e in w[-5:]],
            "component_retest_r": [round(float(e), 3) for e in rel],
            "components_retest_r_over": {str(t): int((rel > t).sum()) for t in (0.3, 0.5, 0.7)},
            "components": len(vs),
            "A150_components_not_divided": unwhite,
        }
        print(name, json.dumps({k: out["sets"][name][k] for k in
                                ("A150_ci_probes_only", "own_r", "rival_r_sd", "excess_kurtosis_of_variables_median",
                                 "smallest_eigenvalues_in_372", "components_retest_r_over", "A150_components_not_divided")}))
    (OUT / "explore.json").write_text(json.dumps(out, indent=2))


if __name__ == "__main__":
    main()

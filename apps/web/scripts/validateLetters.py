"""Independent numerical reference for Study 02. Requires NumPy and SciPy.
From apps/web run python3 scripts/validateLetters.py [virtualPlayers.json].
This script reads only public constants and optional synthetic fixtures.
"""
import json
from pathlib import Path
import re
import sys

import numpy as np
from scipy.stats import nct, t, norm

source = (Path(__file__).resolve().parents[1] / "src/lib/live/critical.ts").read_text()


def array(name):
    text = re.search(r"const " + name + r"\s*=\s*(\[[^\]]*\])", source)[1]
    return np.array(json.loads(re.sub(r",\s*\]", "]", text)))


df = np.arange(1, 501)
tail = .05 / 8
cutoff = t.ppf(1 - tail, df)
np.testing.assert_allclose(array("critical"), cutoff, rtol=0, atol=6e-10)
nc = np.sqrt(df + 1) * array("needed")
power = nct.sf(cutoff, df, nc) + nct.cdf(-cutoff, df, nc)
np.testing.assert_allclose(power, .90, rtol=0, atol=1e-8)
large = np.arange(501, 100001, dtype=float)
z = norm.ppf(1 - tail)
approx = z + (z**3 + z) / (4*large) + (5*z**5 + 16*z**3 + 3*z) / (96*large**2)
approx += (3*z**7 + 19*z**5 + 17*z**3 - 15*z) / (384*large**3)
np.testing.assert_allclose(approx, t.ppf(1-tail, large), atol=2e-9, rtol=0)
print("500 critical values and power targets, plus 99,500 large-sample cutoffs passed.")

# Audit the four planned comparisons at a fixed sample size under the null.
# The swap statistic is the mean difference between mismatched and own
# squared errors by type. Direct deletion, without resampling player-pairs.
rng = np.random.default_rng(102994)
n = 132
def trial():
    d = rng.normal(0, .03, size=(2, 250, n))
    paired = abs(d.mean(axis=2)) / (d.std(axis=2, ddof=1) / np.sqrt(n))
    p = rng.beta(2, 2, (250, n, 3))
    y = rng.binomial(2, .5, (250, n, 3)) / 2
    stats = []
    for center in [False, True]:
        x = p - p.mean(axis=2, keepdims=True) if center else p
        a = y - y.mean(axis=2, keepdims=True) if center else y
        prod = ((x-x.mean(axis=1, keepdims=True))*(a-a.mean(axis=1, keepdims=True))).mean(axis=2)
        total = prod.sum(axis=1)
        omitted = 2*(total[:, None] - n*prod/(n-1))/(n-2)
        se = np.sqrt(n-1)*omitted.std(axis=1)
        stats.append(abs(2*total/(n-1))/se)
    return (np.vstack([paired, stats]) > t.ppf(1-tail, n-1)).any(axis=0)


wrong = np.concatenate([trial() for _ in range(80)])
print(f"Synthetic null only. Any two-sided false alarm in {wrong.sum()} / {len(wrong)} experiments at n={n}.")
assert wrong.mean() < .06
if len(sys.argv) > 1:
    fixture = json.loads(Path(sys.argv[1]).read_text())
    assert fixture["synthetic"] is True
    for group in fixture["groups"]:
        size = group["n"]
        for key, val, sd in [("learning", "delta", "sd"), ("frequency", "beat", "sdBase")]:
            result = group["evidence"]["effects"][key]
            if result["lo"] is None:
                assert group[sd] < .000002
                continue
            span = t.ppf(1-tail, size-1)*group[sd]/np.sqrt(size)
            for k, sign in [("lo", -1), ("hi", 1)]:
                assert abs(result[k] - (group[val]+sign*span)) < .000002
    print("All synthetic paired intervals reproduce from unrounded scores within 0.000002.")

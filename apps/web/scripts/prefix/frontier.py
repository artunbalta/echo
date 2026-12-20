"""Numerical upper envelope for simultaneous non-regression against V2.

Use these inputs only offline. Each row is one population and window.
All policies know the schedule and see the same semantic choice prefix.
"""

from pathlib import Path
import numpy as np
import json
from scipy.optimize import minimize


def certificate(b, v2, control, index):
    s = b.sum(1)
    y = b[:, 0]

    def risk(p):
        return ((s * p - 2 * y) * p + y).sum(1)

    ids = np.flatnonzero(np.arange(58) % 29 != 28)
    baseline = risk(v2)
    norm = baseline.copy()
    norm[index] = risk(control)[index]

    def check(z):
        # For a model with nonnegative gains on all scripted cells,
        # adding a nonnegative weighted sum of those gains can only
        # raise its objective. Maximise this expression independently
        # over the probabilities for each prefix. Position one stays .5.
        weights = np.zeros(len(s))
        weights[index] = 1
        weights[ids] = z
        w = weights / norm
        a = np.einsum("i,ij->j", w, y)
        d = np.einsum("i,ij->j", w, s)
        p = np.divide(a, d, out=np.full_like(a, 0.5), where=d > 0)
        p[0] = 0.5
        g = 100 * (1 - risk(p) / norm)
        return weights @ g, g[ids]

    r = minimize(
        check,
        np.full(len(ids), 0.03),
        jac=True,
        bounds=[(0, None)] * len(ids),
        method="L-BFGS-B",
        options={"maxiter": 750, "ftol": 1e-14},
    )
    assert min(r.x) >= 0
    return dict(upper=float(check(r.x)[0]), weights=r.x.tolist(), iterations=r.nit)


if __name__ == "__main__":
    from laws import scripted, mixture

    v2 = np.array(json.loads(Path("v2.json").read_text()))
    off = np.array([r["off"] for r in json.loads(Path("v6.json").read_text())])
    a = scripted()
    out = []
    for seed in [245807, 724031, 313750, 655733]:
        mix = mixture(19, seed)
        laws = np.vstack([a, mix])
        pairs = np.concatenate(
            [laws.reshape(29, -1, 2, 2**k).sum(1) for k in range(12)], 2
        )
        wt = np.vstack([np.r_[np.ones(63), np.zeros(4032)] / 6, np.ones(4095) / 12])
        b = (pairs[None, :, :, :] * wt[:, None, None, :]).reshape(58, 2, -1)
        stats = [certificate(b, v2, off, i) for i in [28, 57]]
        print(seed, [x["upper"] for x in stats], flush=True)
        out.append(dict(seed=seed, targets=stats))
    Path("upper.json").write_text(json.dumps(out))

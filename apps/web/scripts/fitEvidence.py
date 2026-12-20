"""Rebuild the Study 05 calibration layer on the original development draw.

Read the two simulator exports and schedule.json from Study 05 and net0.json
through net4.json from trainEvidence.py. No replication or fresh file is read.
The original regression is training data for this layer. Its scores are descriptive.
"""

from pathlib import Path as P
import json
import sys
import numpy as np
from scipy.optimize import minimize
from trainEvidence import T, F, encode

d = P(sys.argv[1])
data = json.loads((d / "scripted.json").read_text())
data.append(json.loads((d / "mixed.json").read_text()))
q = json.loads((d / "schedule.json").read_text())
assert len(q) == 24 and len(data) == 29
assert [len(p["echo"]) for p in data] == [1536] * 28 + [8192]
m = np.array([v for p in data for v in p["echo"]])
y = 1 - ((m[:, None] >> np.arange(24)) & 1)
idx = np.arange(len(y)) // 1536
idx = np.minimum(idx, 28)
names = [p["policy"] for p in data]
tmap = {}
c = T.tensor([["quick", "delay", "comfort"].index(a["cost"]) for a in q])
t = T.tensor([tmap.setdefault(a.get("topic"), len(tmap)) for a in q])


def predict(params, n, target):
    mask, inv = np.unique(m % (1 << n), return_inverse=True)
    x = T.tensor(1 - 2 * ((mask[:, None] >> np.arange(n)) & 1), dtype=T.float32)
    f = encode(
        x,
        c[: target + 1].expand(len(x), -1),
        t[: target + 1].expand(len(x), -1),
        target - n + 1,
    )
    rows = []
    for v in params:
        a = f
        for layer, p in enumerate(v):
            raw = T.tensor(p)
            a = F.linear(a, raw[:, 1:], raw[:, 0])
            if layer + 1 < len(v):
                a = F.silu(a)
        u, v = a.chunk(2, 1)
        rows.append(T.cat([u.sigmoid(), v.softmax(1), f], 1))
    return T.stack(rows).mean(0).numpy()[inv.flatten()]


def fused(a, b, z):
    u, v = a[..., :5], a[..., 5:]
    w, g = b[..., :5], b[..., 5:]
    base = u[..., 0] * 0.3 + w[..., 0] * 0.7
    odds1 = v[..., 1:] / v[..., :1].clip(1e-5)
    odds2 = g[..., 1:] / g[..., :1].clip(1e-5)
    opts = np.concatenate([u[..., 1:], w[..., 1:]], -1)
    weights = np.concatenate([odds1, odds2], -1) * np.asarray(z[:8])
    return (base + (opts * weights).sum(-1)) / (1 + weights.sum(-1))


def design(A, B, f, hparams):
    prior = np.array(hparams[:8])
    main = fused(A, B, prior) - 0.5
    gentle = (
        fused(A, B, prior * np.array([0.35, 0.35, 0.25, 0.55, 0.5, 0.7, 1.3, 1.3]))
        - 0.5
    )
    m = f[..., 5]
    # Calibration factors carry no response IDs.

    rate = f[..., 37] * 0.5
    topic = f[..., 42] * 0.5
    aligned = f[..., 32]
    depth = (
        f[..., 30] - 0.75 * f[..., 31] - 0.25 * (1 - f[..., 30] - f[..., 31])
    ) * 0.1
    predictors = [
        main,
        0.5 * m,
        rate,
        topic,
        depth,
        B[..., 0] - 0.5,
        A[..., 2] - 0.5,
        gentle,
    ]
    measures = [
        m * m,
        aligned,
        f[..., 27] - 0.7,
        f[..., 25],
        f[..., 26],
        A[..., 5] - 0.5,
        B[..., 5] - 0.5,
        f[..., 17],
    ]
    return main, np.stack(
        predictors + [x * v for v in measures for x in predictors], axis=-1
    )


def fit_calibration(A, B, f, prior):
    # Locally linear approximation of the online component during fitting only.
    # Evaluation and deployment always use actual online predictions.
    target = [
        names.index(key)
        for key in (
            "mild cost",
            "topic",
            "mixed",
            "coin",
            "position bias",
            "topic exception",
        )
    ]

    init, X = design(A, B, f, prior)
    arr = 0.95545 * init + 0.04455 * (0.34 * f[..., 5] + 0.09 * f[..., 37])
    Z = np.concatenate([X * 0.95545, (arr + 0.5 - y[:, 18:])[..., None]], -1)
    matrices = np.stack(
        [
            np.einsum("ki,kj->ij", a, a) / len(a)
            for a in [Z[idx == i].reshape(-1, Z.shape[-1]) for i in range(29)]
        ]
    )
    keys = target + [29, 28]
    mat = np.concatenate([matrices, matrices[:28].mean(0)[None]])[keys]
    # Development-only upper targets for six profile losses and the
    # 28-profile mean. Solve the constrained ridge problem in its
    # seven-dimensional dual. Deployment has a single set of coefficients.
    limits = np.array([0.2466, 0.2383, 0.24385, 0.25885, 0.2548, 0.1966, 0.2134])

    def fit(reg, priority):
        def fg(z):
            w = z.copy()
            w[-1] += priority
            M = np.einsum("i,ijk->jk", np.r_[w, 1], mat)
            p = -np.linalg.solve(M[:-1, :-1] + reg * np.eye(X.shape[-1]), M[:-1, -1])
            a = np.r_[p, 1]
            scores = np.einsum("i,kij,j->k", a, mat, a)
            delta = scores[:7] - limits
            return -(scores[-1] + w @ delta + reg * (p @ p)), -delta, p

        res = minimize(
            lambda z: fg(z)[:2],
            np.zeros(7),
            jac=True,
            bounds=[(0, 100)] * 7,
            method="L-BFGS-B",
            options={"gtol": 1e-10, "ftol": 1e-14},
        )
        p = fg(res.x)[2]
        if not res.success:
            raise RuntimeError(res.message)
        a = np.r_[p, 1]
        assert (np.einsum("i,kij,j->k", a, mat, a)[:7] < limits + 1e-5).all()
        return p

    return fit(0.001, 0.13)


weights = [json.load(open(d / f"net{i}.json")) for i in range(5)]


def run(params):
    return np.stack(
        [predict(params, 18, target) for target in range(18, 24)], axis=1
    ).astype("float64")


a = run(weights[:3])
b = run(weights[3:])
coef = fit_calibration(
    a[:, :, :10],
    b[:, :, :10],
    a[:, :, 10:],
    [0.06, 0.05, 0.05, 0.05, 0.1, 0.14, 0.1, 0.35],
)
out = dict(weights=weights, calibration=coef.round(8).tolist())
P(sys.argv[2]).write_text(json.dumps(out, separators=(",", ":")) + "\n")

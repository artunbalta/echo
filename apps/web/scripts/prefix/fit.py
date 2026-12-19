"""Distil a constrained forecast into a residual on top of frozen V6.
The 28 scripted laws are design targets. Only features of the observed
prefix and current question reach the game. No policy index is exported.
Run in a scratch directory populated by inputs.mts, after ferry.py.
"""

import json
from pathlib import Path
import numpy as np
from scipy.optimize import minimize
import torch as t
from torch import nn
from laws import laws

data = json.loads(Path("v6.json").read_text())
v6 = np.array([r["p"] for r in data])
v2 = np.array(json.loads(Path("v2.json").read_text()))
assert v6.shape == v2.shape == (4095,)


def statistics(laws):
    pairs = np.concatenate([laws.reshape(29, -1, 2, 2**k).sum(1) for k in range(12)], 2)
    wt = np.vstack([np.r_[np.ones(63), np.zeros(4032)] / 6, np.ones(4095) / 12])
    return (pairs[None, :, :, :] * wt[:, None, None, :]).reshape(58, 2, -1)


B = statistics(laws())
S = B.sum(1)
Y = B[:, 0]


def risk(p):
    return (S * (p**2) + Y * (1 - 2 * p)).sum(1)


baseline = risk(v2)


def gain(p):
    return (1 - risk(p) / baseline) * 100


def optimize(limits, objective):
    # Dual of weighted Brier minimisation with one upper risk constraint
    # per population and window. The inner optimum is a weighted mean.
    # Check feasibility on the teacher even when the iteration cap binds.
    W = S / baseline[:, None] * 100
    U = Y / baseline[:, None] * 100

    def pred(w):
        a = w @ U
        b = w @ W
        x = (a / b).clip(0.027, 0.973)
        x[0] = 0.5
        return x

    def f(mu):
        w = mu + objective
        p = pred(w)
        g = gain(p)
        v = g @ w - limits @ mu

        return v, g - limits

    res = minimize(
        f,
        np.zeros(58),
        method="L-BFGS-B",
        jac=True,
        bounds=[(0, None)] * 58,
        options={"ftol": 1e-13, "maxiter": 500, "gtol": 1e-8},
    )
    out = pred(res.x + objective)
    if np.min(gain(out) - limits) < -0.005:
        raise RuntimeError("Infeasible prefix fit")
    return out


z = gain(v6).reshape(2, 29)
norm = baseline.reshape(2, 29)[:, :28].mean(1)


def summary(p):
    a = gain(p).reshape(2, 29)
    x = risk(p).reshape(2, 29)
    return (
        "vs V2 "
        + str(np.r_[100 * (1 - x[:, :28].mean(1) / norm), a[:, 28]].round(3))
        + " worst "
        + str(a.min(1).round(3))
        + " regress "
        + str((a < 0).sum(1))
    )


def criteria():
    obj = np.ones_like(z)
    obj[:, :28] *= baseline.reshape(2, 29)[:, :28] / norm[:, None] / 28
    obj[:, 28] = 0.1
    # Targets in relative percentage points vs V2. Narrow every
    # deficit. Give additional weight to the near ties for usually
    # yes, fatigue and delayed fatigue. Those are simulator targets.
    limits = np.minimum(z + 0.058, 0.05)
    limits[:, 28] = [1.043, 1.18]
    limits[0, [2, 12, 23]] = 0.025
    limits[1, 12] = 0.025
    return optimize(limits.flatten(), obj.flatten())


t.set_num_threads(1)
X = t.tensor([r["x"] for r in data[1:]])
base = np.array([r["base"] for r in data])


def weights(net):
    return [
        np.column_stack([a.bias.detach().numpy(), a.weight.detach().numpy()])
        .round(9)
        .tolist()
        for a in net
        if isinstance(a, nn.Linear)
    ]


def train(name, goal, seed=15004, width=36, rounds=4000):
    t.manual_seed(seed)
    net = nn.Sequential(
        nn.Linear(66, width),
        nn.SiLU(),
        nn.Linear(width, width),
        nn.SiLU(),
        nn.Linear(width, 1),
    )
    w = t.tensor(S.mean(0)[1:], dtype=t.float32).reshape(-1, 1)
    w = w / w.mean()
    truth = t.tensor(10 * (goal - v6)[1:] / (0.97 * 0.985), dtype=t.float32).reshape(
        -1, 1
    )
    print("target", summary(goal), "largest", truth.abs().max(), flush=True)
    opt = t.optim.AdamW(net.parameters(), lr=0.006, weight_decay=1e-4)
    scheduler = t.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=rounds, eta_min=1e-5)
    for i in range(rounds):
        pred = net(X)
        loss = (w * (pred - truth).square()).mean()
        opt.zero_grad()
        loss.backward()
        opt.step()
        scheduler.step()
        if (i + 1) % 500 == 0:
            with t.no_grad():
                new = net(X)[:, 0].numpy()
                delta = np.r_[0, new] * 0.1
                if name == "launch":
                    delta = delta.clip(-0.08, 0.08)
                est = (base + delta).clip(0.001, 0.999)
                p = v6 + (est - base) * 0.97 * 0.985
                r = gain(p).reshape(2, 29)
                print(
                    name,
                    i,
                    round(float(loss.item()), 7),
                    summary(p),
                    "worst change",
                    round(float(np.min((r - z)[z < 0])), 4),
                    flush=True,
                )
                np.save(name + "-pred", p)
                Path(name + ".json").write_text(
                    json.dumps(weights(net), separators=(",", ":"))
                )


if __name__ == "__main__":
    train("launch", criteria())
    transfer = json.loads(Path("transfer.json").read_text())
    release = dict(
        residual=json.loads(Path("launch.json").read_text()), transfer=transfer
    )
    Path("prefixWeights.json").write_text(
        json.dumps(release, separators=(",", ":")) + "\n"
    )
    # Offline trade-off only. Target a small gain everywhere, with
    # extra headroom for persistence, where distillation is less precise.
    obj = np.ones_like(z) / 28
    obj[:, 28] = 1
    margin = np.full(58, 0.024)
    margin[29 + 16] = 0.12
    train("robust", optimize(margin, obj.flatten()))

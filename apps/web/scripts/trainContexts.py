"""Train on synthetic decision processes. No benchmark paths or people are read.
Run python3 scripts/trainContexts.py <population 0..2> [steps] [output] from apps/web.
PyTorch 2.5.1 on CPU. Concatenate the three matrices in population order as a JSON array.
"""

import json
import sys
from pathlib import Path
import torch as th
from torch import nn
from torch.nn.functional import binary_cross_entropy_with_logits
from random import Random

th.set_num_threads(2)
# The three training populations have different amounts of stable behaviour,
# mixed preferences and non-stationarity. The browser averages their forecasts.
population = int(sys.argv[1]) if len(sys.argv) > 1 else 0
th.manual_seed([439770, 756051, 219360][population])
rng = Random(12015)
B = 1536
u = lambda: th.rand(B, 1)
g = lambda: th.randn(B, 1)


def features(x, costs, topics, target, horizon):
    """All replies here are from the observed prefix, encoded +1 or -1."""
    n = x.size(1)
    mean = x.mean(1)
    cur = costs[:, target]
    by_cost = th.stack([(x * (costs[:, :n] == k)).sum(1) for k in range(3)], 1)
    count = th.stack([(costs[:, :n] == k).sum(1) for k in range(3)], 1)
    rate = by_cost / (1 + count)
    index = th.arange(B)
    same = topics[:, :n] == topics[:, target : target + 1]
    nt = same.sum(1)
    z = (x * same).sum(1)
    rc = rate[index, cur]
    side = x[:, 1:] * x[:, :-1]

    def avg(x):
        return x.sum(1) / max(1, x.size(1))

    ntask = th.stack([(x * (topics[:, :n] == k)).sum(1) for k in range(11)], 1)
    blocks = th.arange(n)[None, :] // 6 * 3 + costs[:, :n]
    scores = th.zeros(B, 12).scatter_add_(1, blocks, x)
    return th.stack(
        [
            th.full_like(mean, n / 18),
            th.full_like(mean, (horizon - 1) / 5),
            th.full_like(mean, 1 if horizon % 2 else -1),
            mean,
            mean.abs(),
            (mean.abs() > 0.999).float(),
            x[:, -1],
            avg(x[:, -3:]),
            avg(x[:, -6:]),
            avg(x[:, : n // 2]),
            avg(x[:, n // 2 :]),
            avg(side),
            avg(side[:, ::2]),
            avg(side[:, 1::2]),
            avg(x[:, 2:] * x[:, :-2]),
            avg(side[:, -5:]),
            rc,
            rc - mean,
            count[index, cur] / 6,
            rate.max(1).values - rate.min(1).values,
            (cur == 0).float(),
            (cur == 1).float(),
            rate[:, 0],
            rate[:, 1],
            rate[:, 2],
            nt.clamp(max=4) / 4,
            z / (nt + 1),
            (z - nt * mean) / (nt + 1),
            ((x - rate.gather(1, costs[:, :n])) * same).sum(1) / (nt + 1),
            ((x[:, 1:] * x[:, :-1]) * (topics[:, 1:n] == topics[:, : n - 1])).sum(1)
            / 5,
            x[:, -1] * (1 if horizon % 2 else -1),
            (side.abs() - side).sum(1).eq(2 * (n - 1)).float(),
            scores.abs().sum(1) / n,
            ntask.abs().sum(1) / n,
            by_cost.abs().sum(1) / n,
            (x.mean(1) - avg(x[:, -6:])).abs(),
            (x * th.arange(1, n + 1)).sum(1) / (n * n),
            (x[:, : n // 2].mean(1) - avg(x[:, n // 2 :])).abs(),
        ],
        1,
    )


def batch(n, h):
    # Random contexts and balanced task costs, with variable order, lengths
    # and repetitions. There are no story identifiers in the inputs.
    length = n + h
    c = (th.rand(B, (length + 5) // 6, 6).argsort(2) % 3).reshape(B, -1)[:, :length]
    t = th.randint(1, 11, (B, length))
    t[:, : rng.choice([0, 3, 6, 6])] = 0
    task = u() * [1.0, 2.0, 1.36][population]
    bias, slope = g(), g()
    common = (1 + 0.75 * g()) * th.tensor([0.47, -0.33, -0.14])[c]
    cost = th.randn(B, 3).gather(1, c)
    topic = th.randn(B, 11).gather(1, t)
    clock = (th.arange(length) - 11) / 12
    a, b, d, e, f, k, l, m = [
        (0.58, 0.66, 0.44, 0.63, 0.36, 0.57, 0.48, 0.50),
        (0.67, 0.65, 0.5, 0.5, 0.4, 0.5, 0.51, 0.54),
        (0.50, 0.60, 0.45, 0.59, 0.33, 0.50, 0.51, 0.54),
    ][population]
    raw = (
        (a + b * u()) * bias
        + common
        + (d + e * u()) * cost
        + (f + k * u()) * topic
        + l * slope * clock
    )
    inertia = g() * m
    # Exchangeable and near-deterministic players, heterogeneous tastes,
    # time trends, regime changes, and periodic or correlated decisions.
    cut = [
        [0.12, 0.42, 0.465, 0.51, 0.523, 0.555, 0.57, 0.60, 0.63, 0.667, 0.645],
        [0.16, 0.42, 0.455, 0.52, 0.528, 0.555, 0.57, 0.60, 0.63, 0.667, 0.645],
        [0.086, 0.455, 0.524, 0.60, 0.636, 0.695, 0.745, 0.795, 0.852, 0.926, 0.874],
    ][population]
    center = th.where(
        u() < (0.52 if population == 2 else 0.58),
        g().sign() * (1.18 + (0.91 if population == 2 else 0.83) * u()),
        (u() - 0.5) * (4.7 if population == 2 else 4.6),
    )
    raw = th.where(task < cut[1], center, raw)
    raw = th.where(task < cut[0], bias.sign() * 10, raw)
    raw = th.where((task >= cut[1]) & (task < cut[2]), 0.14 * bias, raw)
    contrast = th.where(
        u() < 0.5,
        (1.3 + 2 * u()) * cost + 0.3 * bias,
        g().sign() * (2.2 + u()) * th.where(c == th.randint(0, 3, (B, 1)), 1.0, -1.0),
    )
    raw = th.where((task >= cut[2]) & (task < cut[3]), contrast, raw)
    raw = th.where(
        (task >= cut[3]) & (task < cut[4]), topic * (0.9 + 1.8 * u()) + 0.2 * bias, raw
    )
    raw = th.where(
        (task >= cut[4]) & (task < cut[5]),
        0.25 * bias + slope.sign() * (0.8 + 2 * u()) * clock,
        raw,
    )
    change = th.arange(length) > u() * 23
    raw = th.where(
        (task >= cut[5]) & (task < cut[6]),
        bias.sign()
        * ((1.1 + 1.9 * u()) if population == 2 else (1.0 + 2 * u()))
        * (1 - 2 * change.float()),
        raw,
    )
    raw = th.where((task >= cut[6]) & (task < cut[7]), bias * 0.1, raw)
    inertia = th.where(task < cut[6], 0.0, inertia)
    inertia = th.where(
        (task >= cut[6]) & (task < cut[7]), g().sign() * (1 + 5 * u()), inertia
    )
    raw = th.where((task >= cut[7]) & (task < cut[8]), bias * 1.6, raw)
    inertia = th.where(
        (task >= cut[7]) & (task < cut[8]), (th.arange(length) % 2) * 4.0, inertia
    )
    raw = th.where((task >= cut[8]) & (task < cut[9]), 0.25 * bias + 0.24 * cost, raw)
    inertia = th.where((task >= cut[8]) & (task < cut[9]), 0.0, inertia)
    # Some agents balance across successive encounters with a cost.
    balanced = (th.arange(length)[None, :] // 6) * 3 + c
    sign = (th.rand(B, balanced.max() + 1) > 0.5).float() * 2 - 1
    repeat = (th.tril(balanced[:, :, None] == balanced[:, None, :], diagonal=-1)).any(2)
    alternate = sign.gather(1, balanced) * (1 - 2 * repeat.float())
    raw = th.where((task >= cut[8]) & (task < cut[10]), alternate * (2 + 5 * u()), raw)
    hi = th.sigmoid(raw + inertia)
    lo = th.sigmoid(raw - inertia)
    y = th.rand(B, length)
    p = th.full((B,), 0.5)
    labels = []
    for i in range(length):
        p = lo[:, i] + p * (hi[:, i] - lo[:, i])
        if i < n:
            p = (p > y[:, i]).float()
            labels.append(p * 2 - 1)
    # Integrate future transitions exactly instead of sampling a test label.
    return features(th.stack(labels, 1), c, t, length - 1, h), p


model = nn.Sequential(
    nn.Linear(38, 48), nn.SiLU(), nn.Linear(48, 32), nn.SiLU(), nn.Linear(32, 1)
)
opt = th.optim.AdamW(model.parameters(), lr=0.004)
avg_model = th.optim.swa_utils.AveragedModel(
    model, avg_fn=th.optim.swa_utils.get_ema_avg_fn(0.012)
)
total = int(sys.argv[2]) if len(sys.argv) > 2 else 20000
out = Path(sys.argv[3] if len(sys.argv) > 3 else "context-" + str(population) + ".json")
for step in range(1, total + 1):
    n = rng.choice([6, 12, 18, 18, rng.randint(3, 24)])
    h = rng.choice([1, 1, 2, 3, 4, 5, 6])
    inputs, target = batch(n, h)
    pred = model(inputs).squeeze(1)
    err = binary_cross_entropy_with_logits(pred, target)
    opt.zero_grad()
    err.backward()
    opt.step()
    avg_model.update_parameters(model)
    if step in [int(0.7 * total), int(0.91 * total)]:
        opt.param_groups[0]["lr"] *= 0.35
    if step % 1000 == 0 or step == total:
        print(step, float(err.detach()), flush=True)
        dense = []
        for layer in avg_model.module:
            if isinstance(layer, nn.Linear):
                dense.append(
                    [
                        [round(v, 6) for v in row]
                        for row in th.cat(
                            (layer.bias[:, None], layer.weight), 1
                        ).tolist()
                    ]
                )
        out.write_text(json.dumps(dense, separators=(",", ":")) + "\n")

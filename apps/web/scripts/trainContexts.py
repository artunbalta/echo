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
population = int(sys.argv[1]) if __name__ == "__main__" and len(sys.argv) > 1 else 0
th.manual_seed([648917, 357193, 662813][population])
rng = Random(49288 + population)
B = 1536
u = lambda: th.rand(B, 1)
g = lambda: th.randn(B, 1)


def features(x, costs, topics, target, horizon):
    """All replies here are from the observed prefix, encoded +1 or -1."""
    B, n = x.shape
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
    # Centre temporal evidence on each context. Repeated topics can
    # otherwise look like a strong personal preference for every subject.
    typed = costs[:, :n]
    ix = th.arange(n).view(1, n)
    first = ix < 6
    known = topics[:, :n] == topics[:, :1]
    hits = typed == cur[:, None]

    def signed(mask):
        return (x * mask).sum(1) / (1 + mask.sum(1))

    residual = x - ntask.gather(1, topics[:, :n]) / (
        1
        + th.zeros_like(ntask)
        .scatter_add_(1, topics[:, :n], th.ones_like(x))
        .gather(1, topics[:, :n])
    )

    def centered(keys, k):
        cnt = th.zeros(B, k).scatter_add_(1, keys, th.ones_like(x))
        sums = th.zeros(B, k).scatter_add_(1, keys, x)
        return (sums.square() - cnt).sum(1) / (1 + (cnt * (cnt - 1)).sum(1))

    alignment = (x * th.tensor([1.0, -0.75, -0.25])[typed]).mean(1)
    return th.stack(
        [
            th.full_like(mean, n / 18),
            th.full_like(mean, (horizon - 1) / 17),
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
            signed(first),
            signed(~first),
            signed(known),
            known.float().mean(1),
            signed(hits & (ix >= n - 6)),
            signed(hits & (ix < n - 6)),
            signed(same & (ix >= n - 6)),
            signed(same & hits),
            (residual * hits).sum(1) / (1 + hits.sum(1)),
            centered(typed, 3),
            centered(topics[:, :n], 11),
            alignment,
            (x[:, 1:] * x[:, :-1]).amin(1),
            (x[:, 1:] * x[:, :-1]).amax(1),
            (x[:, 1:] * x[:, :-1] < 0).sum(1).clamp(max=4) / 4,
            x[:, 0],
            x[:, 1::2].mean(1),
            (x[:, -2:]).mean(1),
            (x[:, : max(1, n - 3)]).mean(1),
            (x[:, -min(n, 9) :]).mean(1),
            (x[:, -min(n, 12) :]).mean(1),
            (x[:, -3:].mean(1) - mean).abs(),
            ((x[:, 1:] - x[:, :-1]).abs().cumsum(1) == 0).float().mean(1),
            ((x[:, 1:] - x[:, :-1]).flip(1).abs().cumsum(1) == 0).float().mean(1),
            th.full_like(mean, 1.0 / horizon),
            th.full_like(mean, float(horizon == 1)),
            th.full_like(mean, float(horizon > 6)),
            th.full_like(mean, float((n + horizon) % 2)),
        ],
        1,
    )


def batch(n, h):
    # Randomise both the topic schedule and where each cost is offered.
    length = n + h
    blocks = (length + 5) // 6
    c = (th.rand(B, blocks, 6).argsort(2) % 3).reshape(B, -1)[:, :length]
    t = th.randint(1, 11, (B, length))
    t[:, : rng.choice([0, 3, 6, 6, 6])] = 0
    i = th.arange(length)[None, :]
    # Over longer gaps regime changes are more plausible. In the short
    # term include stable response rates and within-context balancing.
    task = u()
    natural = u() < 0.5
    person = g()
    polarity = person.sign()
    demand = th.randn(B, 3).gather(1, c)
    topic = th.randn(B, 11).gather(1, t)
    tick = (i - 11.5) / 11.5
    # Continuous tastes. Draw the scale of each factor independently.
    style = th.tensor([0.51, -0.38, -0.13])[c]
    raw = (
        (0.85 + 0.30 * u()) * person
        + (1 + 0.65 * g()) * style
        + (0.6 + 0.30 * u()) * demand
        + (0.45 + 0.40 * u()) * topic
        + (0.4 + 0.3 * u()) * g() * tick
    )
    trend = (0.38 + 0.28 * u()) * g()
    history = th.ones_like(raw)
    history[:, 0] = 0
    inertia = trend * history

    # Discrete alternatives. Some histories are ambiguous until the
    # next encounter. Draw the change time, severity and duration.
    def p(v):
        return th.logit(v.clamp(0.001, 0.999))

    other = th.zeros_like(raw)
    dependence = th.zeros_like(raw)

    def choose(threshold, val, link=0.0):
        nonlocal other, dependence
        mask = task < threshold
        other = th.where(mask, val, other)
        dependence = th.where(mask, link, dependence)

    # Stationary jitter, rare choices, repeated activity, recurring topics.
    choose(1.0, 0.10 * person + 0.18 * demand + 0.22 * topic)
    choose(0.89, 0.55 * person + 0.57 * demand + 0.37 * topic, 0.52 * history)
    choose(0.845, person * 1.52, (i % 2) * (1.4 + 2.0 * u()))
    choose(0.81, 0.3 * person, (1.35 + 1.95 * u()) * history)
    choose(0.76, 0.18 * person, -(1.6 + 7.8 * u()) * history)
    noisy = (th.rand(B, length) < 0.08).float()
    choose(0.71, (1.0 + 1.6 * u()) * polarity * (-1.0) ** noisy.cumsum(1))
    choose(0.67, (1.2 + 1.35 * u()) * topic + 0.08 * person)
    choose(0.615, p(th.where(t == th.randint(1, 11, (B, 1)), 0.5 + 0.49 * u(), u())))
    choose(0.585, 0.42 * demand)
    choose(0.54, p(th.sigmoid(1.7 * demand)))
    choose(
        0.485,
        polarity
        * (1.85 + 1.1 * u())
        * th.where(c == th.randint(0, 3, (B, 1)), 1.0, -1.0),
    )
    choose(0.45, (3.9 + u()) * style + 0.28 * person + 0.14 * demand)
    # Vary the timing of reversals across both continuous and episodic runs.
    onset = th.where(
        u() < 0.5, 6 * th.randint(1, 5, (B, 1)), 4 + th.randint(0, 20, (B, 1))
    )
    flip = i >= onset
    choose(0.404, (1.6 + 1.1 * u()) * polarity * (1 - 2 * flip.float()))
    choose(0.315, (1.35 + u()) * (1 - flip.float() * (1.0 + 0.7 * u())))
    choose(0.275, p(u()) * (~flip))
    choose(0.245, p(0.5 + polarity * (0.27 + 0.18 * u()) * tick))
    choose(0.153, p(u()))
    choose(0.109, polarity * (1.2 + 0.95 * u()))
    choose(0.05, polarity * 10.0)
    stable = u()
    balanced = (i // 6) * 3 + c
    # Independent coin per cost and block, anticorrelated second answer.
    tri = th.tril(balanced[:, :, None] == balanced[:, None, :], diagonal=-1)
    sign = th.randn(B, 3 * blocks).sign().gather(1, balanced)
    alternating = (1 - 2 * tri.any(2).float()) * sign * (2 + 6 * u())
    stationary = th.where(stable < 0.18, polarity * 9.0, polarity * (1.0 + 1.14 * u()))
    stationary = th.where(stable > 0.40, p(u()), stationary)
    stationary = th.where(stable > 0.59, p(th.sigmoid(1.65 * demand)), stationary)
    stationary = th.where(stable > 0.68, (1.25 + u()) * topic, stationary)
    stationary = th.where(
        stable > 0.75, 0.29 * person + 0.46 * demand + 0.2 * topic, stationary
    )
    stationary = th.where(stable > 0.91, alternating, stationary)
    # Future transitions happen between encounters or at episode boundaries.
    slow = u() < (0.20 if h > 6 else [0.64, 0.49, 0.56][population])
    other = th.where(slow, stationary, other)
    dependence = th.where(slow, 0.0, dependence)
    raw = th.where(natural, raw, other)
    inertia = th.where(natural, inertia, dependence)
    hi, lo = th.sigmoid(raw + inertia), th.sigmoid(raw - inertia)
    y = th.rand(B, n)
    a = th.full((B,), 0.5)
    labels = []
    for j in range(length):
        a = lo[:, j] + a * (hi[:, j] - lo[:, j])
        if j < n:
            a = (a > y[:, j]).float()
            labels.append(a * 2 - 1)
    return features(th.stack(labels, 1), c, t, length - 1, h), a, natural[:, 0]


def dense(model):
    result = []
    for layer in model:
        if isinstance(layer, nn.Linear):
            result.append(
                [
                    [round(v, 6) for v in row]
                    for row in th.cat((layer.bias[:, None], layer.weight), 1).tolist()
                ]
            )
    return result


if __name__ == "__main__":
    model = nn.Sequential(
        nn.Linear(66, 64),
        nn.SiLU(),
        nn.Linear(64, 48),
        nn.SiLU(),
        nn.Linear(48, 32),
        nn.SiLU(),
        nn.Linear(32, 3),
    )
    opt = th.optim.AdamW(model.parameters(), lr=0.004)
    avg_model = th.optim.swa_utils.AveragedModel(
        model, avg_fn=th.optim.swa_utils.get_ema_avg_fn(0.012)
    )
    total = int(sys.argv[2]) if len(sys.argv) > 2 else 20000
    out = Path(
        sys.argv[3] if len(sys.argv) > 3 else "context-" + str(population) + ".json"
    )
    for step in range(1, total + 1):
        n = rng.choice([6, 12, 18, 18, 18, rng.randint(3, 24), rng.randint(3, 24)])
        h = (
            rng.randint(1, 6) + max(0, 18 - n)
            if rng.random() < 0.68
            else rng.choice([1, 1, 1, 2, 3, 4, 5, 6])
        )
        inputs, target, natural = batch(n, h)
        pred = model(inputs)
        forecast = th.where(natural, pred[:, 0], pred[:, 1])
        err = binary_cross_entropy_with_logits(forecast, target)
        err = err + 0.25 * binary_cross_entropy_with_logits(pred[:, 2], natural.float())
        opt.zero_grad()
        err.backward()
        opt.step()
        avg_model.update_parameters(model)
        if step in [int(0.7 * total), int(0.91 * total)]:
            opt.param_groups[0]["lr"] *= 0.35
        if step % 1000 == 0 or step == total:
            print(step, float(err.detach()), flush=True)
            out.write_text(
                json.dumps(dense(avg_model.module), separators=(",", ":")) + "\n"
            )

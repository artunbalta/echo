"""Fit a shared combiner on synthetic environments with fresh, randomized schedules.
Does not consume a benchmark result or a real session. Run from apps/web.
"""

import json
import sys
import random
from pathlib import Path
from trainContexts import features, dense, th, nn


def forward(x, weights):
    y = x
    for layer in weights[:-1]:
        y = nn.functional.silu(nn.functional.linear(y, layer[:, 1:], layer[:, 0]))
    last = weights[-1]
    return nn.functional.linear(y, last[:, 1:], last[:, 0])


def experts(f, networks):
    smooth, episodic, propensity = (
        th.stack([forward(f, w).sigmoid().clamp(0.001, 0.999) for w in networks])
        .mean(0)
        .T
    )
    # Convex alternatives are functions of previous decisions only. Do not
    # use which environment generated the player or the handset layout.
    avg, local, topic = f[:, 3], f[:, 16], f[:, 26]
    n = f[:, 0] * 18
    nc = f[:, 18] * 6
    options = th.stack(
        [
            2 * smooth - 1,
            2 * episodic - 1,
            avg * n / (n + 1),
            local * (nc + 1) / (nc + 1.65),
            topic * 0.8,
            th.zeros_like(n),
            f[:, 8] * 0.76,
            f[:, 30] * 0.91,
            f[:, 6] * 0.7 ** (f[:, 1] * 17 + 1),
        ],
        1,
    )
    context = th.cat(
        [
            f,
            th.stack(
                [propensity, smooth - 0.5, episodic - 0.5, (smooth - episodic).abs()], 1
            ),
        ],
        1,
    )
    return context, (options + 1) * 0.5


def draw(n, h, size, encode=features):
    # All simulated labels below are conditional probabilities. Integrate out
    # future dependencies without using a sampled future reply in the input.
    length = n + h
    device = lambda: th.rand(size, 1)
    normal = lambda: th.randn(size, 1)
    uniform = device()
    offset = normal()
    direction = normal().sign()
    i = th.arange(length)[None, :]
    c = (th.rand(size, (length + 5) // 6, 6).argsort(2) % 3).reshape(size, -1)[
        :, :length
    ]
    t = th.randint(1, 11, (size, length))
    t[:, :6] = th.where(device() < 0.85, 0, t[:, :6])
    k = th.randn(size, 3).gather(1, c)
    z = th.randn(size, 11).gather(1, t)
    depth = th.tensor([0.5, -0.37, -0.13])[c]
    clock = (i - 11.5) / 11.5
    # A broad population with multiple simultaneous dependencies.
    raw = (
        offset
        + (0.57 + 0.37 * device()) * k
        + (0.46 + 0.4 * device()) * z
        + (1 + 0.7 * normal()) * depth
        + 0.55 * normal() * clock
    )
    lag = 0.52 * normal() * (i > 0)
    low, high = (raw - lag).sigmoid(), (raw + lag).sigmoid()

    def mode(maximum, probability, link=0.0):
        nonlocal low, high
        low = th.where(uniform < maximum, probability - link, low)
        high = th.where(uniform < maximum, probability + link, high)

    base = device()
    # Tastes carried over to the next episode.
    mode(0.42, 0.5 + direction * 0.498)
    mode(0.40, 0.5 + direction * (0.28 + 0.145 * device()))
    mode(0.34, base)
    mode(0.282, (1.68 * k).sigmoid())
    mode(
        0.249,
        0.5
        + (0.4 + 0.07 * (device() - 0.5))
        * direction
        * th.where(c == th.randint(0, 3, (size, 1)), 1.0, -1.0),
    )
    mode(0.231, (4 * depth + 0.3 * k + 0.4 * offset).sigmoid())
    mode(0.22, 0.5 + 0.12 * k.tanh() + 0.09 * offset.tanh() + 0.11 * z.tanh())
    mode(0.175, (1.8 * z).sigmoid())
    # Mostly stable choices with a few sensitive subjects.
    mode(
        0.143,
        th.where(t == th.randint(1, 11, (size, 1)), 0.5 + 0.465 * direction, base),
    )
    mode(0.133, 0.5 + 0.035 * offset)
    mode(0.11, 0.5, (i > 0) * (0.34 + 0.12 * device()))
    mode(0.098, 0.5, -(i > 0).float() * (0.35 + 0.15 * device()))
    # Fatigue, gradual shifts and abrupt changes of mind.
    mode(0.088, 0.5 + direction * (0.26 + 0.19 * device()) * clock)
    transition = th.where(
        device() < 0.4, 6 * th.randint(1, 5, (size, 1)), th.randint(6, 24, (size, 1))
    )
    mode(
        0.065,
        0.5
        + direction * (0.31 + 0.15 * device()) * (1 - 2 * (i >= transition).float()),
    )
    mode(
        0.04, th.where(i >= transition, 0.25 + 0.27 * device(), 0.74 + 0.17 * device())
    )
    mode(0.024, th.where(i >= transition, 0.5, base))
    # Uneven persistence and coupled choices.
    mode(0.013, th.where(i % 2 == 0, base, 0.5), 0.38 * (i % 2))
    low = low.clamp(0.001, 0.999)
    high = high.clamp(0.001, 0.999)
    prob = th.full((size,), 0.5)
    picks = []
    for j in range(length):
        prob = low[:, j] + prob * (high[:, j] - low[:, j])
        if j < n:
            prob = (prob > th.rand_like(prob)).float()
            picks.append(prob * 2 - 1)
    return encode(th.stack(picks, 1), c, t, length - 1, h), prob


if __name__ == "__main__":
    th.manual_seed(290187)
    rng = random.Random(78116)
    networks = [
        [th.tensor(layer) for layer in w]
        for w in json.loads(Path("src/lib/knowable/contextWeights.json").read_text())
    ]
    gate = nn.Sequential(
        nn.Linear(70, 32), nn.SiLU(), nn.Linear(32, 20), nn.SiLU(), nn.Linear(20, 9)
    )
    # Start near the two neural heads before learning conditional shrinkage.
    with th.no_grad():
        gate[-1].bias[:2] += 1.75
    opt = th.optim.AdamW(gate.parameters(), lr=0.004)
    avg = th.optim.swa_utils.AveragedModel(
        gate, avg_fn=th.optim.swa_utils.get_ema_avg_fn(0.013)
    )
    steps = int(sys.argv[1])
    dest = Path(sys.argv[2])
    for step in range(1, steps + 1):
        n = rng.choice([18, 18, 18, 12, 6, rng.randint(4, 24)])
        h = rng.randrange(1, 7) + max(0, 18 - n) if rng.random() < 0.74 else 1
        stats, label = draw(n, h, 2048)
        inputs, options = experts(stats, networks)
        p = (gate(inputs).softmax(1) * options).sum(1)
        loss = (p - label).square()
        opt.zero_grad()
        loss.mean().backward()
        opt.step()
        avg.update_parameters(gate)
        if step in [int(steps * 0.70), int(steps * 0.9)]:
            opt.param_groups[0]["lr"] *= 0.35
        if step % 500 == 0 or step == steps:
            print(step, loss.detach().mean().item(), flush=True)
            dest.write_text(json.dumps(dense(avg.module), separators=(",", ":")) + "\n")

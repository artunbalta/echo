"""Synthetic pretraining for optional transfer of four earlier ferry choices."""

import json
import sys
import torch as T
from torch import nn

T.set_num_threads(1)
T.manual_seed(42559833)


def sample(n):
    # Share some latent tastes across scenes. In a quarter of the episodes
    # the second scene has little or nothing in common with the first one.
    z = T.randn(n, 7)
    r = T.where(T.rand(n, 1) < 0.75, 0.92, 0.18)
    older = r * z + (1 - r * r).sqrt() * T.randn_like(z)
    k = T.randint(3, (n,))
    cost = T.randint(3, (n, 12))
    topic = T.randint(6, (n, 12))
    topic[:, :6] = 0
    days = T.randint(12, (n, 1))
    idx = T.arange(12)[None, :]
    off = T.tensor([0.52, -0.39, -0.13])

    def logits(v, c):
        return (
            v[:, :1] + (0.85 + 0.8 * v[:, 1:2]) * off[c] + 0.8 * v[:, 2:5].gather(1, c)
        )

    past = T.tensor([0, 1, 2, 1]).expand(n, 4)
    ferry = 2 * T.bernoulli(T.sigmoid(logits(older, past) + 0.55 * T.randn(n, 4))) - 1
    c = T.where(idx == days, k[:, None], cost)
    value = (
        logits(z, c)
        + 0.65 * T.randn(n, 6).gather(1, topic)
        + 0.55 * z[:, 5:6] * (idx - 11.5) / 11.5
    )
    # Persistence can be positive or negative. Heterogeneous episodes
    # include gradual change, abrupt reversals and strong specialists.
    value += T.where(
        T.rand(n, 1) < 0.18,
        T.randn(n, 1) * 1.7 * T.sign(idx - T.randint(3, 11, (n, 1))),
        0,
    )
    value += T.where(T.rand(n, 1) < 0.14, T.randn(n, 3).gather(1, c) * 1.55, 0)
    lag = 0.65 * z[:, 6]
    # Draw the history once. No entries after the cutoff are used.
    prev = T.zeros(n)
    seq = []
    target = T.zeros(n)
    for i in range(12):
        p = (value[:, i] + lag * prev).sigmoid()
        target = T.where(days[:, 0] == i, p, target)
        prev = 2 * T.bernoulli(p) - 1
        seq.append(prev)
    mask = idx < days
    x = T.stack(seq, 1) * mask
    same = (c == k[:, None]) & mask
    subject = (topic == topic.gather(1, days)) & mask
    b = days[:, 0]

    def mean(mask):
        return (x * mask).sum(1) / (1 + mask.sum(1))

    features = [
        b / 12,
        k == 0,
        k == 1,
        x.sum(1) / (b + 1),
        mean(same),
        same.sum(1) / 6,
        mean(subject),
        subject.sum(1) / 6,
        mean(mask & (idx >= days - 3)),
        (x * (idx == days - 1)).sum(1),
        (x[:, 1:] * x[:, :-1]).sum(1) / (1 + b),
        (x * off[c]).sum(1) / (1 + b),
        ((idx * 2 + 1 - days) * x).sum(1) / (1 + b) ** 2,
        ferry.mean(1),
        (ferry * (past == k[:, None])).sum(1) / (1 + (k == 1).long()),
        ferry[:, 0],
        (ferry[:, 1] + ferry[:, 3]) / 2,
        ferry[:, 2],
    ]
    return T.stack(features, 1), target


if __name__ == "__main__":
    net = nn.Sequential(
        nn.Linear(18, 32), nn.SiLU(), nn.Linear(32, 20), nn.SiLU(), nn.Linear(20, 1)
    )
    opt = T.optim.AdamW(net.parameters(), lr=0.006)
    sch = T.optim.lr_scheduler.CosineAnnealingLR(opt, 4000, eta_min=0.00015)
    for i in range(4000):
        x, y = sample(768)
        loss = (net(x)[:, 0].sigmoid() - y).square().mean()
        opt.zero_grad()
        loss.backward()
        opt.step()
        sch.step()
        if i % 1000 == 0:
            print(i, float(loss.detach()), flush=True)
    layers = [
        T.cat([a.bias[:, None], a.weight], 1).detach().tolist()
        for a in net
        if isinstance(a, nn.Linear)
    ]
    with open(sys.argv[1], "w") as f:
        json.dump(layers, f, separators=(",", ":"))

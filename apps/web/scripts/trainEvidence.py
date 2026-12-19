"""Fit the shared evidence model on fresh synthetic choices only, with no item IDs."""

import json
import random
import sys
from pathlib import Path
import torch as T
from torch import nn
from torch.nn import functional as F

T.set_num_threads(1)
K = 5


def encode(x, c, t, h):
    # The last element of c and t describes the query. No intervening outcomes.
    b, n = x.shape
    time = T.arange(n)
    ck, tk = c[:, -1:], t[:, -1:]
    c, t = c[:, :n], t[:, :n]
    ones = T.ones_like(x)
    mu = x.mean(1)
    last = x[:, -1]
    seq = x[:, 1:] * x[:, :-1]

    def avg(y):
        return y.sum(1) / max(1, y.shape[1])

    def agg(a, width):
        cnt = x.new_zeros(b, width).scatter_add_(1, a, ones)
        total = x.new_zeros(b, width).scatter_add_(1, a, x)
        return (
            cnt,
            total,
            (total.square() - cnt).sum(1) / (1 + (cnt * (cnt - 1)).sum(1)),
        )

    def where(mask, y=x):
        return (y * mask).sum(1) / (1 + mask.sum(-1))

    nc, sc, ac = agg(c, 3)
    nt, st, at = agg(t, 12)
    nr, sr, ar = agg(3 * (time // 6) + c, 12)
    rate = sc / (nc + 1)
    rc = rate.gather(1, c)
    rt = (st / (nt + 1)).gather(1, t)
    cc, tt = c == ck, t == tk
    pc, pt = cc.sum(1), tt.sum(1)
    fc, ft = where(cc), where(tt)
    # Discount the query topic when estimating a person's general tendency.
    other = where(~tt)
    qc = ck[:, 0]
    a = x[:, : max(1, n // 2)].mean(1)
    r = x[:, -min(6, n) :].mean(1)
    contrast = (x * T.tensor([1.0, -0.75, -0.25])[c]).mean(1)
    pair = (sr.square() - nr).sum(1)
    past_blocks = 3 * ((n - 1) // 6)
    partial = sr[:, past_blocks : past_blocks + 3].gather(1, ck)[:, 0]
    completed = (nr * (nr - 1)).sum(1)
    features = [
        mu * 0 + n / 18,
        mu * 0 + (h - 1) / 17,
        mu * 0 + 1 / h,
        mu * 0 + ((n + h) % 2),
        mu * 0 + (h == 1),
        mu,
        mu.abs(),
        mu.abs() == 1,
        last,
        x[:, 0],
        x[:, -2:].mean(1),
        x[:, -3:].mean(1),
        r,
        a,
        (x * (time * 2 + 1 - n)).mean(1) / n,
        (r - mu).abs(),
        (last if h % 2 else -last),
        avg(seq),
        avg(seq[:, ::2]),
        avg(seq[:, 1::2]),
        avg(seq[:, -5:]),
        avg(x[:, 2:] * x[:, :-2]),
        avg(seq) == -1,
        (seq < 0).sum(1).clamp(max=4) / 4,
        ac,
        at,
        ar,
        rate.max(1).values - rate.min(1).values,
        sc.abs().sum(1) / n,
        st.abs().sum(1) / n,
        qc == 0,
        qc == 1,
        contrast,
        *rate.unbind(1),
        pc / 6,
        fc,
        fc - mu,
        where(cc, x - rt),
        where(cc & (time >= n - 6)),
        pt.clamp(max=6) / 6,
        ft,
        ft - mu,
        where(tt, x - rc),
        other,
        ft - other,
        where(cc & tt),
        where(tt & (time >= n - 6)),
        where(~tt & cc),
        where(t == t[:, :1]),
        (t == t[:, :1]).float().mean(1),
        where(time >= 6),
        where(time < 6),
        where(time % 2 == 0),
        partial / 2,
        completed / 18,
        (pair == -completed) & (completed > 0),
        (st.abs() == nt).logical_and(nt > 1).sum(1) / 5,
        (pt > 0) & (ft.abs() > 0.49),
        where(~tt, x - rc),
        ((nt > 1) * (st.abs() - nt)).sum(1) / n,
        (st.abs() * (nt > 1)).sum(1) / n,
        (x * rc * rt).mean(1),
        where(tt & (time >= 6)),
    ]
    return T.stack(features, 1).float()


def draw(n, h, b, calibrate=False):
    # Randomised balanced costs, repeated and novel subjects, and episodes of
    # varying length. No benchmark seeds, hidden test replies or player labels.
    length = n + h

    def u():
        return T.rand(b, 1)

    def g():
        return T.randn(b, 1)

    i = T.arange(length)[None, :]
    m = (length + 5) // 6
    c = T.rand(b, m, 6).argsort(2) % 3
    c = T.where(
        u().unsqueeze(-1) < 0.5,
        T.cat([c[:, :, :3].argsort(2), c[:, :, 3:].argsort(2)], 2),
        c,
    )
    c = c.reshape(b, -1)[:, :length]
    t = T.randint(1, 11, (b, length))
    t[:, 1::2] = T.where(
        T.rand(b, length // 2) < 0.23, t[:, ::2][:, : length // 2], t[:, 1::2]
    )
    t[:, :6] = T.where(u() < 0.88, 0, t[:, :6])
    sc = T.randn(b, 3).gather(1, c)
    st = T.randn(b, 12).gather(1, t)
    depth = T.tensor([0.53, -0.39, -0.14])[c]
    phase = (i - 11.5) / 11.5
    # A logistic random-effects model with heterogeneous slopes, inertia and drift.
    raw = (
        (0.8 + 0.4 * u()) * g()
        + (0.5 + 0.5 * u()) * sc
        + (0.45 + 0.4 * u()) * st
        + (1 + 0.66 * g()) * depth
        + 0.55 * g() * phase
    )
    lag = (0.3 + 0.4 * u()) * g() * (i > 0)
    lo, hi = (raw - lag).sigmoid(), (raw + lag).sigmoid()
    group = T.zeros_like(lo[:, :1], dtype=T.long)
    z = u()

    def add(cut, k, p, offset=0.0):
        nonlocal lo, hi, group
        lo = T.where(z < cut, p - offset, lo)
        hi = T.where(z < cut, p + offset, hi)
        group = T.where(z < cut, k, group)

    bias = u()
    sign = g().sign()
    strength = 0.28 + 0.21 * u()
    # Stationary tastes and topic-specific exceptions, including exceptions
    # to both rejection and acceptance. The topic identity is random.
    add(0.72, 1, bias)
    add(0.67, 1, 0.5 + sign * (0.25 + 0.23 * u()))
    add(0.62, 1, 0.5 + sign * 0.499)
    exception = T.where(
        u() < 0.6,
        t[:, 6:7] if length > 6 else T.randint(1, 11, (b, 1)),
        T.randint(1, 11, (b, 1)),
    )
    add(
        0.574,
        1,
        T.where(
            t == exception,
            0.5 + T.where(u() < 0.7, 1.0, -1.0) * (0.32 + 0.178 * u()),
            bias,
        ),
    )
    # Weak evidence, competing costs and subjects.
    add(0.51, 2, ((0.3 + 1.5 * u()) * sc).sigmoid())
    add(0.45, 2, (1.7 * st).sigmoid())
    add(0.397, 2, (0.43 * g() + 0.68 * sc + 0.62 * st).sigmoid())
    add(0.34, 2, 0.5 + 0.04 * g().tanh())
    add(0.30, 2, (depth * (2 + 2 * u()) + 0.45 * sc).sigmoid())
    add(0.27, 2, 0.5 + sign * strength * (2 * (c == 0).float() - 1))
    # Changes of preference. Boundaries are sampled independently of labels.
    add(0.24, 3, 0.5 + sign * strength * T.where(i < (9 + 12 * u()), 1.0, -1.0))
    add(0.20, 3, 0.5 + sign * (0.25 + 0.24 * u()) * phase)
    add(0.157, 3, T.where(i < 12 + 9 * u(), 0.7 + 0.25 * u(), 0.18 + 0.36 * u()))
    add(
        0.132,
        3,
        0.5
        + strength
        * (1 - 2 * ((T.rand(b, length) < 0.09).cumsum(1) % 2).float())
        * sign,
    )
    # Serial dependence, alternating runs and within-block diversification.
    add(0.11, 4, 0.5 + 0 * bias, strength * (i > 0))
    add(0.085, 4, 0.5 + sign * (0.43 + 0.069 * u()) * (1 - 2 * (i % 2)))
    add(0.062, 4, T.where(i % 2 == 1, 0.5, bias), strength * (i % 2))
    count = T.zeros(b, 3)
    signs = []
    for j in range(length):
        if j % 6 == 0:
            count.zero_()
        key = c[:, j : j + 1]
        signs.append(1 - 2 * count.gather(1, key))
        count.scatter_(1, key, 1.0)
    polarity = T.randn(b, m, 3).sign().reshape(b, -1).gather(1, c + 3 * (i // 6))
    add(
        0.046,
        4,
        0.5
        + polarity * T.cat(signs, 1) * T.where(u() < 0.58, 0.498, 0.15 + 0.21 * u()),
    )
    if calibrate:
        # A second population with more subtle sources. The first group
        # remains the random-effects process. The other groups overlap.
        group.zero_()
        lo, hi = (raw - lag).sigmoid(), (raw + lag).sigmoid()
        add(
            0.62,
            1,
            T.where(
                t == exception,
                0.5 + T.where(u() < 0.82, 1.0, -1.0) * (0.35 + 0.148 * u()),
                bias,
            ),
        )
        add(0.53, 2, ((1.3 + 0.9 * u()) * st).sigmoid())
        add(0.41, 3, (0.3 * g() + (0.4 + 0.4 * u()) * sc + 0.45 * st).sigmoid())
        add(0.3, 3, ((0.4 + 0.6 * u()) * sc).sigmoid())
        add(0.23, 4, 0.5 + polarity * T.cat(signs, 1) * (0.12 + 0.26 * u()))
        add(0.1, 4, 0.5 + 0.06 * g().tanh())
    draws = T.rand(b, n)
    p = (lo[:, 0] + hi[:, 0]) * 0.5
    picks = []
    for j in range(length - 1):
        if j < n:
            p = (draws[:, j] < p).float()
            picks.append(p)
        p = lo[:, j + 1] + p * (hi[:, j + 1] - lo[:, j + 1])
    features = encode(2 * T.stack(picks, 1) - 1, c, t, h)
    return features, p, group[:, 0]


def model(size):
    return nn.Sequential(
        nn.Linear(size, 64),
        nn.SiLU(),
        nn.Linear(64, 40),
        nn.SiLU(),
        nn.Linear(40, K * 2),
    )


def save(net, path):
    dense = []
    for layer in net:
        if isinstance(layer, nn.Linear):
            dense.append(
                T.cat([layer.bias[:, None], layer.weight], 1)
                .detach()
                .double()
                .mul(1e6)
                .round()
                .div(1e6)
                .tolist()
            )
    Path(path).write_text(json.dumps(dense, separators=(",", ":")) + "\n")


def train(seed, steps, out):
    rng = random.Random(171903 + seed)
    T.manual_seed(73778 + seed)
    net = model(draw(5, 1, 3)[0].shape[1])
    calibrate = seed >= 3
    opt = T.optim.AdamW(net.parameters(), lr=0.004)
    ema = T.optim.swa_utils.AveragedModel(
        net, avg_fn=T.optim.swa_utils.get_ema_avg_fn(0.007)
    )
    for step in range(1, steps + 1):
        if rng.random() < 0.48:
            n = rng.randint(1, 18)
            h = 1
        else:
            n = rng.choice([6, 12, 18]) if rng.random() < 0.78 else rng.randint(3, 18)
            h = rng.randint(19 - n, 24 - n)
        if calibrate:
            n = rng.choices([rng.randint(1, 18), 6, 12, 18], [0.25, 0.1, 0.15, 0.5])[0]
            h = (
                rng.randint(1, 6)
                if n == 18
                else (1 if rng.random() < 0.45 else rng.randint(19 - n, 24 - n))
            )
        f, p, group = draw(n, h, 2048, calibrate)
        a, b = net(f).chunk(2, 1)
        # Predict both the response given each source and the posterior
        # weight of each source. At inference the source is always latent.
        q = (a.sigmoid() * b.softmax(1)).sum(1)
        cond = F.binary_cross_entropy_with_logits(a.gather(1, group[:, None])[:, 0], p)
        loss = cond + 0.35 * F.cross_entropy(b, group) + 2 * (q - p).square().mean()
        opt.zero_grad()
        loss.backward()
        opt.step()
        ema.update_parameters(net)
        if step in (int(0.72 * steps), int(0.91 * steps)):
            opt.param_groups[0]["lr"] *= 0.35
        if step % 1000 == 0 or step == steps:
            save(ema.module, out)
            print(step, loss.item(), flush=True)


if __name__ == "__main__":
    train(int(sys.argv[1]), int(sys.argv[2]), sys.argv[3])

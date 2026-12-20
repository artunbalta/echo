"""Next-choice model for short histories, with no item or position identifiers."""

from fitGate import draw, dense, th, nn
from pathlib import Path
import json, sys, random


def opening(x, c, t, target, h):
    assert h == 1 and 1 <= target <= 5

    def slots(z):
        return nn.functional.pad(z.float(), (0, 5 - target))

    cost = c[:, :target]
    share = cost == c[:, target:]
    match = t[:, :target] == t[:, target:]
    return th.cat(
        [
            slots(x),
            slots(share),
            slots(match),
            slots(share * x),
            slots(match * x),
            slots((cost == 0).float() - (cost == 1).float()),
            (c[:, target:] == 0).float(),
            (c[:, target:] == 1).float(),
            x.mean(1, keepdim=True),
            x[:, -1:],
        ],
        1,
    )


def sample(n, size):
    # Some people diversify on a second encounter with the same cost.
    # Alternate within pairs without showing the network any button layout.
    x, y = draw(n, 1, size, opening)
    c = (th.rand(size, 6).argsort(1) % 3)[:, : n + 1]
    t = th.zeros_like(c)
    repeat = th.tril(c[:, :, None] == c[:, None, :], diagonal=-1).any(2)
    preference = th.randn(size, 3).sign().gather(1, c)
    rate = 0.5 + (0.25 + 0.25 * th.rand(size, 1)) * preference * (
        1 - 2 * repeat.float()
    )
    picks = 2 * (th.rand(size, n) < rate[:, :n]).float() - 1
    alt = opening(picks, c, t, n, 1)
    take = th.rand(size) < 0.076
    x[take] = alt[take]
    y[take] = rate[take, n]
    return x, y


if __name__ == "__main__":
    rng = random.Random(567603)
    th.manual_seed(198861)
    th.set_num_threads(1)
    head = nn.Sequential(
        nn.Linear(34, 32), nn.SiLU(), nn.Linear(32, 20), nn.SiLU(), nn.Linear(20, 1)
    )
    opt = th.optim.AdamW(head.parameters(), lr=0.006)
    avg = th.optim.swa_utils.AveragedModel(
        head, avg_fn=th.optim.swa_utils.get_ema_avg_fn(0.01)
    )
    for j in range(1, 6501):
        x, p = sample(rng.randint(1, 5), 2048)
        loss = nn.functional.binary_cross_entropy_with_logits(head(x)[:, 0], p)
        opt.zero_grad()
        loss.backward()
        opt.step()
        avg.update_parameters(head)
        if j in [4000, 5600]:
            opt.param_groups[0]["lr"] *= 0.35
        if j % 500 == 0:
            print(j, loss.detach().item(), flush=True)
            Path(sys.argv[1]).write_text(
                json.dumps(dense(avg.module), separators=(",", ":")) + "\n"
            )

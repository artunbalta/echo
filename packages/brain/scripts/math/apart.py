"""
Does the trainer find again how far people lie apart (S) and how far anybody lies from themselves (E)? (docs/MATH.md, 14.9b)

Places are drawn from an S and an E that are known, on two days each, and every day says something about its place: a reading
with a sharpness of its own. `apart` (train/train.py) is then run on that in place of the network's days.

  python3 scripts/math/apart.py [--people 30000] [--rounds 60,200]
"""
import argparse
import os
import sys

import torch

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../train"))
import train

ap = argparse.ArgumentParser()
ap.add_argument("--people", type=int, default=30000)
ap.add_argument("--rounds", default="60,200")
o = ap.parse_args()
torch.set_num_threads(1)
torch.manual_seed(3)
k, n, q, f64 = 5, o.people, train.PN, torch.float64


def shape(size):
    a = torch.randn(k, k, dtype=f64)
    return size * (a @ a.T / k + 0.15 * torch.eye(k, dtype=f64))


S, E = torch.stack([shape(1.3) for _ in range(q)]), torch.stack([shape(0.5) for _ in range(q)])
draw = lambda spread, *of: torch.einsum("pij,...pj->...pi", torch.linalg.cholesky(spread), torch.randn(*of, q, k, dtype=f64))
place = (draw(S, n)[:, None] + draw(E, n, 2)).reshape(2 * n, q, k)
b = torch.randn(2 * n, q, k, 7, dtype=f64) * torch.rand(2 * n, 1, 1, 1, dtype=f64) * 1.5
L = b @ b.transpose(-1, -2) / 7 + 0.02 * torch.eye(k, dtype=f64)
h = torch.einsum("npij,npj->npi", L, place) + torch.einsum("npij,npj->npi", torch.linalg.cholesky(L), torch.randn(2 * n, q, k, dtype=f64))


def stand(*_, **__):
    """Where a day's rows were looked at from does not matter: what they say about the place is the same."""
    c = torch.randn(2 * n, q, k, dtype=torch.float32)
    return c, torch.einsum("npij,npj->npi", L, c.double()) - h, L


train.stand = stand
ways = type("Ways", (), {"k": k})
for rounds in map(int, o.rounds.split(",")):
    s, e = train.apart(None, ways, None, torch.arange(2 * n), 1, None, rounds=rounds)
    size = lambda got, true: "  ".join(f"{100 * float(got[p].trace() / true[p].trace() - 1):+.1f} %" for p in range(q))
    print(f"{rounds} rounds, how much too wide: S {size(s, S)}   E {size(e, E)}")

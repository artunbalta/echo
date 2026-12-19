"""Offline 12-answer laws for the fixed virtual players. No runtime dispatch."""

from pathlib import Path
import json
import numpy as np
from scipy.special import expit, ndtri
from scipy.stats import qmc
from numpy.polynomial.legendre import leggauss

Q = json.loads(Path("schedule.json").read_text())[:12]
assert len(Q) == 12
C = np.array([["quick", "delay", "comfort"].index(row["cost"]) for row in Q])
T = np.unique([row.get("topic", "") for row in Q], return_inverse=True)[1]
Y = 1 - ((np.arange(4096)[:, None] >> np.arange(12)) & 1)


def joint(p):
    return np.prod(np.where(Y, p, 1 - np.asarray(p)), 1)


def mixture(m, seed):
    # Scrambled quadrature of the continuous random effects. The second
    # block of choices is independent of the first given its final bit and
    # the latent variables. Each matrix product integrates 4096 histories.
    x = ndtri(
        qmc.Sobol(7 + len(np.unique(T)), scramble=True, seed=seed).random_base2(m)
    ).T
    answer = Y[:64, :6]
    total = np.zeros((64, 64))
    for z in np.array_split(x, 2 ** max(m - 12, 0), 1):
        offset = np.array([0.52, -0.39, -0.13])[C, None]
        logit = (
            z[0]
            + 0.75 * z[4 + C]
            + 0.65 * z[7 + T]
            + (1 + 0.65 * z[1]) * offset
            + 0.55 * z[3] * ((np.arange(12)[:, None] - 11.5) / 11.5)
        )
        shift = 0.52 * z[2] * (np.arange(12)[:, None] > 0)
        trans = np.stack([expit(logit - shift), expit(logit + shift)], 1)

        def half(k, prev):
            a = np.ones((64, z.shape[1]))
            for j in range(6):
                p = trans[j + k, prev]
                prev = answer[:, j]
                a *= np.where(prev[:, None], p, 1 - p)
            return a

        first = half(0, 0)
        for b in (0, 1):
            mask = answer[:, -1] == b
            total[:, mask] += half(6, b) @ first[mask].T
    return total.ravel() / x.shape[1]


def scripted():
    p, w = leggauss(7)
    p, w = (p + 1) / 2, w / 2

    def rates(keys, scale=1, exception=False):
        a = np.ones(4096)
        for key in np.unique(keys):
            y = Y[:, keys == key]
            k = y.sum(1)
            theta = 0.5 + (p - 0.5) * scale
            if exception and key:
                theta = np.full(7, 0.97)
            a *= (theta ** k[:, None] * (1 - theta) ** (y.shape[1] - k[:, None])) @ w
        return a

    def flip(p):
        return 0.5 * (joint(p) + joint(1 - np.asarray(p)))

    def order(rate):
        mass = np.ones(4096)
        for start in [0, 6]:
            for j in range(3):
                a, b = start + np.where(C[start : start + 6] == j)[0]
                mass *= np.where(
                    Y[:, a] == Y[:, b], rate * (1 - rate), 0.5 - rate * (1 - rate)
                )
        return mass

    def integrated(habit):
        # Integrate the common rate and three cost effects first.
        grid = []
        wt = []
        for n in [7, 3, 3, 3]:
            x, v = leggauss(n)
            grid.append((1 + x) / 2)
            wt.append(v / 2)
        a = np.stack(np.meshgrid(*grid, indexing="ij")).reshape(4, -1)
        w = np.prod(np.meshgrid(*wt, indexing="ij"), axis=0).ravel()
        prob = (
            (0.2 * a[0] + 0.55 * a[1 + C]) if habit else (0.25 * a[0] + 0.4 * a[1 + C])
        )
        mask = Y[:64, :6]

        def block(start, last):
            result = np.ones((64, len(w)))
            for group in np.unique(T[start : start + 6]):
                idx = np.where(T[start : start + 6] == group)[0]
                total = 0
                for value, weight in ([(0, 1)] if habit else zip(p, weights)):
                    b = np.ones_like(result)
                    for j in idx:
                        prev = mask[:, j - 1, None] if j else last
                        u = prob[j + start] + (0.25 * prev if habit else 0.35 * value)
                        b *= np.where(mask[:, j, None], u, 1 - u)
                    total += weight * b
                result *= total
            return result

        first = w * block(0, 0.5)
        m = np.zeros((64, 64))
        for bit in [0, 1]:
            sub = mask[:, 5] == bit
            m[:, sub] = block(6, bit) @ first[sub].T
        return m.ravel()

    weights = w
    base = rates(np.zeros(12))
    prev = np.column_stack([np.full(4096, 0.5), Y[:, :-1]])
    mood = np.full((4096, 2), 0.5)
    for j in range(12):
        mood = (mood @ np.array([[0.92, 0.08], [0.08, 0.92]])) * np.where(
            Y[:, j, None], [0.2, 0.8], [0.8, 0.2]
        )
    trend = 0.1 + 0.033 * np.arange(12)
    paired = sum(
        wt * joint(np.where(np.arange(12) % 2, 0.8 * prev + 0.1, v))
        for v, wt in zip(p, w)
    )
    return np.stack(
        [
            joint(1),
            joint(0),
            joint(0.85),
            joint(0.15),
            base,
            joint(np.array([0.92, 0.2, 0.47])[C]),
            rates(C),
            flip(np.where(C == 0, 0.91, 0.09)),
            rates(C, 0.5),
            rates(T),
            integrated(False),
            joint(trend),
            joint(1 - trend),
            flip(0.9),
            flip(0.9),
            flip(np.arange(12) % 2),
            joint(0.1 + 0.8 * prev),
            base,
            joint(0.5),
            order(1),
            order(1),
            order(0.75),
            mood.sum(1),
            joint(0.85),
            rates(np.array([a.get("topic") == "animals" for a in Q]), exception=True),
            integrated(True),
            paired,
            joint(2 / 3),
        ]
    )


def laws():
    # The first six questions share a topic which does not recur in 7–12.
    assert len(set(T[:6])) == 1 and T[0] not in T[6:]
    assert max(np.bincount(C)) == 4
    values = np.vstack([scripted(), mixture(19, 245807)])
    assert np.isfinite(values).all() and values.min() >= 0
    assert abs(values.sum(1) - 1).max() < 1e-10
    return values

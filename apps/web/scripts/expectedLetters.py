"""Expected risk of a frozen predictor on all histories of six diagnostic processes.
Run on the binary and companion JSON produced by enumerateLetters.mts.
No pseudorandom draws. Integrate labels out, including the held-out block.
"""

import numpy as np
import json
import sys
from pathlib import Path
from numpy.polynomial.legendre import leggauss

files = sys.argv[1:]
data = json.loads(Path(files[0] + ".json").read_text())
q = data["schedule"]
c = np.array([["quick", "delay", "comfort"].index(a["cost"]) for a in q])
t = np.array([a.get("topic", "other") for a in q])
N = 1 << 18
yes = 1 - ((np.arange(N)[:, None] >> np.arange(18)) & 1)


def quadrature(m):
    x, w = leggauss(m)
    return (x + 1) / 2, w / 2


def independent(keys, kind):
    mass = np.ones(N)
    means = np.zeros((N, 6))
    for key in np.unique(keys):
        hist = keys[:18] == key
        n = int(hist.sum())
        count = yes[:, hist].sum(1)
        p, w = quadrature((n + 3) // 2)
        if kind == "mild":
            p = 0.25 + 0.5 * p
        if kind == "exception" and key == "animals":
            p[:] = 0.97
        k = np.arange(n + 1)[:, None]
        joint = w * p**k * (1 - p) ** (n - k)
        r = joint.sum(1)
        mass *= r[count]
        means[:, keys[18:] == key] = ((joint * p).sum(1) / r)[count, None]
    return mass, means


def mixed():
    # Given the three cost rates and the global rate there is one
    # independent uniform variable per topic. Integrate that variable
    # inside its block before multiplying topic probabilities. The first
    # six prompts share one topic, absent from the remaining eighteen.
    assert len(set(t[:6])) == 1 and t[0] not in t[6:]
    assert np.max(np.bincount(c[:18])) == 6
    nodes, weights = zip(*(quadrature(m) for m in [4, 4, 4, 10]))
    grid = np.stack(np.meshgrid(*nodes, indexing="ij")).reshape(4, -1)
    w = np.prod(np.stack(np.meshgrid(*weights, indexing="ij")), 0).ravel()
    resid = 0.4 * grid[c] + 0.25 * grid[3]

    # Degree at most 7 in each cost and 19 in the common rate.
    def integrate(ids, target=None):
        ids = np.asarray(ids)
        y = yes[: 1 << len(ids), : len(ids)]
        prob = 0
        nodes, weights = quadrature((len(ids) + 3) // 2)
        for val, wt in zip(nodes, weights):
            term = np.ones((len(y), len(w))) * wt
            for i, k in enumerate(ids):
                u = resid[k] + 0.35 * val
                term *= np.where(y[:, i, None], u, 1 - u)
            if target is not None:
                term *= resid[target] + 0.35 * val
            prob += term
        return prob

    first = w * integrate(np.arange(6))
    rest = np.ones((4096, len(w)))
    next_p = resid[18:] + 0.175
    adjust = {}
    for key in np.unique(t[6:18]):
        ids = np.nonzero(t[:18] == key)[0]
        index = ((1 - yes[:4096, ids - 6]) * (1 << np.arange(len(ids)))).sum(1)
        base = integrate(ids)
        rest *= base[index]
        for j in np.where(t[18:] == key)[0]:
            adjust[j] = (integrate(ids, j + 18) / base)[index]
    mass = np.einsum("ij,kj->ik", rest, first).ravel()
    joints = np.stack(
        [
            np.einsum("ij,kj->ik", rest * adjust.get(j, next_p[j]), first).ravel()
            for j in range(6)
        ],
        1,
    )
    return mass, joints / mass[:, None]


def order():
    # Each pair is presented once in each direction. The independent
    # order of the sealed block makes its marginal probability one half.
    mass = np.ones(N)
    for start in range(0, 18, 6):
        for cost in range(3):
            i, j = start + np.nonzero(c[start : start + 6] == cost)[0]
            mass *= np.where(
                yes[:, i] == yes[:, j], 0.75 * 0.25, (0.75**2 + 0.25**2) / 2
            )
    return mass, np.full((N, 6), 0.5)


def main():
    x = [
        independent(c, "mild"),
        independent(t, "topic"),
        mixed(),
        (np.ones(N) / N, np.full((N, 6), 0.5)),
        order(),
        independent(np.where(t == "animals", "animals", "all"), "exception"),
    ]
    masses, means = map(np.stack, zip(*x))
    assert abs(masses.sum(1) - 1).max() < 1e-10
    assert np.all((means > 0) & (means < 1))
    assert np.max(abs((masses[:5, :, None] * means[:5]).sum(1) - 0.5)) < 1e-9
    assert (
        np.max(
            abs(
                (masses[5, :, None] * means[5]).sum(0)
                - np.where(t[18:] == "animals", 0.97, 0.5)
            )
        )
        < 1e-9
    )

    def risk(p):
        # Conditional expectation of squared error. No assumption that
        # different withheld decisions are conditionally independent.
        return (masses[:, :, None] * (means + p * (p - 2 * means))).mean(2).sum(1)

    names = ["mild cost", "topic", "mixed", "coin", "position bias", "topic exception"]
    index = np.arange(N)
    out = {}
    for name in files:
        item = json.loads(Path(name + ".json").read_text())
        assert item["schedule"] == q
        late = np.fromfile(name, dtype=np.float64).reshape(N, 6)
        assert np.all((late > 0) & (late < 1))
        steps = []
        for i in range(12):
            prior = masses.reshape(6, -1, 2, 1 << i).sum(1)
            p = np.array(item["next"][1 << i : 2 << i])
            steps.append((prior[:, 0] * (1 - p) ** 2 + prior[:, 1] * p**2).sum(1))
        scores = [np.mean(steps[:6], 0), np.mean(steps, 0)]
        for k, n in [("early", 6), ("middle", 12)]:
            scores.append(risk(np.array(item[k]).reshape(-1, 6)[index % (1 << n)]))
        scores.append(risk(late))
        out[Path(name).name] = {
            key: dict(zip(["first6", "first12", "after6", "after12", "after18"], row))
            for key, row in zip(names, np.column_stack(scores))
        }
    print(json.dumps(out, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()

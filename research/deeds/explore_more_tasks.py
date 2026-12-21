"""
After the results of run_fingerprint.py, NOT pre-registered: is a person found more often the more tasks they did?
It is the question behind playing more than one game. For k tasks drawn at random from the 37 of the deeds, from the
ten the games are made from, and from the questionnaires of the words, how often each of the 150 is found again among
the 150, and among all 522 seen the first time.

    /opt/anaconda3/bin/python3.13 research/deeds/explore_more_tasks.py

Writes out/fingerprint/more_tasks.json (a few seconds). Chosen after seeing results.json, and reported as such: the
preparation, the similarity and the rule for a hit are the registered ones, and nothing is fitted.
"""
import deeds  # noqa: F401  (pins the BLAS threads before numpy loads)

import json
import math
import time
from itertools import combinations

import numpy as np

from run_fingerprint import GAME_TASKS, OUT, hits, kind, load, own_and_rivals, prep, sim_corr, task

DRAWS = 300
KS = {
    "deeds": (1, 2, 3, 4, 5, 6, 8, 10, 13, 16, 20, 25, 30, 37),
    "game tasks": tuple(range(1, 11)),
}


def groups(cols: list[str], keep) -> dict[str, list[int]]:
    """The columns of each task (or questionnaire) that `keep` admits, by their place among `cols`."""
    g: dict[str, list[int]] = {}
    for j, c in enumerate(cols):
        if keep(c):
            g.setdefault(task(c), []).append(j)
    return g


def subsets(names: list[str], k: int, draws: int, rng: np.random.Generator) -> list[tuple[str, ...]]:
    """Every set of k names when there are no more than `draws` of them; otherwise `draws` different ones at random."""
    if math.comb(len(names), k) <= draws:
        return list(combinations(sorted(names), k))
    seen: set[tuple[str, ...]] = set()
    while len(seen) < draws:
        seen.add(tuple(sorted(rng.choice(names, size=k, replace=False).tolist())))
    return sorted(seen)


def found(a1: np.ndarray, a2: np.ndarray, probes: np.ndarray, cols: list[int]) -> tuple[float, float]:
    """Found again among the 150 (A150) and among all 522 (A522), from the columns `cols` alone."""
    x, y = a1[np.ix_(probes, cols)], a2[:, cols]
    a150 = float(hits(sim_corr(y, x)).mean())
    own, rivals = own_and_rivals(sim_corr(y, a1[:, cols]), probes)
    return a150, float((own > rivals.max(axis=1)).mean())


def main() -> None:
    rng = np.random.default_rng(20261221)
    began = time.time()
    t1, t2, both = load()
    cols = list(t1.columns)
    z1, z2 = prep(t1), prep(t2)
    a1, a2 = z1.to_numpy(), z2.loc[both, cols].to_numpy()
    pos = {p: i for i, p in enumerate(t1.index)}
    probes = np.array([pos[p] for p in both])
    fams = {
        "deeds": groups(cols, lambda c: kind(c) == "deed"),
        "game tasks": groups(cols, lambda c: task(c) in GAME_TASKS),
        "words": groups(cols, lambda c: kind(c) == "word"),
    }
    assert len(fams["deeds"]) == 37 and len(fams["game tasks"]) == 10, {k: len(v) for k, v in fams.items()}
    out: dict = {"note": "after the pre-registered results; not pre-registered", "draws": DRAWS, "families": {}}
    for fam, g in fams.items():
        names = sorted(g)
        ks = KS.get(fam, tuple(range(1, len(names) + 1)))
        rows = {}
        for k in ks:
            drawn = subsets(names, k, DRAWS, rng)
            got = np.array([found(a1, a2, probes, [j for n in s for j in g[n]]) for s in drawn])
            rows[k] = {
                "sets": len(got),
                "A150_mean": float(got[:, 0].mean()),
                "A150_q05": float(np.quantile(got[:, 0], 0.05)),
                "A150_q95": float(np.quantile(got[:, 0], 0.95)),
                "A522_mean": float(got[:, 1].mean()),
                "variables_mean": float(np.mean([sum(len(g[n]) for n in s) for s in drawn])),
            }
            print(f"{fam:10s} k={k:2d}  A150 {rows[k]['A150_mean']:.3f} [{rows[k]['A150_q05']:.3f}, "
                  f"{rows[k]['A150_q95']:.3f}]  A522 {rows[k]['A522_mean']:.3f}  ({len(got)} sets)", flush=True)
        out["families"][fam] = {"units": len(names), "variables": sum(len(v) for v in g.values()), "by_k": rows}
    out["seconds"] = round(time.time() - began, 1)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "more_tasks.json").write_text(json.dumps(out, indent=2))
    print(f"done in {out['seconds']}s -> {OUT / 'more_tasks.json'}")


if __name__ == "__main__":
    main()

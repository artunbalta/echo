"""In how many directions do people differ, and how many of them help to guess an answer not seen before?

Forenod keeps a person as a point in a space without a last direction (docs/MODEL.md). This asks real people whether
that is worth it. Twin-2K-500 (Toubia et al. 2025, CC BY 4.0) holds the answers of 2,058 adults to more than 500
questions. Some of one person's answers are shown, and the rest are guessed from how everybody else's answers go
together, once with that knowledge squeezed into 1, 2, 5, 15 ... directions and once with nothing squeezed.

A question is held out together with all its rows, so that nothing is guessed from a near copy of itself. People are
held out as well: what is known about how answers go together comes from the other three quarters.

This was an exploration. Nothing about it was registered before it was run.

    python3 research/deeds/fetch.py                 the data, once (into research/deeds/data, not committed)
    python3 research/directions/directions.py       ten seconds to a few minutes, by how numpy was built; needs nothing else
"""
import csv
import json
import pathlib
import time

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
DATA = HERE.parent / "deeds/data/Twin-2K-500/question_catalog_and_human_response_csv"
DIRECTIONS = [1, 2, 5, 15, 30, 60, 120]
SEEN = [10, 20, 40, 80, 160, 320]
KINDS = {"judges": "judgements", "money": "money", "buys": "purchases", "says": "what they say of themselves"}


def kind_of(block):
    block = block.strip()
    if block == "Demographics":
        return "facts"
    if block == "Personality":
        return "says"
    for start, kind in (("Cognitive", "tests"), ("Product", "buys"), ("Economic", "money")):
        if block.startswith(start):
            return kind
    return "judges"


def people():
    """One row for each person, one column for each answer. Facts about them (age, income) are left out."""
    catalog = json.loads((DATA / "question_catalog.json").read_text())
    kind = {c: kind_of(q["BlockName"]) for q in catalog for c in q["csv_columns"]}
    question = {c: q["QuestionID"] for q in catalog for c in q["csv_columns"]}
    with open(DATA / "wave1_3_response.csv", newline="", encoding="utf-8") as f:
        head, *rows = csv.reader(f)

    def number(s):
        try:
            return float(s)
        except ValueError:
            return np.nan

    def usable(name, v):
        there = v[~np.isnan(v)]
        if kind.get(name, "facts") == "facts" or len(there) <= 0.95 * len(v):
            return False
        often = np.unique(there, return_counts=True)[1]
        return len(often) > 1 and often.max() < 0.95 * len(there)

    names, columns = [], []
    for i, name in enumerate(head):
        v = np.array([number(r[i]) for r in rows]) if name in kind else np.array([np.nan])
        if usable(name, v):
            v = np.clip(v, *np.nanquantile(v, [0.005, 0.995]))
            names.append(name)
            columns.append(np.where(np.isnan(v), np.nanmean(v), v))
    return np.column_stack(columns), np.array([kind[c] for c in names]), np.array([question[c] for c in names])


def squeezed(s, d, rounds=15):
    """How answers go together, as far as `d` directions can say it (principal factors)."""
    p = len(s)
    shared = 1 - 1 / np.diag(np.linalg.inv(s + 0.05 * np.eye(p)))
    for _ in range(rounds):
        r = s.copy()
        np.fill_diagonal(r, shared)
        w, u = np.linalg.eigh(r)
        load = u[:, ::-1][:, :d] * np.sqrt(np.clip(w[::-1][:d], 0, None))
        shared = np.clip((load**2).sum(1), 0, 0.97)
    return load @ load.T + np.diag(np.clip(1 - shared, 0.03, None))


def guessed(v, kind, question, rng):
    """The share of the difference between people that is guessed right, by answers seen and directions kept."""
    n, p = v.shape
    fold = rng.permutation(n) % 4
    ids = np.unique(question)
    part = dict(zip(ids, rng.permutation(len(ids)) % 8))
    group = np.array([part[q] for q in question])
    sets = {"every decision": np.isin(kind, ["buys", "money", "judges"])} | {
        name: kind == k for k, name in KINDS.items()
    }
    miss = {}
    for f in range(4):
        train, test = fold != f, fold == f
        mean, sd = v[train].mean(0), v[train].std(0) + 1e-9
        z = (v - mean) / sd
        s = np.corrcoef(z[train].T)
        ways = {d: squeezed(s, d) for d in DIRECTIONS} | {"all": 0.88 * s + 0.12 * np.eye(p)}
        for b in range(8):
            held, rest = np.where(group == b)[0], np.where(group != b)[0]
            for k in SEEN:
                seen = rng.permutation(rest)[:k]
                for d, c in ways.items():
                    w = np.linalg.solve(c[np.ix_(seen, seen)] + 1e-6 * np.eye(k), c[np.ix_(seen, held)])
                    wrong = ((z[test][:, held] - z[test][:, seen] @ w) ** 2).sum(0)
                    blind = (z[test][:, held] ** 2).sum(0)
                    for name, of in sets.items():
                        miss.setdefault((name, k, d), np.zeros(2))
                        miss[name, k, d] += [wrong[of[held]].sum(), blind[of[held]].sum()]
    return {key: 1 - a / b for key, (a, b) in miss.items()}, sets


def above_chance(v, rng):
    """The directions that stand out from what shuffled answers would show, and how fast they add up."""
    z = (v - v.mean(0)) / v.std(0)
    own = np.linalg.eigvalsh(np.corrcoef(z.T))[::-1]
    shuffled = np.mean(
        [
            np.linalg.eigvalsh(np.corrcoef(np.column_stack([rng.permutation(c) for c in z.T]).T))[::-1]
            for _ in range(3)
        ],
        0,
    )
    n = int(np.argmax(own < shuffled))
    part = np.clip(own - shuffled, 0, None)[:n]
    sums = np.cumsum(part) / part.sum()
    return n, int(np.argmax(sums > 0.8)) + 1, int(np.argmax(sums > 0.9)) + 1


def main():
    t = time.time()
    rng = np.random.default_rng(11)
    v, kind, question = people()
    print(f"{v.shape[0]} people, {v.shape[1]} answers to {len(np.unique(question))} questions")
    share, sets = guessed(v, kind, question, rng)
    cols = [*DIRECTIONS, "all"]
    for name, of in sets.items():
        print(f"\n{name} ({int(of.sum())} answers): share of the difference between people guessed right")
        print("  seen " + "".join(f"{d:>8}" for d in cols) + "   directions")
        for k in SEEN:
            print(f"{k:>6} " + "".join(f"{share[name, k, d]:8.3f}" for d in cols))
    n, eighty, ninety = above_chance(v, rng)
    print(f"\ndirections above chance: {n}; {eighty} of them hold 80% of what people share, {ninety} hold 90%")
    print(f"{time.time() - t:.0f} s")


if __name__ == "__main__":
    main()

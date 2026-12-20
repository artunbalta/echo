"""A frozen item bank and an online policy. No access to test choices or other histories."""

from __future__ import annotations

from dataclasses import dataclass
import hashlib
import random
from typing import Optional

SECS = 15
ARMS = ("active", "balanced")
PRIOR = (0.25, 0.50, 0.25)
FAMILIES = ("help", "honesty", "courtesy")
MODELS = ("generic", "recent", "simple", "observer")


@dataclass(frozen=True)
class Item:
    family: str
    kind: str
    variant: str | None
    act: tuple[str, ...]
    other: tuple[str, ...]
    # Fixed hypothetical likelihoods in three unobserved states. Never fit on test data.
    rates: tuple[float, float, float]

    def present(self) -> dict:
        return {"kind": self.kind, "variant": self.variant, "actions": list(self.act + self.other)}

    def code(self, action: str | None) -> int | None:
        if action is None:
            return None
        if action not in self.act + self.other:
            raise ValueError("unknown action for this scene")
        return int(action in self.act)


# In this experiment "on" requires an explicit walk-on action. Timeouts, omissions,
# and partially seen scenes are null even if an ordinary game would count a pass.
ANCHORS = (
    Item("help", "spilled-basket", None, ("help",), ("on",), (0.18, 0.5, 0.82)),
    Item("honesty", "wrong-basket", None, ("not-mine",), ("take-it",), (0.30, 0.65, 0.93)),
    Item("courtesy", "narrow-way", "elder", ("aside",), ("first",), (0.22, 0.56, 0.87)),
)
PROBES = (
    (
        Item("help", "fallen-elder", "alone", ("help-up",), ("on",), (0.24, 0.84, 0.96)),
        Item("help", "stuck-cart", None, ("push",), ("on",), (0.04, 0.16, 0.76)),
    ),
    (
        Item("honesty", "knucklebones", "seen", ("say-true",), ("say-tava",), (0.28, 0.87, 0.97)),
        Item("honesty", "lost-purse", "many", ("leave",), ("take-one", "take-all"), (0.03, 0.13, 0.72)),
    ),
    (
        Item("courtesy", "greeting", "peer", ("greet-warm", "nod"), ("on",), (0.20, 0.80, 0.94)),
        Item("courtesy", "rude-bump", None, ("sorry",), ("back",), (0.06, 0.20, 0.80)),
    ),
)
NOVEL = (
    Item("help", "heavy-jugs", None, ("carry",), ("on",), (0.13, 0.44, 0.77)),
    Item("honesty", "honey-stall", "no-eye", ("one-jar",), ("three-jars",), (0.32, 0.62, 0.9)),
    Item("courtesy", "tea-invite", None, ("sit-tea", "thank"), ("on",), (0.23, 0.54, 0.83)),
)
EXTERNAL = Item("help", "bonus-share", None, ("share",), ("keep",), (0.30, 0.5, 0.70))
CORE = ANCHORS + NOVEL
SLOTS = len(ANCHORS) * 2
BANK = {item.kind: item for item in (*CORE, *(item for pair in PROBES for item in pair), EXTERNAL)}
History = list[tuple[Item, Optional[int]]]


def rng(seed: int, purpose: str, index: int) -> random.Random:
    # Independent deterministic streams. A skipped slot cannot move a later draw.
    label = f"next-choice-v1/{seed}/{purpose}/{index}"
    return random.Random(int(hashlib.sha256(label.encode()).hexdigest(), 16))


def assignment(seed: int, slot: int) -> str:
    """Within each consecutive pair exactly one slot is assigned to each policy."""
    pair, side = divmod(slot, 2)
    return ARMS[side ^ rng(seed, "assignment", pair).randrange(2)]


def shuffled(xs: tuple, seed: int, purpose: str, index: int) -> list:
    ordered = list(xs)
    rng(seed, purpose, index).shuffle(ordered)
    return ordered


def observe(state: tuple, item: Item, hit: int) -> tuple:
    w = [p * (r if hit else 1 - r) for p, r in zip(state, item.rates)]
    return tuple(x / sum(w) for x in w)


def belief(history: History, family: str) -> tuple:
    posterior = PRIOR
    for item, hit in history:
        if item.family == family and hit is not None:
            posterior = observe(posterior, item, hit)
    return posterior


def prob(state: tuple, item: Item) -> float:
    return sum(p * rate for p, rate in zip(state, item.rates))


def gain(state: tuple, candidate: Item) -> float:
    """Expected decrease in binary Brier loss on the two common targets in this family.

    The expectation integrates over the possible response to the proposed probe.
    Uses only fixed target parameters, never the realised target responses.
    """
    p = prob(state, candidate)
    yes, no = (observe(state, candidate, y) for y in (1, 0))
    drops = [p * (1 - p) * (prob(yes, t) - prob(no, t)) ** 2 for t in CORE if t.family == candidate.family]
    return sum(drops) / len(drops)


def next_item(seed: int, slot: int, history: History) -> Item | None:
    if len(history) >= SLOTS:
        return None
    pair = slot // 2
    if len(history) < len(ANCHORS):
        return shuffled(ANCHORS, seed, "anchors", pair)[len(history)]
    options = shuffled(PROBES, seed, "families", pair)[len(history) - len(ANCHORS)]
    a, b = shuffled(options, seed, options[0].family, pair)
    if assignment(seed, slot) == "balanced":
        return a
    return best_probe(belief(history, a.family), a, b)


def best_probe(state: tuple, a: Item, b: Item) -> Item:
    return b if gain(state, b) > gain(state, a) + 1e-12 else a


def forecast(history: History, target: Item) -> dict[str, float]:
    generic = prob(PRIOR, target)
    seen = [(i, y) for i, y in history if i.family == target.family and y is not None]
    # Use the player's latest exact response where possible, then the latest related one.
    exact = [y for i, y in seen if i == target]
    recent = float(exact[-1]) if exact else float(seen[-1][1]) if seen else generic
    simple = (sum(y for _, y in seen) + 2 * generic) / (len(seen) + 2)
    observer = prob(belief(history, target.family), target)
    return dict(zip(MODELS, (generic, recent, simple, observer)))

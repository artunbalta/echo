"""Exact under assumed item rates, independent participants and complete observations."""

from __future__ import annotations

from itertools import product
from math import sqrt
from statistics import NormalDist, fmean

from .analysis import binary_loss
from .design import ANCHORS, NOVEL, PRIOR, PROBES, Item, best_probe, observe, prob
from .study import check, revision


def _moments(anchor: Item, novel: Item, order: tuple, adaptive: bool) -> tuple[float, float]:
    """Enumerate latent state, anchor, selected probe response and the two held-out responses."""
    mean, second = 0.0, 0.0
    for z, weight in enumerate(PRIOR):
        for a, b, again, new in product((0, 1), repeat=4):
            prior = observe(PRIOR, anchor, a)
            probe = best_probe(prior, *order) if adaptive else order[0]
            posterior = observe(prior, probe, b)
            mass = weight
            for scene, y in ((anchor, a), (probe, b), (anchor, again), (novel, new)):
                rate = scene.rates[z]
                mass *= rate if y else 1 - rate
            loss = (
                binary_loss(prob(posterior, anchor), again) + binary_loss(prob(posterior, novel), new)
            ) / 2
            mean += mass * loss
            second += mass * loss**2
    return mean, second


def sensitivity(pairs: int = 60) -> dict:
    """Planning sensitivity of the block difference under the evaluator's own assumptions."""
    check(type(pairs) is int and pairs > 0, "supply a positive number of complete blocks")
    differences, variances = {}, []
    for anchor, novel, probes in zip(ANCHORS, NOVEL, PROBES):
        means, seconds = [], []
        for order in (probes, probes[::-1]):
            a, a2 = _moments(anchor, novel, order, True)
            b, b2 = _moments(anchor, novel, order, False)
            # Two independent records conditional on their shared random probe order.
            means.append(b - a)
            seconds.append(b2 + a2 - 2 * a * b)
        differences[anchor.family] = fmean(means)
        variances.append(fmean(seconds) - fmean(means) ** 2)
    sd = sqrt(sum(variances)) / len(variances)
    z = NormalDist()
    return {
        "source": "MODEL_ASSUMPTIONS_ONLY",
        "warning": "Exact only for the frozen three-state model, complete follow-up and no spillover. No participant data.",
        "revision": revision(),
        "expected_balanced_minus_active": fmean(differences.values()),
        "expected_by_family": differences,
        "sd_block_difference": sd,
        "complete_blocks": pairs,
        "se_mean_difference": sd / sqrt(pairs),
        "rough_detectable_at_80pct_power_two_sided_5pct": (z.inv_cdf(0.975) + z.inv_cdf(0.8))
        * sd
        / sqrt(pairs),
    }

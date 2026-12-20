"""Score entire people first. Bootstrap blocks for policies and donor pairs for swaps."""

from __future__ import annotations

from collections import Counter
from statistics import fmean

from .design import ANCHORS, CORE, EXTERNAL, MODELS, NOVEL, SECS, SLOTS, assignment, rng
from .study import Batch, check, freeze, revision, validate_outcomes


def average(values) -> float | None:
    xs = list(values)
    return fmean(xs) if xs else None


def contrast(values: list[float], seed: int, name: str, draws: int) -> dict:
    """The caller supplies independent units. Small samples get a point estimate only."""
    n = len(values)
    bounds = None
    if n >= 8:
        sampler = rng(seed, "interval/" + name, 0)
        sample = sorted(fmean(sampler.choices(values, k=n)) for _ in range(draws))
        bounds = [sample[int(0.025 * draws)], sample[draws - 1 - int(0.025 * draws)]]
    return {"units": n, "estimate": average(values), "interval95": bounds}


def binary_loss(p: float, y: int) -> float:
    return (p - y) ** 2


def loss_bounds(predictions: list[tuple[float, int | None]]) -> tuple[float, float]:
    """Extrema on completed records if each absent test answer can be 0 or 1."""
    span = []
    for p, y in predictions:
        losses = [binary_loss(p, y)] if y is not None else [p**2, (1 - p) ** 2]
        span.append((min(losses), max(losses)))
    return fmean(v[0] for v in span), fmean(v[1] for v in span)


def report(data: dict, sheet: dict, commitment: str, draws: int = 2000) -> dict:
    check(type(draws) is int and 200 <= draws <= 20000, "draws must be in 200..20000")
    batch = freeze(data)
    observed = validate_outcomes(batch, sheet, commitment)
    active = [i for i in observed if assignment(batch.seed, i) == "active"]
    balanced = [i for i in observed if assignment(batch.seed, i) == "balanced"]
    blocks = [(i, i ^ 1) for i in active if (i ^ 1) in observed]
    groups = {"core": CORE, "repeat": ANCHORS, "novel": NOVEL}
    if EXTERNAL in batch.targets:
        groups["external"] = (EXTERNAL,)

    sections = {}
    for group, items in groups.items():
        eligible = batch.external_slots if group == "external" else batch.histories.keys()
        losses = {}
        valid = {}
        for i, row in observed.items():
            if i not in eligible:
                continue
            # Distinguish a planned repeat from a genuinely observed past choice.
            seen = {item for item, y in batch.histories[i] if y is not None}
            valid[i] = [t.kind for t in items if group != "repeat" or t in seen]
            present = [k for k in valid[i] if row[k] is not None]
            if present:
                models = MODELS + (("swapped",) if batch.donor.get(i) in eligible else ())
                losses[i] = {
                    m: fmean(binary_loss(batch.calls[i][k][m], row[k]) for k in present) for m in models
                }

        def comparison(pairs):
            return [(a, b) for a, b in pairs if a in losses and b in losses]

        complete = comparison(blocks)
        shared = []
        for a, b in complete:
            common = [
                k
                for k in valid[a]
                if k in valid[b] and observed[a][k] is not None and observed[b][k] is not None
            ]
            if common:
                shared.append(
                    fmean(
                        binary_loss(batch.calls[b][k]["observer"], observed[b][k])
                        - binary_loss(batch.calls[a][k]["observer"], observed[a][k])
                        for k in common
                    )
                )

        sections[group] = {
            "common_items_only": contrast(shared, batch.seed, group + "/overlap", draws),
            "balanced_minus_active": contrast(
                [losses[b]["observer"] - losses[a]["observer"] for a, b in complete],
                batch.seed,
                group + "/policy",
                draws,
            ),
            # A training policy could simply make the test responses more predictable overall.
            "active_minus_balanced_personal_gain": contrast(
                [
                    (losses[a]["generic"] - losses[a]["observer"])
                    - (losses[b]["generic"] - losses[b]["observer"])
                    for a, b in complete
                ],
                batch.seed,
                group + "/gain",
                draws,
            ),
        }
        for arm, slots in (("active", active), ("balanced", balanced)):
            slots = [i for i in slots if i in eligible]
            usable = [i for i in slots if i in losses]
            swaps = comparison(
                [(i, batch.donor[i]) for i in slots if i in batch.donor and i < batch.donor[i]]
            )
            pairs = [i for pair in swaps for i in pair]
            plain = {m: average(losses[i][m] for i in usable) for m in MODELS}
            scene_rates = {}
            for t in items:
                answers = [observed[i][t.kind] for i in slots if t.kind in valid[i]]
                actual = [y for y in answers if y is not None]
                scene_rates[t.kind] = {
                    "eligible": len(answers),
                    "observed": len(actual),
                    "missing": len(answers) - len(actual),
                    "action_rate": average(actual),
                }
            tag = group + "/" + arm
            sections[group][arm] = {
                "assigned": len(slots),
                "with_answers": len(usable),
                "eligible_items": sum(len(valid[i]) for i in slots),
                "observed_items": sum(s["observed"] for s in scene_rates.values()),
                "targets": scene_rates,
                "person_mean_brier": plain,
                "paired_advantage_over": {
                    m: contrast(
                        [losses[i][m] - losses[i]["observer"] for i in usable],
                        batch.seed,
                        tag + "/" + m,
                        draws,
                    )
                    for m in MODELS
                    if m != "observer"
                },
                "identity": {
                    "eligible_donor_pairs": sum(batch.donor.get(i) in eligible for i in slots) // 2,
                    "paired_own_brier": average(losses[i]["observer"] for i in pairs),
                    "paired_swapped_brier": average(losses[i]["swapped"] for i in pairs),
                    "swapped_minus_own": contrast(
                        [
                            fmean(losses[i]["swapped"] - losses[i]["observer"] for i in pair)
                            for pair in swaps
                        ],
                        batch.seed,
                        tag + "/identity",
                        draws,
                    ),
                },
            }

    # Compare primary outcomes over the same fixed six slots, including complete attrition.
    limits = {
        i: loss_bounds([(batch.calls[i][t.kind]["observer"], row[t.kind]) for t in CORE])
        for i, row in observed.items()
    }
    sensitivity = None
    if blocks:
        sensitivity = [fmean(limits[b][side] - limits[a][1 - side] for a, b in blocks) for side in (0, 1)]

    return {
        "source": batch.source,
        "revision": revision(),
        "commitment": batch.seal,
        "primary": "results.core.balanced_minus_active",
        "units": "Binary Brier per choice, then mean per person. Positive contrasts favour active or own history.",
        "intervals": {
            "method": "percentile bootstrap over people within arm, randomisation blocks across arms, donor pairs for swaps",
            "draws": draws,
            "suppress_below_units": 8,
        },
        "allocation": {
            "positions": batch.allocated,
            "empty_positions": batch.allocated - len(observed),
            "external_consents": len(batch.external_slots),
            "complete_assignment_blocks": len(blocks),
            "training_opportunities": SLOTS,
            "seconds_per_opportunity": SECS,
        },
        "training": {"active": coverage(batch, active), "balanced": coverage(batch, balanced)},
        "missing_core_outcome_bounds": sensitivity,
        "results": sections,
    }


def coverage(batch: Batch, slots: list[int]) -> dict:
    counts = Counter(sum(y is not None for _, y in batch.histories[i]) for i in slots)
    scenes = Counter(t.kind for i in slots for t, _ in batch.histories[i])
    return {
        "responses_per_record": {str(n): counts[n] for n in range(SLOTS + 1)},
        "scheduled_scenes": dict(scenes),
        "without_swap_partner": sum(i not in batch.donor for i in slots),
    }

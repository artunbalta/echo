"""Two rehearsal populations. Both are explicit simulations with no participant data."""

from __future__ import annotations

import math

from .design import Item, next_item, rng, prob, PRIOR
from .study import SIM, plan, freeze, answer_sheet, present


def synthetic(
    pairs: int, seed: int, external: bool, independent: bool, missing: float
) -> tuple[dict, dict]:
    """Use continuous latent variables, separate from the evaluator's three-state observer."""
    if not 0 <= missing <= 1:
        raise ValueError("missing must be between 0 and 1")
    data = plan(pairs, seed, external)
    data["source"] = SIM

    def choice(i: int, item: Item, wave: str):
        draw = rng(seed, wave + "/" + item.kind, i)
        if draw.random() < missing:
            return None
        base = prob(PRIOR, item)
        if independent:
            p = base
        else:
            trait = rng(seed, "latent/" + item.family, i).gauss(0, 1)
            offset = rng(seed, "preference/" + item.kind, i).gauss(0, 0.45)
            logit = math.log(base / (1 - base)) + 1.35 * trait + offset
            p = 1 / (1 + math.exp(-logit))
        return draw.choice(item.act if draw.random() < p else item.other)

    for i, row in enumerate(data["rows"]):
        row["status"] = "consented"  # Simulated registration flag only.
        row["external_consent"] = external
        history = []
        while (item := next_item(seed, i, history)) is not None:
            action = choice(i, item, "training")
            row["history"].append({**present(item, seed, i, "training"), "choice": action})
            history.append((item, item.code(action)))

    frozen = freeze(data)
    sheet = answer_sheet(frozen)
    for row in sheet["rows"]:
        i = row["slot"]
        absent = rng(seed, "attrition", i).random() < missing
        for event in row["test"]:
            item = next(t for t in frozen.targets if t.kind == event["kind"])
            event["choice"] = None if absent else choice(i, item, "test")
    return data, sheet

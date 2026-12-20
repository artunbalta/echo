"""Prospective files, validated replay and a forecast commitment before the second wave."""

from __future__ import annotations

import hashlib
import json
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

from .design import (
    CORE,
    EXTERNAL,
    SECS,
    SLOTS,
    History,
    Item,
    assignment,
    forecast,
    next_item,
    shuffled,
)

SCHEMA = "next-choice-1"
FIELD = "FIELD_INPUT"
SIM = "SIMULATION"
MAX_PAIRS = 5000


def check(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def exact(row: dict, keys: str) -> None:
    check(isinstance(row, dict) and row.keys() == set(keys.split()), "wrong fields for this protocol")


def strict_object(pairs: list) -> dict:
    """Reject duplicate keys before JSON's last-value-wins rule can hide them."""
    row = dict(pairs)
    check(len(row) == len(pairs), "duplicate JSON field")
    return row


def load(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=strict_object)


def digest(payload: object) -> str:
    raw = json.dumps(payload, allow_nan=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(raw.encode()).hexdigest()


def revision() -> str:
    return digest(
        {
            name: Path(__file__).with_name(name).read_text(encoding="utf-8")
            for name in ("design.py", "study.py", "analysis.py")
        }
    )


def valid_size(pairs: int, seed: int) -> None:
    check(type(pairs) is int and 1 <= pairs <= MAX_PAIRS, f"pairs must be in 1..{MAX_PAIRS}")
    check(type(seed) is int and 0 <= seed < 2**128, "expected an unsigned 128-bit seed")


def plan(pairs: int, seed: int, external: bool = False) -> dict:
    valid_size(pairs, seed)
    check(type(external) is bool, "external must be a boolean")
    return {
        "schema": SCHEMA,
        "source": FIELD,
        "revision": revision(),
        "seed": seed,
        "pairs": pairs,
        "external": external,
        "rows": [
            {"slot": i, "status": "pending", "external_consent": False, "history": []}
            for i in range(2 * pairs)
        ],
    }


def validate_plan(data: dict) -> None:
    exact(data, "schema source revision seed pairs external rows")
    check(data["schema"] == SCHEMA and data["revision"] == revision(), "protocol version changed")
    check(data["source"] in (FIELD, SIM), "unknown input source")
    valid_size(data["pairs"], data["seed"])
    check(type(data["external"]) is bool, "external must be a boolean")
    check(
        isinstance(data["rows"], list) and len(data["rows"]) == 2 * data["pairs"],
        "incorrect number of allocated rows",
    )


def replay(row: dict, data: dict, slot: int) -> History:
    seed = data["seed"]
    exact(row, "slot status external_consent history")
    check(
        type(row["external_consent"]) is bool
        and (not row["external_consent"] or (data["external"] and row["status"] == "consented")),
        "incorrect external consent",
    )
    check(type(row["slot"]) is int and row["slot"] == slot, "unexpected registration order")
    check(isinstance(row["history"], list) and len(row["history"]) <= SLOTS, "invalid slot count")
    check(row["status"] in ("pending", "consented", "empty"), "unknown registration state")
    check(row["status"] == "consented" or not row["history"], "history without consent")
    history: History = []
    for event in row["history"]:
        exact(event, "kind variant actions seconds choice")
        item = next_item(seed, slot, history)
        check(
            item is not None
            and all(event[k] == value for k, value in present(item, seed, slot, "training").items()),
            f"off-policy scene in slot {slot} at step {len(history) + 1}",
        )
        history.append((item, item.code(event["choice"])))
    return history


def next_scene(data: dict, slot: int) -> dict | None:
    """Controller hook. Return one fixed-duration opportunity, blinded to policy and forecast."""
    validate_plan(data)
    check(type(slot) is int and 0 <= slot < len(data["rows"]), "invalid slot")
    row, seed = data["rows"][slot], data["seed"]
    history = replay(row, data, slot)
    check(row["status"] == "consented", "research consent required before any scene")
    item = next_item(seed, slot, history)
    if item is None:
        return None
    return present(item, seed, slot, "training")


def present(item: Item, seed: int, slot: int, wave: str) -> dict:
    out = item.present()
    out["actions"] = shuffled(item.act + item.other, seed, f"{wave}-{item.kind}", slot // 2)
    return {**out, "seconds": None if item == EXTERNAL else SECS}


def partners(seed: int, histories: dict[int, History]) -> dict[int, int]:
    """Swap whole records in disjoint pairs within arm and observed training count."""
    strata = defaultdict(list)
    for slot, history in histories.items():
        n = sum(y is not None for _, y in history)
        if n:
            strata[assignment(seed, slot), n].append(slot)
    result = {}
    for (arm, n), members in strata.items():
        order = shuffled(tuple(sorted(members)), seed, "swap-" + arm, n)
        for i, j in zip(order[::2], order[1::2]):
            result[i], result[j] = j, i
    return result


@dataclass(frozen=True)
class Batch:
    source: str
    seed: int
    allocated: int
    targets: tuple[Item, ...]
    external_slots: frozenset[int]
    histories: dict[int, History]
    donor: dict[int, int]
    calls: dict[int, dict[str, dict[str, float]]]
    seal: str


def freeze(data: dict) -> Batch:
    """No outcomes parameter. Next-day outcomes never enter training or donor selection."""
    validate_plan(data)
    seed = data["seed"]
    targets = CORE + ((EXTERNAL,) if data["external"] else ())
    histories = {}
    for slot, row in enumerate(data["rows"]):
        history = replay(row, data, slot)
        if row["status"] == "empty":
            continue
        check(len(history) == SLOTS, "unfinished training, record missed opportunities as null")
        histories[slot] = history
    external_slots = frozenset(i for i in histories if data["rows"][i]["external_consent"])
    donor = partners(seed, histories)
    calls = {
        i: {t.kind: forecast(h, t) for t in targets if t != EXTERNAL or i in external_slots}
        for i, h in histories.items()
    }
    for i, j in donor.items():
        for t in targets:
            if t.kind not in calls[i] or t.kind not in calls[j]:
                continue
            calls[i][t.kind]["swapped"] = calls[j][t.kind]["observer"]
    seal = digest({"plan": data, "partners": donor, "calls": calls, "targets": [t.kind for t in targets]})
    return Batch(
        data["source"], seed, len(data["rows"]), targets, external_slots, histories, donor, calls, seal
    )


def ordered(batch: Batch, slot: int) -> list[Item]:
    return shuffled(CORE, batch.seed, "test", slot // 2) + (
        [EXTERNAL] if slot in batch.external_slots else []
    )


def answer_sheet(batch: Batch) -> dict:
    """A blank outcome file, in presentation order, without any calls, histories or arm labels."""
    return {
        "schema": SCHEMA,
        "source": batch.source,
        "seal": batch.seal,
        "rows": [
            {
                "slot": i,
                "test": [{**present(t, batch.seed, i, "test"), "choice": None} for t in ordered(batch, i)],
            }
            for i in batch.histories
        ],
    }


def validate_outcomes(batch: Batch, sheet: dict, commitment: str) -> dict[int, dict[str, int | None]]:
    exact(sheet, "schema source seal rows")
    check(sheet["schema"] == SCHEMA and sheet["source"] == batch.source, "wrong study or source")
    check(sheet["seal"] == batch.seal == commitment, "forecast commitment mismatch")
    rows = sheet["rows"]
    check(isinstance(rows, list) and len(rows) == len(batch.histories), "missing or extra outcome rows")
    result = {}
    for row, i in zip(rows, batch.histories):
        exact(row, "slot test")
        check(type(row["slot"]) is int and row["slot"] == i, "wrong outcome slot")
        schedule = ordered(batch, i)
        check(
            isinstance(row["test"], list) and len(row["test"]) == len(schedule),
            "keep every scheduled outcome, including nulls",
        )
        result[i] = {}
        for event, item in zip(row["test"], schedule):
            exact(event, "kind variant seconds actions choice")
            expected = present(item, batch.seed, i, "test")
            check(all(event[k] == val for k, val in expected.items()), "changed test scene or order")
            result[i][item.kind] = item.code(event["choice"])
    return result

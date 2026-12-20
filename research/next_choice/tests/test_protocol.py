"""Adversarial checks for the policy, contract, pre-outcome blinding and missing data."""

from __future__ import annotations

from collections import Counter
from copy import deepcopy
import itertools
import json
import re
from pathlib import Path
import stat
from statistics import fmean
import subprocess
import sys
import tempfile
import unittest

from research.next_choice.analysis import binary_loss, contrast, loss_bounds, report
from research.next_choice.design import (
    ANCHORS,
    ARMS,
    BANK,
    CORE,
    EXTERNAL,
    FAMILIES,
    NOVEL,
    PRIOR,
    PROBES,
    SLOTS,
    assignment,
    belief,
    forecast,
    gain,
    next_item,
    prob,
    observe,
)
from research.next_choice.simulate import synthetic
from research.next_choice.study import (
    SIM,
    answer_sheet,
    freeze,
    load,
    next_scene,
    plan,
    validate_outcomes,
)

ROOT = Path(__file__).resolve().parents[3]


def fill(plan_data, answer):
    """Simulated operator. Each action is only invited after its scene is returned."""
    for i, row in enumerate(plan_data["rows"]):
        row["status"] = "consented"
        row["external_consent"] = plan_data["external"]
        while (scene := next_scene(plan_data, i)) is not None:
            item = BANK[scene["kind"]]
            code = answer(i, item)
            action = None if code is None else (item.act if code else item.other)[0]
            row["history"].append({**scene, "choice": action})


def fixture(pairs=4, external=False):
    data = plan(pairs, 23, external)
    data["source"] = SIM
    fill(data, lambda slot, _: slot // 2 % 2)
    batch = freeze(data)
    sheet = answer_sheet(batch)
    for row in sheet["rows"]:
        for event in row["test"]:
            item = BANK[event["kind"]]
            event["choice"] = (item.act if row["slot"] // 2 % 2 else item.other)[0]
    return data, batch, sheet


class DesignTests(unittest.TestCase):
    def test_matches_ordinary_village_verbs_and_arms(self):
        library = ROOT / "packages" / "planet" / "lib"
        moments = (library / "moments.ts").read_text()
        verbs = (library / "affordances.ts").read_text()
        for kind, item in BANK.items():
            if item == EXTERNAL:
                continue
            record = re.search(rf'^  "?{kind}"?: \{{.*?^  \}},', moments, re.S | re.M)
            if item.variant:
                self.assertIsNotNone(record)
                self.assertIn(f'id: "{item.variant}"', record.group())
            group = re.search(rf'^  "?{kind}"?: \[.*?^  \],', verbs, re.S | re.M)
            self.assertIsNotNone(group)
            offered = set(re.findall(r'v\(\{ id: "([^"]+)"', group.group()))
            self.assertEqual(offered, set(item.act + item.other) - {"on"})
            self.assertEqual(item.code(item.other[0]), 0)
            self.assertIsNone(item.code(None))
            self.assertEqual(item.code(item.act[0]), 1)

    def test_equal_budget_and_common_unseen_tasks(self):
        data, batch, _ = fixture(22, external=True)
        sheet = answer_sheet(batch)
        for i, h in batch.histories.items():
            self.assertEqual(len(h), SLOTS)
            self.assertEqual(Counter(t.family for t, _ in h), {f: 2 for f in FAMILIES})
            self.assertEqual({t for t, _ in h[:3]}, set(ANCHORS))
            self.assertFalse(set((*NOVEL, EXTERNAL)) & {t for t, _ in h})
            if i % 2 == 0:
                self.assertEqual({assignment(batch.seed, i), assignment(batch.seed, i + 1)}, set(ARMS))
                self.assertEqual(sheet["rows"][i]["test"], sheet["rows"][i + 1]["test"])
            scenes = sheet["rows"][i]["test"]
            self.assertEqual({row["kind"] for row in scenes}, {t.kind for t in (*CORE, EXTERNAL)})
            self.assertEqual(scenes[-1]["kind"], EXTERNAL.kind)
            self.assertEqual(sum(row["seconds"] for row in scenes[:-1]), 90)
            self.assertIsNone(next_scene(data, i))

    def test_gain_matches_exhaustive_expected_loss_reduction(self):
        for pair in PROBES:
            for item in pair:
                for state in (PRIOR, observe(PRIOR, item, 0), observe(PRIOR, item, 1)):
                    improvements = []
                    for target in CORE:
                        if target.family != item.family:
                            continue
                        delta = 0
                        for state_index, q in enumerate(state):
                            for a, b in itertools.product((0, 1), repeat=2):
                                pa, pb = item.rates[state_index], target.rates[state_index]
                                before = prob(state, target)
                                after = prob(observe(state, item, a), target)
                                delta += (
                                    q
                                    * (pa if a else 1 - pa)
                                    * (pb if b else 1 - pb)
                                    * (binary_loss(before, b) - binary_loss(after, b))
                                )
                        improvements.append(delta)
                    self.assertAlmostEqual(gain(state, item), fmean(improvements))

    def test_enumerated_policy_difference_matches_one_step_expected_gain(self):
        from research.next_choice.sensitivity import sensitivity

        out = sensitivity(60)
        for anchor, probes in zip(ANCHORS, PROBES):
            delta = 0
            p = prob(PRIOR, anchor)
            for y, weight in enumerate((1 - p, p)):
                gains = [gain(observe(PRIOR, anchor, y), q) for q in probes]
                delta += weight * (max(gains) - fmean(gains))
            self.assertAlmostEqual(out["expected_by_family"][anchor.family], delta)
        self.assertAlmostEqual(out["se_mean_difference"], 2 * sensitivity(240)["se_mean_difference"])
        self.assertEqual(out["source"], "MODEL_ASSUMPTIONS_ONLY")

    def test_policy_is_responsive_and_control_ignores_answers(self):
        for slot in range(10):
            traces = []
            for response in (0, 1):
                prefix = []
                while (scene := next_item(7, slot, prefix)) is not None:
                    if len(prefix) >= 3 and assignment(7, slot) == "active":
                        family = scene.family
                        state = belief(prefix, family)
                        for candidate in PROBES[FAMILIES.index(family)]:
                            self.assertGreaterEqual(gain(state, scene), gain(state, candidate) - 1e-12)
                    prefix.append((scene, response))
                traces.append([t for t, _ in prefix])
            differences = sum(a != b for a, b in zip(*traces))
            self.assertEqual(differences, 3 if assignment(7, slot) == "active" else 0)

    def test_preferred_latest_exact_then_related_and_cold_start(self):
        history = [(ANCHORS[0], 1), (PROBES[0][0], 0), (ANCHORS[0], None)]
        self.assertEqual(forecast(history, ANCHORS[0])["recent"], 1)
        self.assertEqual(forecast(history, NOVEL[0])["recent"], 0)
        self.assertEqual(len(set(forecast(history, NOVEL[1]).values())), 1)


class ProtocolTests(unittest.TestCase):
    def test_external_requires_separate_consent_even_when_invited(self):
        data, before, _ = fixture(6, external=True)
        data["rows"][0]["external_consent"] = False
        batch = freeze(data)
        sheet = answer_sheet(batch)
        self.assertNotIn(EXTERNAL.kind, batch.calls[0])
        self.assertNotIn("swapped", batch.calls[before.donor[0]][EXTERNAL.kind])
        self.assertEqual(len(sheet["rows"][0]["test"]), 6)
        self.assertEqual(len(sheet["rows"][1]["test"]), 7)
        result = report(data, sheet, batch.seal, 200)
        self.assertEqual(result["allocation"]["external_consents"], 11)
        sheet["rows"][0]["test"].append(sheet["rows"][1]["test"][-1])
        with self.assertRaises(ValueError):
            report(data, sheet, batch.seal, 200)
        data["external"] = False
        with self.assertRaises(ValueError):
            freeze(data)

    def test_paired_same_items_sensitivity_filters_disjoint_responses(self):
        data, batch, sheet = fixture(1)
        for row in sheet["rows"]:
            for i, event in enumerate(row["test"]):
                if i % 2 == row["slot"]:
                    event["choice"] = None
        core = report(data, sheet, batch.seal, 200)["results"]["core"]
        self.assertEqual(core["balanced_minus_active"]["units"], 1)
        self.assertEqual(core["common_items_only"]["units"], 0)

    def test_simulated_brief_always_labels_assumptions(self):
        from research.next_choice.brief import markdown

        data, batch, sheet = fixture()
        text = markdown(report(data, sheet, batch.seal, 200))
        self.assertIn("SİMÜLASYON", text)
        self.assertIn("yapay olarak üretildi", text)
        self.assertIn(batch.seal, text)

    def test_enrolment_and_arms_reject_leakage_and_wrong_actions(self):
        data = plan(1, 2)
        with self.assertRaises(ValueError):
            next_scene(data, 0)
        with self.assertRaises(ValueError):
            freeze(data)
        fill(data, lambda *args: 1)
        for key, value in [
            ("kind", NOVEL[1].kind),
            ("variant", "incorrect"),
            ("choice", True),
            ("email", "example"),
            ("choice", "unknown"),
        ]:
            changed = deepcopy(data)
            changed["rows"][0]["history"][3][key] = value
            with self.assertRaises(ValueError):
                freeze(changed)
        for key, value in [
            ("status", "empty"),
            ("slot", False),
            ("identity", "x"),
            ("outcomes", {}),
            ("history", []),
        ]:
            changed = deepcopy(data)
            changed["rows"][0][key] = value
            with self.assertRaises(ValueError):
                freeze(changed)
        data["rows"][0] = {"status": "empty", "slot": 0, "external_consent": False, "history": []}
        batch = freeze(data)
        self.assertNotIn(0, batch.histories)
        self.assertNotIn(0, batch.donor)

    def test_no_target_can_influence_policy_matching_or_calls(self):
        data, batch, sheet = fixture(10, True)
        before = report(data, sheet, batch.seal, 200)
        for event in sheet["rows"][0]["test"]:
            item = BANK[event["kind"]]
            event["choice"] = item.act[0]
        after = report(data, sheet, batch.seal, 200)
        self.assertNotEqual(before["results"], after["results"])
        self.assertEqual(freeze(data), batch)
        self.assertEqual(before["commitment"], after["commitment"])
        self.assertEqual(before["training"], after["training"])

    def test_response_sheet_is_blind_and_bound_to_a_specific_forecast(self):
        data, batch, sheet = fixture()
        empty = answer_sheet(batch)
        for row in empty["rows"]:
            self.assertEqual(set(row), {"slot", "test"})
            self.assertTrue(all(v["choice"] is None for v in row["test"]))
        with self.assertRaises(ValueError):
            report(data, sheet, "other")
        changed = deepcopy(data)
        changed["rows"][0]["history"][-1]["choice"] = None
        with self.assertRaises(ValueError):
            report(changed, sheet, batch.seal)
        for key, value in [("source", "FIELD_INPUT"), ("rows", sheet["rows"][1:]), ("revision", "n/a")]:
            with self.assertRaises(ValueError):
                report(data, {**sheet, key: value}, batch.seal)
        for key, value in [("actions", []), ("choice", 0), ("seconds", 14), ("caller", "friend")]:
            altered = deepcopy(sheet)
            altered["rows"][1]["test"][0][key] = value
            with self.assertRaises(ValueError):
                report(data, altered, batch.seal)
        sheet["rows"][0]["test"].reverse()
        with self.assertRaises(ValueError):
            report(data, sheet, batch.seal)

    def test_swap_never_uses_self_wrong_arm_or_surplus_records(self):
        data = plan(7, 999)
        data["source"] = SIM
        fill(data, lambda i, t: None if (i < 4 and t == ANCHORS[1]) or i >= 12 else i // 2 % 2)
        batch = freeze(data)
        self.assertEqual(len(batch.donor), 12)
        self.assertNotIn(12, batch.donor)
        for i, j in batch.donor.items():
            self.assertEqual(batch.donor[j], i)
            self.assertNotEqual(i, j)
            self.assertEqual(assignment(batch.seed, i), assignment(batch.seed, j))
            self.assertEqual(
                sum(y is not None for _, y in batch.histories[i]),
                sum(y is not None for _, y in batch.histories[j]),
            )
            for t in CORE:
                self.assertEqual(batch.calls[i][t.kind]["swapped"], batch.calls[j][t.kind]["observer"])
        single = fixture(1)[1]
        self.assertEqual(single.donor, {})
        self.assertNotIn("swapped", single.calls[0][CORE[0].kind])

    def test_units_and_block_bounds(self):
        data, batch, sheet = fixture(12, external=True)
        out = report(data, sheet, batch.seal, 250)
        core = out["results"]["core"]
        self.assertEqual(core["active"]["identity"]["swapped_minus_own"]["units"], 6)
        self.assertEqual(core["balanced_minus_active"]["units"], 12)
        self.assertEqual(core["balanced"]["observed_items"], 72)
        self.assertEqual(out["results"]["external"]["balanced"]["observed_items"], 12)
        for edge in out["missing_core_outcome_bounds"]:
            self.assertAlmostEqual(edge, core["balanced_minus_active"]["estimate"])
        self.assertEqual(contrast([], 1, "empty", 200), {"units": 0, "estimate": None, "interval95": None})
        self.assertEqual(contrast([0.125] * 10, 1, "x", 200)["interval95"], [0.125, 0.125])
        low, high = loss_bounds([(0.2, None), (0.9, 1)])
        self.assertAlmostEqual(low, 0.025)
        self.assertAlmostEqual(high, 0.325)

    def test_per_person_not_pooled_loss_with_missed_targets(self):
        data, batch, sheet = fixture(3)
        i, j, k = (s for s in batch.histories if assignment(batch.seed, s) == "active")
        for event in sheet["rows"][i]["test"][1:]:
            event["choice"] = None
        for event in sheet["rows"][k]["test"]:
            event["choice"] = None
        observed = validate_outcomes(batch, sheet, batch.seal)
        out = report(data, sheet, batch.seal, 200)["results"]["core"]
        self.assertEqual(out["active"]["observed_items"], 7)
        self.assertEqual(out["active"]["with_answers"], 2)
        self.assertEqual(out["balanced_minus_active"]["units"], 2)
        loss = fmean(
            fmean(
                (batch.calls[s][name]["observer"] - y) ** 2
                for name, y in observed[s].items()
                if y is not None
            )
            for s in (i, j)
        )
        self.assertAlmostEqual(loss, out["active"]["person_mean_brier"]["observer"])

    def test_all_post_outcome_scores_use_the_original_forecasts(self):
        data, sheet = synthetic(8, 29, True, False, 0)
        batch = freeze(data)
        # Hold all model parameters, probes and donor pairings fixed as we invert every test response.
        for invert in [False, True]:
            if invert:
                for row in sheet["rows"]:
                    for event in row["test"]:
                        item = BANK[event["kind"]]
                        event["choice"] = (item.other if item.code(event["choice"]) else item.act)[0]
            answers = validate_outcomes(batch, sheet, batch.seal)
            got = report(data, sheet, batch.seal, 200)["results"]
            for name, items in [
                ("core", CORE),
                ("repeat", ANCHORS),
                ("novel", NOVEL),
                ("external", (EXTERNAL,)),
            ]:
                losses = {}
                for i, row in answers.items():
                    losses[i] = {
                        m: fmean((batch.calls[i][t.kind][m] - row[t.kind]) ** 2 for t in items)
                        for m in batch.calls[i][items[0].kind]
                    }
                for arm in ARMS:
                    rows = [losses[i] for i in answers if assignment(batch.seed, i) == arm]
                    stats = got[name][arm]
                    for model, score in stats["person_mean_brier"].items():
                        self.assertAlmostEqual(score, fmean(row[model] for row in rows))
                    swaps = stats["identity"]["swapped_minus_own"]["estimate"]
                    self.assertAlmostEqual(swaps, fmean(row["swapped"] - row["observer"] for row in rows))
                effect = got[name]["balanced_minus_active"]["estimate"]
                self.assertAlmostEqual(
                    effect,
                    fmean(
                        losses[i ^ 1]["observer"] - losses[i]["observer"]
                        for i in answers
                        if assignment(batch.seed, i) == "active"
                    ),
                )

    def test_missing_stays_missing_and_external_never_moves_primary(self):
        data, sheet = synthetic(8, 55, True, True, 1)
        out = report(data, sheet, sheet["seal"], 200)
        for arm in ARMS:
            self.assertEqual(out["results"]["repeat"][arm]["eligible_items"], 0)
            self.assertEqual(out["results"]["novel"][arm]["eligible_items"], 24)
            self.assertIsNone(out["results"]["core"][arm]["person_mean_brier"]["observer"])
        for row in sheet["rows"]:
            row["test"][-1]["choice"] = "share"
        after = report(data, sheet, sheet["seal"], 200)
        self.assertEqual(after["results"]["core"], out["results"]["core"])
        self.assertNotEqual(after["results"]["external"], out["results"]["external"])

    def test_simulation_is_reproducible_and_independent_negative_control(self):
        args = (120, 871, False, True, 0)
        a, b = synthetic(*args)
        self.assertEqual((a, b), synthetic(*args))
        out = report(a, b, b["seal"], 200)
        self.assertEqual(out["source"], SIM)
        self.assertNotIn("external", out["results"])
        # Deterministic independent draws should not be fitted as though they were labels.
        for arm in ARMS:
            self.assertLess(out["results"]["core"][arm]["paired_advantage_over"]["generic"]["estimate"], 0)

    def test_cli_private_non_overwriting_round_trip(self):
        def run(*args):
            return subprocess.run(
                [sys.executable, "-m", "research.next_choice", *args],
                cwd=ROOT,
                capture_output=True,
                text=True,
            )

        with tempfile.TemporaryDirectory() as temp:
            train, sheet = Path(temp) / "plan.json", Path(temp) / "sheet.json"
            allocate = ("plan", "--pairs", "2", "--out", train)
            self.assertEqual(run(*allocate).returncode, 0)
            self.assertEqual(stat.S_IMODE(train.stat().st_mode), 0o600)
            self.assertNotEqual(run(*allocate).returncode, 0)
            data = load(train)
            data["source"] = SIM
            data["rows"][0]["status"] = "consented"
            train.write_text(json.dumps(data))
            self.assertEqual(
                json.loads(run("next", train, "--slot", "0").stdout)["scene"], next_scene(data, 0)
            )
            fill(data, lambda i, t: 0)
            train.write_text(json.dumps(data))
            lock = run("lock", train, "--out", sheet)
            self.assertEqual(lock.returncode, 0)
            seal = load(sheet)["seal"]
            self.assertIn(seal, lock.stderr)
            output = run("score", train, sheet, "--commitment", seal)
            self.assertEqual(output.returncode, 0)
            self.assertEqual(json.loads(output.stdout)["source"], SIM)
            train.write_text('{"secret":"private","secret":"other"}')
            rejected = run("lock", train, "--out", sheet)
            self.assertNotEqual(rejected.returncode, 0)
            self.assertNotIn("private", rejected.stderr)

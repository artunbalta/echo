"""Study 3's numbers reach the paper only from the world's export: a simulated group can only be a rehearsal."""
import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("pilot_facts", HERE / "pilot_facts.py")
PF = importlib.util.module_from_spec(spec)
spec.loader.exec_module(PF)


def _results(simulated: bool) -> dict:
    w = lambda s: {"skill": s, "lo": s - 0.1, "hi": s + 0.1, "p": 0.04, "people": 16, "accuracy": 0.5}  # noqa: E731
    duels = [{"a": a, "b": b, "people": 16, "mean": m, "lo": m - 0.05, "hi": m + 0.05, "p": p}
             for a, b, m, p in (("echo_axes", "echo_2l", 0.08, 0.01), ("bar", "echo_2l", -0.01, 0.6), ("friends", "echo_2l", 0.02, 0.3))]
    return {
        "simulated": simulated,
        "coverage": {"people": 16, "two_visits": 15, "ratings_known": 200, "guesses": 150},
        "settings": {"again": {"witnesses": {k: w(v) for k, v in (("self", -0.1), ("friends", 0.1), ("echo_2l", 0.2), ("echo_axes", 0.0), ("together", 0.15), ("retest", 0.1))}, "duels": duels},
                     "elsewhere": {"witnesses": {"self": w(0.05)}}},
        "curve": {"crossings": {"echo_2l": {"friends": 9.6, "self": None}}},
        "gap": {"give": {"said": 0.6, "did": 0.5, "gap": 0.1, "lo": -0.02, "hi": 0.2, "p": 0.2}},
        "holier": {"give": {"difference": 0.1, "lo": 0.0, "hi": 0.2, "p": 0.07}},
    }


def test_the_sentences_say_what_the_data_say():
    f = PF.facts_of(_results(simulated=False))
    assert f["H1.holds"] and f["H1.sentence"].startswith("The two-layer echo predicted the next choice better than the one-layer echo")
    assert not f["H2.holds"] and f["H2.sentence"].startswith("The two-layer echo did not predict")
    assert "−0.010" in f["H2.sentence"], "the paper's minus sign"
    assert "ahead of the friends' +0.10" in f["EF.sentence"]
    assert "after 10 minutes" in f["cross.sentence"]


@pytest.mark.parametrize("args, message", [
    (["--ethics", "x", "--registry", "y"], "can only be a rehearsal"),
])
def test_a_simulated_group_cannot_be_written_as_the_papers_facts(tmp_path, args, message):
    path = tmp_path / "sim.json"
    path.write_text(json.dumps(_results(simulated=True)))
    out = subprocess.run([sys.executable, str(HERE / "pilot_facts.py"), str(path), *args], capture_output=True, text=True)
    assert out.returncode != 0 and message in out.stderr


def test_a_real_export_needs_its_approval_and_registry(tmp_path):
    path = tmp_path / "real.json"
    path.write_text(json.dumps(_results(simulated=False)))
    out = subprocess.run([sys.executable, str(HERE / "pilot_facts.py"), str(path)], capture_output=True, text=True)
    assert out.returncode != 0 and "--ethics" in out.stderr


def test_the_paper_shows_results_only_with_facts():
    sys.path.insert(0, str(HERE.parent / "paper"))
    build = importlib.import_module("build")
    text = "a\n<!-- pilot:results -->\nR {{p:x:s}}\n<!-- /pilot:results -->\n<!-- pilot:pending -->\nP\n<!-- /pilot:pending -->\nb"
    assert build.pilot_blocks(text, results=False) == "a\nP\nb"
    assert build.pilot_blocks(text, results=True) == "a\nR {{p:x:s}}\nb"

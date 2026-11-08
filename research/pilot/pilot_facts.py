"""
Study 3's numbers for the paper, from the pilot's own registered analysis (`analyze.py`), never typed by
hand. The paper's Study 3 results (research/paper/draft.template.md, the `pilot:results` blocks) are
filled from the file this writes.

    services/ml/.venv/bin/python research/pilot/analyze.py export.json      # → out/pilot-results.json
    python3 research/pilot/pilot_facts.py research/pilot/out/pilot-results.json \\
        --ethics "the … Research Ethics Committee (reference …)" --registry "OSF (https://osf.io/…)"
    python3 research/paper/build.py && python3 research/paper/page.py

A REAL export only. The facts file records where its numbers came from, and research/paper/build.py
refuses one that did not come from the world's export. It also refuses to be written without the
approval that a study of people needs. A simulated group can be written up only as a rehearsal, read by
`build.py --rehearsal` alone, whose page says so in red:

    python3 research/pilot/pilot_facts.py research/pilot/out/sim-16-1016-results.json --rehearsal
"""
import argparse
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
WITNESSES = ("self", "friends", "echo", "echo_axes", "echo_2l", "together", "retest", "traits", "twin")


def minus(text: str) -> str:
    """The paper's minus sign in a sentence's numbers, not a hyphen."""
    return re.sub(r"(?<![\w.])-(?=\.?\d)", "−", text)


def p_text(p: float) -> str:
    return "p < .001" if p < 0.001 else f"p = {p:.3f}".replace("0.", ".", 1)


def duel(results: dict, a: str, b: str) -> dict:
    """The registered comparison of witness b against a: `mean` is a's absolute error minus b's (positive: b is better)."""
    for d in results["settings"]["again"]["duels"]:
        if d["a"] == a and d["b"] == b:
            return d
    raise KeyError(f"no duel {a} against {b}")


def facts_of(results: dict) -> dict:
    cov = results["coverage"]
    again = results["settings"]["again"]["witnesses"]
    elsewhere = results["settings"]["elsewhere"]["witnesses"]
    f: dict = {
        "people": cov["people"],
        "completed": cov["two_visits"],
        "ratings_known": cov["ratings_known"],
        "guesses": cov["guesses"],
    }
    for w in WITNESSES:
        if w in again:
            for k in ("skill", "lo", "hi", "p", "people", "accuracy"):
                if again[w].get(k) is not None:
                    f[f"again.{w}.{k}"] = again[w][k]
        if w in elsewhere and elsewhere[w].get("skill") is not None:
            f[f"elsewhere.{w}.skill"] = elsewhere[w]["skill"]

    def comparison(key: str, a: str, b: str, better: str, not_better: str) -> None:
        d = duel(results, a, b)
        for k in ("mean", "lo", "hi", "p"):
            f[f"{key}.{k}"] = d[k]
        span = f"(difference in absolute error per choice {d['mean']:+.3f}, 95% interval {d['lo']:+.3f} to {d['hi']:+.3f}; one-sided {p_text(d['p'])})"
        f[f"{key}.holds"] = bool(d["p"] < 0.05 and d["mean"] > 0)
        f[f"{key}.sentence"] = f"{better if f[f'{key}.holds'] else not_better} {span}."

    comparison("H1", "echo_axes", "echo_2l", "The two-layer echo predicted the next choice better than the one-layer echo",
               "The two-layer echo did not predict the next choice reliably better than the one-layer echo")
    comparison("H2", "bar", "echo_2l", "The two-layer echo predicted the next choice better than the base rate",
               "The two-layer echo did not predict the next choice reliably better than the base rate")
    e, fr, se = again["echo_2l"]["skill"], again["friends"]["skill"], again["self"]["skill"]
    d = duel(results, "friends", "echo_2l")
    for k in ("mean", "lo", "hi", "p"):
        f[f"EF.{k}"] = d[k]
    ahead = "ahead of" if e > fr else ("level with" if abs(e - fr) < 1e-9 else "behind")
    f["EF.sentence"] = (f"Registered as an estimate (H3): the echo's skill was {e:+.2f}, {ahead} the friends' {fr:+.2f} "
                        f"(difference in absolute error {d['mean']:+.3f}, 95% interval {d['lo']:+.3f} to {d['hi']:+.3f}).")
    cross = results["curve"]["crossings"]["echo_2l"]
    xf, xs = cross.get("friends"), cross.get("self")
    f["cross.friends"], f["cross.self"] = xf, xs
    parts = []
    if xf is not None:
        parts.append(f"the friends' skill after {xf:.0f} minutes")
    if xs is not None:
        parts.append(f"the person's own words after {xs:.0f}")
    f["cross.sentence"] = ("Learning from the first visit alone, the echo reached " + " and ".join(parts) + "." if parts
                           else "Within the first visit alone, the echo did not reach the friends' or the person's own level.")
    g, h = results["gap"]["give"], results["holier"]["give"]
    f["gap.said"], f["gap.did"], f["gap.gap"], f["gap.lo"], f["gap.hi"], f["gap.p"] = g["said"], g["did"], g["gap"], g["lo"], g["hi"], g["p"]
    f["holier.difference"], f["holier.lo"], f["holier.hi"], f["holier.p"] = h["difference"], h["lo"], h["hi"], h["p"]
    f["gap.sentence"] = (f"On giving, people said they would give {g['said']:.2f} of their bread and gave {g['did']:.2f} "
                         f"(gap {g['gap']:+.2f}, 95% interval {g['lo']:+.2f} to {g['hi']:+.2f}; {p_text(g['p'])}). Their own forecasts ran "
                         f"{h['difference']:+.2f} further from what they did than their friends' did (95% interval {h['lo']:+.2f} to "
                         f"{h['hi']:+.2f}; {p_text(h['p'])}).")
    for k in [k for k in f if k.endswith("sentence")]:
        f[k] = minus(f[k])
    f["abstract"] = (f"**A world built to watch.** In ECHO, {cov['people']} friends played the same six situations on repeated visits. "
                     f"Their two-layer echo predicted their next choice with a skill of {e:+.2f}, against {fr:+.2f} for their friends' "
                     f"guesses and {se:+.2f} for their own words.")
    f["abstract"] = minus(f["abstract"])
    return f


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("results", help="analyze.py's results JSON")
    ap.add_argument("--ethics", help="who approved the study, with the reference (required for a real export)")
    ap.add_argument("--registry", help="where the registration was filed before the first visit (required for a real export)")
    ap.add_argument("--rehearsal", action="store_true", help="a simulated group: write the rehearsal file, never the paper's")
    args = ap.parse_args()
    path = Path(args.results).resolve()
    results = json.loads(path.read_text())
    simulated = bool(results.get("simulated"))
    if simulated and not args.rehearsal:
        ap.error("these results are a simulated group: they can only be a rehearsal (--rehearsal)")
    if not args.rehearsal and not (args.ethics and args.registry):
        ap.error("a real export needs --ethics (the approval and its reference) and --registry (where it was filed)")
    f = facts_of(results)
    f["source"] = "simulation" if args.rehearsal else "export"
    f["results_path"] = str(path)
    f["ethics"] = args.ethics or "[a rehearsal: no approval, no participants]"
    f["registry"] = args.registry or "[a rehearsal: not filed]"
    out = HERE / "runs" / ("pilot-facts-rehearsal.json" if args.rehearsal else "pilot-facts.json")
    out.write_text(json.dumps(f, indent=1, sort_keys=True))
    print(f"{len(f)} facts ({f['source']}) → {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

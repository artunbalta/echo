"""Command-line interface. Writes new private files only with an explicit --out."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import secrets
import sys

from .analysis import report
from .brief import markdown
from .simulate import synthetic
from .sensitivity import sensitivity
from .study import plan, next_scene, freeze, answer_sheet, load


def parser() -> argparse.ArgumentParser:
    root = argparse.ArgumentParser(description="ECHO next-choice study. Offline, local files only.")
    commands = root.add_subparsers(dest="mode", required=True)
    for cmd, info in (
        ("sensitivity", "check design precision with fixed model assumptions"),
        ("simulate", "rehearse with fabricated responses"),
        ("plan", "allocate empty slots before the first wave"),
        ("next", "print the next allowed scene for a consented slot"),
        ("lock", "freeze training and generate the blinded answer sheet"),
        ("score", "evaluate a frozen study against its original commitment"),
    ):
        p = commands.add_parser(cmd, help=info)
        if cmd == "sensitivity":
            p.add_argument("--pairs", type=int, default=60)
        elif cmd in ("simulate", "plan"):
            p.add_argument("--seed", type=int, default=710 if cmd == "simulate" else None)
            p.add_argument(
                "--pairs", type=int, default=60 if cmd == "simulate" else None, required=cmd == "plan"
            )
            p.add_argument("--external", action="store_true")
        else:
            p.add_argument("training", type=Path)
        if cmd == "simulate":
            p.add_argument("--independent", action="store_true", help="remove all personal signal")
            p.add_argument("--missing", type=float, default=0.05)
        if cmd in ("score", "simulate"):
            p.add_argument("--draws", type=int, default=2000)
            p.add_argument("--brief", action="store_true", help="emit a concise Turkish Markdown report")
        if cmd == "next":
            p.add_argument("--slot", type=int, required=True)
        if cmd == "score":
            p.add_argument("outcomes", type=Path)
            p.add_argument("--commitment", required=True, help="independently archived SHA-256")
        if cmd != "next":
            p.add_argument("--out", type=Path, required=cmd in ("plan", "lock"))
    return root


def execute(args) -> dict:
    if args.mode == "sensitivity":
        return sensitivity(args.pairs)
    if args.mode == "simulate":
        data, sheet = synthetic(args.pairs, args.seed, args.external, args.independent, args.missing)
        result = report(data, sheet, sheet["seal"], args.draws)
        result["rehearsal"] = {
            "warning": "SIMULATION ONLY. No participants, no validation of the game.",
            "seed": args.seed,
            "independent": args.independent,
            "missing": args.missing,
        }
        return result
    if args.mode == "plan":
        return plan(
            args.pairs, args.seed if args.seed is not None else secrets.randbits(128), args.external
        )
    data = load(args.training)
    if args.mode == "next":
        return {"scene": next_scene(data, args.slot)}
    if args.mode == "lock":
        return answer_sheet(freeze(data))
    return report(data, load(args.outcomes), args.commitment, args.draws)


def main() -> int:
    cli = parser()
    args = cli.parse_args()
    try:
        result = execute(args)
        text = (
            markdown(result)
            if getattr(args, "brief", False)
            else json.dumps(result, indent=2, sort_keys=True, allow_nan=False) + "\n"
        )
        path = getattr(args, "out", None)
        if path:
            # Keep the plan and answer sheet private on a multi-user machine.
            with path.open("x", encoding="utf-8") as target:
                path.chmod(0o600)
                target.write(text)
        else:
            sys.stdout.write(text)
        if args.mode == "lock":
            print("Archive this commitment independently before testing:", result["seal"], file=sys.stderr)
        return 0
    except OSError:
        cli.error("cannot read input or create a fresh output file")
    except (ValueError, RecursionError) as exc:
        cli.error("invalid JSON" if isinstance(exc, (json.JSONDecodeError, UnicodeError)) else str(exc))


if __name__ == "__main__":
    raise SystemExit(main())

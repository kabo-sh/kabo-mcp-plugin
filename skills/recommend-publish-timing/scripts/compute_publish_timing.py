#!/usr/bin/env python3
"""Run the six compute steps of a `timing` run in order, as one command.

The steps are the same scripts with the same arguments the procedure used to list one per line:
assemble the snapshot, project the history, build the request, run the engine, validate the
recommendation (printing it), and build the proposed schedule. Running them as one command lets the
Envelope placement and the whole computation go in one step of the host model: a host that runs
steps as a stage caps a stage at eight steps, and staging each result, placing each operation and
six separate compute steps did not fit. Nothing here decides anything; each step's output is printed
under its name, and the first step that fails stops the run with that step's exit status.
"""

from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

sys.dont_write_bytecode = True

SCRIPTS = Path(__file__).resolve().parent


def steps(args: argparse.Namespace) -> list[tuple[str, list[str]]]:
    return [
        ("build_history_snapshot.py", ["--snapshot-dir", "snapshot", "--output", "analysis/snapshot.json",
                                       "--platform", args.platform, "--window", args.window]),
        ("project_publish_history.py", ["--channel-snapshot", "analysis/snapshot.json",
                                        "--content-format", args.content_format, "--account-ref", args.account_ref,
                                        "--profile-envelope", f"snapshot/{args.profile_envelope}",
                                        "--output", "analysis/publish_history.json"]),
        ("build_publish_request.py", ["--intent", "analysis/intent.json", "--history", "analysis/publish_history.json",
                                      "--output", "analysis/publish_request.json"]),
        ("compute_timing.py", ["analysis/publish_request.json", "analysis/publish_history.json", "--full",
                               "--run-id", args.run_id, "--generated-at", args.now,
                               "--output", "analysis/publish_recommendation.json"]),
        ("validate_publish_recommendation.py", ["analysis/publish_recommendation.json", "analysis/publish_history.json",
                                                "analysis/publish_request.json", "--print"]),
        ("build_publish_schedule.py", ["analysis/publish_recommendation.json", "--draft-ref", args.draft_ref,
                                       "--now", args.now, "--output", "analysis/publish_schedule.json"]),
    ]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--platform", required=True, choices=["instagram", "youtube", "tiktok"])
    parser.add_argument("--window", default="auto")
    parser.add_argument("--content-format", required=True)
    parser.add_argument("--account-ref", required=True)
    parser.add_argument("--profile-envelope", required=True, help="file name under snapshot/")
    parser.add_argument("--run-id", required=True)
    parser.add_argument("--now", required=True, help="the current UTC instant, ISO form")
    parser.add_argument("--draft-ref", required=True)
    args = parser.parse_args()
    for script, arguments in steps(args):
        print(f"== {script}", flush=True)
        done = subprocess.run([sys.executable, str(SCRIPTS / script), *arguments], check=False)
        if done.returncode != 0:
            print(f"== {script} failed with exit status {done.returncode}; the steps after it did not run", flush=True)
            return done.returncode
    return 0


if __name__ == "__main__":
    sys.exit(main())

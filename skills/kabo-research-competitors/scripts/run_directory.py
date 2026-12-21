"""Shared workspace and evidence boundaries for every mode."""
import os
from pathlib import Path


def run_dir():
    raw = os.environ.get("KABO_STATIC_RUN_DIR")
    if raw:
        run = Path(raw).resolve(strict=True)
    else:
        # The host does not necessarily keep environment variables between commands; commands all run inside the run directory, so search upward from the current directory for this run's marker.
        here = Path.cwd().resolve()
        run = next((path for path in (here, *here.parents) if (path / ".static-run.json").is_file()), None)
        if run is None:
            raise ValueError("Set KABO_STATIC_RUN_DIR to this request's reserved directory, or run the command from inside it")
    if not (run / ".static-run.json").is_file():
        raise ValueError("Not a reserved static Skill run")
    # Some hosts keep only files between two executions and not empty directories (the Web Agent sandbox workspace): the empty subdirectories created by init
    # are gone by the next step. Complete them on every entry into the run directory; existing ones are left untouched.
    for name in ("snapshot", "snapshot/.host-evidence", "analysis", "report", "owner", "host-results"):
        (run / name).mkdir(mode=0o700, parents=True, exist_ok=True)
    return run


def require_target(target):
    run = run_dir()
    target = Path(target).resolve()
    if run not in target.parents:
        raise ValueError("Evidence destination must belong to the current run")
    return target

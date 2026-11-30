#!/usr/bin/env python3
"""Check and render the before-posting edit plan: stage scores and a timed edit list from footage already shot.

A creator about to post their own edit asks whether the opening holds, how to order the shots, for a score and for a
cut plan. "Recut uses the footage already shot" used to be a sentence in a decision label, and nothing held a plan to
it: a plan could name a moment past the end of the video, or footage nobody had filmed. Here every row of the edit
list names the segment of an uploaded video it takes, and that segment must exist inside that video.

    python3 edit_plan.py check   --plan analysis/edit_plan.json --evidence analysis/content_evidence.json [--analysis <video_analysis.json>]
    python3 edit_plan.py append  --plan analysis/edit_plan.json --evidence analysis/content_evidence.json --report <report.md>
    python3 edit_plan.py compare --run <run directory> --run <run directory> [--run ...] [--plan <combined plan.json>]

The plan (references/edit-plan.schema.json):

- `version`: this video's label (the creator's own name for it, else A, B, C in upload order);
- `title`: the section heading, in the creator's language;
- `scores`: the four content stages of the default method (opening, middle, close, craft), each once, an integer
  from 1 to 10 with a short reason in the creator's language and the `observations.<id>` it rests on. There is no
  single total, for the reason `composite_score` stays null: the stages rank the same videos differently;
- `edit_list`: the new cut in order. Each row is `[start_s, end_s]` in the new cut, an `action` (keep, move, trim,
  or cut, which has no place in the new cut), the `source` segment `{version, start_s, end_s}` it takes, and a note
  in the creator's language. Placed rows run back to back from 0, each as long as its source segment.

`compare` puts the versions' scores side by side on the same four stages; a combined plan (`--plan`) may take
segments from any of the compared versions, and each must exist inside the version it names.
Exit codes: 0 ok, 1 the plan breaks a rule (each printed as `ERROR:`), 2 a usage or file problem.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from render_video_report import timecode  # noqa: E402

SCHEMA_VERSION = "edit-plan.v1"
PLAN = "analysis/edit_plan.json"
# The four content stages of the default method, in its order; `performance` is about numbers an unposted video
# does not have.
STAGES = ("opening", "middle", "close", "craft")
ACTIONS = ("keep", "move", "trim", "cut")
SCORE_MIN, SCORE_MAX = 1, 10
MAX_ROWS = 40
MAX_VERSIONS = 3
# Seconds two recorded times may differ by and still be the same moment (rounding of recorded times).
TOLERANCE_S = 0.05
REASON_COLUMNS = 160
NOTE_COLUMNS = 200
OBSERVATION_REF = re.compile(r"^observations\.(.+)$")


def columns(text: str) -> int:
    import unicodedata
    return sum(2 if unicodedata.east_asian_width(char) in ("W", "F") else 1 for char in text)


def number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def load(path: Path) -> dict[str, Any]:
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise SystemExit(f"{path} does not exist; write it first")
    except json.JSONDecodeError as error:
        raise SystemExit(f"{path} is not valid JSON: {error}")
    if not isinstance(value, dict):
        raise SystemExit(f"{path} must hold a JSON object")
    return value


class Video:
    """What the plan may take from one uploaded video: its length and the spans its frames show."""

    def __init__(self, label: str, evidence: dict[str, Any]):
        self.label = label
        media = evidence.get("media") or {}
        frames = evidence.get("frames") or {}
        duration = media.get("duration_s")
        # Without a probed duration the latest recorded moment bounds the video: a segment past it cannot be shown
        # to exist, so it is refused rather than trusted.
        if number(duration) and duration > 0:
            self.duration, self.bound = float(duration), "duration"
        else:
            moments = [float(item["t_seconds"]) for item in frames.get("items") or [] if number(item.get("t_seconds"))]
            moments += [float(cue["end_s"]) for cue in (evidence.get("transcript") or {}).get("cues") or []
                        if isinstance(cue, dict) and number(cue.get("end_s"))]
            self.duration, self.bound = (max(moments), "last recorded moment") if moments else (None, None)
        spans = frames.get("viewed_spans")
        self.viewed = spans if isinstance(spans, list) else None

    def seen(self, start: float, end: float) -> bool:
        if self.viewed is None:
            return True
        return any(isinstance(span, list) and len(span) == 2 and span[0] - TOLERANCE_S < end
                   and start < span[1] + TOLERANCE_S for span in self.viewed)


def observation_ids(analysis: dict[str, Any] | None) -> set[str] | None:
    if analysis is None:
        return None
    return {str(item.get("observation_id")) for item in analysis.get("observations") or [] if isinstance(item, dict)}


def plan_errors(plan: dict[str, Any], videos: dict[str, Video], *, own: str | None,
                observations: set[str] | None, combined: bool = False) -> list[str]:
    """Every rule the plan breaks. `own` is the label the plan must carry (None for a combined plan)."""
    errors: list[str] = []
    allowed = {"schema_version", "version", "title", "scores", "edit_list"}
    errors += [f"the plan carries unknown field {key}" for key in plan if key not in allowed]
    if plan.get("schema_version") != SCHEMA_VERSION:
        errors.append(f"schema_version must be {SCHEMA_VERSION}")
    label = plan.get("version")
    if not isinstance(label, str) or not label.strip() or len(label) > 24:
        errors.append("version must be this video's label: a short non-empty string (the creator's name for it, "
                      "else A, B, C in upload order)")
    elif own is not None and label != own:
        errors.append(f"version is {label!r}, but this run's video is {own!r}")
    if not isinstance(plan.get("title"), str) or not plan["title"].strip():
        errors.append("title must be the section heading, in the creator's language")
    errors += score_errors(plan.get("scores"), observations, combined)
    errors += list_errors(plan.get("edit_list"), videos)
    return errors


def score_errors(scores: Any, observations: set[str] | None, combined: bool) -> list[str]:
    if combined:
        return [] if scores is None else ["a combined plan carries no scores: each version's own plan scores it"]
    if not isinstance(scores, list):
        return [f"scores must list the four stages ({', '.join(STAGES)}), each once"]
    errors: list[str] = []
    stages = [row.get("stage") if isinstance(row, dict) else None for row in scores]
    if sorted(map(str, stages)) != sorted(STAGES):
        errors.append(f"scores must list the four stages ({', '.join(STAGES)}), each once; got {stages}")
    for index, row in enumerate(scores):
        if not isinstance(row, dict):
            errors.append(f"scores[{index}] must be an object")
            continue
        where = f"scores[{index}] ({row.get('stage')})"
        errors += [f"{where} carries unknown field {key}" for key in row
                   if key not in {"stage", "label", "score", "reason", "evidence_refs"}]
        score = row.get("score")
        if not isinstance(score, int) or isinstance(score, bool) or not SCORE_MIN <= score <= SCORE_MAX:
            errors.append(f"{where}.score must be a whole number from {SCORE_MIN} to {SCORE_MAX}")
        for key in ("label", "reason"):
            if not isinstance(row.get(key), str) or not row[key].strip():
                errors.append(f"{where}.{key} must be non-empty text in the creator's language")
        if isinstance(row.get("reason"), str) and columns(row["reason"]) > REASON_COLUMNS:
            errors.append(f"{where}.reason is {columns(row['reason'])} display columns; the limit is {REASON_COLUMNS}")
        refs = row.get("evidence_refs")
        if not isinstance(refs, list) or not refs:
            errors.append(f"{where}.evidence_refs must cite at least one observations.<id>")
            continue
        for ref in refs:
            matched = OBSERVATION_REF.fullmatch(ref) if isinstance(ref, str) else None
            if matched is None:
                errors.append(f"{where} cites {ref!r}; a score cites observations.<id>")
            elif observations is not None and matched.group(1) not in observations:
                errors.append(f"{where} cites unknown observation {ref}")
    return errors


def list_errors(rows: Any, videos: dict[str, Video]) -> list[str]:
    if not isinstance(rows, list) or not rows:
        return ["edit_list must hold the new cut, at least one row"]
    if len(rows) > MAX_ROWS:
        return [f"edit_list has {len(rows)} rows; at most {MAX_ROWS}: merge neighbouring rows that keep footage as is"]
    errors: list[str] = []
    cursor = 0.0
    placed = 0
    for index, row in enumerate(rows):
        where = f"edit_list[{index}]"
        if not isinstance(row, dict):
            errors.append(f"{where} must be an object")
            continue
        errors += [f"{where} carries unknown field {key}" for key in row
                   if key not in {"start_s", "end_s", "action", "source", "note"}]
        action = row.get("action")
        if action not in ACTIONS:
            errors.append(f"{where}.action is {action!r}, not one of: {', '.join(ACTIONS)}")
            continue
        if not isinstance(row.get("note"), str) or not row["note"].strip():
            errors.append(f"{where}.note must say, in the creator's language, what this row does and why")
        elif columns(row["note"]) > NOTE_COLUMNS:
            errors.append(f"{where}.note is {columns(row['note'])} display columns; the limit is {NOTE_COLUMNS}")
        source = row.get("source")
        if not isinstance(source, dict):
            errors.append(f"{where}.source must name the existing segment: {{version, start_s, end_s}}")
            continue
        errors += [f"{where}.source carries unknown field {key}" for key in source
                   if key not in {"version", "start_s", "end_s"}]
        video = videos.get(source.get("version")) if isinstance(source.get("version"), str) else None
        start, end = source.get("start_s"), source.get("end_s")
        if video is None:
            names = ", ".join(sorted(videos))
            errors.append(f"{where}.source.version is {source.get('version')!r}; only footage from the uploaded "
                          f"video(s) can be used ({names}). A segment of another version goes in the comparison's "
                          "combined plan" if len(videos) == 1 else
                          f"{where}.source.version is {source.get('version')!r}; only footage from the uploaded "
                          f"videos can be used ({names})")
        if not (number(start) and number(end) and 0 <= start < end):
            errors.append(f"{where}.source needs 0 <= start_s < end_s, in seconds of that video")
            continue
        if video is not None:
            if video.duration is None:
                errors.append(f"{where}: the length of {video.label} is unknown, so no segment of it can be shown to "
                              "exist")
            elif end > video.duration + TOLERANCE_S:
                errors.append(f"{where}.source ends at {end:g}s, past the end of {video.label} "
                              f"({video.duration:g}s, its {video.bound}): only footage already in the video can be used")
            if action != "keep" and not video.seen(float(start), float(end)):
                errors.append(f"{where} would {action} {start:g}–{end:g}s of {video.label}, which no frame shows: "
                              "keep it where it is, or leave the change out")
        out_start, out_end = row.get("start_s"), row.get("end_s")
        if action == "cut":
            if out_start is not None or out_end is not None:
                errors.append(f"{where} is a cut: it has no place in the new cut, so start_s and end_s are null")
            continue
        placed += 1
        if not (number(out_start) and number(out_end) and out_start < out_end):
            errors.append(f"{where} needs start_s < end_s: where the segment sits in the new cut")
            continue
        if abs(out_start - cursor) > TOLERANCE_S:
            errors.append(f"{where} starts at {out_start:g}s of the new cut; the previous row ends at {cursor:g}s "
                          "(rows run back to back from 0)")
        if abs((out_end - out_start) - (end - start)) > TOLERANCE_S:
            errors.append(f"{where} lasts {out_end - out_start:g}s in the new cut but its source segment lasts "
                          f"{end - start:g}s: a row is its source segment, moved or not, never stretched")
        cursor = float(out_end)
    if not placed:
        errors.append("edit_list cuts everything: the new cut needs at least one row that is not a cut")
    return errors


def rows_markdown(rows: list[dict[str, Any]], show_version: bool) -> list[str]:
    lines, number_ = [], 0
    for row in rows:
        source = row["source"]
        segment = f"{timecode(source['start_s'])}–{timecode(source['end_s'])}"
        if show_version:
            segment = f"{source['version']} {segment}"
        if row["action"] == "cut":
            lines.append(f"- ~~{segment}~~ {row['note'].strip()}")
            continue
        number_ += 1
        lines.append(f"{number_}. [{timecode(row['start_s'])}–{timecode(row['end_s'])}] ← {segment} · "
                     f"{row['note'].strip()}")
    return lines


def section(plan: dict[str, Any]) -> str:
    lines = [f"## {plan['title'].strip()}", ""]
    for stage in STAGES:
        row = next(item for item in plan.get("scores") or [] if item.get("stage") == stage)
        lines.append(f"- **{row['label'].strip()}** {row['score']}/10 · {row['reason'].strip()}")
    lines.append("")
    rows = plan["edit_list"]
    versions = {row["source"]["version"] for row in rows}
    lines += rows_markdown(rows, show_version=len(versions) > 1)
    return "\n".join(lines) + "\n"


def print_errors(errors: list[str]) -> int:
    for message in errors:
        print(f"ERROR: {message}")
    return 1 if errors else 0


def own_label(plan: dict[str, Any]) -> str:
    label = plan.get("version")
    return label if isinstance(label, str) and label.strip() else "this video"


def check(args: argparse.Namespace) -> int:
    plan = load(args.plan)
    video = Video(own_label(plan), load(args.evidence))
    analysis = load(args.analysis) if args.analysis else None
    errors = plan_errors(plan, {video.label: video}, own=video.label, observations=observation_ids(analysis))
    if errors:
        return print_errors(errors)
    print(json.dumps({"status": "ok", "version": video.label, "rows": len(plan["edit_list"])}))
    return 0


def append(args: argparse.Namespace) -> int:
    plan = load(args.plan)
    video = Video(own_label(plan), load(args.evidence))
    errors = plan_errors(plan, {video.label: video}, own=video.label, observations=None)
    if errors:
        return print_errors(errors)
    report = args.report.read_text(encoding="utf-8")
    args.report.write_text(report.rstrip("\n") + "\n\n" + section(plan), encoding="utf-8")
    return 0


def compare(args: argparse.Namespace) -> int:
    runs = [Path(run).resolve() for run in args.run]
    if not 2 <= len(runs) <= MAX_VERSIONS:
        print(f"compare takes 2 to {MAX_VERSIONS} runs, one per uploaded version", file=sys.stderr)
        return 2
    plans, videos, errors = [], {}, []
    for run in runs:
        plan = load(run / PLAN)
        label = own_label(plan)
        if label in videos:
            errors.append(f"two versions are both labelled {label!r}: give each its own label")
            continue
        video = Video(label, load(run / "analysis" / "content_evidence.json"))
        analysis_path = run / "analysis" / "video_analysis.json"
        analysis = load(analysis_path) if analysis_path.exists() else None
        errors += [f"{label}: {message}" for message in
                   plan_errors(plan, {label: video}, own=label, observations=observation_ids(analysis))]
        plans.append(plan)
        videos[label] = video
    combined = load(args.plan) if args.plan else None
    if combined is not None:
        errors += [f"combined plan: {message}" for message in
                   plan_errors(combined, videos, own=None, observations=None, combined=True)]
    if errors:
        return print_errors(errors)
    labels = [own_label(plan) for plan in plans]
    lines = ["| | " + " | ".join(labels) + " |", "|---|" + "---:|" * len(labels)]
    for stage in STAGES:
        rows = [next(item for item in plan["scores"] if item["stage"] == stage) for plan in plans]
        best = max(row["score"] for row in rows)
        cells = [f"**{row['score']}**" if row["score"] == best and len(set(r["score"] for r in rows)) > 1
                 else str(row["score"]) for row in rows]
        lines.append(f"| {rows[0]['label'].strip()} | " + " | ".join(cells) + " |")
    text = "\n".join(lines) + "\n"
    if combined is not None:
        text += f"\n## {combined['title'].strip()}\n\n" + "\n".join(rows_markdown(combined["edit_list"], True)) + "\n"
    sys.stdout.write(text)
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest="command", required=True)
    one = sub.add_parser("check", help="check this run's plan against its own video")
    one.add_argument("--plan", type=Path, required=True)
    one.add_argument("--evidence", type=Path, required=True)
    one.add_argument("--analysis", type=Path)
    add = sub.add_parser("append", help="append the checked plan to the rendered report")
    add.add_argument("--plan", type=Path, required=True)
    add.add_argument("--evidence", type=Path, required=True)
    add.add_argument("--report", type=Path, required=True)
    many = sub.add_parser("compare", help="score two or three finished version runs side by side")
    many.add_argument("--run", action="append", required=True)
    many.add_argument("--plan", type=Path, help="a combined plan that may take segments from every compared version")
    args = parser.parse_args()
    try:
        return {"check": check, "append": append, "compare": compare}[args.command](args)
    except SystemExit as error:
        if isinstance(error.code, str):
            print(error.code, file=sys.stderr)
            return 2
        raise


if __name__ == "__main__":
    raise SystemExit(main())

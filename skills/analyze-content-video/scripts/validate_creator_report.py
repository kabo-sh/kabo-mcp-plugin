#!/usr/bin/env python3
"""Reject internal machine identifiers and billing metadata in Creator-facing Markdown.

Report structure is validated upstream. Heading wording alone cannot establish
billing or audit semantics; review those with the Skill delivery rules rather
than a localized phrase blacklist.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import report_locale  # noqa: E402

# The diagnosis report finish_diagnosis.py renders; its delivered result sits in the run's analysis/ folder.
DIAGNOSIS_REPORT = "VIDEO_DIAGNOSIS.md"


FORBIDDEN = {
    "internal artifact name": re.compile(
        r"(?:VIDEO_ANALYSIS_FULL|video_analysis\.json|content_evidence\.json|\.schema\.json)",
        re.IGNORECASE,
    ),
    # `credits?` on its own matched the word anywhere, which is fine in a Chinese report and
    # wrong in an English one: "Always credit the original creator" is the correct instruction
    # for a third-party teardown, and it came back flagged as billing metadata. What is forbidden
    # is what a run cost, so the pattern asks for the billing sense.
    "provider or cost metadata": re.compile(
        r"(?:credits?_charged"
        r"|\bcredits?[ _-](?:charged|used|spent|cost|remaining|balance)\b"
        r"|\b(?:charged|used|spent|cost|costs|remaining)\s+(?:\d+\s+)?credits?\b"
        # The label form. A run's cost reaches a document as a table row or a field label far
        # more often than as a sentence: "Cost: 5 credits", "Charged: 5", "Credits: 5".
        r"|\b(?:cost|costs|charged|used|spent|remaining|balance)\s*:\s*\d*\s*credits?\b"
        r"|\bcredits?\s*:\s*\d"
        r"|token cost|connector_id|provider_id)",
        re.IGNORECASE
    ),
    "runtime status": re.compile(
        r"(?:all (?:five|\d+|the) outputs? (?:are |were )?written|validators?_passed|"
        r"validation (?:passed|status)|full detail, evidence and formulas)",
        re.IGNORECASE,
    ),
    "internal field name": re.compile(
        r"(?:must_not_assume|evidence_completeness|subject_state|causal_limits|media_coverage|"
        r"deterministic\.(?:hook|sustain)_stage|verdict\s*[=:]\s*unassessed)",
        re.IGNORECASE,
    ),
}


# A bold label whose text starts with the same label again: "**Comment l'éviter** : Comment l’éviter : ...". The
# renderer strips a label the model already wrote, and a variant it did not recognise reached a creator.
_LABELLED = re.compile(r"\*\*([^*\n]{2,80}?)\*\*\s*[:\uff1a]?\s*(.*)")
_APOSTROPHES = str.maketrans({"\u2019": "'", "\u2018": "'", "\u02bc": "'", "\uff07": "'", "`": "'"})


def _bare(text: str) -> str:
    return re.sub(r"[\W_]+", " ", text.translate(_APOSTROPHES)).casefold().strip()


def repeated_labels(text: str) -> list[str]:
    """Each bold label whose own text starts with that label again, ignoring case, quotes, emphasis and punctuation."""
    found = []
    for line in text.splitlines():
        match = _LABELLED.search(line)
        # A bold timecode ("**[0:03]** — ...") is a position, not a label.
        if not match or match.group(1).lstrip().startswith("["):
            continue
        label, rest = _bare(match.group(1)), _bare(match.group(2))
        if not label or not rest.startswith(label):
            continue
        # A word must end where the label ends ("Shot: Shotgun" is not a repeat); scripts written without spaces
        # between words have no such edge.
        if len(rest) == len(label) or rest[len(label)] == " " or ord(label[-1]) >= 0x2E80:
            found.append(match.group(1).strip())
    return found


def validate(text: str) -> list[str]:
    errors = [label for label, pattern in FORBIDDEN.items() if pattern.search(text)]
    errors += [f"the label {label!r} printed twice in a row (\"**{label}**: {label} ...\"); start the text after a "
               "label with the point itself" for label in dict.fromkeys(repeated_labels(text))]
    return errors


def delivery(report: Path) -> str:
    """`as_is` when the printed report can reach the creator unchanged, `translate` when part of it is still in
    English for a creator whose language the renderer does not cover. Only a rendered diagnosis can need it: its
    labels and derived lines come from the renderer, in the creator view's language only for the languages
    report_locale.py renders. A craft teardown is written by the model in the creator's language: always as is."""
    if report.name != DIAGNOSIS_REPORT:
        return "as_is"
    result = report.resolve().parent.parent / "analysis" / "creator-task-result.json"
    try:
        view = json.loads(result.read_text(encoding="utf-8")).get("creator_view")
    except (OSError, ValueError, AttributeError):
        # Without the delivered result the language is unknown: leave the check to the model.
        return "translate"
    return "as_is" if report_locale.rendered(view) else "translate"


def main() -> int:
    """Validate the report, optionally returning its original UTF-8 bytes."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("report", type=Path)
    parser.add_argument("--emit-report", action="store_true",
                        help="Return the report body on stdout only after this final check succeeds.")
    args = parser.parse_args()
    raw = args.report.read_bytes()
    text = raw.decode("utf-8")
    errors = validate(text)
    if errors:
        for error in errors:
            print(f"ERROR: Creator-facing report contains {error}")
        return 1
    if args.emit_report:
        sys.stdout.buffer.write(raw)
        # In real runs the final reply to a short question ("why did it go viral") is often summarized by the model into a few lines: the end of the report states directly how to deliver it.
        print(("" if raw.endswith(b"\n") else "\n") + f"creator_report: {args.report.resolve()}")
        # Read by the host: as_is lets it deliver the printed report itself; translate leaves the reply to the model.
        print(f"report_delivery: {delivery(args.report)}")
        # SKILL.md delivery forbids file paths in the reply: both lines above are for the run's record only.
        print('Your reply is this report, even when the question was short: at most one short sentence of your own, then the report above complete and unchanged (translated only where the Skill says). The creator_report and report_delivery lines are for this run\'s record: leave them, and every file path, out of the reply.')
    else:
        print("OK: Creator-facing video report contains no forbidden internal identifiers or metadata")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

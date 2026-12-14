#!/usr/bin/env python3
"""Wrap the creator-facing view in the delivery envelope this run already knows how to fill.

The model used to write the envelope too: the version string, the result id, the task name, the
status, the identity block, the timestamp index and the follow-up list. Measured 2026-09-23, that
was about a quarter of a 5.9 KB object it spent 57 seconds typing, and none of it was a judgement
-- every value is either a constant, a copy of the request, or the timestamp of an observation the
analysis already carries. Three real runs wrote three different shapes of it, and two spellings of
`status` are on disk right now, because nothing checked a part nobody was reading.

What stays the model's is the reading -- the headline, summary, cards and next actions, in the
creator's language -- plus the decision and follow-up options. The source note is derived only from recorded
sampling and citation facts; an authored note never overrides those facts.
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
from creator_measurement_basis import canonical_note, image_note, note_language, note_matches
from report_locale import LOCALES, listen_note, quick_read

SCHEMA_VERSION = "creator-task-result.v2-final"
TASK = "analyze_content_video"
# One spelling. `partial` and `completed_partial` are both on disk from runs that each invented it.
COMPLETE, PARTIAL = "complete", "partial"
# What the delivery is made of. The shape gate checks the same list; naming it here moves the
# failure to the step that can still be fixed cheaply.
VIEW_REQUIRED = ("language", "headline", "summary", "data_note", "cards", "next_actions")
NEXT_ACTIONS_MIN = 1
NEXT_ACTIONS_MAX = 3
FRAME_PREFIX = "frame-"


def load(path: Path) -> dict[str, Any]:
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise SystemExit(f"{path} does not exist; write it before building the result")
    except json.JSONDecodeError as error:
        raise SystemExit(f"{path} is not valid JSON: {error}")
    if not isinstance(value, dict):
        raise SystemExit(f"{path} must hold a JSON object")
    return value


def record(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def view_contract(analysis: dict[str, Any] | None, subject: str | None = None) -> dict[str, Any]:
    """Describe the author input using the same constraints as the delivery gate.

    With no analysis it is the contract before the judgment exists, for a view written in the same response as the
    judgment (the one-pass path): the cards then cite the observations that judgment holds, and the decision is chosen
    from the run's ownership state, which section 3 of the brief names."""
    from validate_creator_shape import (
        CARD_REQUIRED, CARD_COUNT, CARD_ROLES, LINES_PER_CARD, FIELD_LIMITS, REPORT_LIMIT,
        DETAILED_FIELD_LIMITS, DETAILED_REPORT_LIMIT, CHANGE_CARD, CHANGE_HOOK_MIN, CHANGE_HOOK_MAX,
        OBSERVATION_REF, DECISIONS, OWN_STATES, decisions_for, FIELD_TARGETS, REPORT_TARGET, HOOKS_TARGET,
        NEXT_ACTIONS_TARGET,
    )
    observations = None if analysis is None else analysis.get("observations")
    if analysis is not None and (not isinstance(observations, list) or not observations):
        raise SystemExit("view author contract requires analysis.observations to be a non-empty array")
    identifiers = []
    for index, observation in enumerate(observations or []):
        identifier = record(observation).get("observation_id")
        if not isinstance(identifier, str) or not identifier.strip():
            raise SystemExit(f"analysis.observations[{index}].observation_id must be a non-empty string")
        matched = OBSERVATION_REF.fullmatch(f"observations.{identifier}")
        if matched is None or matched.group(1) != identifier:
            raise SystemExit(f"analysis.observations[{index}].observation_id cannot be referenced exactly")
        if identifier in identifiers:
            raise SystemExit(f"analysis has duplicate observation_id {identifier!r}; references are ambiguous")
        identifiers.append(identifier)
    subject = (analysis or {}).get("subject_state") or subject
    allowed = decisions_for(subject) if subject else {key: value for group in DECISIONS.values()
                                                      for key, value in group.items()}
    by_state = None if subject else {
        "own_published, own_unpublished": list(decisions_for("own_published")),
        "third_party, unknown": list(decisions_for("unknown"))}
    def columns(limits: dict[str, int], whole: int) -> dict[str, int]:
        return {"headline": limits["headline"], "summary": limits["summary"],
                "cards[].why_for_you": limits["card.why_for_you"], "cards[].action": limits["card.action"],
                "cards[].hooks[].purpose": limits["hook.purpose"],
                "cards[].hooks[].visual_direction": limits["hook.visual_direction"],
                "next_actions[]": limits["next_action"], "scores basis": limits["score.basis"],
                "whole report": whole}
    own = subject in OWN_STATES
    framing = ("Whose video it is (section 3 of the brief) picks the values: keep, recut or replace for the creator's "
               "own video; otherwise choose borrow or skip only when the creator's own words say they want to learn "
               "from it, copy it or make one like it, and neutral otherwise (a bare link, \"analyze this\", \"why did "
               "this go viral\" state no such wish). The choice sets the report's framing and its labels."
               if not subject else
               "The creator's own video: diagnose it and say what to change." if own else
               "Not the creator's own video. Choose borrow or skip only when the creator's own words say they want to "
               "learn from it, copy it or make one like it; otherwise choose neutral (a bare link, \"analyze this\", "
               "\"why did this go viral\" state no such wish). The choice sets the report's framing and its labels.")
    return {
        "title": "Creator view author contract (not a complete JSON Schema)",
        "document": {
            "decision": {"type": "string", "required": True,
                         "allowed": allowed,
                         **({"allowed_by_ownership": by_state} if by_state else {}),
                         "meaning": "The one decision the report stands on, for this ownership state "
                                    f"({subject or 'allowed_by_ownership'}); cards 2 and 3 carry the detail. {framing}"},
            "length": {"type": "string", "required": False, "allowed": {
                "standard": "The default: the whole report within the standard limits below.",
                "detailed": "Only when the creator's own words ask for a detailed, complete or in-depth version: the "
                            "same shape with detailed_display_column_limits in place of every standard limit, the "
                            "inline ones included. Never after a quick first read of a long video."}},
            "creator_view": "object described below"},
        "creator_view": {
            "required": [key for key in VIEW_REQUIRED if key != "data_note"],
            "derived_read_only": {"data_note": f"The builder derives one sampling line from evidence and card citations, in the creator's language for zh, en, {', '.join(sorted(LOCALES))} and in English otherwise. Omit this field; it never records how many pixels were viewed.",
                                  "listen_note": "For a local file whose sound was measured but heard by no whole-video viewing, the builder adds one line asking the creator to listen for what the measurement found: the music's fit and track when other sound plays, sung or spoken when words play over music, the voice when speech was heard, the effects when there are cuts or onsets. Omit this field and do not repeat it in a card."},
            "strings": [key for key in VIEW_REQUIRED if key not in ("cards", "next_actions", "data_note")],
            "language": "The creator's language as a BCP 47 tag such as zh-CN or en: the language of the creator's own messages in this conversation, never the video's language. A bare link carries none of their words: use their earlier messages, and en when there are none. "
                        f"The primary subtag picks the report's own labels and data_note: zh, en, {', '.join(sorted(LOCALES))} render in that language; any other renders them in English.",
            "cards": {
                "count": CARD_COUNT, "roles_in_order": list(CARD_ROLES),
                "required": list(CARD_REQUIRED),
                "strings": [key for key in CARD_REQUIRED if key != "evidence_refs"],
                "why_for_you": {"type": "string", "nonempty_lines": LINES_PER_CARD,
                                "max_display_columns": FIELD_LIMITS["card.why_for_you"],
                                "target_display_columns": FIELD_TARGETS["card.why_for_you"],
                                "limits_note": "Inline limits here are the standard ones; a detailed view uses "
                                               "detailed_display_column_limits.",
                                "pairing": "The same line index pairs strength, supported weakness, and next change."},
                "action": {"type": "string", "max_display_columns": FIELD_LIMITS["card.action"],
                           "target_display_columns": FIELD_TARGETS["card.action"],
                           "label": "The report prints its own label before each action, and a heading over each "
                                    "card is yours: start no action or line with a label, and never use one as a "
                                    "heading."},
                "evidence_refs": ({"type": "array of strings", "at_least_one_from":
                                   [f"observations.{identifier}" for identifier in identifiers],
                                   "format": "Use these canonical references verbatim, not bare observation IDs."}
                                  if analysis is not None else
                                  {"type": "array of strings", "at_least_one_from":
                                   "observations.<observation_id> of an observation in analysis/video_judgment.json, "
                                   "written in the same response",
                                   "format": "observations. followed by the observation_id exactly as the judgment "
                                             "writes it (observations.obs-1), never a bare id; give every observation "
                                             "an observation_id. A frame_id may be added beside it to point at "
                                             "footage worth reusing."}),
                "hooks": {"type": "array of objects", "required_on_card_index": CHANGE_CARD,
                          "min_items_on_change_card": CHANGE_HOOK_MIN,
                          "max_items_on_change_card": CHANGE_HOOK_MAX,
                          "target_items_on_change_card": HOOKS_TARGET,
                          "second_hook": "Only when the creator may lack the material the first one needs, or when the "
                                         "strongest opening already exists in this cut and the first hook brings it to "
                                         "the front.",
                          "fields": {"purpose": f"string, at most {FIELD_LIMITS['hook.purpose']} display columns "
                                                f"(aim for {FIELD_TARGETS['hook.purpose']})",
                                     "visual_direction": f"string, at most {FIELD_LIMITS['hook.visual_direction']} "
                                                         f"display columns (aim for {FIELD_TARGETS['hook.visual_direction']})",
                                     "spoken_line": "optional string", "on_screen_text": "optional string: the exact words to put on screen",
                                     "time_range": "optional moment in this video, in seconds as the evidence records them: a span \"4.03–6.13s\" (start, en dash, end, then s) or one moment \"5.03s\". The report prints it as m:ss. Name what is there in on_screen_text or visual_direction; never give one for a still image or for a new opening that is not in this cut."}},
            },
            "scores": {"required": False,
                       "when": "Only when the creator asked for a score, rating or grade; otherwise leave it out.",
                       "shape": {"scale": "10, or 5 or 100 when the creator named that scale",
                                 "items": "1-8 objects {dimension, score, basis, evidence_refs}: each dimension they "
                                          "asked about (or hook, pacing, clarity, visuals, sound, ending), a score "
                                          "from 0 to scale, a one-sentence basis naming the moment, and at least one "
                                          "canonical observations.<id> reference to an observation of the video itself "
                                          "(frames, speech, sound, on-screen or caption text), never only to the "
                                          "post's numbers; no score for what the evidence cannot see",
                                 "overall": "optional {score, basis}: one line saying what it weighs"},
                       "never": "a prediction or promise of views, reach or virality"},
            "next_actions": {"type": "array of non-empty strings", "min_items": NEXT_ACTIONS_MIN,
                             "max_items": NEXT_ACTIONS_MAX, "target_items": NEXT_ACTIONS_TARGET,
                             "max_display_columns_each": FIELD_LIMITS["next_action"],
                             "content": "Steps beyond card 3 (what to film, test or supply next), never a card's change "
                                        "said again."},
        },
        "display_column_limits": columns(FIELD_LIMITS, REPORT_LIMIT),
        "detailed_display_column_limits": columns(DETAILED_FIELD_LIMITS, DETAILED_REPORT_LIMIT),
        "display_column_targets": columns(FIELD_TARGETS, REPORT_TARGET),
        "targets": "A standard view is written to display_column_targets, about two thirds of each limit: one short "
                   "sentence a line, the action in one sentence, the summary in two, the most important findings only "
                   "and each once. The limits are the gate; a draft between a target and its limit still passes. A "
                   "detailed view has no targets: it is written to its own limits.",
        "whole_report": "The whole report counts every string the view carries but data_note and listen_note; the "
                        "standard limit is about 1,800 Chinese characters. State each point and each limit once in "
                        "the whole report: the check rejects a sentence said twice.",
        "width_rule": "Count each full-width or wide Unicode character as two display columns, all others as one; count the complete field including line breaks. Stay well under each limit: one column over fails the report.",
        "check": ("After writing analysis/creator_view.json, run finish_diagnosis.py --check: it prints every violation with its field and limit and exits 3 on needs_correction, 0 on ready. Correct the view once, check once more, then run the final step."
                  if analysis is not None else
                  "After writing analysis/video_judgment.json and analysis/creator_view.json, run finish_diagnosis.py --check --with-judgment --finish-if-ready: it checks the judgment's references and every view gate together, lists each issue with its field and exits 3 on needs_correction; correct both files once, together, and run it once more. On ready it finishes the report in the same call."),
        "scope": "Judgment or completed analysis supplies observation IDs only. Read references/diagnosis-report.md whole for evidence-grounded content, localization and hooks.",
    }


def prose_of(view: dict[str, Any]) -> str:
    """Every sentence the creator reads, so a figure written in one can be recognised as a moment."""
    parts = [str(view.get(key) or "") for key in ("headline", "summary", "data_note")]
    parts += [str(line) for line in view.get("next_actions") or []]
    for card in view.get("cards") or []:
        entry = record(card)
        parts += [str(entry.get(key) or "") for key in ("title", "why_for_you", "action")]
        for hook in entry.get("hooks") or []:
            parts += [str(value) for value in record(hook).values() if isinstance(value, str)]
    return " ".join(parts)


def evidence_index(view: dict[str, Any], analysis: dict[str, Any],
                   evidence: dict[str, Any]) -> list[dict[str, Any]]:
    """Every reference the cards cite, with the moment it points at.

    The times are not new information: an observation already carries `t_start_s` and `t_end_s`,
    and a frame already carries `t_seconds`. Copying them by hand is how a report ends up with a
    timestamp that is not the one the observation recorded.
    """
    moments: dict[str, tuple[Any, Any]] = {}
    for observation in analysis.get("observations") or []:
        entry = record(observation)
        identifier = entry.get("observation_id")
        if identifier:
            moments[f"observations.{identifier}"] = (entry.get("t_start_s"), entry.get("t_end_s"))
    for frame in record(evidence.get("frames")).get("items") or []:
        entry = record(frame)
        identifier = entry.get("frame_id")
        if identifier:
            at = entry.get("t_seconds")
            moments[identifier] = (at, at)
    cited: list[str] = []
    for card in view.get("cards") or []:
        for ref in record(card).get("evidence_refs") or []:
            if isinstance(ref, str) and ref not in cited:
                cited.append(ref)
    # The index is also what the renderer is allowed to read as a position: a figure in the prose
    # becomes a timecode only if this result says that instant exists. A card that names 12.0s in a
    # sentence while citing only the observations it drew the point from would leave that figure in
    # the document as raw seconds, which is what the report gate exists to catch. So every moment
    # the prose actually names earns a row too, whether or not a card listed its reference.
    spoken = set()
    for figure in re.findall(r"(\d+(?:\.\d+)?)s", prose_of(view)):
        try:
            spoken.add(round(float(figure), 3))
        except ValueError:
            continue
    index = []
    for ref, (start, end) in moments.items():
        names_it = ref in cited
        if not names_it:
            names_it = any(isinstance(at, (int, float)) and round(float(at), 3) in spoken
                           for at in (start, end))
        if names_it:
            index.append({"ref": ref, "t_start_s": start, "t_end_s": end})
    index.sort(key=lambda row: (row["t_start_s"] if isinstance(row["t_start_s"], (int, float)) else 0,
                                row["ref"]))
    return index


def follow_up_options(view: dict[str, Any], supplied: Any, analysis: dict[str, Any]) -> list[str]:
    """What the creator could supply next. Theirs when written, because these are read by a person.

    Generating them from `unavailable_dimensions[].would_require` is a fallback and nothing more:
    those sentences are English audit records, and a creator who asked in another language should
    not be handed two lines of it at the end of a localized report.
    """
    if isinstance(supplied, list) and supplied:
        return [line for line in supplied if isinstance(line, str) and line.strip()]
    if isinstance(record(view.get("interaction")).get("follow_up_options"), list):
        return [line for line in view["interaction"]["follow_up_options"] if isinstance(line, str)]
    options = []
    for entry in analysis.get("unavailable_dimensions") or []:
        needed = record(entry).get("would_require")
        if isinstance(needed, str) and needed.strip() and needed not in options:
            options.append(needed)
    return options


def validate_next_actions(view: dict[str, Any]) -> None:
    actions = record(view).get('next_actions')
    if not isinstance(actions, list):
        raise SystemExit('creator_view.next_actions must be an array of non-empty strings')
    if not NEXT_ACTIONS_MIN <= len(actions) <= NEXT_ACTIONS_MAX:
        raise SystemExit('creator_view.next_actions must contain one to three non-empty strings')
    for index, action in enumerate(actions):
        if not isinstance(action, str) or not action.strip():
            raise SystemExit(f'creator_view.next_actions[{index}] must be a non-empty string')


def matched_song(evidence: dict[str, Any]) -> dict[str, Any] | None:
    """The track a diagnosis names in its one closing line: only a song recognised from the video's own audio
    (identify_video_song answered `matched` from `recognition`) with a title and an artist, and its link only when
    the tool returned one. A platform sound label, no match, a failed or skipped call give nothing, so the report
    says nothing about music then."""
    song_id = record(evidence.get("song_identification"))
    song = record(song_id.get("song"))
    if song_id.get("status") != "matched" or song_id.get("source") != "recognition":
        return None
    title, artist = str(song.get("title") or "").strip(), str(song.get("artist") or "").strip()
    if not title or not artist:
        return None
    url = song.get("url")
    return {"title": title, "artist": artist,
            "url": url if isinstance(url, str) and url.startswith("https://") else None}


def restore_line_breaks(view_document: dict[str, Any]) -> int:
    """Turn a card's escaped line breaks (a backslash and `n`) into real ones, in place; returns how many changed.

    `why_for_you` is three lines. Some models write the separator escaped once too often, so the saved JSON holds a
    literal backslash-n and the card reads as one line (production, 2026-12-08: several runs failed the
    line count this way and rewrote the whole view). Only a field with no real line break is touched, and nothing
    else in the text changes.
    """
    view = record(view_document.get("creator_view")) or view_document
    changed = 0
    for card in view.get("cards") or []:
        text = record(card).get("why_for_you")
        if isinstance(text, str) and "\\n" in text and "\n" not in text:
            card["why_for_you"] = text.replace("\\r\\n", "\n").replace("\\n", "\n")
            changed += 1
    return changed


def build(view_document: dict[str, Any], analysis: dict[str, Any], evidence: dict[str, Any],
          request: dict[str, Any]) -> dict[str, Any]:
    view = record(view_document.get("creator_view")) or view_document
    if record(request.get("source")).get("acquisition") not in ("local_file", "public_url", "owner_connector"):
        raise SystemExit("cannot derive data_note: the video source is not known")
    images = record(evidence.get("images"))
    if images.get("media_type") in ("image", "image_carousel"):
        # Returned positions alone do not establish the full count. Preserve a separately
        # recorded total without letting model-authored prose change the measurement basis.
        available = sum(item.get("status") == "available" for item in images["items"])
        total = "unknown" if images["expected_count"] is None else images["expected_count"]
        view = dict(view)
        owner = evidence['owner_metrics']['status']
        if note_language(view) == "zh":
            # The same facts and the same numbers as the English line; the report relays it verbatim, so in a Chinese report
            # this line is Chinese too.
            completeness = {"unknown": "未知"}.get(images['completeness'], images['completeness'])
            owner_zh = {"available": "可用", "partial": "部分可用", "unavailable": "不可用"}.get(owner, owner)
            view["data_note"] = (
                f"图文帖：返回 {images['returned_count']} 个位置，{available} 个可用；"
                f"总数{'未知' if total == 'unknown' else f' {total}'}；完整度{completeness}；"
                f"后台数据{owner_zh}。"
            )
        elif note_language(view) != "en":
            view["data_note"] = image_note(available, images["returned_count"], total, images["completeness"], owner,
                                           note_language(view))
        else:
            view["data_note"] = (
                f"Image post: {available}/{images['returned_count']} returned positions available; "
                f"total count {total}; completeness {images['completeness']}; "
                f"owner metrics {owner}."
            )
    else:
        view = dict(view)
        try:
            view["data_note"] = canonical_note(evidence, analysis, view)
        except ValueError as error:
            raise SystemExit(str(error)) from error
    # Derived like data_note, never authored: the sound was measured and nobody heard it.
    view.pop("listen_note", None)
    heard = listen_note(evidence, note_language(view))
    if heard:
        view["listen_note"] = heard
    # Named here rather than left to the shape gate three steps later: the gate is correct but it
    # runs after the document has been rendered, so a missing key costs a render and a round trip.
    missing = [key for key in VIEW_REQUIRED if not view.get(key)]
    problems = []
    if missing:
        problems.append(
            f"the creator view is missing {', '.join(missing)}. It carries the whole delivery: "
            f"{', '.join(VIEW_REQUIRED)}. This script fills the envelope around it, never it")
    if "next_actions" not in missing:
        try:
            validate_next_actions(view)
        except SystemExit as error:
            problems.append(str(error))
    if problems:
        # Both problems at once, so the view's one correction fixes them together.
        raise SystemExit("\n".join(problems))
    ref = record(analysis.get("content_ref")) or record(evidence.get("content_ref"))
    run_id = record(evidence.get("reproducibility")).get("run_id") or "unknown"
    completeness = record(analysis.get("evidence_completeness"))
    # Anything the analysis could not see makes the delivery partial. A run that says otherwise
    # presents a reading of public counters alone as a complete one.
    whole = all(completeness.get(key) == "available" for key in ("media", "transcript", "frames", "owner_metrics"))
    decision = view_document.get("decision") or record(view_document.get("details")).get("decision")
    length = view_document.get("length") or record(view_document.get("details")).get("length") or "standard"
    return {
        "schema_version": SCHEMA_VERSION,
        "result_id": f"ctr-{run_id}",
        "task": TASK,
        "status": COMPLETE if whole else PARTIAL,
        "details": {
            "mode": record(view_document.get("details")).get("mode") or "diagnosis",
            "platform": ref.get("platform"),
            "content_id": ref.get("content_id"),
            "decision": decision,
            # With the decision, the renderer picks the report's framing and its action labels from it.
            "subject_state": analysis.get("subject_state"),
            # Standard, or detailed when the creator asked for detail: the shape gate's limits follow it.
            "length": length,
            **({"song": song} if (song := matched_song(evidence)) else {}),
            # A quick first read of a long video: the renderer closes the report with what was seen and the offer.
            **({"quick_read": quick} if (quick := quick_read(evidence)) else {}),
        },
        "evidence_index": evidence_index(view, analysis, evidence),
        "interaction": {
            "follow_up_options": follow_up_options(
                view_document, record(view_document.get("interaction")).get("follow_up_options"), analysis),
        },
        "creator_view": view,
    }


def contract_for(observations_from: Path, judgment: dict[str, Any] | None = None) -> dict[str, Any]:
    """The view contract for a saved judgment (or analysis). The judgment carries no ownership; the run's request
    beside it decides the allowed decision values. compose_video_analysis.py --check-judgment-refs prints the same
    contract when the judgment is ready, so the view needs no separate command."""
    request_path = observations_from.parent / "video-analysis-request.json"
    subject = None
    if request_path.is_file():
        subject = record(load(request_path).get("source")).get("subject_state")
    return view_contract(load(observations_from) if judgment is None else judgment, subject)


def main() -> int:
    parser = argparse.ArgumentParser(description="Build CreatorTaskResult from the creator view and this run's analysis")
    parser.add_argument("--print-view-contract", action="store_true")
    parser.add_argument("--observations-from", type=Path,
                        help="Judgment or completed analysis used only for observation IDs; without it the contract "
                             "is the one before the judgment exists (a view written in the same response)")
    for name in ("creator-view", "analysis", "evidence", "request", "output"):
        parser.add_argument(f"--{name}", type=Path)
    args = parser.parse_args()
    if args.print_view_contract:
        if args.observations_from is None:
            if any(getattr(args, name) is not None for name in ("creator_view", "analysis", "evidence", "request", "output")):
                parser.error("--print-view-contract accepts only --observations-from")
            print(json.dumps(view_contract(None), indent=2, ensure_ascii=False))
            return 0
        if any(getattr(args, name) is not None for name in ("creator_view", "analysis", "evidence", "request", "output")):
            parser.error("--print-view-contract accepts only --observations-from")
        print(json.dumps(contract_for(args.observations_from), indent=2, ensure_ascii=False))
        return 0
    if args.observations_from is not None:
        parser.error("--observations-from requires --print-view-contract")
    for name in ("creator_view", "analysis", "evidence", "request", "output"):
        if getattr(args, name) is None:
            parser.error(f"--{name.replace('_', '-')} is required when building a result")

    document = load(args.creator_view)
    restore_line_breaks(document)
    # A finished result handed here is passed through: a replay, or a view written before this step
    # existed, must not have its envelope rebuilt underneath it.
    if document.get("schema_version") == SCHEMA_VERSION and document.get("creator_view"):
        validate_next_actions(document['creator_view'])
        evidence, analysis = load(args.evidence), load(args.analysis)
        if not record(evidence.get("images")).get("media_type") in ("image", "image_carousel"):
            try:
                matches = note_matches(document['creator_view'].get('data_note'), evidence, analysis, document['creator_view'])
            except ValueError as error:
                raise SystemExit(str(error)) from error
            if not matches:
                raise SystemExit("creator_view.data_note disagrees with the recorded measurement basis")
        args.output.write_text(json.dumps(document, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(json.dumps({"status": "ok", "output": str(args.output), "built": False,
                          "reason": "the creator view is already a complete result"}))
        return 0

    result = build(document, load(args.analysis), load(args.evidence), load(args.request))
    args.output.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({
        "status": "ok", "output": str(args.output), "built": True,
        "result_id": result["result_id"], "result_status": result["status"],
        "cards": len(result["creator_view"].get("cards") or []),
        "evidence_index": len(result["evidence_index"]),
        "follow_up_options": len(result["interaction"]["follow_up_options"]),
    }))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

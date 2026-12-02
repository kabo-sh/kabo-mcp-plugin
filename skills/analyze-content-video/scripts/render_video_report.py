#!/usr/bin/env python3
"""Render a CreatorTaskResult as the Markdown the creator reads.

This replaces a renderer that had drifted out of the delivery path. The old one built its own
document from the VideoAnalysis object with every heading hard-coded in English, which no
localized report could use; it was called by the package self-test and by nothing else, and the
reports that actually shipped were written by the model against `creator_view`. Rendering from
`creator_view` instead means the structured object and the visible document cannot disagree.

The section sequence is not a layout choice. It is the analysis frame projected outward — the
opening, then how the rest held, then what to change — and which sequence applies follows from
whose video it is. `validate_creator_shape.py` holds the object to that; this only presents it.

    python3 render_video_report.py <result.json> <output.md>
"""

from __future__ import annotations

import argparse
import difflib
import json
import math
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True  # sibling imports must not leave __pycache__ in the Skill
sys.path.insert(0, str(Path(__file__).resolve().parent))
import report_locale  # noqa: E402


# `0.000–4.017s` is how the analysis carries a position, and the millisecond is load-bearing there:
# the shape gate resolves a card's timestamp against the observation that licenses it. It is not
# how a creator reads one. A creator scrubs a timeline, and a timeline is labelled `0:04`, so the
# document prints the timecode and the structured object keeps the precise seconds.
_SECONDS = re.compile(r"^\s*(\d+(?:\.\d+)?)\s*s?\s*$")
_RANGE_SEPARATORS = ("–", "—", "-", "~")


def timecode(seconds: float) -> str:
    """`15.207` -> `0:15.2`, `4.017` -> `0:04`, `0.4` -> `0:00.4`, `9.75` -> `0:09.8`. Rounded to the tenth the
    timecode shows: truncating printed a measured 9.75s as 0:09.7, a moment that is not the one measured. A
    non-zero tenth is kept: on a short video "sound from 0:00" hides a measured 0.4s."""
    tenths = int(math.floor(float(seconds) * 10 + 0.5 + 1e-6))
    total, tenth = divmod(tenths, 10)
    return f"{total // 60}:{total % 60:02d}" + (f".{tenth}" if tenth else "")


def format_time_range(value: str) -> str:
    """`0.000–4.017s` -> `[0:00–0:04]`, `15.207s` -> `[0:15]`.

    Anything that does not parse as seconds is returned untouched. A range whose halves cannot
    both be read is left alone rather than half-converted, because a document showing `0:00–4.017s`
    reads as a bug and an unconverted one only reads as unformatted.
    """
    text = str(value or "").strip()
    if not text:
        return text
    for separator in _RANGE_SEPARATORS:
        if separator in text:
            left, _, right = text.partition(separator)
            # A bare left half inherits the unit from the right: `0.000–4.017s` is two seconds
            # values, not a number and a duration.
            first, second = _SECONDS.match(left), _SECONDS.match(right)
            if first and second:
                return f"[{timecode(float(first.group(1)))}–{timecode(float(second.group(1)))}]"
            return text
    single = _SECONDS.match(text)
    return f"[{timecode(float(single.group(1)))}]" if single else text


# Separating a position from a duration in prose the model wrote.
#
# A range is always a position: "0–3s" points at the opening even though both halves are bare
# integers, in any language. A lone figure is the hard case, and the rule used to be "a decimal
# point makes it a position" — which held only because the recorded runs were Chinese, where a
# duration is written with 秒 (seconds, literal Chinese unit) and never with `s`. In English a duration is
#   written exactly like a
# position: "Cut every 2.5s" came out as "Cut every [0:02]", which says "at two seconds" about
# something that means "for two and a half".
#
# There is no wording-free way to tell the two apart, so the renderer stops guessing at the
# wording and reads the figure instead. A lone figure is a position when either holds:
#
#   * this result records that instant — the `evidence_index` entries carry `t_start_s` and
#     `t_end_s`, and each hook carries its own `time_range`; or
#   * it is written to a precision only a measurement has. Two or more decimal places comes off a
#     frame index or a transcript cue (`11.138s`, `12.88s`); a length a person writes carries one
#     at most ("every 2.5s", "the last 3s").
#
# Both halves are needed. The first alone leaves a real position the model mentioned but no
# evidence entry lists — and a frame-precision figure reaching the document is what
# `test_the_rendered_report_carries_no_raw_frame_times` exists to stop. The second alone would
# convert a duration someone happened to write as `2.50s`.
#
# The conversion happens here and not in `creator_view`, because the shape gate grounds every
# number in the prose against the numbers in the analysis: 15.207 is in the evidence and 15 is
# not, so a timecode written upstream would be rejected as an invented figure. The object keeps
# the precise seconds; the document shows the timecode.
_NUM = r"\d+(?:\.\d+)?"
_PROSE_RANGE = re.compile(rf"(?<![\w.])({_NUM})s?\s*[–—~-]\s*({_NUM})s\b")
_PROSE_POINT = re.compile(r"(?<![\w.])(\d+\.\d+)s\b")
# A figure is a length, not a moment, when the words around it say so: "cuts every 0.03-1.4s", "the last
# 3.07s", "a 2.5s pause". Such a figure stays a duration and is printed with a space ("3.07 s"), which no
# later pass reads as a position. A moment keeps its own words ("at", "from", "to") and is converted.
_DURATION_BEFORE = re.compile(
    r"\b(?:every|each|last|lasts|lasting|lasted|final|first|for|takes|took|within|under|over|only|just|about|"
    r"around|roughly|nearly|almost|up to|spans?|gaps? of|pauses? of|long|another|extra|whole|entire)\s*$",
    re.IGNORECASE)
# Checked over the last two words, so "at about 3.07s" stays a moment.
_POSITION_BEFORE = re.compile(r"\b(?:at|from|to|until|till|by|between|since|before|after|near)\b(?:\s+\S+)?\s*$",
                              re.IGNORECASE)
_DURATION_AFTER = re.compile(r"^\s*(?:long|apart|later|earlier|each|per\b|gaps?\b|pauses?\b|of (?:silence|"
                             r"speech|music|footage|video|it|the)|in total|total)", re.IGNORECASE)


def _is_duration(text: str, start: int, end: int) -> bool:
    before = text[max(0, start - 24):start]
    # A length named by what follows: "a 2.5s-long shot", "a 1.4s pause".
    if _POSITION_BEFORE.search(before):
        return False
    return bool(_DURATION_BEFORE.search(before) or _DURATION_AFTER.match(text[end:end + 24])
                or re.match(r"^-?(?:long|pause|gap|shot|cut|hold|beat|clip)\b", text[end:end + 8]))


def evidence_positions(result: dict) -> set:
    """Every instant this result says exists, as the renderer may state it."""
    found: set = set()
    for entry in result.get("evidence_index") or []:
        for key in ("t_start_s", "t_end_s"):
            value = entry.get(key)
            if isinstance(value, (int, float)) and not isinstance(value, bool):
                found.add(round(float(value), 3))
    for card in (result.get("creator_view") or {}).get("cards") or []:
        for hook in card.get("hooks") or []:
            for number in re.findall(_NUM, str(hook.get("time_range") or "")):
                found.add(round(float(number), 3))
    return found


def prose_timecodes(text: str, positions: set | None = None) -> str:
    """Rewrite positions in already-written prose as timecodes, leaving durations alone.

    `positions` is the set of instants this result carries. A lone figure outside it is not
    rewritten, because nothing says it is a moment rather than a length.
    """
    known = positions or set()
    text = text or ""

    def _range(match: re.Match) -> str:
        if _is_duration(match.string, match.start(), match.end()):
            return f"{match.group(1)}–{match.group(2)} s"
        return f"[{timecode(float(match.group(1)))}–{timecode(float(match.group(2)))}]"

    def _point(match: re.Match) -> str:
        figure = match.group(1)
        if _is_duration(match.string, match.start(), match.end()):
            return f"{figure} s"
        decimals = len(figure.partition(".")[2])
        if decimals < 2 and round(float(figure), 3) not in known:
            return match.group(0)
        return f"[{timecode(float(figure))}]"

    return _PROSE_POINT.sub(_point, _PROSE_RANGE.sub(_range, text))


# The connective tissue this file adds around the model's own words, in Chinese and English.
#
# The card titles, findings and actions arrive already written in the creator's language because
# the analysis wrote them there; these labels are this renderer's own. The host relays the
# finished report unchanged, so an English-only table left "What to change" and "Say this" inside
# otherwise Chinese reports. A zh view gets the Chinese labels, a language listed in
# references/report-locales.json gets its own, and every other language gets English, which the host localizes
# as SKILL.md says. `colon` follows the label: Chinese and Japanese prose take the full-width mark.
STRINGS = {
    "zh": {"why": "现在的效果", "action": "要改什么", "reuse": "怎么复用", "avoid": "怎么避开", "fix": "怎么修正",
           "yours": "你的下一条怎么做", "works": "为什么有效", "matters": "影响", "takeaway": "启示",
           "say": "这样说", "at": "位置", "on_screen": "画面文字", "shot": "镜头", "next": "下一步",
           "scores": "评分", "overall": "总评", "song": "视频里的歌", "colon": "："},
    "en": {"why": "What it does now", "action": "What to change", "reuse": "How to reuse it",
           "avoid": "How to avoid it", "fix": "How to fix it", "yours": "What to do in yours",
           "works": "Why it works", "matters": "Why it matters", "takeaway": "Takeaway",
           "say": "Say this", "at": "Where", "on_screen": "On screen", "shot": "Shot",
           "next": "Next", "scores": "Scores", "overall": "Overall", "song": "Song in this video", "colon": ": "},
}
STRINGS.update({language: report_locale.labels(language) for language in sorted(report_locale.LOCALES)})
# Each card's action label, by position and by the report's framing. Own video: reuse what works, fix what holds it
# back, then the change to make. Someone else's video the creator said they want to learn from or copy: reuse the
# mechanism, avoid what copying would bring along, then what to do in their own next video. Any other video, with no
# stated intent: a neutral reading, why each strength works, why each limit matters, and what to take from it. No two
# cards of one report share a label.
ACTION_LABELS = {"own": ("reuse", "fix", "action"), "learn": ("reuse", "avoid", "yours"),
                 "neutral": ("works", "matters", "takeaway")}
ACTION_LABEL_KEYS = ("action", "reuse", "avoid", "fix", "yours", "works", "matters", "takeaway")
OWN_STATES = ("own_published", "own_unpublished")
# The decisions that say the creator asked to learn from or copy a video that is not theirs (validate_creator_shape.
# DECISIONS["learn"]).
LEARN_DECISIONS = ("borrow", "skip")


def framing(details: dict) -> str:
    """`own`, `learn` or `neutral`, from whose video it is and the decision the report stands on."""
    details = details if isinstance(details, dict) else {}
    # A result that records no ownership (one from before the field existed) keeps the own-video labels it had.
    if details.get("subject_state") in OWN_STATES or not details.get("subject_state"):
        return "own"
    return "learn" if details.get("decision") in LEARN_DECISIONS else "neutral"


def action_label(card_index: int, frame: str, words: dict) -> str:
    keys = ACTION_LABELS.get(frame, ACTION_LABELS["neutral"])
    return words[keys[min(card_index, len(keys) - 1)]]


# Apostrophes and quotes a model may type for the one in a label ("l’éviter" for "l'éviter"), and the separators it
# may put after one: a colon of either width or a dash.
_APOSTROPHES = str.maketrans({"\u2019": "'", "\u2018": "'", "\u02bc": "'", "\uff07": "'", "`": "'"})
_LABEL_END = r"\s*\**\s*(?:[:：]|\s[-–—]\s|[–—])\s*\**\s*"


def _label_pattern(label: str) -> str:
    return r"\s+".join(re.escape(part) for part in label.translate(_APOSTROPHES).split())


def leading_label(text: str, labels=None) -> str | None:
    """The label `text` starts with ("How to avoid it: ...", "**Comment l’éviter** — ..."), or None."""
    folded = str(text or "").strip().translate(_APOSTROPHES)
    if labels is None:
        labels = sorted({words[key] for words in STRINGS.values() for key in ACTION_LABEL_KEYS}, key=len, reverse=True)
    for label in labels:
        if re.match(rf"^\**\s*{_label_pattern(label)}{_LABEL_END}", folded, re.IGNORECASE):
            return label
    return None


def strip_label(action: str) -> str:
    """The action without a label it already starts with ("How to avoid it: ..."): the renderer adds the label, and
    a model that wrote it too produced "How to avoid it: How to avoid it: ...". Curly apostrophes and dash separators
    count: "Comment l’éviter : ..." went out under "**Comment l'éviter** :"."""
    text = action.strip()
    label = leading_label(text)
    if not label:
        return text
    folded = text.translate(_APOSTROPHES)  # same length: every mapped character is one character
    match = re.match(rf"^\**\s*{_label_pattern(label)}{_LABEL_END}", folded, re.IGNORECASE)
    return text[match.end():].strip() if match else text


def _bare(text: str) -> str:
    return re.sub(r"[\W_]+", "", str(text or "").translate(_APOSTROPHES)).casefold()


def same_words(first: str, second: str) -> bool:
    """Whether two headings say the same thing, ignoring case, spacing, emphasis and punctuation."""
    return bool(_bare(first)) and _bare(first) == _bare(second)


def similar_words(first: str, second: str, ratio: float = 0.85) -> bool:
    """Whether two headings say nearly the same thing: the same words, or a close variant ("What to do in yours" and
    "What to do in your next one")."""
    a, b = _bare(first), _bare(second)
    if not a or not b:
        return False
    return a == b or difflib.SequenceMatcher(None, a, b).ratio() >= ratio


def lang_of(view: dict) -> str:
    """`zh`, `zh-CN`, `zh-Hant` read as Chinese; a listed language by its primary subtag (`pt-BR` as `pt`);
    anything else, or nothing, as English."""
    return report_locale.report_language(view)


def render_hook(hook: dict, words: dict) -> list[str]:
    """Two lines: where and what to do, then the line to say.

    An earlier version gave each hook three or four bullets — position, shot, line, rationale —
    and a card with two hooks became eight lines of prose the creator had to read before finding
    the instruction. The rationale rides with the direction instead of claiming its own line.
    """
    lines = []
    shown_text = False
    # A timestamp only earns its place when something at that moment is named, so the two are
    # printed together or not at all.
    if hook.get("time_range"):
        detail = hook.get("visual_direction") or hook.get("on_screen_text") or ""
        shown_text = not hook.get("visual_direction")
        purpose = f" ({hook['purpose']})" if hook.get("purpose") else ""
        lines.append(f"- **{format_time_range(hook['time_range'])}**"
                     + (f" — {detail}" if detail else "") + purpose)
    elif hook.get("visual_direction"):
        lines.append(f"- **{words['shot']}**{words['colon']}{hook['visual_direction']}")
    # On-screen text is a concrete instruction; a shot description beside it must not drop it.
    if hook.get("on_screen_text") and not shown_text:
        lines.append(f"- **{words['on_screen']}**{words['colon']}{hook['on_screen_text']}")
    if hook.get("spoken_line"):
        lines.append(f"- **{words['say']}**{words['colon']}{hook['spoken_line']}")
    return lines


def _number(value) -> str:
    return f"{value:g}" if isinstance(value, (int, float)) and not isinstance(value, bool) else str(value)


def render_scores(scores, words: dict) -> list[str]:
    """`- **Hook** 7/10: basis` for each scored dimension, then the overall score with its basis."""
    if not isinstance(scores, dict):
        return []
    scale = _number(scores.get("scale") or 10)
    lines = []
    for item in scores.get("items") or []:
        if isinstance(item, dict) and str(item.get("dimension") or "").strip() and item.get("score") is not None:
            lines.append(f"- **{str(item['dimension']).strip()}** {_number(item['score'])}/{scale}{words['colon']}"
                         f"{str(item.get('basis') or '').strip()}")
    overall = scores.get("overall")
    if isinstance(overall, dict) and overall.get("score") is not None:
        lines.append(f"- **{words['overall']}** {_number(overall['score'])}/{scale}{words['colon']}"
                     f"{str(overall.get('basis') or '').strip()}")
    return lines


def render(result: dict) -> str:
    view = result.get("creator_view") or {}
    words = STRINGS[lang_of(view)]
    out: list[str] = []

    # The package markdown validator anchors the document to the structured headline, so this
    # cannot be reworded here.
    out.append(f"# {view.get('headline', '').strip()}")
    if view.get("summary"):
        out.append("")
        out.append(view["summary"].strip())
    # How far to trust the report goes right after the answer: not ahead of it, where it would
    # defer the answer, and not at the end, where it becomes the closing caveat block SKILL.md
    # forbids.
    if view.get("data_note"):
        out.append("")
        out.append(f"*{view['data_note'].strip()}*")
    # A quick first read says what it rests on right beside the measurement line, where the creator judges how far to
    # trust it; only the offer of the full analysis closes the report. Filled in after the timecode rewrite.
    basis = report_locale.quick_basis((result.get("details") or {}).get("quick_read"), lang_of(view))
    if basis:
        out.append("")
        out.append(QUICK_BASIS_SLOT)
    # Derived by the builder from the evidence: the sound was measured, and what only an ear can judge is the
    # creator's to hear. It sits with the measurement basis because it says how far the sound reading goes.
    if view.get("listen_note"):
        out.append("")
        out.append(f"*{view['listen_note'].strip()}*")

    # Scores, only when the creator asked for them: one line per dimension with its basis, then the overall score.
    score_lines = render_scores(view.get("scores"), words)
    if score_lines:
        out.append("")
        out.append(f"## {words['scores']}")
        out.append("")
        out.extend(score_lines)

    for card_index, card in enumerate(view.get("cards") or []):
        out.append("")
        out.append(f"## {card.get('title', '').strip()}")
        # Three lines, rendered as three lines. The cards pair straight down, and a paragraph
        # hides the pairing the shape exists to show.
        body = [l.strip() for l in (card.get("why_for_you") or "").splitlines() if l.strip()]
        if body:
            out.append("")
            out.extend(line if line.startswith(("-", "*", "①", "②", "③")) else f"- {line}"
                       for line in body)
        if card.get("metric"):
            out.append("")
            out.append(f"**{card['metric']}**")
        for hook in card.get("hooks") or []:
            hook_lines = render_hook(hook, words)
            if hook_lines:
                out.append("")
                out.extend(hook_lines)
        if card.get("action"):
            out.append("")
            # The first card is always the strengths card: its action says how to reuse a
            # mechanism that already works. Labelling that "What to change" renders a positive
            # reading as a defect.
            # On somebody else's video card 2 is what copying it would bring along, so its action
            # says how to avoid that, not what to change in a post that is not the creator's.
            label = action_label(card_index, framing(result.get("details") or {}), words)
            # A card whose own heading already is that label ("## What to do in yours" over "**What to do in
            # yours**: ...") printed the same heading twice in a row: the heading stands, the line goes unlabelled.
            if same_words(label, card.get("title", "")):
                out.append(strip_label(card["action"]))
            else:
                out.append(f"**{label}**{words['colon']}{strip_label(card['action'])}")
        # No `source_url` branch. The schema allows the field and SKILL.md never described it, so
        # two of three isolated runs set it and the renderer printed a naked URL under the change
        # instruction. Labelling it was the wrong repair -- it made a meaningless link tidy instead
        # of asking what it was for, and the answer is nothing: the creator supplied this video,
        # the link is evidence for no particular sentence, and it sat under whichever card happened
        # to carry it. The address is on `content_ref.permalink`; a moment worth opening is named
        # by its timecode. SKILL.md now forbids setting one and the shape gate rejects it.

    next_actions = [a for a in (view.get("next_actions") or []) if str(a).strip()]
    if next_actions:
        out.append("")
        out.append(f"## {words['next']}")
        out.append("")
        out.extend(f"{i}. {a.strip()}" for i, a in enumerate(next_actions, 1))

    # Applied to the finished document rather than field by field. The six recorded runs put
    # positions in `summary`, `why_for_you`, `hooks[].visual_direction`, `hooks[].time_range` and
    # `next_actions` -- converting an enumerated list of fields missed four of those and shipped
    # one line reading "[0:59] ... the voice-over also stops mid-sentence at 56.9s" (originally written in
    #   Chinese). Whatever the model writes next goes
    # through the same rewrite. Idempotent: a rendered `[0:15]` carries no trailing `s` and cannot
    # match again.
    #
    # The headline is the one exception, and it is not a style exception. The markdown validator
    # anchors the document to `creator_view.headline`, so the first line has to match that string
    # byte for byte; one recorded run opens with "what holds people is the line at 0.199s" (originally Chinese)
    #   and rewriting it broke
    # the anchor. A headline naming the first instant is also the one place the raw figure reads
    # better than a timecode -- 0.199s is the point, and [0:00] loses it.
    document = "\n".join(out).strip()
    headline, separator, body = document.partition("\n")
    body = prose_timecodes(body, evidence_positions(result))
    if basis:
        body = body.replace(QUICK_BASIS_SLOT, f"*{basis}*", 1)
    return headline + separator + body + song_line(result, words) + quick_line(result, lang_of(view)) + "\n"


# Where the quick-read basis goes, held out of the timecode rewrite: its minutes are never positions.
QUICK_BASIS_SLOT = "\x00quick-read-basis\x00"


def song_line(result: dict, words: dict) -> str:
    """One closing line naming the track a diagnosis recognised in the video's audio, with its link when there is
    one; nothing at all when no song was recognised. Added after the timecode rewrite, which must never touch a song
    title, and outside the cards, so the report stays one report with one extra fact rather than a second answer."""
    song = (result.get("details") or {}).get("song") or {}
    title, artist = str(song.get("title") or "").strip(), str(song.get("artist") or "").strip()
    if not title or not artist:
        return ""
    name = f"{title} – {artist}"
    url = song.get("url")
    shown = f"[{name}]({url})" if isinstance(url, str) and url.startswith("https://") else name
    return f"\n\n**{words['song']}**{words['colon']}{shown}"


def quick_line(result: dict, language: str) -> str:
    """One closing line for a quick first read of a long video (`details.quick_read`, which the builder derives from
    the evidence): the offer of a full analysis, its time and its one more video credit; what was seen and heard is
    the basis line under the summary. Last, after the song line, so the report ends on the offer; added after the
    timecode rewrite like the song line, so its minutes are never read as positions. Nothing for any other run."""
    paragraph = report_locale.quick_offer((result.get("details") or {}).get("quick_read"), language)
    return f"\n\n{paragraph}" if paragraph else ""


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("result", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()

    result = json.loads(args.result.read_text(encoding="utf-8"))
    if not (result.get("creator_view") or {}).get("headline"):
        print("ERROR: creator_view.headline is required to render", file=sys.stderr)
        return 1
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(render(result), encoding="utf-8")
    print(f"wrote {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

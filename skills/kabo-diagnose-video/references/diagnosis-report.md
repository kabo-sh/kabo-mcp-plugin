# Diagnosis report shape

Read this file whole before writing `analysis/creator_view.json` on a diagnosis. It is the card
shape, the field caps and the change-instruction rules the delivery gates check.

## Result shape

Everything in this file is the **diagnosis** shape. Nothing here overrides it for a craft
teardown: a craft teardown has no fixed shape on purpose — see `craft-teardown.md`, and do not
carry these titles into one.

A summary, then three cards with fixed titles, three lines in each, paired straight down. This is
a three-card cut of a tested six-section layout, minus two of its sections; the
reason a creator can read it fast is that the titles never move, so they know where the answer
lives before they start reading.

| Position | What it answers | What it holds |
|---|---|---|
| summary | the creator's question | The answer, in its first sentence, then the reason in one or two more |
| Card 1 | what is working | The mechanisms that are working |
| Card 2 | what holds it back | What holds each of them back |
| Card 3 | what to do about it | What to do about each, with the line to say; in a neutral analysis, what to take from each |

**The order is fixed; the headings are yours to write.** Give each card a heading in the creator's
language that says what it answers, and do not give two cards the same one. A validator checks the
order, the pairing and the evidence — not the wording, because wording that can only be one
language is wording no localized report can use.

Each `cards[].why_for_you` is one JSON string containing exactly three nonempty lines,
encoded with `\n`. The same line index pairs mechanism → evidence-supported weakness → next
change across the three cards. Missing evidence remains unknown: do not invent a weakness to
fill the shape, or prescribe a change that depends on an unconfirmed weakness. A problem with
no change belongs in the structured observations; a change answering no stated problem is a guess.

**Answer first.** The headline and the summary's first sentence answer the creator's own question
(section 1 of the brief) directly, before any context: a yes-or-no question gets yes or no and the
main reason ("No: the first 3 seconds never say what the video is about"); "why did it flop / take
off" gets the reason; "how do I make it better" gets the one change that matters most; a request to
review it gets a one-line verdict in words on what holds and what fails. A bare link gets the
strongest finding. A verdict in words is not a score; scores come only when asked (below).
Never open on a plot retelling, the data the run had or a caveat.

**Framing follows whose video it is and what the creator said they want.** The sequence stays; the
labels and the subject of cards 2 and 3 move.

- **Their own video** (`own_published`, `own_unpublished`): a diagnosis with fixes. The actions are
  labelled "How to reuse it", "How to fix it" and "What to change".
- **Not their own, and they said they want to learn from it or copy it** ("what can I learn from
  this", "I want to make one like this", "how do I copy this"): card 2 reads as what they would
  inherit by copying it (labelled "How to avoid it") and card 3 is what they do differently in their
  own next video (labelled "What to do in yours") — never a repair order for a post that is already
  out. Decision `borrow` or `skip`.
- **Not their own, or not known to be, with no such wish stated** (a bare link, "analyze this",
  "why did this go viral"): a neutral analysis, the way a critic would write it. Card 1 says why each
  strength works (labelled "Why it works"), card 2 where it falls short and what that costs the video
  (labelled "Why it matters"), card 3 what is worth taking from it (labelled "Takeaway"), its hooks
  pointing at the moments in this video that show it. Do not tell the creator what to do in "your
  video" or "your next one", and do not frame anything as copying. Decision `neutral`.

This is still a diagnosis, not the craft teardown mode. The renderer adds each label: start no
`action`, and no line, with one, and never use one as a card heading. The headline is not a card
heading either.

`decision` is one word for the decision the report stands on, and it sets the framing above. Own
video: `keep` (it works; the changes are small), `recut` (re-edit the footage already shot) or
`replace` (needs new footage or a new version). Someone else's or unknown, with a stated wish to
learn from or copy it: `borrow` (use the mechanism in their own next video) or `skip` (nothing
transfers). Otherwise `neutral`. The view contract prints the values allowed for this run.

**Scores, only when the creator asks for a score, rating or grade** ("score it", "rate it out of
10", "give it a grade"). Put them in `creator_view.scores`, never in the cards' prose:
`{"scale": 10, "items": [{"dimension": "Hook", "score": 7, "basis": "...", "evidence_refs":
["observations.<id>"]}], "overall": {"score": 6.5, "basis": "..."}}`. `scale` is 10 unless the
creator named 5 or 100. Each item scores one dimension they asked about (or, for a general request,
the main ones: hook, pacing, clarity, visuals, sound, ending), at most eight, with a one-sentence
`basis` that names the moment it rests on and at least one reference to an observation of the video
itself (frames, speech, sound, on-screen or caption text). A score never stands on the post's
numbers: views, likes, comments, engagement and follower counts may be reported, never scored from,
and the check rejects a score that cites only observations of them. A dimension the evidence
cannot see (sound never heard, retention never measured) gets no score. `overall` is
optional and needs its one-line `basis`: the stages of a video can rank two posts in opposite
orders, so a bare overall number hides more than it says. No score predicts or promises views,
reach or virality. The renderer prints them as their own short section after the summary.
`composite_score` in the analysis object stays null. Suggested titles belong to Script and
Packaging; producing them here would put two Skills in the same job with no shared contract.

Each line carries the evidence position it rests on: a real second for video or the original slide position for an image post. Never manufacture a timestamp for a still image.

Every card cites at least one `observations.{observation_id}` in `evidence_refs`. That reference
is what keeps the report standing on the analysis instead of restating it from memory — it carries
the dimension, the basis and the confidence behind the card.

## How long each part gets

A report the creator has to read twice has not saved them anything. Each field is capped, because
length pools: three runs of this shape put a median of 613 characters into a single `why_for_you`
— three times the whole report's thesis — while every other field stayed short on its own. The
whole report is capped too: a default report is at most about 2,000 Chinese characters, or the same
reading length in another script, measurement line and labels included.

The caps are in **display columns**, not characters: a full-width character counts as two and
everything else as one. A cap counted in characters is a different cap in every script — these
figures were set on Chinese reports, and read as characters they gave a Latin-script report about
a third of the room for the same content.

Run the check section 7 of the brief gives after writing the view (`finish_diagnosis.py --check
--with-judgment --finish-if-ready` when the judgment was written in the same response): it reports every field
over its cap and exits 3 (`needs_correction`) until the view passes; once it is `ready` it finishes
the report in the same call. After the view's one correction, a length or repeated-sentence violation
no longer stops the report (it is delivered and recorded), so fix lengths in that correction anyway.

| Field | Aim | Columns | Detailed |
|---|---:|---:|---:|
| `headline` | 80 | 100 | 100 |
| `summary` (two sentences, three at most) | 400 | 600 | 900 |
| `cards[].why_for_you` | 320 | 480 | 960 |
| `cards[].action` | 200 | 320 | 480 |
| `hooks[].visual_direction` | 160 | 240 | 360 |
| `data_note` | derived | 240 | 240 |
| `hooks[].purpose` | 100 | 160 | 240 |
| each `next_actions[]` item | 120 | 160 | 240 |
| each `scores` `basis` (items and overall) | 120 | 160 | 240 |
| everything the view says but `data_note` | 2,400 | 3,600 | 7,200 |

**Write a standard view to the Aim column.** The columns after it are the gate; the aim is about
two thirds of each, so a first draft that lands between the two still passes and costs no
correction. The aim comes from the shape, not from cutting findings: each line of a card is one
short sentence, the action is one sentence, the summary is two. What it drops is the second way of
saying a point and the finding that changes nothing in the edit. Card 3 carries one hook; add the
second only when the creator may lack the material the first needs, or when the strongest opening
already exists in this cut and the first hook brings it to the front. `next_actions` holds one or
two steps beyond card 3 (what to film, test or supply next), never a card's change said again. A
detailed view has no aim: it is written to its own column.

These are not a style preference. The tested six-section and four-card layouts
read quickly because each part is one or two sentences; the reason to cap a field rather than cut a card is
that the sequence is what carries the analysis, and dropping a card would drop a reading.

**Say each thing once.** Each point, and each limit of the evidence (no view counts, no account
baseline, comments not read, the sound not heard), appears once in the whole report: beside the one
claim it weakens most, never again in the summary, another card or the next steps, and never when
the measurement line already says it. The check rejects a sentence said twice; a paraphrase is
the same repeat.

**The detailed version** is for a creator who asks for one in their own words: a detailed,
complete or in-depth analysis, "everything", "the long version" (any language). Set `"length":
"detailed"` beside `decision` in the view document: the same shape and rules with the detailed caps.
Never choose it for a bare link or a short question. When the creator asks for it after a standard
report and this run's `analysis/video_judgment.json` is still there, write the view again from the
same judgment with `"length": "detailed"` and run the check-and-finish command once more: no new
run, no fetch and no credit; deliver that report as before. When the run is gone, it is a new
request from step 1 of *Analysis*. A quick first read of a long video has no detailed version: a
request for more depth there is the full analysis it offers, started only as *Long videos* says.

`data_note` is read-only and derived by `build_creator_result.py`, not authored by the model.
It is one measurement line within 240 columns, in the view's language (see below): recorded extraction, canonical frame references cited by these cards, transcript
provenance and owner-metric availability. Requested
`sampling_plan` intervals and possibly nominal `t_seconds` do not establish actual decoded spacing
or viewing. Without verified decode records, describe intervals only as planned/requested
limitations beside the relevant finding. The line states only countable facts; it says nothing
about viewing, so never add that the frames were not looked at when you opened and cited them. The
builder writes it in Chinese, English, Spanish, Portuguese, German, French, Japanese, Korean,
Indonesian, Vietnamese, Arabic or Hindi by the view's `language`; for any other language, the host translates the complete line
for delivery without changing its quantities or uncertainty.
Put claim-specific uncertainty once beside the claim it weakens, not in this measurement line, and
never restate what the line already says.

## What a change instruction contains

- `time_range` points into the original cut, in seconds as the evidence records them: a span
  `4.03–6.13s` or one moment `5.03s`; the report prints it as m:ss. Whenever it is present, name what is at that moment —
  the on-screen words in `on_screen_text`, or what the shot does in `visual_direction`, or both. A
  bare second is not evidence the creator can check.
- `spoken_line` is a line the creator can read aloud in their own next video. On their own video
  it may quote their own cut — "start from the sentence you already say at 21.2s" is the most
  useful form it takes. On somebody else's video it must be a new line that demonstrates the
  borrowed mechanism, never that creator's own sentence: what transfers is the structure, and the
  wording is bound to a person the audience already knows. The gate compares every line against
  the analysed video's transcript cues and rejects a match. In a neutral analysis leave it out
  unless a line shows the mechanism better than a description does.
- To point at footage worth reusing, put that frame's `frame_id` in the card's `evidence_refs`.
  Saying "open on the frame you already have at 4.017s" is only actionable if the frame is named.

### When the change is the opening of a short video

How to choose and write a new opening is the `opening` card (in the brief when it was selected; it
reads `references/hook-core/` through `scripts/prepare_video_hook.py`, never directly). Put it in the
card fields this way:

- `visual_direction`: the first frame and the first sound together, and the question their
  combination raises. Leave `time_range` off: this hook is about the next cut, not a moment in
  this one.
- `spoken_line`: the first words, when the opening is spoken, under the rules above.
- The card's `action`: the material to prepare when the creator has not shown they have it — "a
  screenshot of the result you can actually show" — never written as if they already own it.

When the strongest opening already exists in the creator's own cut, give it its own hook — the
`time_range` and what is on screen there — and let the opening hook say how to bring it to the front.

`finish_diagnosis.py` runs `validate_creator_shape.py`, which enforces the sequence, the pairing,
the observation reference, the timestamp binding and the `spoken_line` rule; do not run it yourself.

## Promise and payoff

`scripts/compute_promise_payoff.py` (run by `prepare_analysis.py`, results in section 4 of the brief)
anchors the promise: the first thing said inside `frames.sampling_plan.hook_window_s`. It will not
locate the payoff. Name the cue you judge pays it off and the script returns the gap; name nothing
and it returns the candidate cues. Do not report a distance the script did not compute.

## What the document does not carry

The schema allows a `source_url` on a card. Do not set one: the creator handed you the video, and
a bare link under a change instruction reads as a stray paste rather than as evidence. The address
lives on `content_ref.permalink` in the structured object, and a moment worth opening is named by
its timestamp and its `observations.{id}`, not by a second copy of the same URL.

## What `details` may hold

`details` is the host's half of the result, not the audit ledger. It must not carry
`calculations`, `reproducibility`, `limitations` or `evidence`: those belong to the `VideoAnalysis`
and `ContentEvidence` objects, which travel alongside and are where anyone checking the work will
look. Keeping them out of the creator's text is *Delivery* in `SKILL.md`; this is a second thing. Copying
them into `details` duplicates the audit layer into the object the App renders, and the two copies
then drift.

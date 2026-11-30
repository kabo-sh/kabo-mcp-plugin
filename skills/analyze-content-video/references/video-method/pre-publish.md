# Before posting

For the creator's own edit that is not posted yet (`own_unpublished`), when they ask whether it is
ready: is the opening strong, how should the shots be ordered, what does it score, what to cut. The
diagnosis runs as usual; this card adds one file, `analysis/edit_plan.json`
(`references/edit-plan.schema.json`), which the final step checks and adds to the report.

## Only footage already in the video

The plan re-edits what was shot. Every row of the edit list takes a segment of an uploaded video by
its seconds, and the final step refuses a segment that does not exist inside that video, or a move,
trim or cut of footage no frame shows. Anything that needs new footage (a reshoot, a new insert, a
new voice line) is a revision with `fix_stage: reshoot`, never a row. Text, captions and sound
changes over existing footage belong in the cards, not in the list.

## Scores

Score the four content stages of the base card (opening, middle, close, craft) from 1 to 10, each
with one reason and the observations it rests on:

| Score | Reads as |
|---|---|
| 9–10 | Nothing in this stage to change before posting |
| 7–8 | Works; one small change would help |
| 5–6 | A change here matters before posting |
| 3–4 | This stage loses most of the viewers it reaches |
| 1–2 | Broken: the stage does not do its job |

A score follows from the observations, not the other way round: a stage whose problems are only
in unseen spans is scored on what was seen, and its reason says so. There is no single total: the
stages rank the same videos differently, and one number hides which stage to fix. Write the stage
labels and reasons in the creator's language.

## The edit list

The new cut, in order, at the precision the evidence records (cue starts and ends, measured cuts,
frame seconds; a moment between two frames is placed between them, never invented):

- `keep` a segment in its original order, `move` one taken from elsewhere in the footage (the
  strongest moment brought to the front is the common case), `trim` a shorter part of a shot, `cut`
  a segment that goes (its `start_s` and `end_s` are null).
- Each placed row is `[start_s, end_s]` in the new cut and lasts exactly as long as its source
  segment; rows run back to back from 0. Merge neighbouring kept footage into one row.
- Cut on a completed word or action: take segment edges from cue boundaries and measured cuts, so
  no row starts mid-word.
- Each note says what the row does and why, in a few words, in the creator's language.
- The opening question is answered by the first rows: what the new first seconds show and say, and
  why that beats what opens the edit now. When the current opening is the strongest available, keep
  it and say so.

When the plan only keeps everything, the edit is ready: say so and keep `decision` `keep`.

## Several versions

When the creator uploads two or three versions of the same video in one message, analyse each in
its own run (one per version, at most three), label them as the creator does (else A, B, C in upload
order) and give each its own plan, scored on the same four stages. After every run has finished, run
`edit_plan.py compare` with all the runs: it prints the stages side by side. When the best cut takes
parts of more than one version, write a combined plan whose rows name the version of each segment
and pass it with `--plan`. Say which version to post, or which combination, and why, in one or two
sentences before the table.

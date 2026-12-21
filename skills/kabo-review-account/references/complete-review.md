# Complete review: retrieval, composition and recovery

`drive.py` and the backend call it hands over apply these rules exactly; they explain each printed call
and placement and bind any Envelope you fetch and place yourself. Commands use `<skill directory>` (the
folder holding `SKILL.md`) and run from the run directory with `KABO_STATIC_RUN_DIR` set on the same line.

## Steps

Read this whole before step 1. `drive.py` runs every mechanical step; your one judgment is the
synthesis. Its printed output is your synthesis input: do not open the files it wrote or rerun
scripts it ran, and never start a `drive.py` command again while it runs.

**Hand-over.** `drive.py` exits 0 after printing a `call:` line. That pause is unfinished work. Make
exactly that call with the arguments verbatim, then run the printed resume command with each call's
result id in it (`--id NN=<id>`: the 22 characters between `research-export/v1/` and `.json` in that
result's download url), which fetches every result itself; save a result, whole, to the file named
under its slot only when it has no download url. Never retype, paste or edit returned data. A complete
public review needs no readiness check. A handed-over call that still failed: run the resume command,
and stop only if the stage itself stops because that response was never recorded. A script failure
ends the run unless its message names a correction in this open run (*Corrections and closed runs*);
it never permits refetching, writing an envelope yourself or another run.

1. **Fetch.** Pass the platform, the handle the user named (`--channel-id UC…` instead for a YouTube
   channel URL that names no handle), the exact window only when the user asked for one, and the
   user's original request verbatim on standard input:

   ```sh
   cd '<run directory>' && KABO_STATIC_RUN_DIR='<run directory>' python3 '<skill directory>/scripts/review-creator-account/drive.py' fetch --platform <instagram|youtube|tiktok> --handle "<handle>" [--window <start>/<end>] --question-file - <<'TEXT'
   <the user's original request, verbatim>
   TEXT
   ```

   When an Instagram handle does not resolve, `fetch` lists account-search candidates and stops; for
   YouTube or TikTok it says so and stops. Only when one candidate clearly is the requested account,
   or the creator confirms the handle, start a new run with that handle, carrying nothing over but
   what the creator said; otherwise say it was not found and ask for the exact handle. **Never review
   a different account in the requested one's place.** When `fetch` finishes, it prints the synthesis
   schema, then the compact synthesis input.

2. **Growth (only when asked).** Read `growth-estimation.md` and `growth-review-workflow.md`; check
   the requested metric before choosing a command. For a supported content scenario (views, likes or
   comments):
   `cd '<run directory>' && KABO_STATIC_RUN_DIR='<run directory>' python3 '<skill directory>/scripts/review-creator-account/drive.py' growth --language <synthesis language> --metric <requested content metric> --horizon-days <requested days>`
   Use defaults views/30 days only when omitted by the user. It lists choices with their binding
   commands; run the one that fits. For subscribers/followers or additional metrics, run `forecast.py`
   (`forecast-reply.md`) with a distinct `--output` and append its handoff as the reference says;
   changing `--metric` does not replace an existing growth input. Only the selected report-slot result
   belongs in the synthesis. Missing forecast inputs do not stop the supported review or other valid
   metrics.

3. **Synthesis.** Read `synthesis-authoring.md` whole. Apply its public-snapshot branch even to
   mature posts: observations and proposed tests, not performance winners/losers. Write one
   `account-review-synthesis.v3` object and compose in the same call:

   ```sh
   cd '<run directory>' && cat > account_review_synthesis.json <<'JSON'
   { …account-review-synthesis.v3… }
   JSON
   KABO_STATIC_RUN_DIR='<run directory>' python3 '<skill directory>/scripts/review-creator-account/drive.py' report --allow-authoring-correction --output-dir report
   ```

   Only `needs_revision` permits correcting the named authored fields in this same open run; it
   writes no report. Never replace a mistyped ID with a guessed near match.

4. **Verify.** When `report` prints that the report is final, it is the final step. Only a run that
   got `needs_revision` ends, once `report` returns a validated report, with this read-only
   recomputation:

   ```sh
   cd '<run directory>' && KABO_STATIC_RUN_DIR='<run directory>' python3 '<skill directory>/scripts/review-creator-account/drive.py' verify-report --output-dir report
   ```

   A rendered file or a `needs_revision` response is not delivery; no source or approval error permits
   a fallback or a new run. Deliver as SKILL.md *Delivery* says.

## Retrieval failures

`drive.py` and the backend apply the platform retrieval, paging, assembly and analysis rules in
`complete-review-details.md`; read it only when a printed call, placement, coverage note or analyzer
result needs explaining.

**Failures.** `not_found` (or a malformed handle) for profile, channel or posts = account not found. A
missing or spent capability (not offered, not allowed, quota used up) stops the review, no retry. Any
other failure says nothing about the account: `fetch` stops, keeps that response out of the Snapshot and,
rerun without `--placed`, hands the call over again.

## Passing the original request

Pass the complete original request to `fetch` on stdin with `--question-file -`, keeping the user's
platform, handle or channel id and window. Never write a question file first or put question or synthesis
files in the Skill directory.

If the request has a line exactly `TEXT`, or stdin is unavailable, use `--question '<original request>'`:
single quotes, each apostrophe as `'"'"'`, newlines and trailing whitespace kept (bytes unchanged;
backticks, `$` and substitutions stay data). Never double-quoted or unquoted source, never `eval`. A
`--placed` resume repeats the first command exactly and only adds `--placed`; any other change is a new
request the run refuses. Never reserve again or replace the stored question.

## A TikTok post already read

Only with an actual `linked-media-evidence.v1` file for a TikTok post (directly or in its `linked_media`
field), pass it as `--linked-evidence <file>` on `fetch`; the driver binds it to the question and account,
keeps its photo/video type and link across `--placed` hand-overs. Never alter it or build one from
connector fields. Never infer format from the account listing or compare a photo post with a video
baseline; too few same-format samples stay too few.

## Composition and validation

- `report` checks the author schema and exact source IDs, then `compose_review.py` binds patterns to
  Analyzer URLs, metrics, baselines and identity using the complete `AccountAnalysis` (same profile
  Envelope as the compact input).
- The Composer adds `content_profile.caption_phrases` from the creator's own captions, and
  `extensions.content_style.hashtags` if the synthesis gave none. Never write, reorder or translate
  `caption_phrases` (literal original-language wording, matched literally downstream).
- The Composer renders `ACCOUNT_REVIEW.md` deterministically: diagnosis, what works, what hurts, next
  actions (one to do first, ones to test, ones to hold off). Never have another model rewrite, translate,
  shorten or expand it. Simplified Chinese (`zh`, `zh-CN`, `zh-SG`, or `zh-Hans` with CN/SG) gets Chinese
  fixed labels, identity, metrics and conditional platform checks; other languages keep English labels;
  semantic strings stay in `output_language`. After the executive diagnosis it shows the sample-window
  start and end and authored `data_gaps` inline in order (missing dates not inferred); no separate
  evaluation-basis or data-boundary sections (baselines and coverage stay in native JSON).
- `report` then runs `validate_artifacts.py` and `validate_creator_report.py` (with every stored connector
  Envelope; it rejects any source string leaking into Creator-facing text). Both must pass before
  presenting. Without an earlier `needs_revision`, `report` declares the report final and is the last
  step; after a correction, `verify-report` reruns both on the existing bytes as the last step. Never run
  them by hand.
- The final step prints the validated body between `KABO_FINAL_REPLY_BEGIN` and `KABO_FINAL_REPLY_END`
  (also on idempotent re-verification). Relay it in full with cited evidence, adjacent limits, success
  criteria and headings; a link or rewritten diagnosis is not delivery. If the host truncates it, use the
  printed `read-report` command from this run, following `next_offset` until null: bounded read-only
  recovery of the finalized bytes (digest-checked; no new synthesis, fetch, verification or run; it
  cannot change the report). Never deliver a chunk as the whole review.

## Corrections and closed runs

- An erroring `drive.py` command in an open run names the fix: fix it and rerun the same command (a fetch
  exactly as first given), adding `--placed` when it says its data calls already went out.
- `growth` input rejections and `needs_revision` from `report --allow-authoring-correction` are
  corrections in this open run; invalid source or provenance, a closed run or any other failure is fatal.
- A run is closed once its final step succeeded or a step failed with no named correction: stop and
  return the failure. Never repair or rewrite its synthesis, reports, envelopes or state (not even a
  content ID or profile field); keep failed bytes and hashes. A later authorized attempt is a new run; a
  corrected-Skill regression is a separate test round, never a continuation.
- Network or data-service interruption: tell the user to retry in a few minutes; guess no cause.
- Truncated compact input or schema: get the rest of the output before synthesis; if impossible, read only
  this run's `synthesis_input.json` in complete bounded chunks and run
  `cd '<run directory>' && KABO_STATIC_RUN_DIR='<run directory>' python3 '<skill directory>/scripts/review-creator-account/profile_contract.py'` to
  print the resolved schema. This sole read-back exception never permits reading the full analysis,
  another fetch or guessing content IDs or nested fields.

## Elsewhere

Placing Envelopes you fetch yourself (narrow operations): `placing-envelopes.md`. Downstream idea
context for a later idea task: `complete-review-details.md`.

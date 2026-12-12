# Evidence and prep

Read this whole file before writing `intent.json`. Commands use `<run directory>` and `<skill directory>`
exactly as `SKILL.md` defines them.

## Where evidence comes from

This Skill runs no research. Upstream evidence is the JSON another Skill already wrote in this workspace:

| Evidence | Produced by | Prep flags |
|---|---|---|
| Account review and creator profile | `review-creator-account` (`account_review.json`, `creator_profile.json` in its report directory) | `--account-review`, `--creator-profile` |
| Trend report and its Idea projection | `research-youtube-trends`, `research-instagram-trends`, `research-tiktok-trends` | `--trend-report` with `--trend-context` |
| Competitor report and its Idea projection | `analyze-creator-competitors`, `analyze-tiktok-competitors` | `--competitor-report` with `--competitor-context` |
| VideoAnalysis | `analyze-content-video` | `--video-analysis` |
| A video's comments | fetched by this Skill (below) | `--comment-context` |

`cp` each upstream JSON file into the run unchanged and pass the copy. A trend or competitor report counts
only with its `*_idea_context.json` projection; without it the source is missing: name the producing
Skill and its Idea projection step as the next step, never hand-write a projection. Flags take the JSON
artifact, never its Markdown (`account_review.json`, not `ACCOUNT_REVIEW.md`). Summaries, descriptions of
earlier replies or retyped JSON never replace the original; if it is gone, follow the missing-source
decision instead of inventing account context. Restored inputs keep their original limits and imply no
new fetch or deep-viewing projection; the deep review writes no Idea projection (use the standard review
it extended). If a required artifact is absent, read `references/evidence-acquisition.md` whole (which
claims need which evidence, which Skill produces it); skip it when supplied evidence or the explicit brief
already suffices. Never ask the creator to transcribe public data or copy results; follow the prep decision.

**Comments.** For ideas from a video's comments this Skill fetches them with its `allowed-tools`. Read
`references/comment-evidence.md` whole before the first call (calls, save/fetch/persist commands, projection).

## Chat-only continuation inputs

For a follow-up on earlier visible ideas, or a request whose niche the visible conversation already
establishes, with no new literal topic and no required external research, prepare input mechanically
before the usual prep. The helper makes a `brief_only` request; it does not choose the example, generate,
validate style or replace prep/core. Other requests use normal intent authoring below.

Use a JSON export of the relevant **visible** messages (an array, or an object with `messages`; each entry
has `role` and string `text` or `content`). Read through the current request boundary, pick the actual
example and later corrections, and record its zero-based index and exact quote. Never read private host
session records. Without an export, serialize the visible messages with a JSON library in this shape, full
text and order kept (no summarizing or hand-escaping). Never ask the creator to export or repeat visible context.

Save the current query verbatim as `current-query.txt` and the exact selected span as `reference-quote.txt`.
Take count, platform and language from the brief or visible context, then run:

```sh
cd '<run directory>' && python3 '<skill directory>/scripts/prepare_conversation_inputs.py' --messages '<visible-message-export.json>' --reference-index <zero-based-index> --reference-quote-file reference-quote.txt --brief-file current-query.txt --idea-count <requested-count> --platform '<platform>' --language '<language>' --continuation-quote '<exact span from current query>' --run-dir .
```

`--hook-count` defaults to one opening (`2` only when requested); repeat `--platform` as needed.
Shortlists take 1–20 ideas per run, including an explicit 15 or 20; never reduce the count or split a
supported request to bypass the budget. The helper returns `intent.json` and `conversation-source.json`
with the retained message count and reference index: check them against the selected source. It keeps
message text, rejects a quote absent from that message and never overwrites its outputs. Unknown goal,
audience and desired action stay missing; production constraints default to absent. Update only values
the conversation explicitly supplies, with a JSON library, keeping other keys and source text; invent no
constraints. Then run the standard prep once:

```sh
cd '<run directory>' && python3 '<skill directory>/scripts/run_ideas_stages.py' prep --intent intent.json --conversation-context conversation-source.json --run-dir .
```

Same input-correction and core budgets as any request: after a prep error correct the named inputs within
budget; never rerun the helper, delete its files or start another run to reset the budget. A failed prep
never authorizes an unvalidated prose batch.

## Account review from this conversation

Hosts may keep run files for one turn only, so an earlier review's (standard or deep) `account_review.json`
can be gone while the review is visible. For "ideas based on the review" or "what else can I make for this
account", don't return the missing-source block: bind the visible review. Export the visible messages as
above (including the review message and the current request), save the review's exact text (or its
findings and recommendations span) as `reference-quote.txt`, and run the helper with
`--reference-kind account_review` and the review message's index:

```sh
cd '<run directory>' && python3 '<skill directory>/scripts/prepare_conversation_inputs.py' --messages '<visible-message-export.json>' --reference-index <review-message-index> --reference-quote-file reference-quote.txt --brief-file current-query.txt --idea-count <requested-count> --platform '<platform>' --language '<language>' --continuation-quote '<exact span from current query>' --reference-kind account_review --run-dir .
```

It writes an `open_shortlist` intent requiring `account`; prep accepts the bound review as the account
source (`decision.account_from_conversation=true`). Build on the review's findings, keep every item
`brief_based` or `hypothesis`, and add a data gap that the account figures come from the earlier review and
were not re-checked here. Reuse only numbers the review states. With no review in the conversation and no
account artifact in the workspace, account evidence comes from `review-creator-account`: if the host offers
it this turn, run that review first, then start this run with its `account_review.json`; return the
missing-source block only if it is unavailable or fails.

## Prep steps

Every run splits into **prep** and **core**; never move authorship or revision into prep to evade the core
budget. `build_idea_request.py` derives `source_mode` from the supplied artifacts and projections (leave it
out of the intent): trend/competitor context alone is `context_only`; missing evidence never becomes
`evidence_rich`. Required-source gates and lineage validation still apply; collection failure never
authorizes brief fallback.

1. Determine `task_intent`; keep the exact requested Idea/Hook count and the user's original wording in
   `user_brief`. Unspecified Hook count = `hook_option_count` `1` (never `0` for a generative shortlist).
   Choose `open_shortlist`, `capacity_plan`, `rework_content` or `brief_only` per *Choosing task_intent* in
   `references/idea-set-rules.md`.
2. Fill `generation_basis` before synthesis:
   - `direct_topic`: an exact content-topic span of the current `user_brief.text`, not a paraphrase
     ("sourdough shaping techniques", not "bread tutorials"). A handle, account/display name, URL,
     platform, format or generic idea request is not a topic; never take it from another Skill's
     description, the environment or model knowledge.
   - Requests for reusable patterns or fill-in templates are a concrete subject: use the exact
     template-topic phrase, keep the requested slots, pair each pattern with its requested example labelled
     illustrative (not the user's industry or results). Don't require an industry for a general template;
     ask only when tailoring to an unspecified industry is requested.
   - `delegated_topic`: only for a brief with no topic of its own where the creator hands you the choice
     ("you pick", "help me choose a niche"). `quote` = those exact words from `user_brief.text`; `topic` = the
     niche you chose (from the conversation, else broadly workable for the platform). Prep treats it as the
     topic; the IdeaSet states the assumption with the exact `topic` text in `evidence_summary.data_gaps`. Don't
     ask them to choose first.
   - `follow_on`: the request also asks for a piece built from the ideas (e.g. "then write the strongest one
     as a script", `deliverable: "script"`); `quote` = the creator's words for it from `user_brief.text`
     (which includes the earlier request when the current message only answers a question, e.g. a platform
     name). The export receipt names the top-ranked idea for the script.
   - "10 more in the same style" and similar: read *Continuations* in `references/core-generation.md` whole
     before writing the intent.
   - `required_sources`: evidence the user explicitly requires (`creator`, `account`, `trend`, `competitor`,
     `video`, `comments`). Comments on a video require `comments`, not `video` unless the clip itself is to
     be analyzed.
   - `allow_brief_fallback` defaults to `false`; `true` only when the user explicitly permits `direct_topic`
     if required evidence is missing, with the permitting words copied verbatim (user's language) from
     `user_brief.text` into `brief_fallback_quote` (the check is that the span exists, not its wording). Never
     paraphrase it or set the flag otherwise.
3. Validate each native upstream artifact before synthesis (sparse `creator-profile.v3`,
   `account-idea-context.v1`, `trend-research-report.v3`, `competitor-research-report.v3`, optional
   VideoAnalysis); consume only the deterministic `idea_context.creator/trend/competitor/account` projections.
4. Write `intent.json` without `upstream_sources`, `idea_context`, `continuation_context` or
   `conversation_context` (not even empty; prep derives and rejects them). Include
   `schema_version="idea-request.v3-candidate2"`, a run-local unique `request_id`, ISO-8601 `created_at`,
   `task_intent`, counts, goal, audience, desired action, platforms, languages, `report_language`,
   `user_brief`, `generation_basis`, production constraints and exclusions (the builder invents no
   metadata). Unknown resources stay `available_assets=[]` (a profession or proposed filming method proves
   no equipment, footage or permission); no supplied constraints = `status="absent"` with null scalars;
   future needs go in each idea's `production_feasibility`, never back here as owned. Then run one prep
   that builds, validates and decides:

   ```sh
   cd '<run directory>' && python3 '<skill directory>/scripts/run_ideas_stages.py' prep --intent intent.json --run-dir .
   ```

   Add this run's artifact flags: `--creator-profile`, `--account-review`, `--trend-report` with
   `--trend-context`, `--competitor-report` with `--competitor-context`, `--video-analysis`,
   `--comment-context`; a continuation also takes `--previous-ideas` or `--conversation-context` per
   *Continuations* in `references/core-generation.md`. Account evidence is `--account-review <copied
   account_review.json>` alone (prep projects `account_idea_context.json` itself; a differing
   `--account-context` is rejected; never hand-write one). Prep writes `request.json`, `decision.json` and
   the prep part of `stage_timing.json`; read the decision before synthesizing.

   Read `status` even on exit `0`: `needs_correction` (non-JSON or missing artifact, nonliteral topic,
   malformed locale) is not generation permission. Fix every `issues[]` entry once and rerun the same prep in
   this run; never invent identifiers, switch report language, drop required sources or reword the brief to
   pass. A second invalid input ends prep as `not_met`. `invocation_error` (exit `1`, unreadable `--intent`)
   is separate: fix the path or permissions and repeat the same command; it neither uses nor resets the
   input budget. Other I/O failures are terminal.
5. Obey the decision exactly:
   - `blocked_missing_required_source`: write an empty IdeaSet, add every canonical `missing_required_source:<source>` reason, and set `interaction.next_actions` to include all of `blocked`, `refresh_evidence` and `provide_own_direction` (never `choose`). Then run core once to validate/render the empty block (this is not a creative generation success).
   - `needs_selection_context`: empty IdeaSet with `explicit_content_topic_or_upstream_evidence` in
     `selection_missing`; ask for a topic or evidence. Clarification is not a completed idea-generation task.
   - `ready_for_generation`: go to Core. With `brief_fallback_used=true`, carry every missing-source token
     into `evidence_summary.data_gaps` and never claim the missing evidence informed the ideas.
   - An explicit niche plus a concrete deliverable is a sufficient `direct_topic` for brief-only generation
     when no external evidence was required: don't offer a quick-vs-research choice once the deliverable is
     clear; take the cheapest valid path and deliver. A named account, trend, competitor, video or comments
     input stays required: use the evidence path above or the missing-source block, never a research-mode
     question.

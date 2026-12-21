# Run stages: prep, batches, core, revision and export

Track the structured stage and status, not a successful tool call or process exit alone.

| Last stage result | Work still required | Can send the completed idea report? |
| --- | --- | --- |
| prep / ok / ready_for_generation | Write every planned batch with the schema, then run core | No |
| batch / awaiting_batches | Write the next `batch-N.json` and run its `next_command` in this turn | No |
| core / needs_revision | Correct every listed issue with `revision.json`; run core once more | No |
| core / ok | Run the export (step 7 below) and display its returned file | Only after that check |
| not_met, failed or unreadable result | State the specific limitation without a completed idea list | No |

## Prep

`prep.md` says where each kind of evidence comes from and its prep flag, how to choose `task_intent`
and fill `generation_basis`, and how to handle each prep decision.

1. Copy each upstream JSON artifact into the run unchanged (`cp`); a trend or competitor report
   counts only with its `*_idea_context.json` projection. Never write a projection by hand.
2. For a chat-only follow-up with no new literal topic or required external evidence, use
   `prepare_conversation_inputs.py` as *Chat-only continuation inputs* in `prep.md` specifies: it
   copies the selected visible messages and prepares valid request fields; never hand-retype their
   JSON layout. Otherwise write `intent.json` (no `upstream_sources`, `idea_context`,
   `continuation_context` or `conversation_context`). Run prep once with the artifact flags this run
   has; the chat route must include `--conversation-context conversation-source.json` as `prep.md`
   shows. Base form:

   ```sh
   cd '<run directory>' && python3 '<skill directory>/scripts/run_ideas_stages.py' prep --intent intent.json --run-dir .
   ```

3. Read prep's `status` even on exit `0`. `needs_correction`: fix every listed issue once and rerun the
   same prep. Then obey the decision exactly: `blocked_missing_required_source` (empty IdeaSet,
   validated by one core run), `needs_selection_context` (ask for a topic or evidence), or
   `ready_for_generation` (go to Core). Collection failure never authorizes brief fallback.

## Core

Core starts only after `ready_for_generation` (prep opens `stage_timing.json` core.started_at then).
Author at most **ten candidates per batch** from prep's work plan: `ceil(idea_count / 10)` authoring
passes, then at most **one aggregate revision** only if final validation fails. These are not two
model calls; invent no extra critique/rewrite loops. Record network, 5xx or truncation retries with
`--record-network-retry` as `core-generation.md` says; they use no attempt.

1. Apply explicit production constraints; record only assets the user supplied or evidence shows are
   available. For "same style" or a numbered reference, lock the selected example's causal
   relationship and substitute only its open slots, keeping their kind and number; state this in
   `overview.portfolio_logic` and map every item's concrete input, progression and goal in
   `making_direction`. Follow *Continuations* in `core-generation.md` for source binding and the
   per-item semantic check.
2. **Batches.** Prep writes `idea_work_plan.json` and returns the next batch's global numbers, stable
   IDs, `request_sha256` and executable `next_command`. Write only the planned candidates of the next
   batch as `batch-N.json` with exactly: `request_sha256` (from prep), `batch_id` (next integer of the
   plan), `ideas` (candidate objects for exactly `next_numbers`, in order; use the `ideaCandidate`
   schema and its required fields and definitions; omit `idea_id` and `rank`), and, only in the final
   batch, `report` (`status`, `overview`, `gates`, `interaction`, `evidence_summary`, any needed
   `evidence_gap_translations`; never `ideas`; recommended IDs use the returned stable IDs such as
   `idea-001`, and the first recommended one moves to rank 1, so output may include
   `rank_adjustment`). Run the returned command, for example:

   ```sh
   cd '<run directory>' && python3 '<skill directory>/scripts/run_ideas_stages.py' batch --run-dir . --input batch-1.json
   ```

   Never author the whole set in one response. While a batch returns `status="awaiting_batches"`,
   write the next batch and run its `next_command` in the same turn; ending the turn or telling the
   user a batch is pending then is a failed run. Keep source, language, mechanism, people/object sets
   and production restrictions identical across batches, and review `accepted_titles` to avoid
   duplicates. Batch `status="needs_revision"` stored nothing: fix exactly the listed `error_details`
   paths in that file and rerun the same command. Identical replays are idempotent; conflicting
   content, another request's digest, unknown batch IDs or wrong counts are rejected; never overwrite
   accepted batches. Large batches need the same per-candidate fields as small ones.
   Author distinct publishable titles (a plain question or statement is enough; method detail goes
   in `making_direction`), hooks, making direction, evidence basis, ranking, gates and limitations.
   For an open batch, remove near-duplicates and rank by Creator fit, evidence strength,
   differentiation, timeliness and realistic production cost; for variants of one example keep the
   shared scaffold and judge distinctness only in its slots. Never invent loss amounts, customer
   outcomes, efficiency gains, market or policy facts, numbers or URLs. Keep artifact-level lineage
   in `upstream_sources`, context refs in `source_context_refs`, `must_avoid` as `must_differ`, and
   risk language. `assets_used` stays within declared `available_assets`. Shortlist intents only may
   list unconfirmed future `required_assets` with `production_feasibility.status=
   "requires_user_confirmation"`, explicit `assumptions` and a `production_missing` gate, never as
   owned or used. Capacity plans require all resources available; exclusions still apply. Never edit,
   patch or replace scripts, schemas or validators.
3. `gates.selection_missing` only for information that prevents a valid choice; filming, editing,
   CTA, cadence and other later details go in `gates.production_missing` and may coexist with
   `ready_for_selection`. If `production_missing` is nonempty, add `answer_production_question` to
   `interaction.next_actions` beside the selection action. Match the request's Hook count in every
   item: one opening means `hook_preview.progressive_line=null` (never an empty string); two means a
   nonempty, distinct second line; keep `hook_options=[]` wherever `idea-set-rules.md` says so. With an
   explicit report language, add `evidence_gap_translations` for every `data_gaps` entry
   (`report-language.md`). Chat-only continuations use `source_context_refs=[]` for the set
   and every item.
4. Only after the batch receipt says `ready_for_core`, run core once over the complete set:

   ```sh
   cd '<run directory>' && python3 '<skill directory>/scripts/run_ideas_stages.py' core --run-dir .
   ```
5. Read its structured stdout (`stage`, `status`, `errors`, `revision_remaining`) and exit code.
   - `status="ok"` with report paths (exit `0`): run step 7, then deliver. The `--concise` output
     `RESULT.md` is the sole Creator-facing artifact; `IDEA_REPORT_FULL.md` is audit-only, never
     delivered or copied to `RESULT.md`.
   - `status="needs_revision"` with `revision_remaining=1` (exit `0`, unvalidated): do not rewrite
     `idea_set.json`. Write `revision.json` (`{"edits": [{"idea_id", "path", "value" | "delete": true}]}`,
     one edit per `error_details` entry; grouped errors list every affected zero-based index, fix them
     all) and run the returned `revise_command`; it applies only those fields, reads them back and
     dry-runs validation without using a core attempt. Repeat revise until `ready_for_core`, then run
     the same core command once. Never rerun prep, resubmit batches, reset the counter, use `run_code`
     on run files or answer with unvalidated prose instead.
   - `status="not_met"` (exit `3`): stop; no new creative pass or loosened validation.
   - `status="failed"`, an absent/unreadable status or an unavailable execution tool: diagnose the
     specific failure; infer no validation and no permission for another pass. If recovery cannot
     complete, say the draft is unvalidated, not the completed result.
6. If machine-readable JSON is requested, emit only the declared JSON object, never with appended
   Markdown.
7. After core returns `status="ok"` with actual ideas, export the final file:

   ```sh
   python3 '<skill directory>/scripts/deliver_ideas.py' --run-dir '<run directory>'
   ```

   Require `status="validated"`, then display the returned file with the exact path-based call in
   `delivery.md`, which also covers curated requests, one emission retry and numbered follow-ups. A
   validated terminal gate with no ideas is only a missing-input clarification. The final reply keeps
   every candidate's title, opening line and making direction, later batches included.

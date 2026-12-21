# Core generation budget and continuations

## Budget (prep / core)

Every run splits into **prep** (upstream artifacts and comment evidence, intent authoring, request
build and validation, generation decision) and **core** (from `ready_for_generation` through idea
authorship, at most one aggregate validation-triggered revision, final validate + render). Never move
authorship or revision into prep to evade the core budget; overlapping wall time is recorded once.
`stage_timing.json` (`ideas-stage-timing.v1`) records prep and core intervals and
`core.generation_attempts`; hosts may count model/tool calls separately, and parallel prep work is
never counted into core; total wall clock lists approval waits separately. The script cannot hard-cap host calls.

New generation follows `run-stages.md`: `ceil(idea_count / 10)` initial authoring passes (at most
ten candidates each), then at most one aggregate revision. Initial batches are not validation retries;
never call two batches plus a revision "two model calls". Core's `generation_attempts` counts
complete-set validations (maximum two: the first assembled `idea_set.json`, and one aggregate revision
after `revision_brief.json`); `initial_authoring_submissions` counts accepted batches,
`aggregate_validation_attempts` labels the former for batch runs, and `within_two_calls` is a legacy
field, not evidence of two host calls. Prep evidence, tool calls, approvals, the stage commands
themselves, a host truncation continuation of the same response and network/5xx retries are not
attempts; record those retries with
`cd '<run directory>' && python3 '<skill directory>/scripts/run_ideas_stages.py' core --run-dir . --record-network-retry "<note>"`.
No creative retries beyond that budget; nothing resets the counter.

Every core call is non-final, including the first. `needs_revision` (exit `0`) keeps the run open
without passing validation; fix it through `revise` as `run-stages.md` says. Only after `status="ok"`
run the separate export (`run-stages.md` step 7) without calling core again; the deliverable is
`RESULT.md` at the run root, not under `report/`. Invalid request or upstream inputs stay hard
failures, distinct from a repairable IdeaSet; validation still rejects a wrong source mode,
unsupported confirmed fit or omitted evidence gaps until the one revision fixes them. Every host uses
the same driver and run directory; a failed step never falls back to another execution route.

## Continuations

Use `request-boundaries.md` to tell a new batch, an explicit style change, a selection and a local
edit apart. For "10 more in the same style", keep the current request verbatim in `user_brief` and
`direct_topic=null` unless this turn names a literal topic. Resolve the reference against the visible
conversation (which list, version, topic or style); if history is paged, check its range/count or
latest page before treating an unread tail as absent, and read the exchange through the current
request's boundary. A number resolves against the nearest relevant list and later corrections; an
unnumbered style reference uses the nearest concrete proposal and its clarifications, not an older
list of directions. Carry forward its mechanism, completion goal and restrictions unless the user
changes them; use the current request's count. Ask only about ambiguity left after this check. Copy
the continuation phrase verbatim into `generation_basis.continuation_quote` and choose one route:

- **Earlier native IdeaSet:** pass its unchanged `idea_set.json` to prep with
  `--previous-ideas '<path>'`; prep keeps `previous_ideas.json` and derives `continuation_context`
  (IDs, checksum, creative directions).
- **Earlier visible chat without an IdeaSet:** for a chat-only follow-up with no new literal topic
  or required research, build the inputs with `prepare_conversation_inputs.py` (`prep.md`). Otherwise write `conversation-source.json` with only `schema_version: "idea-conversation.v1"`,
  `messages` (the relevant earlier `user`/`assistant` messages, exact `text`, in order, with the
  context that carries constraints, exclusions and corrections; never a summary) and `reference`
  (`message_index`, zero-based in this array, and `quote`, an exact nonblank span of that message).
  Copy text mechanically, keep message boundaries (join streamed fragments only within one message,
  never across a user turn), check quote and index, and pass
  `--conversation-context conversation-source.json`. Prep keeps the original bytes and derives
  `conversation_context`; never write that field into `intent.json`.

Never combine both routes, paste history into `user_brief`, invent a previous IdeaSet or read host
session files; request source material only when it is not visible. Chat is unverified creative
context, never account, trend, comment or video evidence, and never satisfies a research
requirement; earlier claims are not approval or proof of publication, and factual claims stay
unverified unless current artifacts support them. The program checks the quote,
index and bytes; you judge whether the reference and style are right. The conversation is bound by
`conversation_context`: never copy it into `source_context_refs` or invent IDs for it. Those arrays
reference only validated research contexts in the request's `idea_context`; without them, keep the
top-level and every item's `source_context_refs` empty (chat binding and research lineage are
different fields). Never author derived context fields. Before
generating, read the bound context from `request.json`, keeping current exclusions and count; never invent a topic or silently drop required research.

**Same-style variants are substitutions into the selected example**, not genre brainstorming. Derive
one title, opening and making-direction scaffold from it with only the changeable slots open, choose
all slot values before expanding any item, and use the same scaffold for each; the shared pattern
and mechanism are the requested similarity, not duplicates. Rank `differentiation` only by the slot
substitutions and their consequences. Keep the selected subject/domain unless this turn names a
literal `direct_topic`, and keep format, causal mechanism, completion goal, restrictions and
title/opening construction unless the user changes them; later corrections override earlier
proposals, and none of this overrides the current instruction.

In `overview.portfolio_logic`, bind each slot to the selected example (its concrete source value,
kind, count and causal role) and state the unchanged progression and end condition. Never widen a
slot into an alternative ("input or activity", "resource or collection rule"); if one specific
resource funds successive unlocks, every replacement names one specific resource in that role, and a
place, activity, prohibition or category of unrelated resources is not that substitution. For each
item, fill the slots first, then write its title, hook and `making_direction`, naming the actual
starting input, its earning or transformation loop, the staged cost/condition and the unchanged goal;
proposed rules go in the idea and are distinguished from facts about a platform or game. Prices and
tuning may stay to be tested; the input and its loop may not be left as "choose a resource" or "define
a currency" (a requested fill-in template keeps its blanks and gets the requested filled examples).

In the same pass, check each item's actual text (not the batch introduction's claim): its title, opening and making direction against the bound
slot: which concrete value replaces it, is its kind/count unchanged, does it cause the same
progression? A missing value, widened category or changed causal link means replacing that item
before writing the set; a production note asking the creator to choose does not repair it. Distinct
valid substitutions supply variety without changing the fixed mechanism. Apply the
starting-input counterfactual in `request-boundaries.md` (an opening balance with an independent
earning loop is not a causal substitution; setup must not bypass that dependency) and record its
compact per-item comparison in `overview.portfolio_logic`, adding no schema field and not treating an
explicit user change as drift. This is your semantic check within the existing budget, not a new validator or revision loop;
validation cannot establish that the referent or mechanism is right. Repeated native titles are
rejected; semantic novelty and style consistency still need your comparison. A
brief-only continuation needs a literal `direct_topic` or one of these bound routes.

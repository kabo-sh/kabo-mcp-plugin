# IdeaSet contract rules

Read whole before writing `idea_set.json`; these sit on top of `idea-set.schema.json`, and the validator
enforces many, not all.

## Choosing task_intent

`capacity_plan` only when a positive total-time budget and nonempty `available_assets` are explicitly
supplied or evidenced (time alone proves no equipment or props). Brief-only shortlists with unknown assets
are `task_intent="brief_only"`; with upstream evidence, `open_shortlist`. Keep every stated time/cost limit
in `production_constraints` (`partial` when some are given), `available_assets=[]`, feasibility
conditional. No constraints supplied: `status="absent"`, null scalars, empty assets; never invent a time
limit or ask for one for the schema's sake. A required confirmed capacity plan asks for the missing assets
instead of silently downgrading.

## Rules

- New-account first batch: `overview.portfolio_logic` explains the proposed audience and positioning, the
  order in which ideas establish that promise, and which audience feedback decides the next batch (unstated
  segments marked as proposals). Give a usable first-batch plan without requiring history, assets or
  posting-frequency decisions first; never an unprioritized list or invented algorithmic cadence. The
  concise renderer shows this field.
- `open_shortlist`, `brief_only`, `capacity_plan`: 1–20 ideas; the explicit count is kept in request,
  IdeaSet and report, never truncated; larger batches share the same two-pass budget and gates.
- Reusable sentence patterns: slots stay in `working_title`; each requested fully filled example goes in
  that candidate's `making_direction`, labelled as an illustration (it reaches the report; audit-only
  examples or "supply your own" don't count).
- `capacity_plan`: needs declared assets and a positive total-time budget; every idea gets an
  estimated-minute range and assets used, and the sum of maximum minutes fits the budget. Other intents with
  explicit time limits get conditional estimates within budget and disclosed unconfirmed assumptions.
- `rework_content`: VideoAnalysis with or without Trend/Competitor context; one target idea with the
  requested Hook options, all tied to the same analyzed content.
- `brief_only`: needs a literal `generation_basis.direct_topic` or a bound prior IdeaSet/chat reference per
  the continuation rules; empty evidence arrays allowed, Creator fit hypothesis or unassessed, no external
  factual claims.
- Requests for account performance, trends, competitors, Creator context or a specific video never silently
  become brief-only: missing evidence without explicit fallback = missing-source block without ideas.
- `evidence_basis` on every idea: `source_backed` only with upstream/context refs and evidence refs, else
  `brief_based` or `hypothesis`; never invent metrics for the schema.
- `open_shortlist`, `capacity_plan`, `brief_only`: `hook_option_count=1` → `hook_preview.progressive_line=null`;
  `2` → a nonempty progressive line adding information; `hook_options=[]`. `rework_content` keeps the
  requested options with `hook_preview` mirroring the first.
- `primary_evidence_ref`, if present, belongs to that idea's `evidence_refs`.
- `production_feasibility.assets_used` holds only exact names from `available_assets` (unknown resources:
  `assets_used=[]`). Shortlists may still give concrete filming directions by listing future needs in `required_assets`
  with **`production_feasibility.status="requires_user_confirmation"`** (an enum value; an assumption alone
  doesn't set it), the conditions in `production_feasibility.assumptions` and `gates.production_missing`,
  and `answer_production_question` beside `choose` in `interaction.next_actions`. Reuse evidenced asset
  names; never claim equipment, footage or permission from a job title, erase real requirements or invent
  availability to pass. Pending needs don't block topic choice and stay in the report. Capacity/rework and
  exclusions stay strict.
- `platforms` stay within `platform_targets`; excluded formats/assets are rejected; `why_now` is an
  evidence-backed claim only with a dated source, else timeliness is stated as unverified.
- Hard filters first (exclusions, missing required source, impossible budget), then rank Creator fit,
  evidence strength, differentiation, timeliness and feasibility with stable rank/title tie-breakers.
  `selection_status` stays `candidate` until the user selects. For variants of one example, the fixed
  scaffold and mechanism are required similarities: judge distinctness only in the permitted slots and their
  consequences; a changed mechanism is a mismatch, not novelty.
- Large supported counts are prepared as supported batches within the same core budget; never split into
  hidden sub-tasks to bypass the two-call target.

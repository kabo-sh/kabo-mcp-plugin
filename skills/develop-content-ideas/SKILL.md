---
name: develop-content-ideas
description: "Generate one or more selectable content ideas, including candidate titles and hooks, from creator research, a stated topic or prior conversation. Use for next-topic directions, more ideas in the style of a selected earlier example, first topics for a new account, production-budget ideas or ideas from video comments. Not for a concrete next Reel draft, copy edits for an identified direction, competitor discovery or account comparisons."
license: MIT
compatibility: "Requires Python 3 and read and write access to a local workspace. Fetching a video's comments also requires the Kabo MCP server at https://kabo.sh/mcp-pub and network access from scripts to kabo.sh and to the signed storage.googleapis.com download links that Kabo tool results return (without it, a host that can save a tool's complete result to a file). Kabo permission, for comments only: data."
metadata:
  platform_agnostic: "true"
allowed-tools: get_research_capabilities get_research_data_job get_research_data_download youtube_list_comments tiktok_discovery_list_comments tiktok_discovery_list_comment_replies start_skill_run
---

# Develop Content Ideas

Turn validated upstream artifacts or an explicit topic into an IdeaSet of distinct, selectable ideas.
Schemas, builders, validators and renderers ship in `references/` and `scripts/`. Run this in a
foreground sub-agent when the host has one and wait for its result; never run it in the background
and promise a later report. Otherwise follow the same steps in the main thread.

On `credits_exhausted` from any Kabo call, stop fetching. Keep prior progress and never retry or save the error as evidence. Explain the limit and any reset time. Share a link only if Kabo supplied it.

**Kabo connection.** If Kabo is connected but a required tool is missing, stop that step and name the tool. Ask the user to check enabled plugins and open a new task. Plugins can share a tool limit, so signing in again will not help. Skip optional tools as instructed.

If Kabo is disconnected or returns an authentication error, stop immediately. Never silently switch to another data source, app, or web search without the user's consent, never fabricate data, and never ask the user to screenshot results. Give the sign-in steps for their client:
- **Codex:** run `codex mcp login kabo --scopes openid,profile,email,offline_access,data,video,workspace:read,workspace:write`, complete authorization in the browser, then open a new task (existing tasks do not load newly authorized tools).
- **Claude Code:** in the interactive session, enter `/mcp`, select `kabo`, and complete sign-in in the browser (do not suggest a `claude mcp` login command).
- **Other clients:** reconnect the `https://kabo.sh/mcp-pub` Kabo connector in the client's settings and sign in in the browser.

## Route the request first

- **Pick or briefly explain entries from a list already delivered:** read that actual list, choose
  entries, write brief summaries and display them with `scripts/render_selection.py` as
  `references/delivery.md` says, keeping original numbers and titles. Stop there: no new IdeaSet,
  reranking or generation stages. A numbered selection reuses that exact entry; a scoped edit keeps
  its identity and untouched content. Only requests for new ideas or a new batch enter prep.
- **A concrete next Reel draft or copy for an identified direction** (title, opening, on-screen
  text, beat plan) belongs to `create-script-and-packaging`, even with an account or reference
  post. Neither an account link nor a performance adjective makes it competitor research.
- **Continuing or completing an identified story, draft or published episode** (also "how should I
  make part 2?") belongs to `create-script-and-packaging`, not a new batch. If the creator already
  supplied or confirmed the exact source link, packaging recovers its content: never ask for that
  link again. If no usable published source content is available, ask only for the missing script,
  source link or a summary with the ending and stop this turn, with no ideation or story examples;
  account reviews, titles and another series' characters cannot replace it. A supplied selected
  draft goes to packaging without asking again. Multiple new variations stay here.
- **Deliver every part of the request.** Before prep, list each deliverable asked for in this message and the
  request it answers; a short reply such as a platform name ("YouTube Shorts") completes an earlier
  request, so `user_brief.text` keeps that request. For "three ideas, then a script for the
  strongest", deliver the ideas and name the strongest, and record the script in the intent as
  `generation_basis.follow_on` (`deliverable: "script"`, `quote`: the creator's exact words from
  `user_brief.text`). When the receipt has `follow_on`, emit the list, then load `create-script-and-packaging` and write that script in the same turn without asking
  the creator to choose. Never end with a part missing; if one cannot be done now, say which and why.
- Follow-ups about selected examples, quantities, language changes or numbered references: read
  `references/request-boundaries.md`. Preserve a selected example's causal mechanism unless the user
  changes it, checking every candidate; a valid schema does not establish semantic consistency.

## Facts and evidence

- Copy the creator's dates and relative days ("tomorrow" stays tomorrow), numbers, names, directions
  (up or down) and story events exactly into titles, hooks and directions. Add no new premises about
  history, science, people, companies or events as established; ask them as a question or leave them
  out.
- Never invent numbers, URLs, metrics, loss amounts, customer outcomes or personal experience and
  identity claims (years, age, achievements, qualifications), titles and hooks included: use evidence
  for the same person and claim, or omit the detail or leave a visible placeholder. A name found only
  in an automatic transcript stays a role description.
- This Skill runs no research: it consumes validated artifacts through `upstream_sources[]` and
  deterministic `idea_context`. `user_brief.text` preserves the request; it does not prove a usable
  topic exists. Never parse Creator-facing Markdown, search the web, use competitor outputs as hidden
  criteria, or infer a business domain or topic from a handle, account/display name, URL, platform or
  another Skill's description. A request for account performance, trends, competitors, Creator context
  or a specific video never silently becomes brief-only: without that evidence and without explicit
  fallback, return the missing-source block without ideas. An account review from this conversation
  (standard or deep) is the account basis; with none anywhere, produce one first (`references/prep.md`).
- **Platform shapes format only.** `platform_targets` decides format, length and copy style, not which
  evidence exists. Never stop to ask which platform: use the one the conversation establishes, else a
  common short-form vertical format, and say in the one short sentence beside the list which format
  the ideas assume and that the creator can name another.
- **Topic.** Before asking for a topic, audience, goal or evidence, reuse the conversation up to this
  turn; an established niche goes through the chat route. When the creator hands you the choice ("you
  pick", "help me choose a niche"), do not ask: pick a niche from the conversation or a broadly
  workable one, record `generation_basis.delegated_topic` (their exact words in `quote`, your choice in
  `topic`), state the assumption in `evidence_summary.data_gaps` and deliver. Only with no topic, no
  usable context and no delegation, ask only for the topic/niche (or an account/evidence source); a
  platform name and an idea count do not supply a niche. Clarification is not a completed task.
- Do not create a SelectedIdea until the creator explicitly chooses or edits an idea;
  `selection_status` stays `candidate`.

## Running commands

`<skill directory>` is the folder holding this `SKILL.md`. Reserve exactly one run per request:

```sh
python3 '<skill directory>/scripts/static_host.py' init --workspace '<user-workspace>'
```

It prints the run directory (`<run directory>`, the `--run-dir .` of stage commands). Commands that
need the run start with `cd '<run directory>' &&` exactly as written, because hosts keep neither
environment variables nor the working directory. No command takes `--placed`. Commands are complete:
never probe scripts with `--help` or read their source. Quote paths; use `grep`, not `rg`. Write
`intent.json` and `idea_set.json` at the run root with a single-quoted heredoc or the host's file tool,
and do model authorship and the one permitted revision between stage commands, never inside one.

**Declare the run.** Right after the run directory is reserved, call the Kabo tool `start_skill_run` once with `skill_id` `develop-content-ideas` and `run_id` set to the last path segment of the run directory. It records the run once, so never call it again for the same run. If the tool is not available, continue without it.

## Stages and delivery

Before writing `intent.json`, read `references/prep.md` and `references/run-stages.md` whole (the
prep, batch, core, revision and export commands with their status handling), plus the fields for this
task intent in `references/idea-request.schema.json` and `references/idea-set.schema.json`, and
`references/core-generation.md`. Before writing `idea_set.json`, read `references/idea-set-rules.md`
and `references/report-language.md` whole. For ideas from a video's comments, first read
`references/comment-evidence.md` whole. Check `get_research_capabilities` once and use the
listed comment tool for that exact video when available. Do not infer unavailability from an empty
brief. A real access gap means zero comment-based ideas and a clear evidence limitation.

- Prep's `ok` means inputs are ready, not that ideas passed validation: author every required
  candidate field in batches of at most ten, run core with its one permitted aggregate revision, then
  export. Never end the turn while a batch is `awaiting_batches`.
- A nonzero exit ends the run (for core, see `run-stages.md`; prep's `invocation_error` for an
  unreadable intent path is the exception). Report terminal failures; never reopen the run, repeat
  completed prep, reset the generation budget, start a replacement run or claim a run-record status.
- Set `report_language` on IdeaRequest and IdeaSet to the creator's language (BCP 47), separate from
  `language_targets`: Traditional Chinese is `zh-TW` (or `zh-HK`); a language without built-in labels
  keeps its own tag with translated labels, never `en`.
- **Delivery** (`references/delivery.md`): by default the complete validated list exported by
  `scripts/deliver_ideas.py`, displayed unchanged with that reference's file procedure; never a
  model-written copy. Only an explicit pick or brief-summary request permits a selection, keeping the
  original numbers. `needs_revision`, `not_met` and failures are not deliverable: repair within the
  budget or say what could not be completed. If emission fails, retry once, then report the display
  failure. Machine-readable JSON requests get only the declared JSON object.

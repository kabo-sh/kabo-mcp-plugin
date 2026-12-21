---
name: kabo-publishing
description: "Find the best time to publish a post using account history and compare publishing days and times, schedule selected content on a calendar, pick a post for a slot, export CSV/ICS or plan reminders. For requests to publish a post, explain the limit and offer planning only."
license: MIT
compatibility: "Requires Python 3 and a writable workspace. Data tools require the Kabo MCP server at https://kabo.sh/mcp-pub and access to kabo.sh and storage.googleapis.com or complete saved tool results. Kabo permission: data."
allowed-tools: get_research_capabilities get_research_data_job get_research_data_download instagram_resolve_profile instagram_list_posts instagram_list_reels youtube_get_channel youtube_list_channel_uploads tiktok_list_account_posts start_skill_run
metadata:
  data_results: "staged"
  preload: "references/answer-rules.md references/creator-result.md references/creator-view-authoring.md"
  version: "0.1.30"
---

# Publishing

When supported, use a foreground sub-agent and wait for its final result. Otherwise follow the same procedure in the main thread.

Choose the procedure before any data call. Follow only the selected procedure, including its input checks, tool requirements and stopping conditions. Resolve all paths beginning with `scripts/` or `references/` from this Skill's directory. Section and step references in supporting files refer to the selected procedure. For a bare script filename, use the procedure's mode directory first, then the shared scripts directory.

For an explicit request to publish, schedule a live post or send a reminder, explain that Kabo cannot post or send it. Offer a calendar, export or handoff and wait for agreement before substituting a planning task. A timing-only question ends with timing advice. Build a calendar only for a requested schedule with selected material. If both are requested, finish timing first and carry its evidence into planning.

- **Best posting times** — read [the procedure](references/recommend-publish-timing.md) in full.
- **Calendar and exports** — read [the procedure](references/plan-content-calendar.md) in full.

## Execution and delivery

Use a separate run directory for each procedure. Where the procedure calls for `start_skill_run`, pass its exact original `skill_id` and the reserved run ID once. Use only the tools required by that procedure. Keep complete evidence and run ownership separate. Stop fetching on exhausted credits or a missing required connection and explain the gap.

Wait for the selected procedure to finish. Follow its validation and delivery rules in the creator's language. Preserve links, dates, numbers, scope and limitations. Report incomplete results as partial and never invent missing evidence or claim an external action was performed.

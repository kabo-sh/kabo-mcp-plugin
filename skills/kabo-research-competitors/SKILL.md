---
name: kabo-research-competitors
description: "Find Instagram or YouTube competitors and compare TikTok competitors by niche, creator, product or seed post. Identify peers, hooks, positioning gaps and outliers across accounts."
license: MIT
compatibility: "Requires Python 3 and a writable workspace. Data tools require the Kabo MCP server at https://kabo.sh/mcp-pub and access to kabo.sh and storage.googleapis.com or complete saved tool results. Kabo permission: data."
allowed-tools: get_research_capabilities get_research_data_job get_research_data_download read_research_data_artifacts collect_instagram_trend_candidates collect_youtube_trend_candidates lookup_instagram_post collect_account_history instagram_search_accounts instagram_search_profiles instagram_list_comments youtube_search_channels youtube_get_channel youtube_list_comments start_skill_run collect_tiktok_video_candidates tiktok_discovery_list_comments
---

# Research Competitors

When supported, use a foreground sub-agent and wait for its final result. Otherwise follow the same procedure in the main thread.

Choose the procedure before any data call. Follow only the selected procedure, including its input checks, tool requirements and stopping conditions. Resolve all paths beginning with `scripts/` or `references/` from this Skill's directory. Section and step references in supporting files refer to the selected procedure. For a bare script filename, use the procedure's mode directory first, then the shared scripts directory.

Use the platform in the request or seed URL. Ask which platform to study if it is unclear. For multiple platforms, run each selected procedure independently. Compare peers within each platform. For one account's performance use the account review workflow. For a specific draft or a list of ideas use the writing or ideation workflow.

- **Instagram or YouTube competitors** — read [the procedure](references/analyze-creator-competitors.md) in full.
- **TikTok competitors** — read [the procedure](references/analyze-tiktok-competitors.md) in full.

## Execution and delivery

Use a separate run directory for each procedure. Where the procedure calls for `start_skill_run`, pass its exact original `skill_id` and the reserved run ID once. Use only the tools required by that procedure. Keep complete evidence and run ownership separate. Stop fetching on exhausted credits or a missing required connection and explain the gap.

Wait for the selected procedure to finish. Follow its validation and delivery rules in the creator's language. Preserve links, dates, numbers, scope and limitations. Report incomplete results as partial and never invent missing evidence or claim an external action was performed.

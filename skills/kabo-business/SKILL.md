---
name: kabo-business
description: "Build a creator brand with names, bios, visual specs and media kits. Check platform earnings programs and monetization eligibility. Verify platform rules, features and rumors from official sources. Price a sponsorship or UGC deal, prepare a rate card or draft a counteroffer."
license: MIT
compatibility: "Requires Python 3 and a writable workspace. Data tools require the Kabo MCP server at https://kabo.sh/mcp-pub and access to kabo.sh and storage.googleapis.com or complete saved tool results. Kabo permission: data."
allowed-tools: get_research_capabilities get_research_data_job get_research_data_download collect_account_history render_official_pages youtube_get_channel youtube_list_channel_uploads instagram_resolve_profile tiktok_list_account_posts start_skill_run
---

# Business

When supported, use a foreground sub-agent and wait for its final result. Otherwise follow the same procedure in the main thread.

Choose the procedure before any data call. Follow only the selected procedure, including its input checks, tool requirements and stopping conditions. Resolve all paths beginning with `scripts/` or `references/` from this Skill's directory. Section and step references in supporting files refer to the selected procedure. For a bare script filename, use the procedure's mode directory first, then the shared scripts directory.

Choose by the requested deliverable. A media kit describes the creator. A rate card prices deliverables. Use monetization for the creator's eligibility or potential platform income and rules for a factual policy check. Ask which outcome matters if the request is ambiguous. For several explicit outcomes, run their procedures separately and label the evidence behind each.

- **Brand identity and media kits** — read [the procedure](references/optimize-creator-brand.md) in full.
- **Platform earnings and eligibility** — read [the procedure](references/plan-platform-monetization.md) in full.
- **Official platform rules** — read [the procedure](references/verify-platform-rule.md) in full.
- **Sponsorship and UGC pricing** — read [the procedure](references/price-creator-brand-deals.md) in full.

## Execution and delivery

Use a separate run directory for each procedure. Where the procedure calls for `start_skill_run`, pass its exact original `skill_id` and the reserved run ID once. Use only the tools required by that procedure. Keep complete evidence and run ownership separate. Stop fetching on exhausted credits or a missing required connection and explain the gap.

Wait for the selected procedure to finish. Follow its validation and delivery rules in the creator's language. Preserve links, dates, numbers, scope and limitations. Report incomplete results as partial and never invent missing evidence or claim an external action was performed.

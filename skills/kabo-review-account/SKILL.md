---
name: kabo-review-account
description: "Review an Instagram, TikTok or YouTube account, follower losses, sales and conversions. Forecast performance, deep-review selected videos with frames and transcripts, or diagnose reach drops, stalls, traffic shifts and audience mismatch."
license: MIT
compatibility: "Requires Python 3 and a writable workspace. Data tools require the Kabo MCP server at https://kabo.sh/mcp-pub and access to kabo.sh and storage.googleapis.com or complete saved tool results. Kabo permissions: data, optional workspace:read for saved profiles and workspace:write for requested edits."
allowed-tools: get_research_capabilities get_research_data_job get_research_data_download collect_account_history instagram_resolve_profile instagram_list_posts instagram_list_reels get_kabo_info list_connected_accounts get_creator_profile get_social_connection connect_public_account update_content_preferences start_skill_run collect_video_media read_research_data_artifacts youtube_get_channel youtube_list_channel_uploads tiktok_list_account_posts public_video_collect_public_metadata public_video_fetch_transcript public_video_extract_keyframes
---

# Review Account

When supported, use a foreground sub-agent and wait for its final result. Otherwise follow the same procedure in the main thread.

Choose the procedure before any data call. Follow only the selected procedure, including its input checks, tool requirements and stopping conditions. Resolve all paths beginning with `scripts/` or `references/` from this Skill's directory. Section and step references in supporting files refer to the selected procedure. For a bare script filename, use the procedure's mode directory first, then the shared scripts directory.

Use standard review by default, including follower loss and forecasts. Choose deep review when the user wants evidence from watching videos. Reuse a compatible completed standard review as the deep procedure describes. For falling distribution or changes in who sees posts, choose reach diagnosis. Clarify whether the change is in followers or reach when that distinction affects routing. Send a single video critique to `kabo-diagnose-video`.

- **Standard review and forecasts** — read [the procedure](references/review-creator-account.md) in full.
- **Deep video review** — read [the procedure](references/review-creator-account-deep.md) in full.
- **Reach diagnosis** — read [the procedure](references/diagnose-reach-drop.md) in full.

## Execution and delivery

Use a separate run directory for each procedure. Where the procedure calls for `start_skill_run`, pass its exact original `skill_id` and the reserved run ID once. Use only the tools required by that procedure. Keep complete evidence and run ownership separate. Stop fetching on exhausted credits or a missing required connection and explain the gap.

Wait for the selected procedure to finish. Follow its validation and delivery rules in the creator's language. Preserve links, dates, numbers, scope and limitations. Report incomplete results as partial and never invent missing evidence or claim an external action was performed.

---
name: kabo-research-trends
description: "Research trends across platforms or on one channel. Find trending Instagram Reels, TikTok trends, YouTube hits, viral videos, rising creators, sounds and niche patterns. Use for trend requests with no platform specified and for separate or combined reports."
license: MIT
compatibility: "Requires Python 3 and a writable workspace. Data tools require the Kabo MCP server at https://kabo.sh/mcp-pub and access to kabo.sh and storage.googleapis.com or complete saved tool results. Kabo permissions: data, optional workspace:read for saved profiles and workspace:write for requested edits."
allowed-tools: get_research_capabilities get_research_data_job get_research_data_download collect_instagram_trend_candidates enrich_instagram_shortlist lookup_instagram_post instagram_get_transcript instagram_baseline_search_reels instagram_baseline_search_music creator_trends_get_instagram_audio_board list_connected_accounts get_creator_profile update_content_preferences start_skill_run creator_trends_get_tiktok_sound_board tiktok_discovery_search_videos tiktok_discovery_search_sounds tiktok_discovery_list_search_insights tiktok_discovery_get_search_insight_trend lookup_tiktok_video collect_tiktok_video_candidates collect_account_history collect_youtube_trend_candidates enrich_youtube_shortlist collect_youtube_recent_videos youtube_get_video
---

# Research Trends

When supported, use a foreground sub-agent and wait for its final result. Otherwise follow the same procedure in the main thread.

Choose the procedure before any data call. Follow only the selected procedure, including its input checks, tool requirements and stopping conditions. Resolve all paths beginning with `scripts/` or `references/` from this Skill's directory. Section and step references in supporting files refer to the selected procedure. For a bare script filename, use the procedure's mode directory first, then the shared scripts directory.

If the user names no platform, ask them to choose one or more of Instagram, TikTok and YouTube, then wait. Never infer a platform and never fetch all platforms by default.

Run the named platform directly. For multiple selections or an explicit request for all three, use separate reports by default. Run each selected workflow independently. Only an explicit choice of combined authorizes a synthesis after validation. Preserve each complete platform report in its own section and qualify any cross-platform comparison. Never pool incompatible metrics.

- **Instagram Reels and audio** — read [the procedure](references/research-instagram-trends.md) in full.
- **TikTok videos, search and sounds** — read [the procedure](references/research-tiktok-trends.md) in full.
- **YouTube videos and Shorts** — read [the procedure](references/research-youtube-trends.md) in full.

## Execution and delivery

Use a separate run directory for each procedure. Where the procedure calls for `start_skill_run`, pass its exact original `skill_id` and the reserved run ID once. Use only the tools required by that procedure. Keep complete evidence and run ownership separate. Stop fetching on exhausted credits or a missing required connection and explain the gap.

Wait for the selected procedure to finish. Follow its validation and delivery rules in the creator's language. Preserve links, dates, numbers, scope and limitations. Report incomplete results as partial and never invent missing evidence or claim an external action was performed.

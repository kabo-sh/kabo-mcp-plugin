---
name: find-what-works
description: "Start here on a first use of Kabo or its setup entry, or when someone asks, in any language, what is working in a niche, for a product or in an industry, pastes one video link without saying more, asks what some accounts posted lately, or asks how to get started. Finds recent short videos that beat their author's usual views and breaks one down. No account linking, local files or scripts. For a full report, use the research, review or analysis Skills."
license: MIT
compatibility: "Requires the Kabo MCP server at https://kabo.sh/mcp. Kabo permission: data. No Python and no workspace."
allowed-tools: instagram_baseline_search_reels instagram_resolve_profile instagram_list_reels lookup_instagram_post tiktok_discovery_search_videos tiktok_list_account_posts lookup_tiktok_video youtube_search_videos youtube_get_channel youtube_list_channel_uploads youtube_get_video public_video_fetch_transcript public_video_extract_keyframes get_research_data_job read_research_data_artifacts identify_video_song
---

# Find What Works

Give a useful result in the first reply. Reply in the person's language, in everyday words: no tool
names, field names or error codes.

## If Kabo is not connected

Kabo is not connected when none of its tools are there, even after loading tools the way this host
does, or when a Kabo call is refused because the sign-in is missing or expired. An old sign-in can
still show as connected and offer no tools.

Then say only that Kabo is not connected and how to reconnect it here:

- Claude Code: run `/mcp`, choose Kabo and sign in.
- Codex: in a terminal, run
  `codex mcp login kabo --scopes openid,profile,email,offline_access,data,video,workspace:read,workspace:write`,
  approve in the browser, then open a new task.
- ChatGPT: in Settings, Plugins, Kabo, reconnect the account, or remove Kabo and add it again, then
  start a new chat.
- Anywhere else: in the plugin or connector settings, disconnect Kabo, connect it again and sign in.

Ask them to send the same message again afterwards. Do not use web search or another source instead,
do not call Kabo's address yourself, and offer no next step or schedule.

## Before searching

You need three things: what they make, sell or do; which language and country their audience is in;
and which platform. If their message gives these, or allows a safe guess, start and state the guess
in one line. Otherwise ask one question that covers only what is missing. Do not ask them to link an
account.

If you were started with no request, as a setup entry does, say in one or two sentences what you can
do, then ask that one question and mention that a video link works too. Fetch nothing yet.

## Where to start

- **A niche, product or industry:** steps 1, 2 and 3.
- **One video link:** step 3 first, then step 2 for its author if they asked what else is working;
  otherwise offer to find more like it.
- **Account names:** step 2 for each account, over the period they named (the last 7 days if none),
  then step 3 for the strongest post.
- **Their own profile link:** read its recent public posts as in step 2, say which niche you infer,
  then do steps 1 to 3. No linking is needed for this.

## How to call the tools

Search, account and media tools take their fields inside `parameters`, for example
`{"parameters": {"keyword": "...", "publish_time": 30}}`. The two `lookup_` tools,
`get_research_data_job`, `read_research_data_artifacts` and `identify_video_song` take them at the
top level.

## Step 1. Search

Search 2 or 3 keywords in the audience's language on one platform, covering the last 30 days.

- TikTok: `tiktok_discovery_search_videos` with `keyword`, `publish_time: 30`, `count: 20` and
  `region` (the audience's country as two capital letters; it is `US` when omitted).
- Instagram: `instagram_baseline_search_reels` with `query`. It has no date filter, so drop Reels
  published more than 30 days ago.
- YouTube: `youtube_search_videos` with `query`, `published_after` (30 days ago, ISO 8601),
  `order: "viewCount"`, and `region_code` and `language` when known. Keep videos of 3 minutes or
  less unless they asked for long videos. `youtube_get_video` with `video_ids` fills in missing view
  counts and durations.

## Step 2. Compare with the author's usual

For up to 5 promising videos, list the author's recent posts:

- TikTok: `tiktok_list_account_posts` with `handle` and `limit: 15`.
- Instagram: `instagram_list_reels` with `handle`; `instagram_resolve_profile` when you need to
  confirm the account.
- YouTube: `youtube_list_channel_uploads` with `channel_id` or `handle` and `max_results: 15`, then
  `youtube_get_video` for view counts. `youtube_get_channel` resolves a channel.

The author's usual is the median views of their **other** recent posts: leave out the video being
judged and posts less than a day old. It needs at least 5 posts with view counts; with fewer, say the
video could not be compared. Keep videos with at least 2 times the usual and show at most 3, all in one
list. If fewer qualify, say so. Leave out everything that did not pass or could not be compared: no
second table or list of other high-view videos.

## Step 3. Break down the strongest one

1. For a link the person pasted, get its caption, author, date and numbers: `lookup_tiktok_video`
   with `video`, `lookup_instagram_post` with `post`, or `youtube_get_video` with `video_id`.
2. Start `public_video_fetch_transcript` with `url`, and `public_video_extract_keyframes` with
   `url`, `max_frames: 12` and `dense_windows: [{"start_s": 0, "end_s": 3, "interval_s": 1}]`.
3. For each `job_id`, call `get_research_data_job` with `wait_s: 30` until it is no longer queued or
   running, then `read_research_data_artifacts` with the references the job lists.
4. If they ask what song it uses, `identify_video_song` with `video_url`.

Report:

- the first 3 seconds: what is said, shown and written on screen
- the structure, with timestamps
- why it likely worked, marked as your inference
- what to copy: a shot list with their product for a seller, an opening line on their topic for a
  creator, one idea for their offer for a business

Describe only what you actually received. Some hosts give you only a frame's file details, not the
picture. Then do not try again: say once that the visuals and on-screen text were not checked, work from
the transcript, and say they can paste a screenshot of the opening if they want it read. If neither
frames nor transcript can be read, say so and use only the caption and the public numbers.

## Reply shape

First the videos, each with a clickable link to the original post (a video without its link is no use
to them), then author, views, how many times the author's usual, date, and how many posts the usual was
taken from. Then the breakdown. End the first reply that has results with exactly one next step that
continues today's work, not a menu: for example turn this into a shot list for their product, write the opening of
their version, make an animated video from it (`kabo-make-video`), or check what 3 similar accounts
posted this week.

## After they have seen results: offer a schedule

The first time they write again after a reply that gave them results (videos or a breakdown), answer,
then end that same reply with one line offering to repeat this on a schedule: daily for sellers and
creators, weekly for businesses, and say in the same line that each run uses some of their Kabo
allowance. Answering a question you asked before any results does not count, and the reply with the
first results never carries the offer. That line replaces the next step. Offer it once in the
conversation. If they agree, give them this instruction for the host's scheduled tasks, filled in with
their own words:

> Use Kabo to check these accounts: {accounts}, and search these keywords: {keywords} on {platform},
> for an audience in {country and language}. Only videos published between 24 and 48 hours ago
> (weekly: in the last 7 days). Keep those with at least 2 times their author's usual views, at most
> 3, and break down the first. If none qualify, say so in one line. If Kabo says the allowance or
> credits are used up, reply with only what Kabo says, in one line, and do not retry. After
> {end date}, search nothing and reply in one line that this task has ended and can be deleted.

Use an end date two weeks away. Under the instruction, say three things: the host keeps running the
task after the end date until they delete it, so they should pause or delete it wherever the host
lists scheduled tasks; a run may not remember earlier runs, so the same video can come up again; and
each run uses some of their Kabo allowance.

## Their own account

A question about their own recent posts needs only the public reads in step 2. If they want Kabo to
remember the account, keep content pillars or review new posts every day, suggest `start-with-kabo`,
and say that it needs a host that can run Python and keep files.

## When something fails

Retry a failed search once. If they named the platform, stay on it: say plainly that the search did
not work this time and offer what the results already in hand can still answer. Otherwise try another
platform and say that you switched; if that fails too, say so plainly. Never present a switched
platform's results as the one they asked for. If instead Kabo says the allowance or credits are used
up, do not retry or switch: pass on what Kabo says, keeping any link and date as written, and offer
what the results already in hand can still answer.

## Never

Do not claim sales data or private numbers such as reach or retention. Do not present guesses as
facts. Do not publish posts or send messages.

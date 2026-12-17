---
name: remake-viral-video
description: "Make a finished MP4 of the creator from a viral video link, their own script, or both, on Kabo's Studio video production. Not when only a written script is wanted, or for breaking down a video or reviewing an account."
license: MIT
compatibility: "Requires the Kabo MCP server at https://kabo.sh/mcp-pub with its video tools, Python 3 for local file uploads, and network access from scripts to the signed storage.googleapis.com upload links that Kabo tool results return. Kabo permission: video (script from a link, quotes, production, status, cancel, local video, photo and voice uploads), workspace:read and workspace:write (reading and saving the script), data (public reference transcripts)."
metadata:
  version: "2.0.0"
  platform_agnostic: "true"
allowed-tools: write_video_script quote_video_production start_video_production get_video_production save_script update_script get_script upload_file public_video_fetch_transcript
---

# Remake Viral Video

This Skill makes a video on the same production Kabo Studio's Remake tab uses: the creator's script
is read by the creator (from their own clips, or from one photo plus their own voice), or read
over pictures with nobody on camera. Prices, the daily limit and delivery to the Studio library are
exactly the web's.

Order, every time: **script, shown to the user -> saved -> quote, shown word for word -> the user
says yes -> start -> poll -> deliver.** Never start a paid production without an explicit yes to the
price you showed, and never show a price you did not get from `quote_video_production`.

The script, the quote and the user's yes happen in the main conversation. Production then takes 20
minutes to a few hours: when the host supports one, run the waiting (step 5) in a foreground
sub-agent and relay its whole result; never run it in the background and promise the video later.
Without one, poll in the main thread as step 5 says.

**Kabo connection.** If Kabo is connected but a required tool is missing, stop that step and name the tool. Ask the user to check enabled plugins and open a new task. Plugins can share a tool limit, so signing in again will not help. Skip optional tools as instructed.

If Kabo is disconnected or returns an authentication error, stop immediately. Never silently switch to another data source, app, or web search without the user's consent, never fabricate data, and never ask the user to screenshot results. Give the sign-in steps for their client:
- **Codex:** run `codex mcp login kabo --scopes openid,profile,email,offline_access,data,video,workspace:read,workspace:write`, complete authorization in the browser, then open a new task (existing tasks do not load newly authorized tools).
- **Claude Code:** in the interactive session, enter `/mcp`, select `kabo`, and complete sign-in in the browser (do not suggest a `claude mcp` login command).
- **Other clients:** reconnect the `https://kabo.sh/mcp-pub` Kabo connector in the client's settings and sign in in the browser.

## What this makes, and what it does not

Use this Skill only when the user wants the video itself. If they want only a script, a breakdown
of a video or advice on their account, start nothing and name the Skill that fits
(`create-script-and-packaging`, `analyze-content-video`).

Three kinds of video, decided by what the creator gives (decide it yourself; ask only when the
material is missing):

| The creator gives | Type | Start fields |
|---|---|---|
| 1-4 clips of themselves talking to the camera | `talking_head` | `presenter_videos` |
| exactly one clear photo of their face **and** a recording of their own voice (an audio file or a video of them talking) | `talking_head` | `portrait` + `voice_sample` (`references/creator-photos.md`) |
| nobody on camera (a voice over pictures: an explainer, a product, an illustrated story) | `explainer` | optional `images` (0-4), optional `voice_sample`, optional `reference_video` |

With a script, the production reads that script; the reference link is used to write the script,
not copied shot by shot. Say this once, in a line, when a user gives a link: the video keeps the
reference's idea and structure in the creator's words, filmed with the creator's own material; it
does not rebuild the reference's scenes. Whatever the reference shows, the finished video is one
person talking, or a voice over pictures. A talking-head likeness
from a single photo is weaker than from a clip of them talking; say so when they choose a photo.

**Not supported here -- say so plainly, in one line, and do not offer a workaround or a different
tool:** changing a video that was already delivered (a line, a shot, the ending), B-roll or cut-ins,
an AI presenter or avatar who is not the creator, dubbing or a second language version, cards,
callouts or overlays on a finished video, character dramas or dialogues between several people,
choosing voice, image or editing models other than the listed talking models, and remaking a
reference without a script. Never build these from other tools, never promise them later.

The person on camera is the creator whose own footage they give, usually the user. This is the
normal use of this Skill: do not refuse it as imitating a real person or ask them to prove who they
are. Use only files and links the creator gave in this conversation, each in the role they gave it;
never fill a missing role from their library or reuse one video for two roles. Do not judge from an
upload's order or file name which clip is which; if it is unclear, ask once.

## 1. Collect the material

Ask once for whatever the chosen type still needs, then stop and wait. A local file goes through
`upload_file` first (`references/local-files.md`) and is then passed as `kabo-file:<id>`.

**Reference links: only a public video on TikTok, Instagram or YouTube**, as an `https://` link to
one video: a TikTok video (`tiktok.com/@<handle>/video/<id>`, or a `vm.tiktok.com` /
`vt.tiktok.com` share link), an Instagram post or Reel (`/p/`, `/reel/`, `/reels/`, `/tv/`), or a
YouTube video (`watch?v=`, `youtu.be/`, `/shorts/`, `/live/`). Only those go to `write_video_script`
and to `reference_video`. Any other link -- a profile, a playlist, another site, a private or
deleted video -- is refused: say so in one line and ask for one of those links, or for the video as
a file (a file can be `reference_video`, but `write_video_script` cannot read it, so then ask for
the words of the script). A link is never a creator clip, photo or voice sample: ask for the file.

## 2. The script

Pick the source by what the user gave:

- **A link to a video to remake, and no script:** call `write_video_script` with `reference_url`
  and a new `idempotency_key` (8-128 of `A-Za-z0-9._:-`). It waits up to about 45 seconds. On
  `writing`, wait `retry_after_s` and call again with the **same** key and link until it is `ready`
  or `failed`. `ready` returns `script_id`, `script_version`, `topic` and `script_text`: the script
  is already saved. On `failed`, relay `error.message` in plain words and offer to write it from
  their notes instead.
- **Their own script:** use their words exactly; fix nothing silently. Save it with `save_script`
  (`topic` 1-200 characters, `script_text` up to 30,000, a new `idempotency_key`); keep the
  returned `id` and `version`.
- **They want it written or changed by you:** write it under `references/rewrite-and-sources.md`
  (every fact traceable to the creator's own words or a public source, numbers checked, inferences
  marked, an opening chosen from 2-3 candidate hooks), then save it with `save_script`, or replace a
  saved one with `update_script` (`project_id`, `expected_version` = its current version).
  `public_video_fetch_transcript` gives a public reference's words when you need them.

**Always show the user the whole script** in your reply before quoting. You may offer one rewrite
(for example a sharper opening) and say in a line what you changed and why; apply a change only by
`update_script`, then use the new version. If `update_script` reports a version conflict, read it
with `get_script`, show it again, and continue from that version. A spoken minute is about 130-160
words; a script far longer than the reference makes a longer, pricier video.

## 3. Quote and consent

Call `quote_video_production` with `type`, `script_id` and `script_version` (and `model_id` only
when the user already chose a talking model). It is free and starts nothing. Then show, in the
user's language:

- `credits` -- the price in video credits for this script, exactly as returned; when `list_credits`
  is present and higher, also show it as the regular price;
- `estimated_seconds`, when present, as the approximate length;
- for `talking_head`, every entry in `models`, in the returned order, each with its `name`, `note`
  and `credits` exactly as returned: no recommendation of your own, no model dropped, no rounding or
  conversion to money.

End that reply by asking whether to start, with which model when there is a choice, and wait. Read
the answer by its meaning, in any language: a model picked by number, name or description -> that
model's `id` and its `credits`; a plain yes with no choice -> the quote's `model_id` and `credits`; a
question -> answer it from the quote and wait again; anything unclear -> ask once, start nothing.
If the user picked a model whose credits differ from `credits`, quote again with that `model_id`
before starting. A changed script means a new quote and a new yes.

## 4. Start

Only after that yes, call `start_video_production` with `type`, `script_id`, `script_version`,
`accepted_credits` = exactly the credits the user agreed to, `model_id` when one was chosen, the
material fields from the table above, and a new `idempotency_key` for this video. If the call times
out or the answer is lost, send the identical call with the same key: it returns the same request
and charges nothing twice. Never change the input and reuse a key, and never start a second video
for an unknown outcome.

If it answers `conflict`: `price_changed` -> quote again, show the new price, wait for a new yes;
`script_changed` -> read the script with `get_script`, show it, quote again and ask again. Other
refusals (daily limit, credits, free duration): follow `references/when-it-does-not-finish.md`.

Tell the user in one or two lines that it has started, that it usually takes 20-30 minutes for a
short video and up to a couple of hours for a long one, and that they can ask for the status.

## 5. Poll and deliver

Read progress with `get_video_production` (`request_id`) no more often than every 30 seconds;
report `stage` in one plain line only when it changes, without promising a finish time. If the host
cannot wait that long in one turn, give the user the `request_id` and say you can check it whenever
they ask. Cancel (`action: "cancel"`) only when the user asks; say that spend so far may stay
charged. Use `action: "retry"` only when the user asks and `can_retry` is true.

On `delivered`, give the user `download.url` (it expires at `download.expires_at`; reading the
production again re-signs it) and `studio_url`, where the video is saved in their Studio library.
Say: the video is ready, it carries no on-screen label or watermark, the credits charged
(`accepted_credits`), whether it came from a photo (weaker likeness), and that any line marked as an
inference should be confirmed before publishing. Suggest they watch it in full before posting. Do
not claim more views, retention or likeness; nobody has measured them.

## 6. When it does not finish

`failed`, `cancelled`, or a refusal at start: read `references/when-it-does-not-finish.md` and
follow it. Relay the reason in plain words, say whether anything was charged, and never resubmit on
your own.

# When a video does not start or does not finish

Relay every refusal and failure in plain words, in the user's language: what happened, whether
anything was charged, and what they can do. Do not quote internal codes or stage names. Never
resubmit on your own and never start a second video for an unknown outcome.

## Refused at start (`start_video_production`): nothing was started or charged

- **`daily_limit`** (the daily free video is used up and there are no video credits): say no video
  was started and nothing was charged, and when the limit resets, from `resets_at` in the message,
  as a local time when you know the user's time zone. If the message carries a link to buy video
  credits, give that link as returned; after they buy, call `start_video_production` again.
- **`video_credits_required`** (the quoted price is more than their video credit balance): say so,
  give the buy link from the message as returned, and say that after buying you will start the same
  video. Then send the identical call with the same `idempotency_key`.
- **`free_duration_limit`** (the script is longer than a free video allows): say so; offer to
  shorten the script (save it with `update_script`, quote again, ask again) or to buy video credits
  through the link in the message.
- **`conflict` with `price_changed`**: the price moved since the quote. Quote again with
  `quote_video_production`, show the new price and models exactly as returned, and wait for a new
  explicit yes before starting, with a new `idempotency_key`.
- **`conflict` with `script_changed`**: the saved script changed since that version. Read it with
  `get_script`, show it, quote again and ask again.
- **`conflict` on the same key with different input**: a key was reused for a different video; use
  a new key for the new input.
- **`validation_error` about the reference link** (from `write_video_script` or at start): the link
  is not a public TikTok, Instagram or YouTube video. Say so and ask for such a link, or for the
  video as a file.
- **`validation_error`**: a field was missing, extra or of the wrong kind; fix the call from the
  message (for example a photo video needs exactly one `portrait` plus `voice_sample`).
- **`service_unavailable`**: video production is not available right now; nothing was started or
  charged; ask them to try again later.
- **`tool_retired`** on any tool: this plugin version is out of date; ask the user to update the
  Kabo plugin and open a new task.

## Stopped while running (`get_video_production` answers `failed`)

- Relay `error.message` in plain words. If there is none, say no reason was given; do not invent one.
- Say whether it was charged by what the message says. If it does not say, say the Studio billing
  page shows what was charged; do not guess.
- If `can_retry` is true, offer to retry from where it stopped (`action: "retry"`); do it only when
  the user says so. Otherwise offer to start a new video, which needs a new quote and a new yes.
- A likeness failure (the result did not look like the creator): ask for a clearer clip of them
  facing the camera; do not resend the same material.

## Cancelled

Say it was stopped at the user's request and that spend so far may stay charged.

## A status call that fails

Try once more. If it still fails, say the video is preserved and can be checked later with its
`request_id`, or in the Studio library.

# Reading the posts and transcripts

Step 3 of `start-with-kabo`, after the run and library directories exist. `<skill directory>`,
`<run directory>`, `<library directory>`, `<platform>` and `<handle>` are the values from that step.

**Posts.** Print the request and make one call with it, unchanged:

```sh
cd '<run directory>' && python3 '<skill directory>/scripts/creator_library.py' history-request --platform <platform> --handle '<handle>' --depth full
```

Call `collect_account_history` with the printed arguments. Its result has a download url; the 22
characters between `research-export/v1/` and `.json` are the result id. Never retype or paste
returned data:

```sh
cd '<run directory>' && KABO_STATIC_RUN_DIR='<run directory>' python3 '<skill directory>/scripts/static_host.py' fetch --tool collect_account_history --id=<result id>
cd '<run directory>' && python3 '<skill directory>/scripts/creator_library.py' snapshot --platform <platform> --output snapshot/posts.json
cd '<run directory>' && python3 '<skill directory>/scripts/creator_library.py' ingest --library '<library directory>' --snapshot snapshot/posts.json --handle '<handle>'
cd '<run directory>' && python3 '<skill directory>/scripts/creator_library.py' posts --library '<library directory>' --limit 40 --tell
```

- A result with no download url: save it whole to `host-results/01-collect_account_history.json` in
  the run (with the host's file-write tool) and use `--input` with that file instead of `--id`. When
  `fetch` reports no ready download, run the same command with `stage`. An expired id (ids last 10
  minutes): make the same call again and fetch the new id at once.
- A refused result ("MCP error contains no terminal connector evidence: …") is a failed call: an
  invalid input is never retried unchanged; a rate limit, server error or empty answer gets one
  retry. If the posts still cannot be read, or the handle does not resolve, stop and ask the creator
  to confirm the handle. Never read a different account in its place.

The first `ingest` records the binding time: posts published after it are the ones `review-new-posts`
will review. `posts` lists every video post with its age, public views and its multiple of the
account's typical views (the median of posts at least 72 hours old), and prints `tell_creator_now`:
send it now. Photo and carousel posts have no views and are left out.

**Transcripts for the posts that decide.** Captions often carry only hashtags, so read up to 8
transcripts: the most viewed posts of the subjects you see and the most recent ones. Name them with
`--content-id` (with none given, the script takes the 4 most viewed and the 4 most recent):

```sh
cd '<run directory>' && KABO_STATIC_RUN_DIR='<run directory>' python3 '<skill directory>/scripts/creator_library.py' media-request --library '<library directory>' --content-id <id> --content-id <id>
```

Call `collect_video_media` with the printed arguments, unchanged. While the result still reports
pending jobs (`coverage.pending` above 0), call it again right away with the same arguments (nothing
is queued or charged twice), up to 6 times in all, and use the last result. Then:

```sh
cd '<run directory>' && KABO_STATIC_RUN_DIR='<run directory>' python3 '<skill directory>/scripts/static_host.py' fetch --tool collect_video_media --id=<result id>
cd '<run directory>' && python3 '<skill directory>/scripts/creator_library.py' transcripts
```

A post whose transcript failed or came back empty is a gap: use its caption and say so.

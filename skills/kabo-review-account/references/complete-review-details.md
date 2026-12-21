# Complete review: retrieval and analysis details

Background for what `drive.py` and the backend already do; nothing here is a step to run by hand except
the downstream projection.

## Retrieval rules

Public and owner modes stay explicit; keep the canonical handle verified for the requested account.
`fetch` hands over one `collect_account_history` call; the backend returns every response in fetch order
and `fetch --placed` places each as `snapshot/envelope-NN.json`, byte for byte from the `static_host.py
fetch` copy.

**Instagram.** Resolve the profile, then Feed and Reels pages; persist every page; Feed and Reels stay
separate comparable formats.
- At most 100 persisted rows across Feed and Reels **combined**: while both have another page and the
  total is under 100, page the format with fewer rows; stop both at 100 even with `more_available`
  (`max_items: 100`, `max_pages: 40`, `instagram_formats` with `balance: "fewer_rows_first"`).
- A capped sample is the latest bounded sample, not complete history; an operation is complete only when
  its final persisted Envelope says `more_available=false` with the total at or under 100 (intermediate
  cursors before that terminal page are fine). A failed page stays out and leaves its format incomplete.
- A known handle or `instagram.com/<handle>/reels/` URL is one account's history; never substitute a
  topic-search or trend collector.
- An unresolved handle triggers account search (`on_identity_miss: "candidates"`); `fetch` prints up to 10
  candidates and stops.

**YouTube.** Resolve the handle (or channel id), list uploads 50 per page (`page_size: 50`,
`max_pages: 2`, at most 100), persist both pages. A token on page two means only the latest 100 were
covered (incomplete); only a final page with explicit `next_page_token=null` attests completeness, never
a completed call alone. A handle rejected as malformed is reported with a hint to use `--channel-id`.

**TikTok.** One posts listing with the canonical handle and `limit: 100` (`max_items: 100`; the service
pages internally); persist the single Envelope; complete only when `more_available=false`. Successful
post resolution proves the account exists (no separate handle gate); never infer private TikTok
analytics from a public snapshot.

**Assembly.** `build_public_snapshot.py` assembles every persisted public content Envelope with the
platform and window (the user's exact window, else `auto` = observed span), plus the profile or channel
Envelope so `creators[]` has the fetched bio and follower count. Instagram Feed and Reels rows stay with
the resolved account even for collabs attributed to another handle; never drop Feed rows into the Reel cohort.

## Analysis and the compact input

- `account_analyzers.py --operation all` uses the canonical handle of the creator whose resolved account
  id matches the request (on YouTube possibly the normalized channel title or custom handle, not the
  user's alias); it fails closed on a missing or ambiguous handle (owner snapshots need none). Its
  coverage, baselines, rankings, outlier ratios, metrics and claim boundaries are authoritative.
- YouTube format: declarative provider fields and canonical Shorts URLs are `explicit`, duration-only
  fallback is `provisional`; confidence, source, cohort counts and limits travel through analysis and
  synthesis. A provisional baseline is fallback evidence, never a declared format fact; the Creator-facing
  evidence line says when a cited same-format multiple rests on duration inference, without enum or field names.
- `build_synthesis_input.py` checks rankings, outliers, baselines and coverage agree, then writes one
  compact `account-review-synthesis-input.v1` view (analysis unchanged), carrying each item's reported
  `duration_seconds` (a known length is never "unavailable") and the profile Envelope's bio and follower
  count in `scope`. `--user-question` carries the original request verbatim.

## Downstream idea context

Only when a downstream idea task asks for account-performance context, and only after both validators
passed, project the compact context (no model call):

```sh
cd '<run directory>' && KABO_STATIC_RUN_DIR='<run directory>' python3 '<skill directory>/scripts/review-creator-account/project_idea_context.py' report/account_review.json --output report/account_idea_context.json
```

Pass its compact `account` object on, keeping the report's identity and lineage separate; never pass the
whole report to the idea model by default or parse `ACCOUNT_REVIEW.md`. Reused artifacts are not a new fetch.

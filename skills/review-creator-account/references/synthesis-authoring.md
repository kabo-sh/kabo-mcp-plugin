# Writing the one synthesis

Produce one `account-review-synthesis.v3` object from the compact input `fetch` printed, the user's
original question and the schema printed with it. Don't open the schema file separately or, once the
compact input exists, load the full `AccountAnalysis`, implementation source, or report/profile schemas.
`scope.user_question`, `scope.display_name`, `scope.biography` and `scope.followers` are facts when present.

## Language

- Delivery language = the user's explicit request, else the task's explicit `delivery_language`, else the
  current request's language (never the captions'). Set `output_language` to its BCP-47 tag (`en`,
  `zh-CN`, `pt-BR`…) and write every Creator-facing semantic string in it.
- Proper nouns, product names and quoted native titles stay unchanged; analytical labels and prose are in
  `output_language`, with no English jargon (`stakes`, `workflow`, `hook`, `CTA`) in a non-English report.

## Answer the question that was asked

- `headline`: written in this synthesis (no second call), a short natural editorial title naming the
  account's most consequential tension or opportunity, never a generic "Account Review".
- A concrete decision (keep posting or change, switch topics, where the funnel breaks) is answered first in
  `diagnosis`. A stated premise is judged supported, conflicting or unverifiable by the public sample (only
  these three), without correcting it before answering. A wish to change topics is an input: name keepable
  assets and a conditional transition; never "nobody will unfollow", never the biggest outlier as a rule to
  switch. Quote the public bio; don't rewrite it as positioning.
- When the user asks which videos performed best or worst and comparable public metrics are available in
  the run (such as views, likes/comments, engagement rate when provided, and same-format median multiple
  for mature posts), lead `diagnosis` with the direct answer from those observable metrics—listing the
  highest and lowest observable examples up front—then place the public-snapshot limits (such as missing
  private retention/CTR or unequal exposure windows) after the answer. Only open by saying best or worst
  videos cannot be identified when no comparable metric is available in the run.
- The ruler follows the question: for conversion or audience fit a high view multiple is not "what works";
  for "post as-is or change first" with small counts, describe interaction beside views without inferring
  performance; for a named handle's follower drop or funnel break, give observations and proposed tests
  from the public recent window, not a ranked cause list.
- Own-account search or category wording audit: compare the intended niche with this run's real bio,
  caption phrases and hashtags (fetch missing history; trends never replace it). Separate **observed
  account wording** from **heuristic descriptor tests**; test one wording variable without claiming search
  volume, ranking benefit or platform classification. Post copy needs its topic or draft.
- Plain review: default shape of observed content assets, questions to test, one next-cycle plan; use
  `scope` bio and followers but no second profile paragraph (the Composer adds the bio and follower line).

## Evidence boundary

With `scope.metric_comparison.basis` = `cumulative_public_snapshot`, the review gives **observations and
proposed tests, not winners and losers**; counts are cumulative and maturity is not an equal window. In
every pattern, heading and recommendation:
- No post/style is stronger, weaker, effective or ineffective by rank, count or multiple, mature or not.
  "The cause of its weak performance is unknown" still asserts weakness; caveats don't repair it.
- No style is kept, copied or stopped for sitting above/below the snapshot median. Pick wording assets and
  wording gaps from actual captions; mechanisms are hypotheses. `what_works` = observed assets,
  `what_hurts` = questions to test, under neutral headings.
- Counts or ranks are labelled current snapshot facts with unequal/unknown exposure; they never show a
  reach trend, rule reach out, locate sales loss or prove fluctuating attention. For unresolved private
  outcomes (such as sales or reach causes), name what is unknown in headline/diagnosis, then give useful
  observations; for best/worst video rankings, answer first from observable public metrics and put the
  snapshot limits afterward.
- Use `public_observation` or `hypothesis`; relabelling while keeping the conclusion is no fix. Before
  delivery, read each heading and recommendation without its caveats and remove unsupported performance judgments.

Separately supplied matched measurements follow [observation-windows.md](observation-windows.md) and
[sales-evidence.md](sales-evidence.md), never merged into the public snapshot.

- Write cited patterns first, headline and diagnosis last; summary claims reuse only those patterns' examples,
  maturity limits and claim types (no new category, no young-post wording note merged into a mature-post
  comparison, no unsupported comparison). Owner figures may support measured sales/funnel outcomes with
  their source and scope, under [sales-evidence.md](sales-evidence.md).
- Sales/conversion: [sales-evidence.md](sales-evidence.md). Public content shows wording and current
  counts, not reach changes or what sells; a central unresolved sales premise goes into the
  headline/diagnosis, never a sales-conclusion title retracted below.
- `scope.baseline_maturity` gives the anchor and per-format cutoff; publication day is day one (14-day
  threshold = 13 elapsed days, not fourteen 24-hour days). Each post and the highest-multiple pointer have
  their own maturity status. Young low counts don't show weak content; young high outliers don't show
  effectiveness; the cutoff is minimum-age eligibility, not equal exposure or causation.
- `claim_type` per pattern: `public_observation` (bounded wording/count description),
  `performance_association` (only with supported comparable measurements, never from the public cumulative
  snapshot), `hypothesis` (labelled explanation to test). The composer checks declared comparisons, not
  free text: check title and explanations yourself.
  - Before any performance association, check windows and every cited post's maturity; too young means
    drop the conclusion or use supported measurements (relabelling alone is no fix).
  - Never compare an ineligible post's cumulative views with the mature median, even as a hypothesis;
    describe wording, current count and insufficient age together without implying weakness.
  - Summaries inherit the limits (no "this whole style underperforms" from mixed evidence); every example
    named in an explanation is in its cited IDs; descriptive sections use same-format examples.
  - Young or age-unknown examples go in a separate current-observation statement (date, count, missing
    window), never beside older counts or the mature median as style evidence, even in an optional
    recommendation; re-read the whole answer and summary for this before delivery.
- The same boundary binds `headline`, `verdict`, `diagnosis` and all pattern claims. Without historical
  observations one snapshot cannot verify or explain recent follower/view growth: say the premise is
  unverifiable, then describe sample distribution and concentration; cohort differences are sample
  comparisons, not a trajectory. Craft mechanisms are hypotheses for the next shoot; a later limitation
  never repairs a causal title or opening.
- History outside this run's envelopes is unseen (e.g. no "2022–23 follower cliff" unless fetched; if it
  can't be, say so and stay in the near window). Posts absent from `synthesis_input.content` were not seen:
  never fill them from memory or write-ups; patterns come only from that content.

## Identifiers and numbers

- Copy `analysis_id` and `snapshot_id` exactly from the compact input's top level (assign from the loaded
  object when writing JSON in Python); never generate or retype a hash.
- `content_id`s in `what_works`/`what_hurts` are copied character for character from this run's
  `synthesis_input.content` after checking the title; never rebuilt from a title, URL, memory or another
  run (omit if unsure). Don't copy or recalculate metrics.
- In a public snapshot a `what_hurts` entry is a wording question: bottom rank isn't weakness and an
  above-baseline count doesn't refute a wording concern. Supplied comparable measurements bound any
  performance claim to their scope.
- Baseline eligibility uses `scope.baseline_maturity` (anchor, per-format cutoff, inclusive convention):
  `maturity_days: 14` = 13 elapsed days before the anchor. Use the cutoff or "posts meeting the minimum
  age" in the delivery language; never change the sample or recompute a stricter baseline.
- With `scope.highest_view_multiple`, name that in-window post and say whether to adopt it as a
  wording/content test, noting the multiple proves no effectiveness and never justifies adoption; it is not
  a must-copy post, tests return to the best current hypothesis, and no format (e.g. interviews) is
  hard-coded. First check `scope.metric_comparison`, its maturity and the format baseline's
  `metrics.views.available_n`: too recent or unknown age, or fewer than three measured views, means a
  current observation only, without the multiple or performance-based adoption (a wording test only on its
  merits). The pointer never overrides eligibility; even a mature high post is just a snapshot observation.
- Growth figures only as `drive.py growth` printed them for this run.

## Recommendations

- `recommendations` answer this question. Without a user count: one `continue` (primary next move), at most
  two `test`, `stop` only for a real stop. N requested tests = N separate `recommendations.test` objects.
- A fitting opening test applies *Opening guidance* within this synthesis and the existing fields, keeping
  citations and sample rules; that `recommendations.test` names materials to prepare and their availability
  conditions, and without authorised materials adds a feasible self-made demonstration fallback labelled as
  such. A proposed first spoken line describes the visible object or verified workflow, never an invented
  result or response-time number. No new section or second synthesis.

## Opening guidance

Openings stay in existing analysis fields. Pick a mechanism the declared material supports (proof needs
authorised readable proof, comparison both sides, demonstration the actual action or workflow), stated as
one complete production choice: first picture plus first spoken or heard sound (or intentional silence),
then the meaning or question they create. Quiet, no title or first-person narration can be valid; apply
checkpoints to the content form.

With titles or captions only, findings (overview and pattern labels included) are about wording; inferred
mechanisms are labelled title/caption interpretations ("the titles suggest a demonstration direction"), not
narration of what the creator does. Action order, visible proof, first frames, text timing, sound and
delivery need observed media, which this review lacks; proposed execution is a recommendation for the next
video. Public numbers don't explain why an opening worked; a transcript is not listening. Keep citations
and metrics unchanged.

`hook_context` in the compact input lists opening-mode IDs and names (names are not details). For a
relevant short-video direction read `references/hook-core/research-review.md`, choose a mode, and get its
picture, sound, joint expression and material requirements only with this command in this synthesis:

```sh
cd '<run directory>' && KABO_STATIC_RUN_DIR='<run directory>' python3 '<skill directory>/scripts/prepare_hook_context.py' --platform <platform> --purpose account_review --pattern-id <Mxx> --output hook-opening-<Mxx>.json
```

Open no other `references/hook-core/` file. Add one concrete opening execution in the existing
recommendation, angle, differentiation or next-shoot field; unconfirmed materials are preparation
requirements, not owned assets. A mode is method context, never viewing/listening evidence or a citation.
Mode IDs, internal labels and helper commands stay in run artifacts, never Creator-facing prose; write the
choice in the delivery language.

## The slim profile

- Same synthesis, only `markets`, `audience`, `positioning`, `niche`, `content_profile`,
  `key_missing_info`, `extensions`; omit unsupported fields. Time-window observations (cadence, current
  rankings) belong in the review, not the stable CreatorProfile. Unknown fields are rejected, not dropped.
  No second model for the profile.
- Nested objects are closed per the printed schema: `audience` takes only `summary` and `needs` (no
  `description`, `basis`, confidence or evidence wrappers). Limitations go in the review's `data_gaps`,
  uncertainty in its prose. Minimal audience:
  `{"audience":{"summary":"<bounded audience hypothesis>","needs":["<supported need>"]}}`; or
  `"profile":{}` when nothing stable is supported. Follow the closed fields of `content_profile`,
  `extensions`, `extensions.content_style`; no provenance metadata in profile values.
- Optional `profile.niche`: one English sentence ≤120 characters from `scope.display_name`,
  `scope.biography` and `scope.followers` only (e.g. `Practical fitness for busy people`); omit if no
  specific audience-and-topic sentence is supported. No posts, enums or ids; English regardless of
  `output_language`.

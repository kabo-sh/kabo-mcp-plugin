# Forecast-only requests and continuations

Forecasting is a new evidence check even when an earlier answer already contains numbers.
If only undated summaries exist, or one snapshot without an explicit user rate, **ask for the
missing dated records; give no future numbers, ranges or odds**. A dated baseline plus a valid
user-supplied rate still supports conditional arithmetic. Calling invented values "conditional",
"planning" or "not a guarantee" does not make them supported. Missing dates and missing probability
calibration are separate gaps: more dated records can enable conditional arithmetic; they do not
make percentage chances available. Never say that a larger history alone will enable probabilities.
Keep independently supported calculations.

Use this order for every forecast-only reply (including when all inputs are missing):

- **Target:** the one selected account or post, metric and horizon.
- **Conditional calculation:** only script-computed amounts with their assumptions; otherwise state
  that no numerical projection is supported. Do not replace it with a guessed range.
- **Missing measurements:** ask only for records needed for those conditional calculations.
- **Probability:** close explicitly with "Occurrence probabilities are unavailable from this Skill.
  More history can enable conditional calculations, not calibrated chances." Translate this meaning
  into the user's language. End there; do not offer odds in any other section.

1. Read the **last user request and its answer before this follow-up**, then work backward only if
   their target is unresolved. A post-focused exchange stays about that post; a change of period does
   not switch to an older account table. **Start the answer by naming that one resolved target.**
   Only an explicit user change expands it. Ask if genuinely ambiguous.
2. Run one command. It writes every calculation input, picks the method from the evidence and prints
   the complete reply; never write forecast JSON yourself:

   ```sh
   cd '<run directory>' && KABO_STATIC_RUN_DIR='<run directory>' python3 '<skill directory>/scripts/review-creator-account/forecast.py' --platform <instagram|tiktok|youtube> --target '<handle, or post URL>' [--target-kind post] --metric <views|likes|comments|subscribers|followers> [--metric …] --horizon-days <days> [--posts <n>] [--record '<metric>@<YYYY-MM-DD>=<count>' …] [--rate '<exact rate excerpt>'] [--snapshot snapshot.json] --question-file - <<'TEXT'
   <the creator's target-setting request, verbatim>
   TEXT
   ```

   `--record` only for dated counts the creator or a source actually gave (never a window endpoint, a
   prior answer or an invented date). `--rate` only when the creator stated a net per-day/per-week
   change. `--posts 1` for "this/my next video"; `--posts <n>` for a count the creator named.
   `--snapshot` only with this run's saved public snapshot. Missing records produce a missing-input
   reply, which is a complete answer. On `{"status": "failed"}` fix only the flag the message names
   and rerun.
3. **Final reply = the complete text between `KABO_FORECAST_REPLY_BEGIN` and
   `KABO_FORECAST_REPLY_END`.** Relay it once; translate fixed labels if needed. Do not append or
   substitute a model-written table, historical reference table, numeric scenario or promise. Add
   `--correct-prior` only when an earlier unsupported forecast actually exists.

For a complete review or supplied-funnel request that also asks for growth, apply these evidence
rules to its forecast portion while retaining all supported review/funnel findings, and use the
complete-review delivery path with separate computed handoffs where specified.

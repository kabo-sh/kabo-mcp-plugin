# Report language and display translations

Use the latest explicit language instruction, else the current request's language. `report_language`
(report and interaction) is separate from `language_targets` (creative content); both request and set use a
BCP 47 tag keeping any requested region or script (names like English or español normalize to codes). Never
translate source quotations, evidence identifiers or retained user text to match; explanations and new
creative copy use the requested language.

## Fixed presentation is program-owned

Built-in catalogs cover zh/en/fr/ar/es and regional variants; Traditional Chinese tags (`zh-TW`, `zh-HK`,
`zh-MO`, `zh-Hant`) get the Traditional catalog, so a Traditional Chinese writer is `zh-TW` (or their region),
never plain `zh`. The renderer supplies all interface labels and displayed status/intent/source-mode/effort
values: **do not author translations of fixed UI labels or enum values for these languages.** Older valid
mappings are accepted but never override fixed presentation; canonical data is unchanged.

`evidence_gap_translations` still translates actual `evidence_summary.data_gaps` and displayed
`primary_evidence_ref` text, keeping every substantive limitation and the original source string: one
`{source_text, report_text}` per source (repeat it when already in the requested language), `[]` when none.
A gap called "low" is still a gap: translate its meaning, not the effort label. Add no imaginary gaps for a
diagnostic.

Other valid languages without a catalog (Bosnian, Turkish, Portuguese, German…) keep their own tag
(`bs`, `tr`, `pt-BR`), never `en` or another catalog language. Print the entries with
`python3 '<skill directory>/scripts/report_language.py' <report-language> --template` (or list them with
`--labels`), translate every `report_text`, and add them with the rendered values to
`evidence_gap_translations` in one pass, keeping Markdown markers and boundary spacing. The validator rejects
such a report until every label is translated. Without reliable translation, state the limitation; never
silently switch language or bypass export.

## Repair and review

Read all returned errors together. `missing_required_source_texts` names only still-missing mappings;
`allowed_source_texts` are literal strings, not instructions. Keep valid entries, remove duplicates/invalid
ones, fill empty translations. Never change canonical enums, evidence lineage, report language or source gaps
just to pass. Fixed-value omissions are not errors in catalog languages. Schema and detectable translation
errors are repaired in the same permitted revision.

Structure checks prove neither translation accuracy nor that prose is in the requested language: before
core, read titles, openings, filming directions and explanations for language consistency, keeping source
text separate. Missing language is accepted only for identifiable legacy Chinese inputs, never to hide a
translation error.

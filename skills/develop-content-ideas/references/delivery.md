# Deliver the validated list

## Complete list is the default

A request for N ideas gets all N validated candidates, each with opening line, filming direction and
pending production condition, in the report language. Ambiguous intent = complete list; a large count is no
licence to abbreviate; never read the report back into a model-written answer.

After core returns `status="ok"` for a generated list, run:

```sh
python3 '<skill directory>/scripts/deliver_ideas.py' --run-dir '<run directory>'
```

Only this successful export creates `FINAL_IDEAS.md` and `idea-delivery.json`, rechecking core state, the
input digests core recorded, the request, the IdeaSet and the exact renderer projection. A nonzero exit or
`status="not_deliverable"` forbids delivery and leaves no final file. `needs_revision` uses the run's single
existing revision, never a fresh budget; if repair can't finish, say the list could not be validated. A
terminal missing-source/selection-context report is a clarification, not a completed list.

Pass the returned absolute `report_path` to the host's existing `emit_block` capability:

```json
{"block":{"type":"markdown","path":"<returned report_path>"}}
```

Use `path`, never a retyped `text` payload, and wait for successful emission before claiming delivery. At
most one short guiding sentence accompanies it; no duplicate list. If emission was skipped, call it before
ending. If it fails, retry the same unchanged path once; if it fails again or the capability is missing,
say the complete list could not be displayed inline. If the host already supports attaching or linking an
existing local file, you may expose the unchanged final file that way, labelled as a file delivery; never
invent a download URL or claim inline display. Without a verified file-delivery capability, stop with that
limitation. Never rewrite the full report; scripts never call a host API.
With `follow_on` in the receipt the turn continues: load `create-script-and-packaging` and write the
complete script for `follow_on.number` (`follow_on.title`) by its rules, opening with one short line naming
the idea, without asking the creator to pick first (they can choose another number afterwards).
Requested strict JSON keeps the JSON-only contract: no Markdown appended, never called the rendered report.

## Explicit curated delivery

Only an explicit request ("pick three from these", "briefly explain a few") allows a model-written
selection or summary. A new list is validated/exported in full first. A follow-up on an already delivered
validated list reuses that exact list from retained artifacts or visible conversation, never a recreated
fictional IdeaSet. Choose only entries present there, keeping their original displayed numbers and titles
(never renumber #2, #5, #8 as #1, #2, #3). Summaries may shorten descriptions but invent no entries,
openings, facts or production conditions; state which original numbers you picked. Three **new** ideas means
generating and delivering three complete entries.

When recovering from visible conversation, save the exact delivered Markdown list as `source-list.md`.
Author a JSON array like `[{"number": 5, "summary": "..."}]` with original numbers and faithful brief
summaries only (no new titles). Run `python3 '<skill directory>/scripts/render_selection.py' --source source-list.md
--selection selection.json --output selected-ideas.md` and display its returned file with the same
path-based capability. The renderer keeps original titles and writes unnumbered bullets headed by the
original number (never a second 1/2/3 sequence). It checks membership and numbering, not summary truth:
make sure summaries add no unsupported facts. If the exact source can't be recovered, ask for it.

## Follow-up identity

Keep `idea_set.json`, `request.json`, the final report and `idea-delivery.json` together; the receipt binds
report and source digests and maps displayed number to `idea_id`. "Select N"/"edit N" resolves N in that
exact displayed list, checks the same title and ID and reuses the original fields. A selection is not a
regeneration: hand the selected candidate and the user's actual choice to packaging when a script is
requested. An edit keeps the candidate's identity and unchanged constraints and never silently edits
another rank. Without retained files, recover the numbered list from visible conversation via the existing
conversation-source input adapter instead of inventing IDs; with neither, ask for the list. "Another batch"
is a new run from the real previous list or visible history, keeping its mechanism/constraints and
excluding unwanted repeats.

# Native package contracts and workflow

Read this only after routing to a native package (a genuine upstream `SelectedIdea`, a direct
selection whose audience, goal and CTA the creator confirmed, an explicit request for validated
package files, or `packaging_only` from a validated source ScriptPackage). Creative drafts follow
`topic-drafts.md` without manufacturing native inputs or audit files.

Also read `script-package-request.schema.json`, `script-package.schema.json`,
`selected-idea.schema.json` and `package-rules.md` whole. When product facts or reference-account
style need supplementation, read `supplementary-evidence.md`; for an explicitly requested
existing-image operation, `youtube-thumbnail-tools.md`.

## Modes (a hard output contract)

- `script_only`: Hook options, script, production cues, CTA and claim gates; `packaging=null`.
- `packaging_only`: requires a validated source ScriptPackage; `script=null`; title/headline,
  caption/description, tags or hashtags, and Thumbnail/cover briefs.
- `full_package`: both sections in one coherent package.

If an input artifact cannot be verified, return a blocked or draft result with structured blocking
reasons; never invent a snapshot or approval. A creative proposal cannot satisfy an explicit
request for validated package files.

## Workflow

For a script-bearing package, read `duration-planning.md`. Resolve missing duration from relevant
channel evidence and content workload with `scripts/script_duration.py`; missing duration alone is
not a user-input gate. User-specified targets are authoritative; label assistant suggestions as
estimates.

1. Load `ScriptPackageRequest`, `SelectedIdea`, optional CreatorProfile, VideoAnalysis and source
   ScriptPackage. Selecting a topic or editing a draft does not confirm its proposed audience, goal
   or CTA. Reuse constraints set by the user or a genuine upstream SelectedIdea. If a required
   constraint is still a proposal, use the creative-draft route; an explicit request for native
   files may need one grouped clarification. Preserve a genuine upstream SelectedIdea and skip the
   builder. Only when none exists and all required constraints are confirmed, read
   `direct-selection.md` and normalize the selected direction:

   ```sh
   cd '<run>' && python3 '<skill directory>/scripts/build_direct_selected_idea.py' --request script-package-request.json --output selected-idea.json
   ```

   An account, URL or generic "write me a script" request is not a direct selection.
2. Reject a missing or unselected idea; never promote an Idea candidate into production, and never
   hand-author or edit a direct SelectedIdea. A direct package stays `brief_based` or `hypothesis`.
3. Freeze the promise, audience, desired action (copy `desired_audience_action` into the CTA goal
   unchanged), `source_context_refs`, evidence refs, risks, required assets and every `must_differ`
   rule from `selected-idea.v2`; cite only evidence ids that exist in the request or SelectedIdea.
   Write the package, then let the projector write its `input_snapshot` (add
   `--evidence-basis hypothesis` when the direction is a guess rather than the creator's brief);
   never type the snapshot:

   ```sh
   cd '<run>' && python3 '<skill directory>/scripts/project_input_snapshot.py' --request script-package-request.json --into script_package.json
   ```

4. Format: short-form = first-frame Hook, compact beats, frequent visual change, one payoff, one
   CTA; long-form = Hook/promise/stakes, chapters, evidence blocks, re-hooks, one primary CTA,
   production notes.
5. Script-bearing modes: three materially different Hook options, ranked by promise clarity,
   audience fit, proof availability, originality and production feasibility, not predicted virality.
6. Write the complete natural spoken copy (never a skeleton) and align every scene with its visual
   purpose, on-screen text, evidence refs, asset status and claim status.
7. Build Packaging only from the actual script and platform (YouTube long-form: titles,
   description, chapters, thumbnail brief; Shorts/Reels/TikTok: working headline, caption,
   hashtags, cover/first-frame brief); keyword metrics only from a cited provider result.
8. Run the evidence and originality gate before every publishable copy surface, even a short hook
   list. Never invent product behavior, customer results, testimonials, numbers, Creator
   experience, screenshots or keyword/CTR/retention/RPM predictions. For maternal, medical,
   nutrition or exercise copy, omit causal, diagnostic, treatment and postpartum-safety claims
   unless the request supplies evidence and the wording is qualified.
9. Fill `creative_direction` from the whole thread (tone, voice rules, rejected wording) as
   `copy-style.md` describes; an unstated style is not a missing input. If proof, approved assets
   or another material input is missing, set `draft_needs_user_input` (never `ready_for_review`
   or shoot-ready) with explicit placeholders and one question batch, and with a concrete topic
   include the requested copy in the same response. Never turn a proposed audience, CTA, resource,
   course benefit or health claim into a confirmed input. Missing predecessor content follows the
   sequel boundary in SKILL.md.
10. Check Hook-to-payoff alignment, single CTA, duration, evidence, claims, voice, originality,
    production feasibility and Packaging consistency.
11. Validate, render and record, in order, stopping on any nonzero exit (the validator takes
    positional subcommands):

    ```sh
    python3 '<skill directory>/scripts/validate_script_package.py' request '<run>/script-package-request.json' --run-root '<run>'
    python3 '<skill directory>/scripts/validate_script_package.py' package '<run>/script_package.json' '<run>/script-package-request.json' --run-root '<run>'
    python3 '<skill directory>/scripts/render_script_package.py' '<run>/script_package.json' --concise '<run>/SCRIPT_PACKAGE.md' --full '<run>/SCRIPT_PACKAGE_FULL.md'
    python3 '<skill directory>/scripts/build_run_manifest.py' --request '<run>/script-package-request.json' --package '<run>/script_package.json' --concise '<run>/SCRIPT_PACKAGE.md' --full '<run>/SCRIPT_PACKAGE_FULL.md' --run-root '<run>' --run-id <run directory name> --runtime <host name> --model <model name>
    ```

    A validation error requires correcting the actual request or package; never remove evidence
    requirements or relabel unsupported claims as verified. Never hand-author `run-manifest.json`
    or declare validation status yourself, keep `approval_status=pending` until an independent
    human approval exists, and never output `agent_native_reasoning`. Supply runtime/model values
    only from actual host metadata, else `unknown`. Validation checks artifact consistency, not
    whether metadata or conversation interpretations are true.

The run keeps `script_package.json` (canonical), `SCRIPT_PACKAGE.md` (the deliverable),
`SCRIPT_PACKAGE_FULL.md` and `run-manifest.json` (audit). Report an optional image operation after
the package, as `youtube-thumbnail-tools.md` says.

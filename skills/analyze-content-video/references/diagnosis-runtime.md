# Diagnosis runtime

Read this whole before the first analysis command in `SKILL.md`. Part 1 gives command prerequisites; Part 2 covers frames, transcript, metadata and cover for every mode. A diagnosis ends only with the validated report from `finish_diagnosis.py`.

## 1. The request

`begin_analysis.py` (analysis step 2 in `SKILL.md`) writes `analysis/video-analysis-request.json`
for a link or an attached file exactly as `prepare_link_request.py` does, from the same arguments:
it preserves the creator's original link, the chosen ownership state and confirmation, and leaves
an unresolved post ID null. For a public link, `<platform>` is the link's platform (read from the
link when the support list knows it), and `--mode` (the mode from *Which question is this*) sets
the call ceiling for that mode. The request on its own, outside a begin step:

```sh
cd '<run directory>' && python3 <skill directory>/scripts/prepare_link_request.py --url '<link exactly as given>' --platform <platform> --subject-state <chosen-state> --mode <mode> --confirmed-by-user --output analysis/video-analysis-request.json
```

Write the request by hand from `references/video-analysis-request.schema.json` only for a local file (`references/local-file.md`).

Use the linked-media helper **only when an input actually declares
`schema_version: linked-media-evidence.v1`**, directly or inside its `linked_media` field. A normal
connector envelope (`schema_version: 1.0`) does not qualify, and never call the helper to find out.
`<chosen-state>` is the ownership state from analysis step 1 (`--max-connector-calls <n>` replaces
the mode's default ceiling when the creator approved another):

```sh
cd '<run directory>' && python3 <skill directory>/scripts/prepare_link_request.py --envelope snapshot/<file>.json [--envelope ...] --subject-state <chosen-state> --mode <mode> --confirmed-by-user --output analysis/video-analysis-request.json
```

Omit `--confirmed-by-user` unless that confirmation exists. Do not manufacture a linked-media packet from connector fields.

**Platform of a file.** Attached and local files imply no platform. It shapes only format expectations (opening length, short- or long-form pacing). If unnamed, do not ask: use the conversation's selected account, earlier link or answer, else fit the file (a short vertical clip as short-form, a long horizontal video as YouTube long-form). Before the report or answer, state the assumed format and invite another platform in one sentence.

A video the creator attached in Kabo chat (`kabo-file:<id>`) has no packet; the media tool reads the
stored file. `<platform>` is the one it was posted on or is made for, as the creator says, else as
*Platform of a file* above says; any ownership state may apply:

```sh
cd '<run directory>' && python3 <skill directory>/scripts/prepare_link_request.py --file-ref 'kabo-file:<id>' --platform <platform> --subject-state <chosen-state> --mode <mode> --confirmed-by-user --output analysis/video-analysis-request.json
```
 A transcript does not establish the content ID: take it from metadata already read or from the packet, and keep a missing identity missing, never a guessed short-link ID. A summary of the video written by someone else is not a frame set or evidence.

## 2. Building the evidence

Stage and persist every response from this request into this run's `snapshot/` before building. With `--snapshot-root` the builder binds staged images to canonical frame IDs by SHA256 and copies them to portable `analysis/` filenames; read the paths in `ContentEvidence`. Build once. After `begin_analysis.py`, the observation's last command builds from all current envelopes and prints the brief. Only a later envelope or per-run flag below warrants the printed `--replace`; then prepare the brief again.

Per-run flags, on the evidence-building command only:

- `--viewer snapshot/whole-video.json` when the observation printed it: the whole-video result, already reduced to its timestamped notes and transcript. Its notes become `viewer_observations` (cited by their ids) and its transcript fills the transcript only when none was fetched.
- `--song snapshot/song.json` and `--comment-summary snapshot/comment-summary.json` when the observation printed them: the one song recognition call of a find-the-song request or of a diagnosis (a link or a video attached in Kabo; none for a YouTube video known to run past 10 minutes), and the one comment summary call of the `audience-response` card, as they came back (or why they did not). A diagnosis names a recognised track only in the report's closing line, which the final step adds. They become `song_identification` and `audience_response`; a call that brought nothing is a limitation line, never a failure to retry.
- `--pending <operation>=<job id>` or `--deferred-incomplete <operation>=<job id>` for a deferred
  job without a terminal result (see *When to stop waiting* in Part 2 below).
  Persist only a job's terminal envelope.
- `--owner-metrics <file>` with the `owner_metrics` block read from the creator's own export, on an
  owned video.
- `--published-at` when the creator states a publish time the metadata lacks.
- `--limitation` for a gap the envelopes do not show.
- On a local file, `--local-media analysis/local-media.json` and, where the creator supplied one, `--local-transcript analysis/local-transcript.json`. An unpublished draft is read by the local scripts, never by a tool, and the request must still name the platform it is made for (*Platform of a file* above).

Never write or edit `ContentEvidence` fields yourself. The builder derives the read-only `data_note` from recorded source, sampling and citation facts; it never treats extraction or citation as viewing.

Section 3 of the brief lists every citable reference with its value: cite them exactly as written
there, never guessed paths or staged filenames. `analysis/content_evidence.references.json` (bound
to the evidence by its `evidence_id` and `evidence_sha256`) is what the reference check validates
against; neither it nor the evidence file needs a read. A legal reference is not an observed fact:
check each cited value and its availability in section 3; missing or null remains unavailable.
Creator-view cards cite `observations.<observation_id>`.

**Still-image posts.** Open the available `ContentEvidence.images.items[].path` files in `index` order. Cite their `image_id` with observation `basis: image`, leave `t_start_s` / `t_end_s` null and name the slide position in prose. Missing positions and unknown completeness stay missing or unknown. Still images have no audio timeline: do not fetch video frames or invent seconds for them.

Use source moments only at recorded precision, not as exact cut boundaries. `prepare_analysis.py` passes `source.subject_state` from the request to `compute_deterministic.py`: `own_unpublished`, `own_published`, `third_party` or public-only `unknown`, as chosen in analysis step 1.

## 3. The judgment

The judgment schema in section 7 of the brief (the rules the run names: `references/diagnosis-rules.md` for a diagnosis, with any topic cards the brief prints, otherwise `analysis/rules.md`) projects the model-authored fields from the final analysis schema. Read it whole and write only this partial judgment, using its shapes and enums. Keep `revisions` empty for `third_party` and `unknown`, and cite exact refs from the reference index. The composer supplies evidence lineage, completeness and the unchanged `deterministic.json` block.

After saving `analysis/video_judgment.json`, run the read-only `--check-judgment-refs`. Advance only on `status: ready`. For `needs_correction`, read the named evidence values, fix only those citations once and recheck once. Still unready: stop and report the gap. Never guess aliases, fetch for a citation or reopen a closed run. Index, hash, I/O and execution errors are fatal.

On `ready`, read `grounding_review` through `packet_end` and the accompanying `view_contract` (section 4). Compare every objective observation and report-bearing judgment with the images already displayed. The packet pairs judgment with frames, images and literal speech; it cannot certify pixel interpretation. A cue start does not establish first visual appearance; a legal frame ID does not prove the described object. Narrow or remove unsupported claims with the **same one correction opportunity**, recheck once and use that last contract. If spent, stop or keep the gap explicit. Then leave the saved judgment unchanged.

## 4. The creator view

Read the ready check's whole `view_contract`: author fields, current canonical observation refs and display-column limits. `build_creator_result.py --print-view-contract --observations-from analysis/video_judgment.json` prints it separately but is not a run step. Section 7 already contains the entire field guidance from `references/diagnosis-report.md`; no extra read. Omit read-only `data_note` and `listen_note`. Every figure, including next-edit timings, needs a source in the composed analysis or evidence; rounding and magnitude notation are allowed, and clock times are exempt. For a proposed new duration, give qualitative advice anchored to a verified moment. Never add observations or change the saved judgment to create grounding. Write `analysis/creator_view.json` and run `finish_diagnosis.py --check --finish-if-ready` alone, never chained with `&&`. On scratch copies it runs every gate whose input exists even if another fails, reports each violation's field and limit, and names skipped gates in `gates_not_run`. On `needs_correction` it exits 3 without writing. Fix all violations in one view correction (separate from the judgment's) and rerun once. On `ready` that same call runs section 5's final step and prints its output. An underivable line or conflicting measurement basis cannot be fixed in the view: report `failed` (exit 1) without spending the correction. `--check` alone checks and reports readiness without finishing; omit it to run the final step alone.

## 5. Finishing

`finish_diagnosis.py`, invoked by a ready `--check --finish-if-ready`, runs these six commands in order, stopping at the first failure. It renders beside the final name and moves into `report/` only after all gates pass; failed finishes leave no report. Never run the commands yourself or call the result builder alone after writing the view:

```sh
cd '<run directory>' && python3 <skill directory>/scripts/compose_video_analysis.py --judgment analysis/video_judgment.json --evidence analysis/content_evidence.json --deterministic analysis/deterministic.json --request analysis/video-analysis-request.json --output analysis/video_analysis.json
cd '<run directory>' && python3 <skill directory>/scripts/validate_video_analysis.py analysis/video_analysis.json analysis/content_evidence.json analysis/video-analysis-request.json
cd '<run directory>' && python3 <skill directory>/scripts/build_creator_result.py --creator-view analysis/creator_view.json --analysis analysis/video_analysis.json --evidence analysis/content_evidence.json --request analysis/video-analysis-request.json --output analysis/creator-task-result.json
cd '<run directory>' && python3 <skill directory>/scripts/render_video_report.py analysis/creator-task-result.json report/VIDEO_DIAGNOSIS.md
cd '<run directory>' && python3 <skill directory>/scripts/validate_creator_shape.py analysis/creator-task-result.json analysis/video_analysis.json analysis/content_evidence.json
cd '<run directory>' && python3 <skill directory>/scripts/validate_creator_report.py report/VIDEO_DIAGNOSIS.md --emit-report
```

The final step adds no fetch, judgment, correction or retry. Read the report file only if the printed report body is truncated. Any failure ends the run: name the failed step and missing deliverable. Never retry, rewrite the judgment to pass a gate, or edit script outputs `video_analysis.json` / `creator-task-result.json`.

`validate_video_analysis.py` enforces the schema enums, that every evidence reference resolves, that a stated frame total matches the evidence, that every acquisition entry says which kind of step it was, and the rules for whose video it is.

## The delivered object

`analysis/creator-task-result.json` is the delivered `CreatorTaskResult` (`schema_version: creator-task-result.v2-final`, with `result_id`, `task`, `status`, `details`, `evidence_index`, `interaction` and `creator_view`). `build_creator_result.py` writes the envelope and its fixed task value; never write or rename it yourself. Every card carries `title`, `why_for_you`, `action` and `evidence_refs` — a card that proposes nothing is an observation.

`ContentEvidence` is written by `build_content_evidence.py`, `VideoAnalysis` by `compose_video_analysis.py` and the `CreatorTaskResult` by `build_creator_result.py`. What you write as JSON is the pair those read: `analysis/video_judgment.json` and `analysis/creator_view.json`. Do not write a throwaway Python file to emit them; write the objects as files. A craft teardown writes none of these; see `references/craft-teardown.md`.

## Local-file scripts

`scripts/probe_media_tools.py` reports which media tools the machine has and never installs one, `scripts/extract_local_frames.py` probes the file and samples frames from it, and `scripts/read_subtitle_file.py` reads a subtitle file the creator supplied. They produce the same shapes the tool path produces. When and how to use them is in `references/local-file.md`.

# Part 2: Reading the evidence

Shared by every mode. Read *When to stop waiting* before the first data call of a run.

## Frame sampling

The request asks for at most 120 frames, and at most 60 images with the overview sheets (`image_budget`), with `"sampling": "duration_scaled"`: twice a second through the opening three seconds and the closing two, one a second between them on a video of 50 seconds or less; on a longer one twice a second through the first 50 seconds (a dense window every request carries), one a second after that, the body spread out evenly once a longer video would exceed the cap. It also asks for a frame just after each detected cut (`include_shot_starts`) and for the dense windows the selected method cards name (`dense_windows`, from `analysis/method.json`, sent before the default one, three at most). The opening, the closing and shot starts come first; the windows then take at most half of what is left unless the rest of the video needs less, and are thinned by a whole factor to fit (on a video past about a minute the first 50 seconds are sampled every second, not every half second); the body fills only the time outside the windows. `observe_video.py` adds all of these, so never write them yourself and never pass `fps`: it applies only to `evenly_spaced`, is capped at 2, and a higher value is rejected as invalid input. Each frame's `source` says why it is there (`hook`, `closing`, `body`, `shot_start`, `dense_window`); a server that does not take the cut and window options yet returns the standard plan, the frames carry no `source`, and the script says so: then no frame sits at a cut on purpose. Read the frames 15 to a call, as the script prints the reads. On a video longer than 50 seconds the request also asks for the **overview** (`overview`): low-resolution sheets of every second of the whole video, tiles in time order left to right and top to bottom, listed under `frames.overview` with the seconds each sheet spans (the script prints a legend before the reads, and the sheets come first). The body then has no even grid: the high-resolution frames past the opening are chosen where the picture or the on-screen text changes (`source` `change`, with `reason` `picture_change` or `text_change`) and, where a gap is still over ten seconds, at its middle (`anchor`). Look at every sheet first: they are the only view of the seconds between frames, so a moment seen only on a sheet is cited by its second as seen at low resolution. Small text on a sheet is not readable; quote on-screen text from a frame. A server that does not make the overview yet returns the plan above, and the script says so. `sampling_plan` records requested sampling, not verified decoded timestamps or viewing coverage; even `t_seconds` may be a nominal requested point. Without verified actual decode records, never state a planned interval as actual spacing in judgment or creator cards. Describe it only as a planned/requested sampling limitation. Judge the hook over `frames.sampling_plan.hook_window_s` rather than a fixed three seconds — a Short lives or dies in about three, long-form has fifteen to thirty. When `body_degraded` is true, name the planned `body_interval_s` as a coverage limitation: shorter cuts may be missing. Before a change depends on an element being absent, inspect the available evidence for the relevant span. Sampled frames are not full-video or viewing coverage; an unseen span remains unconfirmed. Denser requests add potential evidence, not a walkthrough.

When no frames can be retrieved, timestamped descriptions may stand in. Check `frames.origin`: `model_observation` means a supplier model saw the pixels, not this run. **On YouTube this is the ordinary path.**

**Quote** reported `on_screen_text`: it was read off the screen. Cite timestamped observations and attribute them as reported once. Descriptions are per observation, not per cut: never derive rhythm, cut counts or shot lengths from them. Typography, framing and specific-frame claims require a frame.

**Reading the frame bytes.** Use the completed keyframe job's exact `frames[]` / `artifacts[]` refs. As `observe_video.py` prints, call `read_research_data_artifacts` with `job_id` and those `object_refs`, without `delivery`, for inline images. Once displayed they are viewed; do not save or stage any. The builder lists frames from the keyframe envelope. If the host returns a download link, save the small result, run `static_host.py fetch` without persisting, then open each returned `path` in the host's file/image viewer. Disk files, frame lists and queued receipts do not establish viewing. Only for items fetch lists as unavailable, or when scripts cannot reach the network, reread those refs without `delivery` and stage the inline result from the host's export; never reconstruct from session folders. Reuse the same job. Bind each image to its `frame_id`, object ref, SHA and nominal `t_seconds`, never arrival order. If bytes remain unreadable disclose partial coverage; never invent paths, refetch or start a new extraction.

## Transcript

`transcript.cues[]` carries the spoken track with a start second on every cue; on providers that return no timing it arrives as `transcript.plain_text` instead. Read it.

The envelope uses milliseconds; `scripts/build_content_evidence.py` converts cue starts to `start_s` in seconds. When any cue has a start it sets `granularity: timestamped` and `timestamps_available: true`; `plain_text` means no timing returned. Never edit these fields: copying milliseconds as seconds is a thousandfold error. A video can carry its full argument in speech with no burned-in captions visible. For a spoken hook, promise or claim, quote and cite `transcript.cue[i]`; use frames for what was visible.

When `transcript.status` is `available` but no cue text and no plain text reached the evidence object, treat the transcript as unavailable and say so beside the claims it weakens. A segment count is not a transcript.

When platform captions are absent, the same `transcript` job falls back to machine transcription; do not call another tool. **A file on this machine has no platform captions to fetch**: follow *Getting the words* in `references/local-file.md`.

`transcript.origin` distinguishes published `platform_captions`, retrieval-supplied `provider_transcript`, and machine-heard `speech_recognition`. Attribute fallible machine wording as what the analysis heard; never call it the creator's exact words. Verify every proper noun, price or figure against a frame before repeating it. If the transcript never arrived and there are no burned-in captions, say the argument was never read.

**Exporting the transcript file.** `scripts/export_transcript.py` takes two positional arguments, the evidence file and the output directory, plus optional `--stem`, `--formats` and `--summary`. It writes a `.txt` from whichever track arrived, and a `.srt` only where the evidence carries cue timing. Ends come from the following cue; only the final cue's end is derived, and the summary says from what. Where the path returned no timing it writes no `.srt` and says so: a subtitle file with invented timings desynchronises silently. Confirm its actual `written` / `refused` summary, name the written files in the delivery, and report a refused format as a missing piece. A short caption excerpt is not a complete export.

## Where the metadata comes from

**On YouTube, take `content_metadata` from `youtube_get_video`, not from the media call's
`metadata` operation.** The media tool reads a video page from a datacentre
address, and YouTube refuses those: it answers `service_unavailable` on every YouTube URL, and a run
that used it lost title, tags, cover and publish date. `youtube_get_video` is the platform answering
about its own video; it is not a deferred job and carries the same facts plus public counts.
`observe_video.py` hands it over last in the observation's first hand-over, with
`{"parameters": {"video_id": "<resolved-video-id>"}, "delivery": "download"}`, and its resume
persists the answer (`youtube-public` / `get_video`, failed answers included) before the evidence is
built: never call it yourself. A call that brought nothing becomes one limitation line, never a wait.

On **every other platform** (Instagram, TikTok, Douyin, Xiaohongshu, Kuaishou, Facebook, Bilibili) the media call's `metadata` operation stays the metadata source. On Douyin, Xiaohongshu and Kuaishou the `keyframes` job brings the metadata and measurements back with the frames; the separate `metadata` and `measure` jobs answer `unsupported` at no cost, and the builder reads both from the keyframes result, so that is not a missing source. Douyin and Xiaohongshu publish no public view count: the builder leaves views out and records that limitation, so never write zero views or divide anything by views there. A Facebook view count is the page's rounded display; quote it only at that precision, and a withheld one stays unknown.

The builder reads the YouTube response's fields into the same shape.

⚠ **Do not issue both.** The builder chooses one metadata envelope for the video; the report cannot show which duplicate reading it used.

## Cover and tags

`content_metadata` carries what the platform itself declares: `tags` in the creator's own order, and `thumbnails` by tier, largest first. This is the only part that decides whether the click happens at all, so a diagnosis of "why did this get no views" that never mentions the cover has skipped the top of the funnel.

Read `status` first: `available` with `tags: []` means the creator published none. The same empty array under `unavailable` means no fetch; never conflate them.

Use the connector's highest tier, `thumbnails[0]`; never re-sort or infer priority from dimensions.

When the fetch did not happen, say so in a limitation that names `content_metadata` by that name. The gate looks for the field, not for the words "cover" or "tags".

No tool here returns cover pixels. With only a thumbnail URL, cite the cover's existence, hand the creator the file and report declared tags; never describe its appearance or judge its effectiveness.

## When to stop waiting

**A call that cannot succeed is not a call to make.** The media jobs run server-side; **a file on the creator's machine is not reachable by any of them** — not as a `file://` URI, not by copying it into the run directory. When `source.acquisition` is `local_file`, make no media call at all and follow `references/local-file.md`. `build_content_evidence.py` refuses the mixture too.

A retrieval path that has not answered is not evidence that arrives later. Give each tool one retry, and treat a call that comes back with neither an envelope nor a job id as failed at once. Such a result is also what `static_host.py fetch` and `stage` refuse ("MCP error contains no terminal connector evidence"): record it with `--limitation` on the evidence-building command and carry on.

The media jobs (transcript, frames, measurements) are deferred and take minutes. The backend waits
for them inside `collect_video_media`; `observe_video.py` prints the same call again while any is
still running, and nothing is queued or charged twice. A whole-video viewing has no server-side
wait: the script waits between its readings itself. The whole observation has one deadline, 330
seconds from the first call, the same on every host. Each printed call waits inside its tool, so
near the end the script prints only calls whose wait still ends inside the deadline (fewer, or with
a shorter `wait_s`) and then none; a fallback starts only while enough of it is left to finish. Keep making the printed calls within this turn until the script reports its status:
ending the turn to wait throws the jobs away. A job or viewing still running at the deadline did not
arrive in time: a job comes back as `--deferred-incomplete <operation>=<job id>` for the evidence
builder (recorded `deferred_incomplete`), never as `failed`, with one limitation line naming what
did not arrive; it carries no media evidence and keeps the affected stages unassessed. Say plainly
that it did not arrive in time; never call it a backend error or `service_unavailable`.

Deliver when the window closes even with frames outstanding. Without a keyframe envelope the builder records `frames.status` as `not_attempted`; list visual dimensions in `unavailable_dimensions[]`. Beside the affected claim state once that the reading rests on speech and metadata alone. A processing update is not delivery.

## Long videos in two steps

- **Quick first read, by default.** A diagnosis, content read or craft teardown of a link asks the media jobs for a quick sample of any video over 10 minutes: a small set of frames at fixed moments across it, cuts and sound measured over the first minute, and, where the platform has no captions, speech heard for the first 3 minutes. The evidence marks each part (`frames.sampling`, `transcript.coverage`, `media.probed.coverage`) and section 3 of the brief states what was seen and heard, with its rule for the rest. A diagnosis report closes with one paragraph that says so and offers the full analysis, its time and its one more video credit; a content read or craft teardown ends with the same paragraph, word for word from the brief; its credit note is the one mention of credits a reply makes. Offer it nowhere else. A shorter video, a transcript export and an uploaded file always get the full pass.
- **Consent.** Only a reply that accepts that offer ("yes", "full analysis", in any language), or a host message saying the deep analysis is ready, starts the full analysis. Never start it on your own, for a video of 10 minutes or less, or a second time.
- **The deep run.** Begin again from analysis step 1 as a new run (with `start_skill_run` where available: this is the one more credit), with the same link, ownership, mode and the creator's original words, `--duration-s` from the first result and `--depth deep`. Its jobs are keyed by the link and the day, so running it again replays the jobs already queued, never pays twice. When a host message that says the deep analysis is ready gives that run's `begin_analysis.py` arguments, run it with exactly those: they are the request the creator accepted; choose nothing again.
- **`deep_pending`.** When the full pass cannot arrive inside the observation deadline, the observation stops waiting and prints `status: deep_pending`, a `deep_analysis_pending: {...}` line for the host, and what to tell the creator: in their language, in one or two sentences, that the full analysis is still running, about how many more minutes, and that they can say "continue" later (or, when a host note says the result will be posted automatically, that). Write no report or answer about the video in that turn. When they say continue, run the one command it printed: the same run picks up the same jobs, with no new credit, and goes on like any observation.

## When part of the media is out of reach

- **No measurement.** When the `measure` result is missing or says the media could not be retrieved, and no keyframe result carries `signals`, say the cuts were not measured because the platform refused the download, never that the video cannot be analysed. Place each visible change between the two frames that bracket it ("between 1:03 and 1:05"), read the on-screen text of every frame with its second, and mark the spans between frames unconfirmed.
- **No words on a long video.** For a published video, a quick transcript lookup that returns none is not the final answer: the media call's `transcript` operation falls back to machine transcription inside the same job, before saying the words were not read. A local file never goes to the media call; its words come from the tiers in `references/local-file.md`. When a whole-video reading is capped by length but accepts segments, read the opening window and the spans the question names, deliver, and only then ask for timestamps.
- **Photo and carousel posts.** Metadata naming a photo or slideshow post, or a video reading that answers `source_not_video`, makes it a still-image post: make no further video call. Read its slides where the post images can be fetched, quote the caption as the platform's text, and ask the creator to paste text only when both came back empty. After a share link resolves, use the canonical URL it returned for every later call.
- **Edit requests.** This Skill diagnoses; it does not edit, mix or render video. Asked to edit, add sound or export, say so in one sentence and deliver the timed edit plan in its place.

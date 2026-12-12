# Adapt a source without losing the creative deliverable

For continuing an identified episode or turning a video into written clip plans, opening variants or a
carousel. Reference-only analysis stays analysis; edited media needs a host media capability (not this
Skill). Independent creative briefs get no source research.

## Finish a supplied partial draft

"Continue"/"finish this part" appends from the latest applicable stopping point; return the whole
earlier section only for an explicit full rewrite or expansion. Never require proof of publication or
ask for the same draft again.

1. Copy the selected draft verbatim into `previous-script.txt`; identify its final action, completed
   beats, character states and props the continuation uses (a superseded outline never overrides the
   latest text). Before drafting, write `source-state.md`: stopping action, established past events and
   every loss or constraint on a character, object or resource, each with a short source quote,
   including unavailable abilities and broken, lost or consumed objects the plan may not use. They stay
   unavailable unless the new text explicitly establishes a transition.
2. Write only the continuation into `continuation.md`. Its first new action follows the source's last
   (no restart; at most one orienting sentence); past events stay. Plan forward actions first: what
   characters do now, the consequence, the next decision or danger. No invented past, hidden
   replacement identity or altered relationship for surprise (that needs an explicit premise rewrite).
   Source uncertainty stays uncertain; a cliffhanger concerns what happens next, not explaining away
   what happened.
3. Run the literal-overlap check on those files, both texts returned:

   ```sh
   python3 '<skill directory>/scripts/check_continuation_overlap.py' --source '<workspace>/previous-script.txt' --continuation '<workspace>/continuation.md' --review-texts
   ```

   Nonzero: fix the input or repeated passages and recheck the same files. Never edit the checker or
   call it semantic validation; it catches copied passages, not plot, character or prop errors.
4. Before replying, save a short `continuity-review.md` quoting short passages: source last action vs.
   first new action; every `source-state.md` entry vs. its use or absence in the finished text,
   including ending and cliffhanger, even entries absent from the outline. Past-tense sentences must
   match the source on who, what, to whom and outcome; delete any new history that changes them, even
   as a "revelation" or "recollection". Quoted old recordings keep exact speaker and meaning, else omit
   them. Lost or damaged objects and lost abilities need a shown repair, replacement or recovery before
   use. Attribute recordings, imitations, gestures and thoughts explicitly; remove repeated completed
   sequences and paraphrases. Fix `continuation.md`, rerun step 3, update the review.
5. Deliver that checked continuation only (no second version); keep work files out of the creative
   text unless a download is asked for.

Explicit full rewrites keep the story's facts and states and get the step-4 read-back; overlap is
expected, so the append-only check does not apply. Published posts with missing content use the
clarification boundary below, never manufactured source files.

## Continue an episode without repeating it

Identify the episode first, reusing its actual script or source observations in the conversation; for
"my latest post", verify the current listing, then that post's content. A review, title, thumbnail,
genre, remembered character or earlier assistant proposal is not the episode.

Record its established events, ending/reveal and open question with the source reference (gaps stay
gaps), then pick a new consequence, obstacle, discovery or decision following from the ending. A short
recap is fine; main beats and payoff must advance. Check hook, beats and payoff against the original:
new wording, labels or CTA do not make repeated events a sequel. Keep fictional proposals visibly apart
from observed events.

Absent content of a published episode: with a supplied or confirmed exact link follow the evidence
boundary below and never ask for it again or infer the episode from a post list. Ask only for the
missing script or a summary with ending and unresolved point (link only if none was supplied), then
stop: no examples, hooks, guessed continuation, or guessed characters, events or series in the
question. An available selected draft needs no clarification. On "I already did that", recheck the
source and name the repeated beat before replacing it; never repeat a failed retrieval or guess another
episode. A new independent story needs the user's choice.

Keep requested output, source identity, platform, language and quantity. A URL identifies material; it
never authorizes inventing contents or a native SelectedIdea.

## Obtain only the missing evidence

Reuse evidence already held. "Latest" needs the current upload listing and dates first (an
account-review artifact can supply them), never a remembered URL or title.

This Skill fetches no video evidence and runs no other Skill. Missing content for a supplied URL with no
recorded terminal failure: suggest `analyze-content-video` for that URL, keep the creative request and
end the turn. Scope the suggestion as a source-facts question (what it says or demonstrates, ordered
actions, named methods or tools, evidence anchors, open gaps), with timed anchors when cut points are
needed; its transcript export or timestamped evidence answers it, not a why-it-went-viral analysis.
Reading this skill enables no video tool. Never invoke another Skill, wait for its job, reuse a job id
or orchestrate a return within this turn. Pending analysis: say so and end, with no duplicate run.

The video Skill is not asked to pick an angle or write the carousel. An existing analysis artifact
supplies source facts and limits within its evidence-validation limits; its diagnosis, teardown or
proposals never redefine the task, and relaying it is not the adaptation. Never claim a failed
retrieval that was not attempted. Bind results via `video_analysis_sources` to
`analysis/video_analysis.json` (`video-analysis.v1`, `artifact_id` = its `analysis_id`), never its
Markdown or your summary.

No transcript does not mean no visual evidence (the video Skill can observe frames). With
`frames.origin` = `model_observation`, report observations as reported, not seen. Paraphrase and
attribute `observations[].on_screen_text`, never as a verbatim quote, whatever an upstream narrative
says; exact quotes need verifiable source text or a directly inspected frame. No speech from silent
frames; respect recorded terminal errors. A failed retrieval or still-insufficient result: name the gap
and ask only for the missing script or a summary with ending and unresolved point, never the same URL
again (a link is an alternative only if none was supplied); keep the deliverable and usable work; end
the turn.

## Return to the requested format

With sufficient evidence, finish the adaptation in the same task; an analysis summary, a write-later
plan or generic originality advice is not the package.

Content transfer keeps the source's central subject, takeaway and evidenced workflow or examples (a
taught method or tool may stay, described in new copy); framing and wording may change, but viewers
still learn the source's content. Never swap a demonstrated workflow for a generic lesson; borrow only
hook or structure for another subject when asked. Originality, attribution, tone or accessibility
requests are constraints or notes, not a new topic. Before delivery, compare pages or clips with the
source subject and requested transformation and fix drift from evidence held, with no extra research,
tool call or planning reply.

- Carousel: each page's copy and visual direction incl. opening and ending; original framing over kept
  source facts; proposed examples marked apart from observed events.
- Written clips: cut ranges, reasons, hooks, captions; every boundary backed by timed transcript or
  visual evidence of the same video; original times kept apart from proposed edit timing; conflicting
  timestamps resolved first (untimed themes are partial when cuts were asked). Timecodes `mm:ss` or
  `hh:mm:ss`, seconds below 60, no implied millisecond precision from unreviewed auto subtitles. Ranges
  match the excerpt (never include the next topic and tell the editor to cut it); an uncertain boundary
  is marked approximate with the source phrase to check.
- Opening variants: keep the evidenced mechanism in new wording for the creator's subject, not a copy.

Never demand private metrics to draft. Credit is not permission and new wording is not footage rights;
invent no change count or percentage that guarantees originality or permission. Never claim a rendered
video, image, approved package or publication. Requested native files still use the selection,
validation and rendering contracts.

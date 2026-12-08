// The media evidence for video analysis is one backend composite call, collect_video_media (KS9): collect_media.py
// emits only a call: line; while jobs are still running, a resume emits the same call again; once all jobs are
// terminal, it persists each item as snapshot/envelope-NN.json and prints the --envelope argument for building the
// evidence plus a single frame read. Nothing touches the network here: the composite result is hand-written in the
// shape the backend would return for these inputs, and goes to disk through the "no download link" fallback.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const scripts = path.join(root, "skills", "analyze-content-video", "scripts");

function python(script, args, { cwd, run } = {}) {
  const result = spawnSync("python3", [path.join(scripts, script), ...args], {
    cwd, encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1", ...(run ? { KABO_STATIC_RUN_DIR: run } : {}) },
  });
  return { code: result.status, out: result.stdout + result.stderr };
}
function shell(command) {
  const result = spawnSync("bash", ["-c", command], { encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
  return { code: result.status, out: result.stdout + result.stderr };
}
const calls = (out) => out.split("\n").filter((line) => line.startsWith("call: ")).map((line) => JSON.parse(line.slice(6)));
const reads = (out) => out.split("\n").filter((line) => line.startsWith("read: ")).map((line) => JSON.parse(line.slice(6)));
const saveOf = (out) => out.split("\n").find((line) => line.startsWith("  result ")).split("has no download url: ")[1].slice(0, -1);
const resumeOf = (out) => { const line = out.split("\n").find((l) => l.startsWith("Then run this one command")); return line.slice(line.indexOf("cd '")).replace(/ --id=<id>$/, ""); };

const URL_ = "https://www.youtube.com/watch?v=fixture0001";
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
// collect_video_media names each call after the operation that answered: a frame job the server routed to hosted
// media comes back as public_video_extract_keyframes_hosted_media (operation extract_keyframes_hosted_media) even
// though the Skill only ever asks for extract_keyframes. Both reply namings must be accepted.
const KEYFRAME_REPLIES = {
  canonical: { tool: "public_video_extract_keyframes", operation: "extract_keyframes" },
  hosted_media: { tool: "public_video_extract_keyframes_hosted_media", operation: "extract_keyframes_hosted_media" },
  hosted_stream: { tool: "public_video_extract_keyframes_hosted_stream", operation: "extract_keyframes_hosted_stream" },
};
function mediaEnvelope(request, jobId, keyframes = KEYFRAME_REPLIES.hosted_media) {
  const base = {
    schema_version: "1.0", connector_id: "public-video-media", provider: "fixture", status: "completed", summary: "ok",
    limitations: [], credential_values_recorded: false, job_id: jobId, evidence_ref: `ev-${jobId}`, raw_sha256: jobId.replace(/-/g, "").padEnd(64, "a"),
    request_id: `req-${jobId}`, retrieved_at: "2026-11-06T00:00:00Z", observation_refs: [],
  };
  if (request.operation === "fetch_transcript")
    return { ...base, operation: "fetch_transcript", data: { cues: [{ text: "Here is the one thing you need.", start_ms: 0, end_ms: null }], origin: "speech_recognition", cue_count: 1,
      artifacts: [{ kind: "transcript", bytes: 10, sha256: "b".repeat(64), object_ref: `creator-media/${jobId}/epoch-1/transcript.json` }] } };
  if (request.operation === "measure_media_signals")
    return { ...base, operation: "measure_media_signals_hosted_stream", data: { shots: [], artifacts: [] } };
  const frames = [0, 0.5, 1].map((t, i) => ({ bytes: 100, sha256: "c".repeat(64), frame_id: `frame-${String(i + 1).padStart(4, "0")}`, t_seconds: t,
    object_ref: `creator-media/${jobId}/epoch-1/frame-${String(i + 1).padStart(4, "0")}.jpg` }));
  return { ...base, operation: keyframes.operation, data: { frames, artifacts: frames.map((f) => ({ kind: "keyframes", bytes: 100, sha256: f.sha256, object_ref: f.object_ref })),
    selection: "duration_scaled_v1", duration_s: 30, frame_count: frames.length } };
}
const TOOLS = { fetch_transcript: "public_video_fetch_transcript", extract_keyframes: "public_video_extract_keyframes",
  measure_media_signals: "public_video_measure_media_signals" };
function composite(args, pendingGroups = new Set(), keyframes = KEYFRAME_REPLIES.hosted_media) {
  const jobs = [], list = [], unfinished = [];
  args.requests.forEach((request, index) => {
    const group = `${request.content_id}/${request.operation}`;
    const jobId = uuid(index + 1);
    const pending = pendingGroups.has(group);
    jobs.push({ group, content_id: request.content_id, operation: request.operation, attempt: 1, job_id: jobId, status: pending ? "running" : "completed" });
    if (pending) { unfinished.push(group); return; }
    const tool = request.operation === "extract_keyframes" ? keyframes.tool : TOOLS[request.operation];
    list.push({ tool, parameters: request.parameters, group, attempts: 1, result: mediaEnvelope(request, jobId, keyframes) });
  });
  return { schema_version: "kabo-composite-fetch.v1", tool: "collect_video_media", status: unfinished.length ? "partial" : "completed", calls: list,
    summary: { requests: jobs.length, pending: unfinished.length, jobs },
    coverage: { deadline_reached: unfinished.length > 0, unfinished, provider_calls: 0, pending: unfinished.length }, limitations: [] };
}
const save = (file, result) => writeFile(file, JSON.stringify({ content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result }));

for (const [replyName, reply] of Object.entries(KEYFRAME_REPLIES))
test(`video analysis media single composite call (keyframes answered as ${replyName}): hand off one call, resume until a terminal state, persist item by item as envelope-NN and print the frame reads`, async (t) => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "kabo-acv-media-"));
  if (!process.env.KEEP) t.after(() => rm(workspace, { recursive: true, force: true }));
  const init = python("static_host.py", ["init", "--workspace", workspace]);
  assert.equal(init.code, 0, init.out);
  const run = init.out.trim();
  if (process.env.KEEP) console.log("RUN=" + run);

  const first = python("collect_media.py", ["--url", URL_, "--operations", "transcript,keyframes,measure"], { cwd: run, run });
  assert.equal(first.code, 0, first.out);
  const handed = calls(first.out);
  assert.equal(handed.length, 1);
  assert.equal(handed[0].tool, "collect_video_media");
  const args = handed[0].arguments;
  assert.equal(args.delivery, "download");
  assert.match(args.run_key, /^acv:[0-9a-f]{32}$/);
  assert.deepEqual(args.requests.map((r) => r.operation), ["fetch_transcript", "extract_keyframes", "measure_media_signals"]);
  const keyframes = args.requests.find((r) => r.operation === "extract_keyframes");
  // The contract's cap, a frame just after each cut (on by default), the default dense window (the first 50s every
  // 0.5s; no method cards chose windows here) and the overview of every second (applied past 50s).
  // And the quick threshold, on every operation a quick first read samples: a video past 600 s comes back partial.
  assert.deepEqual(keyframes.parameters, { url: URL_, sampling: "duration_scaled", max_frames: 120, include_shot_starts: true,
    dense_windows: [{ start_s: 0, end_s: 50, interval_s: 0.5 }], overview: true, listen: true, quick_above_s: 600 });
  assert.deepEqual(args.requests.map((r) => r.parameters.quick_above_s), [600, 600, 600]);

  // Jobs are still running: a resume emits the same call again.
  await save(saveOf(first.out), composite(args, new Set(["video/extract_keyframes"]), reply));
  const second = shell(resumeOf(first.out));
  assert.equal(second.code, 0, second.out);
  assert.match(second.out, /1 media job\(s\) are still running/);
  assert.deepEqual(calls(second.out)[0].arguments, args);

  const final = composite(args, new Set(), reply);
  assert.equal(final.calls[1].tool, reply.tool);
  await save(saveOf(second.out), final);
  const third = shell(resumeOf(second.out));
  assert.equal(third.code, 0, third.out);
  assert.match(third.out, /"status": "collected"/);
  for (const [index, call] of final.calls.entries()) {
    const placed = JSON.parse(await readFile(path.join(run, `snapshot/envelope-${String(index + 1).padStart(2, "0")}.json`), "utf8"));
    assert.equal(placed.job_id, call.result.job_id);
    assert.equal(placed.operation, call.result.operation);
  }
  assert.match(third.out, /--envelope snapshot\/envelope-01\.json --envelope snapshot\/envelope-02\.json --envelope snapshot\/envelope-03\.json/);
  const frameReads = reads(third.out);
  assert.equal(frameReads.length, 1);
  assert.equal(frameReads[0].arguments.job_id, uuid(2));
  assert.equal(frameReads[0].arguments.object_refs.length, 3);
  // Handing the images straight to the model counts as having viewed them: per-frame staging is not required
  // (on Web, 59 frames would be 59 steps, beyond the per-turn step limit).
  assert.match(third.out, /If its result shows you the images, they are viewed: do not save or stage them/);
  assert.match(first.out, / --id=<id>$/m);

  // No frame bytes were staged: the builder still lists all frames from the keyframes envelope, and the
  // measurement-basis lines are generated as usual.
  const request = path.join(run, "analysis/video-analysis-request.json");
  await writeFile(request, JSON.stringify({
    schema_version: "video-analysis-request.v1", request_id: "req-frames",
    source: { acquisition: "public_url", subject_state: "unknown", platform: "youtube", url: URL_, content_id: "fixture0001", declared_format: "video", owner_data: null },
    acquire: { media: "best_effort", transcript: "best_effort", frames: "best_effort", owner_metrics: "skip" },
    budget: { max_connector_calls: 10, max_provider_credits: null, confirmed_by_user: true, per_call: { timeout_seconds: 60, max_response_bytes: 50000000 } },
    failure_policy: { on_missing_capability: "return_partial", fatal_capabilities: [] },
  }));
  const built = shell(`cd '${run}' && python3 '${path.join(scripts, "build_content_evidence.py")}' --request analysis/video-analysis-request.json `
    + "--envelope snapshot/envelope-01.json --envelope snapshot/envelope-02.json --envelope snapshot/envelope-03.json "
    + "--snapshot-root snapshot --output analysis/content_evidence.json --reference-index analysis/content_evidence.references.json");
  assert.equal(built.code, 0, built.out);
  const evidence = JSON.parse(await readFile(path.join(run, "analysis/content_evidence.json"), "utf8"));
  assert.equal(evidence.frames.status, "available");
  assert.equal(evidence.frames.origin, "extracted_frames");
  assert.equal(evidence.frames.items.length, 3);
  const basis = spawnSync("python3", ["-c", "import json,sys; sys.path.insert(0, sys.argv[1]); import creator_measurement_basis as m; "
    + "print(json.dumps(m.measurement_basis(json.load(open(sys.argv[2])), {}, {})))", scripts, path.join(run, "analysis/content_evidence.json")],
    { encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
  assert.equal(basis.status, 0, basis.stderr);
  assert.equal(JSON.parse(basis.stdout).frame_kind, "extracted");
});

test("collect_media.py: unknown operations and frame counts over the limit are rejected outright without handing off a call", () => {
  const bad = python("collect_media.py", ["--url", URL_, "--operations", "frames"], { cwd: os.tmpdir() });
  assert.equal(bad.code, 1);
  assert.match(bad.out, /--operations takes/);
  assert.equal(calls(bad.out).length, 0);
});

test("collect_media.py: when resuming with neither a result id nor a staged record, the error says to stage first and then resume", async (t) => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "kabo-acv-media-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const run = python("static_host.py", ["init", "--workspace", workspace]).out.trim();
  const first = python("collect_media.py", ["--url", URL_, "--operations", "transcript,keyframes,measure"], { cwd: run, run });
  assert.equal(first.code, 0, first.out);
  const resumed = shell(resumeOf(first.out));
  assert.equal(resumed.code, 1, resumed.out);
  assert.match(resumed.out, /no result for this hand-over/);
  assert.match(resumed.out, /static_host\.py stage --tool collect_video_media/);
});

// The rule the Web host uses to read a handoff (parsePluginHandover in kabo-agent-service
// src/tools/plugin-handover.ts), copied here verbatim: if it can parse the handoff, the host makes the call
// itself, writes the unchanged result into the slot file, and continues with the resume command, so the model
// does not need to touch staging.
function hostHandover(stdout) {
  const lines = stdout.split("\n");
  const start = lines.findIndex((line) => line.startsWith("Hand-over: "));
  if (start < 0) return null;
  const words = (text) => {
    const out = []; let i = 0;
    while (i < text.length) {
      if (text[i] === " ") { i += 1; continue; }
      if (text[i] === "'") { const end = text.indexOf("'", i + 1); if (end < 0) return null; out.push(text.slice(i + 1, end)); i = end + 1; if (i < text.length && text[i] !== " ") return null; continue; }
      let end = text.indexOf(" ", i); if (end < 0) end = text.length;
      const word = text.slice(i, end); if (/["`\\]/.test(word)) return null; out.push(word); i = end;
    }
    return out;
  };
  const calls = [], files = []; let resume = null;
  for (const line of lines.slice(start + 1)) {
    const call = /^call: (\{.*\})\s*$/.exec(line);
    if (call) { calls.push(JSON.parse(call[1])); continue; }
    const slot = /^\s+result (\d+)\s+\(fallback file[^:]*: (\/\S+)\)\s*$/.exec(line);
    if (slot) { if (files.length !== calls.length - 1) return null; files.push(slot[2]); continue; }
    const tail = /^Then run this one command right away[^:]*\(ids expire[^)]*\): (.+)$/.exec(line);
    if (tail) {
      const w = words(tail[1].trim());
      if (!w || w[0] !== "cd" || w[2] !== "&&" || w[3] !== "python3") return null;
      const args = []; const rest = w.slice(5);
      for (let k = 0; k < rest.length; k += 1) { if (rest[k] === "--id") { k += 1; continue; } if (rest[k].startsWith("--id=")) continue; args.push(rest[k]); }
      resume = { cwd: w[1], script: w[4], args }; break;
    }
  }
  return resume && calls.length && files.length === calls.length ? { calls, files, resume } : null;
}

test("the collect_media.py handoff is written in a form the Web host understands: the host writes the result verbatim and, resuming without an id, the media is obtained", async (t) => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "kabo-acv-media-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const run = python("static_host.py", ["init", "--workspace", workspace]).out.trim();
  const first = python("collect_media.py", ["--url", URL_, "--operations", "transcript,keyframes,measure"], { cwd: run, run });
  assert.equal(first.code, 0, first.out);
  const handover = hostHandover(first.out);
  assert.ok(handover, first.out);
  assert.equal(handover.calls.length, 1);
  assert.equal(handover.resume.cwd, run);
  assert.equal(path.basename(handover.resume.script), "collect_media.py");
  assert.ok(!handover.resume.args.includes("<id>"));
  // What the host writes is the research tool's unchanged output (no MCP wrapper). The resume command carries no
  // environment variable; if the shell still holds another run's KABO_STATIC_RUN_DIR, the result must still land in
  // the run that was cd'd into.
  const stray = python("static_host.py", ["init", "--workspace", workspace]).out.trim();
  assert.notEqual(stray, run);
  const env = { ...process.env, PYTHONDONTWRITEBYTECODE: "1", KABO_STATIC_RUN_DIR: stray };
  const resume = (current) => spawnSync("python3", [current.resume.script, ...current.resume.args], { cwd: current.resume.cwd, encoding: "utf8", env });
  const args = handover.calls[0].arguments;
  // Jobs are still running in the first round: the handoff emitted again must also be recognized by the host
  // (the instruction is on its own line, with the slot number changed to 02).
  await writeFile(handover.files[0], JSON.stringify(composite(args, new Set(["video/extract_keyframes"]))));
  const second = resume(handover);
  assert.equal(second.status, 0, second.stdout + second.stderr);
  assert.match(second.stdout, /1 media job\(s\) are still running/);
  const again = hostHandover(second.stdout);
  assert.ok(again, second.stdout);
  assert.deepEqual(again.calls[0].arguments, args);
  assert.match(path.basename(again.files[0]), /^02-/);
  await writeFile(again.files[0], JSON.stringify(composite(args)));
  const resumed = resume(again);
  assert.equal(resumed.status, 0, resumed.stdout + resumed.stderr);
  assert.match(resumed.stdout, /"status": "collected"/);
  assert.equal(reads(resumed.stdout).length, 1);
  await readFile(path.join(run, "snapshot/envelope-01.json"), "utf8");
  await assert.rejects(readFile(path.join(stray, "snapshot/envelope-01.json"), "utf8"));
});

// Transcript-only export (Yutian 11-10, production 1.0.29): only the transcript is fetched, not the metadata, and
// the request the model writes carries no content_id. Previously build_content_evidence.py exited with
// "content_ref needs a content_id", so even a successfully fetched transcript could not be exported.
test("transcript-only export: when the request has no content_id, take it from the original link; evidence is still generated and TXT/SRT exported", async (t) => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "kabo-acv-transcript-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const run = python("static_host.py", ["init", "--workspace", workspace]).out.trim();
  const REEL = "https://www.instagram.com/reel/DeZrE2phzDx/?igsh=share";
  const first = python("collect_media.py", ["--url", REEL, "--operations", "transcript"], { cwd: run, run });
  assert.equal(first.code, 0, first.out);
  const args = calls(first.out)[0].arguments;
  await save(saveOf(first.out), composite(args));
  const collected = shell(resumeOf(first.out));
  assert.equal(collected.code, 0, collected.out);
  assert.match(collected.out, /"status": "collected"/);
  await writeFile(path.join(run, "analysis/video-analysis-request.json"), JSON.stringify({
    schema_version: "video-analysis-request.v1", request_id: "req-transcript",
    source: { acquisition: "public_url", subject_state: "unknown", platform: "instagram", url: REEL, content_id: null, declared_format: "video", owner_data: null },
    acquire: { media: "skip", transcript: "required", frames: "skip", owner_metrics: "skip" },
    budget: { max_connector_calls: 4, max_provider_credits: null, confirmed_by_user: true, per_call: { timeout_seconds: 60, max_response_bytes: 50000000 } },
    failure_policy: { on_missing_capability: "return_partial", fatal_capabilities: [] },
  }));
  const built = shell(`cd '${run}' && python3 '${path.join(scripts, "build_content_evidence.py")}' --request analysis/video-analysis-request.json `
    + "--envelope snapshot/envelope-01.json --snapshot-root snapshot --output analysis/content_evidence.json --reference-index analysis/content_evidence.references.json");
  assert.equal(built.code, 0, built.out);
  const evidence = JSON.parse(await readFile(path.join(run, "analysis/content_evidence.json"), "utf8"));
  assert.equal(evidence.content_ref.content_id, "DeZrE2phzDx");
  assert.equal(evidence.transcript.status, "available");
  const exported = shell(`cd '${run}' && python3 '${path.join(scripts, "export_transcript.py")}' analysis/content_evidence.json report/`);
  assert.equal(exported.code, 0, exported.out);
  assert.match(await readFile(path.join(run, "report/transcript.txt"), "utf8"), /Here is the one thing you need/);
});

// Media waits use wall time, not a fixed number of rounds, up to the one observation deadline (330 seconds, the same
// as observe_video.py): Kabo Web ends a turn at 500 seconds. A job still running then is unfinished, not failed: in
// a dev-box Codex run the model once reported a still-running transcript as a backend service_unavailable.
test("collect_media.py: while jobs run it keeps waiting by wall time (past the old 6 rounds), stops at the deadline, and records unfinished jobs as deferred-incomplete, not failed", async (t) => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "kabo-acv-media-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const run = python("static_host.py", ["init", "--workspace", workspace]).out.trim();
  let out = python("collect_media.py", ["--url", URL_, "--operations", "transcript,keyframes,measure"], { cwd: run, run }).out;
  const args = calls(out)[0].arguments;
  const transcriptPending = new Set(["video/fetch_transcript"]);
  // A transcript is still running after ten rounds: within the wall-time cap, every round hands over the same call again.
  for (let round = 1; round <= 10; round += 1) {
    await save(saveOf(out), composite(args, transcriptPending));
    const resumed = shell(resumeOf(out));
    assert.equal(resumed.code, 0, resumed.out);
    assert.match(resumed.out, /1 media job\(s\) are still running \(\d+ of up to 330 s waited\); keep waiting\./, `round ${round}`);
    assert.deepEqual(calls(resumed.out)[0].arguments, args);
    assert.doesNotMatch(resumed.out, /"status": "collected"/);
    out = resumed.out;
  }
  // The deadline passed (the first hand-over was 16 minutes ago) and it is still running: stop, record the
  // transcript as not arrived in time, and say plainly that the backend did not fail.
  const stateFile = path.join(run, "collect-media.json");
  const saved = JSON.parse(await readFile(stateFile, "utf8"));
  saved.started_at = new Date(Date.now() - 16 * 60 * 1000).toISOString();
  await writeFile(stateFile, JSON.stringify(saved));
  await save(saveOf(out), composite(args, transcriptPending));
  const last = shell(resumeOf(out));
  assert.equal(last.code, 0, last.out);
  assert.match(last.out, /"status": "collected"/);
  assert.equal(calls(last.out).length, 0);
  assert.match(last.out, /"pending": \["fetch_transcript=00000000-0000-4000-8000-000000000001"\]/);
  assert.match(last.out, /1 media job\(s\) were still running when waiting stopped after about 9\d\d s \(fetch_transcript\)\. They did not arrive in time and are unfinished, not failed/);
  assert.match(last.out, /never describe it as a backend failure, service_unavailable or a network problem/);
  const flags = last.out.split("\n").find((line) => line.startsWith("Pass these to build_content_evidence.py")).split(": ")[1];
  assert.match(flags, /--deferred-incomplete fetch_transcript=00000000-0000-4000-8000-000000000001/);

  await writeFile(path.join(run, "analysis/video-analysis-request.json"), JSON.stringify({
    schema_version: "video-analysis-request.v1", request_id: "req-long",
    source: { acquisition: "public_url", subject_state: "unknown", platform: "youtube", url: URL_, content_id: "fixture0001", declared_format: "video", owner_data: null },
    acquire: { media: "best_effort", transcript: "best_effort", frames: "best_effort", owner_metrics: "skip" },
    budget: { max_connector_calls: 10, max_provider_credits: null, confirmed_by_user: true, per_call: { timeout_seconds: 60, max_response_bytes: 50000000 } },
    failure_policy: { on_missing_capability: "return_partial", fatal_capabilities: [] },
  }));
  const built = shell(`cd '${run}' && python3 '${path.join(scripts, "build_content_evidence.py")}' --request analysis/video-analysis-request.json `
    + `${flags} --snapshot-root snapshot --output analysis/content_evidence.json`);
  assert.equal(built.code, 0, built.out);
  const evidence = JSON.parse(await readFile(path.join(run, "analysis/content_evidence.json"), "utf8"));
  assert.equal(evidence.transcript.status, "not_attempted");
  assert.match(evidence.transcript.status_basis, /was still running when waiting stopped: unfinished, not failed/);
  assert.deepEqual(evidence.acquisition.filter((entry) => entry.operation === "fetch_transcript").map((entry) => entry.status), ["deferred_incomplete"]);
  assert.equal(evidence.frames.status, "available");
});

// The deadline bounds when the last call ends: each call waits inside the tool (up to 45 s), so a hand-over starts
// only while what is left covers its waits plus a 15 s margin. On pre, a 45 s poll started just before 330 s held the
// fetch step for 385 s and the turn died at 500 s. The clock is injected by moving the recorded first hand-over back.
test("collect_media.py: near the deadline a hand-over makes fewer calls, then a shorter wait_s, then none, and the outcome text is the deadline's", async (t) => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "kabo-acv-media-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const run = python("static_host.py", ["init", "--workspace", workspace]).out.trim();
  let out = python("collect_media.py", ["--url", URL_, "--operations", "transcript,keyframes"], { cwd: run, run }).out;
  const args = calls(out)[0].arguments;
  assert.equal(args.wait_s, undefined, "a full wait is the tool's own");
  assert.match(out, /or you have made it 6 times/);
  const stateFile = path.join(run, "collect-media.json");
  const startedAgo = async (seconds) => {
    const saved = JSON.parse(await readFile(stateFile, "utf8"));
    saved.started_at = new Date(Date.now() - seconds * 1000).toISOString();
    await writeFile(stateFile, JSON.stringify(saved));
  };
  const pending = new Set(["video/fetch_transcript"]);
  const round = async (ago) => {
    await save(saveOf(out), composite(args, pending));
    await startedAgo(ago);
    const resumed = shell(resumeOf(out));
    assert.equal(resumed.code, 0, resumed.out);
    out = resumed.out;
    return resumed.out;
  };
  // 260 s in: 70 s left covers one full 45 s call plus the margin, not two.
  let resumed = await round(260);
  assert.match(resumed, /or you have made it 1 times/);
  assert.deepEqual(calls(resumed)[0].arguments, args);
  // 290 s in: 40 s left covers only a 25 s wait (24 once the resume's own start-up has ticked), so the call says so.
  resumed = await round(290);
  assert.match(resumed, /or you have made it 1 times/);
  const { wait_s: wait, ...rest } = calls(resumed)[0].arguments;
  assert.deepEqual(rest, args);
  assert.ok(wait === 25 || wait === 24, `wait_s ${wait}`);
  // 310 s in, still inside the 330 s deadline: 20 s left cannot cover even a 10 s wait, so no call starts and the
  // job is recorded exactly as at the deadline.
  resumed = await round(310);
  assert.equal(calls(resumed).length, 0);
  assert.match(resumed, /"status": "collected"/);
  assert.match(resumed, /1 media job\(s\) were still running when waiting stopped after about 31\d s \(fetch_transcript\)\. They did not arrive in time and are unfinished, not failed/);
  assert.match(resumed, /--deferred-incomplete fetch_transcript=/);
});

test("collect_media.py: a hard round cap besides wall time stops endless hand-overs when the host returns at once every time", async (t) => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "kabo-acv-media-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const run = python("static_host.py", ["init", "--workspace", workspace]).out.trim();
  const out = python("collect_media.py", ["--url", URL_, "--operations", "transcript"], { cwd: run, run }).out;
  const args = calls(out)[0].arguments;
  const stateFile = path.join(run, "collect-media.json");
  const saved = JSON.parse(await readFile(stateFile, "utf8"));
  saved.rounds = 39;
  await writeFile(stateFile, JSON.stringify(saved));
  await save(saveOf(out), composite(args, new Set(["video/fetch_transcript"])));
  const last = shell(resumeOf(out));
  assert.equal(last.code, 0, last.out);
  assert.match(last.out, /"status": "collected"/);
  assert.match(last.out, /unfinished, not failed/);
});

// The second step of a long video, on its own CLI: `--depth deep` sends no quick threshold and keys the jobs by the
// link and the UTC date, so a deep run begun again in another run directory the same day replays the same jobs.
test("collect_media.py --depth deep: no quick threshold, and one run key per link and day across run directories", async (t) => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "kabo-acv-media-"));
  if (!process.env.KEEP) t.after(() => rm(workspace, { recursive: true, force: true }));
  const keys = [];
  for (const attempt of [1, 2]) {
    const run = python("static_host.py", ["init", "--workspace", workspace]).out.trim();
    const first = python("collect_media.py", ["--url", URL_, "--operations", "transcript,keyframes,measure", "--depth", "deep"], { cwd: run, run });
    assert.equal(first.code, 0, first.out);
    const args = calls(first.out)[0].arguments;
    assert.deepEqual(args.requests.map((r) => "quick_above_s" in r.parameters), [false, false, false], `attempt ${attempt}`);
    keys.push(args.run_key);
  }
  const day = new Date().toISOString().slice(0, 10);
  const expected = "acv-deep:" + (await import("node:crypto")).createHash("sha256").update(`${URL_}|${day}`).digest("hex").slice(0, 32);
  assert.deepEqual(keys, [expected, expected]);
});


// Inbound vs outbound keyframe names. The Skill only ever calls public_video_extract_keyframes; the server may answer
// a frame job under a hosted operation, and a composite names that call public_video_extract_keyframes_hosted_media or
// _hosted_stream. A single result, a job poll and a re-sign answered under any of the three names are all staged;
// job-call refuses to issue a hosted name, and a "call it again" hint names the tool that is actually called.
test("keyframes: results answered as extract_keyframes or a hosted variant stage as a single result, a job poll and a re-sign; only the canonical tool is called", async (t) => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "kabo-keyframe-names-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const env = { ...process.env, PYTHONDONTWRITEBYTECODE: "1" };
  const host = path.join(scripts, "static_host.py");
  const run = spawnSync("python3", [host, "init", "--workspace", workspace], { encoding: "utf8", env }).stdout.trim();
  const stage = async (tool, value, n) => {
    const file = path.join(workspace, `input-${tool}-${n}.json`);
    await writeFile(file, JSON.stringify(value));
    return spawnSync("python3", [host, "stage", "--tool", tool, "--input", file], { cwd: run, encoding: "utf8", env: { ...env, KABO_STATIC_RUN_DIR: run } });
  };
  const replies = [["public_video_extract_keyframes", "extract_keyframes"],
    ["public_video_extract_keyframes_hosted_media", "extract_keyframes_hosted_media"],
    ["public_video_extract_keyframes_hosted_stream", "extract_keyframes_hosted_stream"]];
  let n = 0;
  for (const [tool, operation] of replies) {
    const envelope = (tag) => ({ schema_version: "1.0", connector_id: "public-video-media", operation, provider: "fixture", status: "completed",
      summary: "ok", limitations: [], credential_values_recorded: false, job_id: `job-${operation}`, evidence_ref: `ev-${operation}-${tag}`,
      raw_sha256: `${operation}-${tag}`.padEnd(64, "0").slice(0, 64), data: { frames: [], artifacts: [], frame_count: 0 } });
    const single = await stage(tool, { structuredContent: { result: envelope("single") } }, n++);
    assert.equal(single.status, 0, `${tool} single: ${single.stderr}`);
    const polled = await stage("get_research_data_job", { structuredContent: { job_id: `job-${operation}`, status: "completed", envelope: envelope("job") } }, n++);
    assert.equal(polled.status, 0, `${operation} poll: ${polled.stderr}`);
    const resigned = await stage("get_research_data_download", { structuredContent: { download: { status: "unavailable", reason: "too_large" }, result: envelope("resign") } }, n++);
    assert.equal(resigned.status, 0, `${operation} re-sign: ${resigned.stderr}`);
  }
  const probe = String.raw`
import json, sys
sys.path.insert(0, sys.argv[1])
import static_host as h
env = {"connector_id": "public-video-media", "operation": "extract_keyframes_hosted_stream", "evidence_ref": "ev-1", "status": "completed"}
print(json.dumps([h.renew_hint("public_video_extract_keyframes_hosted_media", env), h.renew_hint("get_research_data_download", env)]))
`;
  const hints = JSON.parse(spawnSync("python3", ["-c", probe, scripts], { encoding: "utf8", env }).stdout);
  for (const hint of hints) {
    assert.match(hint, /call public_video_extract_keyframes again/i);
    assert.doesNotMatch(hint, /hosted/);
  }
  const call = (tool) => spawnSync("python3", [host, "job-call", "--tool", tool, "--parameters", JSON.stringify({ url: "https://www.youtube.com/watch?v=abc" })],
    { cwd: run, encoding: "utf8", env: { ...env, KABO_STATIC_RUN_DIR: run } });
  assert.equal(call("public_video_extract_keyframes").status, 0);
  for (const [tool] of replies.slice(1)) {
    const refused = call(tool);
    assert.notEqual(refused.status, 0, tool);
    assert.match(refused.stderr, /Not a deferred media tool of this Skill/);
  }
});

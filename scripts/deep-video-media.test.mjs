// Deep review's video viewing is one backend combined call to collect_video_media (KS9): watch_media.py
// first runs the catalog digest, clip selection, and media plan,
// and hands off only a call: line; while jobs are still running, the resume hands off the same call again;
// once all are in a terminal state, it writes snapshot/media-*.json byte for byte per group,
// binds job ids, generates outcomes / evidence / author seeds, and prints the opening-frame reading of each
// video watched. This test does not touch the network:
// the combined result is hand-written in the shape the backend would give for this input, and goes to disk
// through the stage fallback.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cp, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const SKILL = "review-creator-account-deep";
const scripts = path.join(root, "skills", SKILL, "scripts");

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
// These cases take the "no download link" fallback: the result is saved to the file named by the handoff,
// and the resume drops --id. The by-id path is covered by the two cases at the end of the file.
const saveOf = (out) => out.split("\n").find((line) => line.startsWith("  result ")).split("has no download url: ")[1].slice(0, -1);
const resumeOf = (out) => { const line = out.split("\n").find((l) => l.startsWith("Then run this one command")); return line.slice(line.indexOf("cd '")).replace(/ --id=<id>$/, ""); };
const withoutId = (command) => command.replace(/ --id=<id>$/, "");

const ids = ["DfixtureA01", "DfixtureB02", "DfixtureC03"];
const analysis = {
  schema_version: "account-analysis.v1", analysis_id: "deep-media-fixture", platform: "instagram", snapshot_id: "snap-1",
  source_mode: "public", rule_version: "fixture",
  scope: { account: "neutral.creator", followers: 12000, window: { start: "2026-08-01T00:00:00Z", end: "2026-10-30T00:00:00Z" } },
  rankings: ids.map((content_id, index) => ({
    content_id, format: "reel", title: `Fixture reel ${index + 1}`, url: `https://www.instagram.com/reel/${content_id}/`,
    published_at: `2026-10-0${index + 1}T10:00:00+00:00`, rank_by_views: index + 1,
    metrics: { views: 90000 - index * 30000, likes: 900 - index * 200, comments: 30 - index * 5 }, view_multiple_vs_format_median: 2 - index * 0.5,
  })),
  baselines: {}, coverage: {}, funnel_signals: {}, outliers: [], pillar_performance: [], claim_boundary: [],
};

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
// The operation a frame job is answered under: the server routes hosted media by URL, and collect_video_media names
// each call after the answering operation (public_video_<operation>), so both namings must be staged.
const KEYFRAME_OPERATIONS = ["extract_keyframes", "extract_keyframes_hosted_media", "extract_keyframes_hosted_stream"];
function mediaEnvelope(request, jobId, keyframeOperation = "extract_keyframes_hosted_media") {
  const base = {
    schema_version: "1.0", connector_id: "public-video-media", provider: "fixture", status: "completed", summary: "ok",
    limitations: [], credential_values_recorded: false, job_id: jobId, evidence_ref: `ev-${jobId}`, raw_sha256: "a".repeat(64),
    request_id: `req-${jobId}`, retrieved_at: "2026-11-03T00:00:00Z", observation_refs: [],
  };
  const url = request.parameters.url;
  if (request.operation === "collect_public_metadata")
    return { ...base, operation: "collect_public_metadata", data: { video: { id: request.content_id, title: `Fixture reel`, webpage_url: url, duration: 30 }, artifacts: [] } };
  if (request.operation === "fetch_transcript")
    return { ...base, operation: "fetch_transcript", data: { cues: [{ text: "Here is the one thing you need.", start_ms: 0, end_ms: null }, { text: "Watch this.", start_ms: 4000, end_ms: null }], origin: "speech_recognition", cue_count: 2,
      artifacts: [{ kind: "transcript", bytes: 10, sha256: "b".repeat(64), object_ref: `creator-media/${jobId}/epoch-1/transcript.json` }] } };
  const frames = [0, 0.5, 1, 1.5, 2, 2.5, 3, 10].map((t, i) => ({ bytes: 100, sha256: "c".repeat(64), frame_id: `frame-${String(i + 1).padStart(4, "0")}`, t_seconds: t,
    object_ref: `creator-media/${jobId}/epoch-1/frame-${String(i + 1).padStart(4, "0")}.jpg` }));
  return { ...base, operation: keyframeOperation, data: { frames, artifacts: frames.map((f) => ({ kind: "keyframes", bytes: 100, sha256: f.sha256, object_ref: f.object_ref })),
    selection: "duration_scaled_v1", duration_s: 30, frame_count: frames.length } };
}
function composite(args, pendingGroups = new Set(), keyframeOperation = undefined) {
  const jobs = [], list = [], unfinished = [];
  args.requests.forEach((request, index) => {
    const group = `${request.content_id}/${request.operation}`;
    const jobId = uuid(index + 1);
    const pending = pendingGroups.has(group);
    jobs.push({ group, content_id: request.content_id, operation: request.operation, attempt: 1, job_id: jobId, status: pending ? "running" : "completed" });
    if (pending) { unfinished.push(group); return; }
    const result = mediaEnvelope(request, jobId, keyframeOperation);
    list.push({ tool: `public_video_${result.operation}`,
      parameters: request.parameters, group, attempts: 1, result });
  });
  return { schema_version: "kabo-composite-fetch.v1", tool: "collect_video_media", status: unfinished.length ? "partial" : "completed", calls: list,
    summary: { requests: jobs.length, pending: unfinished.length, jobs },
    coverage: { deadline_reached: unfinished.length > 0, unfinished, provider_calls: 0, pending: unfinished.length }, limitations: [] };
}
const save = (file, result) => writeFile(file, JSON.stringify({ content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result }));

for (const keyframeOperation of KEYFRAME_OPERATIONS)
test(`video watch single composite call (keyframes answered as ${keyframeOperation}): hand off one call, resume until a terminal state, write the snapshot by group and print the opening-frame reads and the author pack`, async (t) => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "kabo-deep-media-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const init = python("static_host.py", ["init", "--workspace", workspace]);
  assert.equal(init.code, 0, init.out);
  const run = init.out.trim();
  await writeFile(path.join(run, "account_analysis.json"), JSON.stringify(analysis));

  const first = python("watch_media.py", ["account_analysis.json"], { cwd: run, run });
  assert.equal(first.code, 0, first.out);
  const handed = calls(first.out);
  assert.equal(handed.length, 1);
  assert.equal(handed[0].tool, "collect_video_media");
  const args = handed[0].arguments;
  assert.equal(args.delivery, "download");
  assert.match(args.run_key, /^deep:[0-9a-f]{32}$/);
  assert.equal(args.requests.length, 9);
  assert.deepEqual([...new Set(args.requests.map((r) => r.operation))], ["collect_public_metadata", "fetch_transcript", "extract_keyframes"]);

  // The first result still has jobs running: the resume hands off the same call again (same run_key, same set
  // of requests).
  await save(saveOf(first.out), composite(args, new Set([`${ids[0]}/extract_keyframes`]), keyframeOperation));
  const second = shell(resumeOf(first.out));
  assert.equal(second.code, 0, second.out);
  assert.match(second.out, /1 media job\(s\) are still running/);
  assert.deepEqual(calls(second.out)[0].arguments, args);
  assert.notEqual(saveOf(second.out), saveOf(first.out));

  const final = composite(args, new Set(), keyframeOperation);
  assert.ok(final.calls.some((call) => call.tool === `public_video_${keyframeOperation}`));
  await save(saveOf(second.out), final);
  const third = shell(resumeOf(second.out));
  assert.equal(third.code, 0, third.out);
  assert.match(third.out, /"status": "watched", "pending_jobs": 0/);
  for (const call of final.calls) {
    const [contentId, operation] = call.group.split("/");
    const placed = JSON.parse(await readFile(path.join(run, `snapshot/media-${contentId}-${operation}.attempt-1.json`), "utf8"));
    assert.deepEqual(placed, call.result);
  }
  const outcomes = JSON.parse(await readFile(path.join(run, "watch_outcomes.json"), "utf8"));
  assert.ok(JSON.stringify(outcomes).includes(ids[0]));
  const frameReads = reads(third.out);
  assert.equal(frameReads.length, 3);
  for (const read of frameReads) {
    assert.equal(read.tool, "read_research_data_artifacts");
    assert.equal(read.arguments.object_refs.length, 5, "7 frames within the first 3 seconds; take 5, first and last always included");
    assert.match(read.arguments.object_refs[0], /frame-0001\.jpg$/);
    assert.match(read.arguments.object_refs.at(-1), /frame-0007\.jpg$/);
  }
  assert.match(third.out, /Authoring packet/);
  await readFile(path.join(run, "account_deep_authoring.json"), "utf8");
  // Web hosts mount the same run under a different absolute directory on every command: the author pack's
  // source binding still recognizes this run.
  const moved = path.join(workspace, "elsewhere", ".kabo-runs", path.basename(run));
  await cp(run, moved, { recursive: true });
  const reread = python("read_deep_synthesis_packet.py", ["deep_synthesis_input.json", "--authoring"], { cwd: moved, run: moved });
  assert.equal(reread.code, 0, reread.out);
});

// With no standard review: the single command fetch_catalog.py --workspace reserves the run and hands off a
// collect_account_history;
// the resume places the results into catalog/ byte for byte in call order, assembles the analysis, and goes
// straight on to the video-viewing handoff.
const NOW_S = Math.floor(Date.now() / 1000);
const igEnvelope = (operation, data) => ({
  schema_version: "1.0", connector_id: "instagram-discovery", operation, provider: "fixture", status: "completed", summary: "ok",
  limitations: [], credential_values_recorded: false, request_id: `req-${operation}`, evidence_ref: `ev-${operation}`,
  raw_sha256: "a".repeat(64), retrieved_at: new Date().toISOString(), data,
});
const igRow = (code, index, reel) => ({
  code, pk: `${code}-pk`, taken_at: NOW_S - (index + 1) * 3 * 86400, like_count: 1000 + 37 * index, comment_count: 20 + index,
  ...(reel ? { play_count: 20000 + 900 * index, media_type: 2, product_type: "clips" } : { media_type: 1 }),
  user: { username: "neutral.creator", pk: "u1" }, caption: { text: `Fixture caption ${code}` },
});
const igPage = (prefix, count, reel) => ({ rows: Array.from({ length: count }, (_, i) => igRow(`${prefix}${i}`, i, reel)), count, more_available: false });

test("directory single composite call: --workspace claims a run and hands off one call; resume places byte for byte, assembles the analysis, and chains into the video-watch handoff", async (t) => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "kabo-deep-catalog-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const first = python("fetch_catalog.py", ["--workspace", workspace, "--platform", "instagram", "--account", "@neutral.creator"], { cwd: os.tmpdir() });
  assert.equal(first.code, 0, first.out);
  const handed = JSON.parse(first.out);
  assert.equal(handed.status, "needs_calls");
  assert.ok(handed.run_directory.startsWith(await realpath(workspace)));
  assert.deepEqual(handed.call, { tool: "collect_account_history", arguments: {
    platform: "instagram", accounts: [{ handle: "neutral.creator" }], profile: true,
    history: { max_items: 100, max_pages: 2, instagram_formats: { posts: true, reels: true } }, on_identity_miss: "gap", delivery: "download" } });
  const list = [
    ["instagram_resolve_profile", igEnvelope("resolve_profile", { profile: { id: "u1", pk: "u1", username: "neutral.creator", follower_count: 12000, media_count: 9 } })],
    ["instagram_list_posts", igEnvelope("list_posts", igPage("FP", 3, false))],
    ["instagram_list_reels", igEnvelope("list_reels", igPage("RL", 6, true))],
  ];
  const result = { schema_version: "kabo-composite-fetch.v1", tool: "collect_account_history", status: "completed",
    calls: list.map(([tool, envelope]) => ({ tool, parameters: { handle: "neutral.creator" }, group: "acct-0", attempts: 1, result: envelope })),
    summary: { accounts: [] }, coverage: { deadline_reached: false, unfinished: [], provider_calls: 3 }, limitations: [] };
  await save(handed.save_as, result);
  const second = shell(withoutId(handed.rerun));
  assert.equal(second.code, 0, second.out);
  assert.match(second.out, /"status": "ok"/);
  for (const [index, [, envelope]] of list.entries()) {
    const placed = JSON.parse(await readFile(path.join(handed.run_directory, `catalog/0${index + 1}-${envelope.operation}.json`), "utf8"));
    assert.deepEqual(placed, envelope);
  }
  const media = calls(second.out);
  assert.equal(media.length, 1);
  assert.equal(media[0].tool, "collect_video_media");
});

test("directory composite call: say so honestly when the profile page does not exist; stop when the call fails twice", async (t) => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "kabo-deep-catalog-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const first = JSON.parse(python("fetch_catalog.py", ["--workspace", workspace, "--platform", "instagram", "--account", "ghost"], { cwd: os.tmpdir() }).out);
  const missing = { ...igEnvelope("resolve_profile", undefined), status: "failed", error_code: "not_found" };
  await save(first.save_as, { schema_version: "kabo-composite-fetch.v1", tool: "collect_account_history", status: "failed",
    calls: [{ tool: "instagram_resolve_profile", parameters: { handle: "ghost" }, group: "acct-0", attempts: 1, result: missing }],
    summary: { accounts: [] }, coverage: { deadline_reached: false, unfinished: [], provider_calls: 1 }, limitations: [] });
  const second = shell(withoutId(first.rerun));
  assert.match(second.out, /"reason": "account_not_found"/);

  const other = JSON.parse(python("fetch_catalog.py", ["--workspace", workspace, "--platform", "instagram", "--account", "x"], { cwd: os.tmpdir() }).out);
  const failed = shell(other.if_the_call_failed);
  assert.match(failed.out, /"reason": "service_failed"/);
});

// Fetch by result id (kabo ADR-0084 "2026-11-04"): the model only fills the id into the resume command, and
// the script fetches the same bytes from Kabo, validates them
// against the sha256 and length in the response headers, and writes them to disk, without saving any file.
// The HTTPS send/receive of urllib is replaced in-process; no network access.
const RESULT_ID = "Neutral_Result-Id01234";
const DASH_ID = "-eutral_Result-Id01234";
const BY_ID = `https://kabo.sh/v1/research-downloads/${RESULT_ID}`;
const BY_ID_HARNESS = String.raw`
import base64, contextlib, hashlib, http.client, io, json, os, sys, urllib.request, urllib.response
scripts, spec_file = sys.argv[1], sys.argv[2]
spec = json.load(open(spec_file))
sys.path.insert(0, scripts)
requests = []
class FakeHTTPS(urllib.request.HTTPSHandler):
    def https_open(self, req):
        requests.append(req.full_url)
        body = base64.b64decode(spec["download"])
        head = ("Content-Type: application/json\r\nContent-Length: %d\r\nX-Content-SHA256: %s\r\n\r\n"
                % (len(body), hashlib.sha256(body).hexdigest())).encode()
        response = urllib.response.addinfourl(io.BytesIO(body), http.client.parse_headers(io.BytesIO(head)), req.full_url, 200)
        response.msg = "fake"
        return response
import static_host
static_host.build_opener = lambda: urllib.request.build_opener(static_host.NoRedirect(), FakeHTTPS())
os.environ["KABO_STATIC_RUN_DIR"] = spec["run"]
os.chdir(spec["run"])
module = __import__(spec["script"])
out = io.StringIO()
with contextlib.redirect_stdout(out):
    code = module.main(spec["argv"])
print(json.dumps({"code": code, "out": out.getvalue(), "requests": requests,
                  "host_results": sorted(os.listdir("host-results")) if os.path.isdir("host-results") else []}))
`;
async function byId(run, script, argv, download) {
  const spec = path.join(run, "..", `by-id-${script}.json`);
  await writeFile(spec, JSON.stringify({ run, script, argv, download: Buffer.from(JSON.stringify(download)).toString("base64") }));
  const result = spawnSync("python3", ["-c", BY_ID_HARNESS, scripts, spec], { encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  return JSON.parse(result.stdout.trim().split("\n").at(-1));
}

test("video watch resumes by result id: the handoff needs only the id, the resume fetches by itself without storing a file, and runs to a terminal state", async (t) => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "kabo-deep-media-id-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const run = python("static_host.py", ["init", "--workspace", workspace]).out.trim();
  await writeFile(path.join(run, "account_analysis.json"), JSON.stringify(analysis));
  const first = python("watch_media.py", ["account_analysis.json"], { cwd: run, run });
  assert.equal(first.code, 0, first.out);
  assert.match(first.out, /Do not save the result/);
  assert.match(first.out, / --id=<id>$/m);
  const args = calls(first.out)[0].arguments;
  // An id starting with "-" must also be resumable: the handoff prints `--id=<id>`, so fill it in as is
  // (written separately it would be taken as another option).
  const resumed = await byId(run, "watch_media", ["account_analysis.json", "--placed", `--id=${DASH_ID}.json`], composite(args));
  assert.equal(resumed.code, 0, resumed.out);
  assert.deepEqual(resumed.requests, [`https://kabo.sh/v1/research-downloads/${DASH_ID}`]);
  assert.deepEqual(resumed.host_results, []);
  assert.match(resumed.out, /"status": "watched", "pending_jobs": 0/);
});

test("directory resumes by result id: rerun needs only the id, stores no file, and chains into the video-watch handoff", async (t) => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "kabo-deep-catalog-id-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const handed = JSON.parse(python("fetch_catalog.py", ["--workspace", workspace, "--platform", "instagram", "--account", "@neutral.creator"], { cwd: os.tmpdir() }).out);
  assert.match(handed.rerun, / --placed --id=<id>$/);
  assert.match(handed.next_action, /Do not save its result/);
  const list = [
    ["instagram_resolve_profile", igEnvelope("resolve_profile", { profile: { id: "u1", pk: "u1", username: "neutral.creator", follower_count: 12000, media_count: 9 } })],
    ["instagram_list_posts", igEnvelope("list_posts", igPage("FP", 3, false))],
    ["instagram_list_reels", igEnvelope("list_reels", igPage("RL", 6, true))],
  ];
  const result = { schema_version: "kabo-composite-fetch.v1", tool: "collect_account_history", status: "completed",
    calls: list.map(([tool, envelope]) => ({ tool, parameters: { handle: "neutral.creator" }, group: "acct-0", attempts: 1, result: envelope })),
    summary: { accounts: [] }, coverage: { deadline_reached: false, unfinished: [], provider_calls: 3 }, limitations: [] };
  const resumed = await byId(handed.run_directory, "fetch_catalog",
    ["--platform", "instagram", "--account", "@neutral.creator", "--placed", "--id", RESULT_ID], result);
  assert.equal(resumed.code, 0, resumed.out);
  assert.deepEqual(resumed.requests, [BY_ID]);
  assert.deepEqual(resumed.host_results, []);
  for (const [index, [, envelope]] of list.entries()) {
    const placed = JSON.parse(await readFile(path.join(handed.run_directory, `catalog/0${index + 1}-${envelope.operation}.json`), "utf8"));
    assert.deepEqual(placed, envelope);
  }
});

// The rules by which the Web host reads a handoff (parsePluginHandover in kabo-agent-service
// src/tools/plugin-handover.ts), copied here
// and identical to acv-video-media.test.mjs: if it can be parsed, the host calls it itself, writes the
// result as is into the slot file, and continues with the resume command.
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
  const found = [], files = []; let resume = null;
  for (const line of lines.slice(start + 1)) {
    const call = /^call: (\{.*\})\s*$/.exec(line);
    if (call) { found.push(JSON.parse(call[1])); continue; }
    const slot = /^\s+result (\d+)\s+\(fallback file[^:]*: (\/\S+)\)\s*$/.exec(line);
    if (slot) { if (files.length !== found.length - 1) return null; files.push(slot[2]); continue; }
    const tail = /^Then run this one command right away[^:]*\(ids expire[^)]*\): (.+)$/.exec(line);
    if (tail) {
      const w = words(tail[1].trim());
      if (!w || w[0] !== "cd" || w[2] !== "&&" || w[3] !== "python3") return null;
      const args = []; const rest = w.slice(5);
      for (let k = 0; k < rest.length; k += 1) { if (rest[k] === "--id") { k += 1; continue; } if (rest[k].startsWith("--id=")) continue; args.push(rest[k]); }
      resume = { cwd: w[1], script: w[4], args }; break;
    }
  }
  return resume && found.length && files.length === found.length ? { calls: found, files, resume } : null;
}

test("the watch_media.py handoff is written in a form the Web host understands: both rounds have the host write the result verbatim and resume without an id, running to a terminal state", async (t) => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "kabo-deep-host-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const run = python("static_host.py", ["init", "--workspace", workspace]).out.trim();
  await writeFile(path.join(run, "account_analysis.json"), JSON.stringify(analysis));
  // The shell still has KABO_STATIC_RUN_DIR from another run: resuming must still land in the run we cd'd
  // into.
  const stray = python("static_host.py", ["init", "--workspace", workspace]).out.trim();
  assert.notEqual(stray, run);
  const env = { ...process.env, PYTHONDONTWRITEBYTECODE: "1", KABO_STATIC_RUN_DIR: stray };
  const resume = (handover) => {
    const result = spawnSync("python3", [handover.resume.script, ...handover.resume.args], { cwd: handover.resume.cwd, encoding: "utf8", env });
    return { code: result.status, out: result.stdout + result.stderr };
  };

  const first = python("watch_media.py", ["account_analysis.json"], { cwd: run, run });
  assert.equal(first.code, 0, first.out);
  const handover = hostHandover(first.out);
  assert.ok(handover, first.out);
  assert.equal(handover.calls.length, 1);
  assert.equal(handover.calls[0].tool, "collect_video_media");
  assert.equal(await realpath(handover.resume.cwd), await realpath(run));
  assert.equal(path.basename(handover.resume.script), "watch_media.py");
  assert.ok(!handover.resume.args.includes("<id>"));
  const args = handover.calls[0].arguments;

  // The first round still has jobs running: handing over another round must also be recognised by the host
  // (the note is a single line, slot number changed to 02).
  await writeFile(handover.files[0], JSON.stringify(composite(args, new Set([`${ids[0]}/extract_keyframes`]))));
  const second = resume(handover);
  assert.equal(second.code, 0, second.out);
  assert.match(second.out, /1 media job\(s\) are still running/);
  const again = hostHandover(second.out);
  assert.ok(again, second.out);
  assert.deepEqual(again.calls[0].arguments, args);
  assert.match(path.basename(again.files[0]), /^02-/);

  await writeFile(again.files[0], JSON.stringify(composite(args)));
  const third = resume(again);
  assert.equal(third.code, 0, third.out);
  assert.match(third.out, /"status": "watched", "pending_jobs": 0/);
  assert.equal(reads(third.out).length, 3);
  await readFile(path.join(run, "watch_outcomes.json"), "utf8");
  await assert.rejects(readFile(path.join(stray, "watch_outcomes.json"), "utf8"));
});

// 2026-11 production: YouTube rejected the whole batch of upstream downloads ("Sign in to confirm you're
// not a bot"), every media job failed,
// the combined result had overall status: failed, and /mcp also flagged isError. Resuming used to
// treat this as "no combined result" and exit 1; it should
// write to disk as usual, record it as jobs_failed, and say it continues with the catalog numbers only,
// not stopping at the watch-the-video step.
test("whole video-watch batch fails upstream: a failed composite result marked isError is persisted as usual, degrades to continuing with directory numbers only, and does not exit 1", async (t) => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "kabo-deep-media-failed-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const run = python("static_host.py", ["init", "--workspace", workspace]).out.trim();
  await writeFile(path.join(run, "account_analysis.json"), JSON.stringify(analysis));
  const first = python("watch_media.py", ["account_analysis.json"], { cwd: run, run });
  assert.equal(first.code, 0, first.out);
  const args = calls(first.out)[0].arguments;
  const blocked = "ERROR: [youtube] Sign in to confirm you're not a bot";
  const result = composite(args);
  for (const job of result.summary.jobs) { job.status = "failed"; job.attempt = 2; }
  for (const call of result.calls) {
    call.attempts = 2;
    const { data, ...rest } = call.result;
    call.result = { ...rest, status: "failed", error_code: "upstream_unavailable", summary: blocked, limitations: [blocked],
      evidence_ref: null, raw_sha256: null };
  }
  Object.assign(result, { status: "failed" });
  Object.assign(result.summary, { terminal: result.calls.length, usable: 0, failed: result.calls.length });
  await writeFile(saveOf(first.out), JSON.stringify({ content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result, isError: true }));
  const resumed = shell(resumeOf(first.out));
  assert.equal(resumed.code, 0, resumed.out);
  assert.match(resumed.out, /"status": "watched", "pending_jobs": 0, "watched_count": 0/);
  assert.match(resumed.out, /No video could be watched: .*Sign in to confirm you're not a bot.*continue with step 4/);
  assert.equal(reads(resumed.out).length, 0);
  assert.match(resumed.out, /Authoring packet/);
  const outcomes = JSON.parse(await readFile(path.join(run, "watch_outcomes.json"), "utf8"));
  assert.equal(outcomes.watched_count, 0);
  assert.deepEqual([...new Set(outcomes.videos.map((video) => video.unwatched_reason))], ["jobs_failed"]);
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

// analyze-content-video latency: two places where a run waited without reading or deciding anything more.
//
// 1. A brief too long to print beside the observation was read one page per model turn (production 2026-11-26..12-01:
//    two or three turns of about 5-10 s each for a video of six minutes or more, each re-reading the frames). The
//    observation output now sizes the file and names every page, so all reads go out in one turn. The text the model
//    reads is the file itself: the pages it names, cut the way the Web host's reader cuts (JavaScript string slices,
//    UTF-16 code units), put back together give the file exactly.
// 2. A viewing the cards need, waiting only for the video's duration, started when every media job was final. The
//    media call now waits briefly while that is so: the same calls and jobs, the viewing starts the round the
//    duration arrives.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const scripts = path.join(root, "skills", "analyze-content-video", "scripts");
const env = { ...process.env, PYTHONDONTWRITEBYTECODE: "1" };
delete env.KABO_STATIC_RUN_DIR;

const python = (script, args, cwd) => {
  const result = spawnSync("python3", ["-B", path.join(scripts, script), ...args], { cwd, encoding: "utf8", env });
  return { code: result.status, out: result.stdout + result.stderr };
};
const shell = (command) => {
  const result = spawnSync("bash", ["-c", command], { encoding: "utf8", env });
  return { code: result.status, out: result.stdout + result.stderr };
};
const callLines = (out) => out.split("\n").filter((line) => line.startsWith("call: ")).map((line) => JSON.parse(line.slice(6)));
const slotFiles = (out) => out.split("\n").filter((line) => /^\s+result \d+\s+\(fallback file/.test(line)).map((line) => line.split(": ").pop().slice(0, -1));
const resumeOf = (out) => { const line = out.split("\n").find((l) => l.startsWith("Then run this one command")); return line.slice(line.indexOf("cd '")).replace(/ --id=<id>$/, ""); };
const mcp = (value) => JSON.stringify({ content: [{ type: "text", text: JSON.stringify(value) }], structuredContent: value });

async function newRun(t) {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "kabo-acv-latency-"));
  if (!process.env.KEEP) t.after(() => rm(workspace, { recursive: true, force: true }));
  const init = python("static_host.py", ["init", "--workspace", workspace]);
  assert.equal(init.code, 0, init.out);
  return init.out.trim();
}

// --- 1. The brief's pages -------------------------------------------------------------------------------------------

/** What observe_video.brief_pages says about the file at `file`. */
function pagesSentence(file) {
  const probe = spawnSync("python3", ["-I", "-B", "-c", "import sys\nsys.path.insert(0, sys.argv[1])\n"
    + "from pathlib import Path\nimport observe_video as o\nprint(o.brief_pages(Path(sys.argv[2])), end='')", scripts, file],
  { encoding: "utf8", env });
  assert.equal(probe.status, 0, probe.stderr);
  return probe.stdout;
}

/** A brief-like text of about `units` UTF-16 code units: English, CJK characters (three UTF-8 bytes each) and an emoji (two UTF-16 code units) on every line. */
function briefText(units) {
  const lines = ["# Analysis brief", ""];
  let size = 18;
  for (let i = 0; size < units; i += 1) {
    const line = `- \`transcript.cue[${i}]\` ${i}.0s: \u6211\u53c8\u628a\u9505\u70e7\u7cca\u4e86 \u{1f373} here is why the pan keeps burning, line ${i}.`;
    lines.push(line);
    size += line.length + 1;
  }
  return lines.join("\n") + "\n";
}

test("brief pages: the sentence names every page, and those pages, cut as the Web host's reader cuts them, are the file exactly", async (t) => {
  const run = await newRun(t);
  for (const units of [9_000, 40_000, 70_000, 255_000]) {
    const text = briefText(units);
    const file = path.join(run, `brief-${units}.md`);
    await writeFile(file, text);
    const sentence = pagesSentence(file);
    const match = sentence.match(/^It is ([\d,]+) characters in ([\d,]+) lines: make every read it takes in this one turn, all at once, never one after another \(with a reader that returns at most 32,000 characters a call: limit 32000 at offsets ([\d, and]+)\)\. $/);
    assert.ok(match, sentence);
    // The size is counted as the host counts it (JavaScript string length), lines as a line reader counts them.
    assert.equal(Number(match[1].replace(/,/g, "")), text.length);
    assert.equal(Number(match[2].replace(/,/g, "")), text.split("\n").length - 1);
    const offsets = match[3].split(/, | and /).map(Number);
    assert.deepEqual(offsets, Array.from({ length: Math.ceil(text.length / 32000) }, (_, i) => i * 32000));
    // read_skill_file returns text.slice(offset, offset + limit): the named pages put back together are the file.
    assert.equal(offsets.map((offset) => text.slice(offset, offset + 32000)).join(""), text);
    assert.equal(Buffer.from(offsets.map((offset) => text.slice(offset, offset + 32000)).join(""), "utf8").equals(await readFile(file)), true);
  }
  // Past eight pages (a transcript of an hour or more) no page is named and the sentence stays as it was.
  const long = path.join(run, "brief-long.md");
  await writeFile(long, briefText(300_000));
  assert.equal(pagesSentence(long), "");
});

test("brief pages: the observation output keeps its opening and its tail, with the size and the pages between them", async (t) => {
  const run = await newRun(t);
  // A brief whose prepare step printed it, too long for the output: next_step leaves it in its file.
  const brief = briefText(70_000);
  const fake = path.join(run, "fake_prepare.py");
  await writeFile(fake, "import sys\nfrom pathlib import Path\n"
    + "text = Path('analysis/brief.md').read_text(encoding='utf-8')\n"
    + "print('{\"status\": \"ready\", \"brief\": \"analysis/brief.md\"}')\nprint(text, end='')\n"
    + "print('(End of analysis/brief.md; read the file only if the text above is cut off.) Sections 5-7 are references/diagnosis-rules.md. Then write analysis/video_judgment.json as section 7 says.')\n");
  await writeFile(path.join(run, "analysis/brief.md"), brief);
  await writeFile(path.join(run, "analysis/question.txt"), "");
  const probe = spawnSync("python3", ["-B", "-c", "import sys, subprocess\nsys.path.insert(0, sys.argv[1])\nimport observe_video as o\n"
    + "o.step = lambda script, argv: (0, subprocess.run([sys.executable, sys.argv[2]], capture_output=True, text=True).stdout.rstrip('\\n'))\n"
    + "sys.exit(o.next_step({'mode': 'diagnosis'}, True))", scripts, fake],
  { cwd: run, encoding: "utf8", env: { ...env, KABO_STATIC_RUN_DIR: run } });
  assert.equal(probe.status, 0, probe.stderr);
  const [status, note, last] = probe.stdout.trimEnd().split("\n");
  assert.equal(JSON.parse(status).status, "ready");
  assert.equal(note, "The brief is too long to print with the observation: read analysis/brief.md whole now. "
    + `It is ${brief.length.toLocaleString("en-US")} characters in ${(brief.split("\n").length - 1).toLocaleString("en-US")} lines: make every read it takes in this one turn, all at once, never one after another `
    + "(with a reader that returns at most 32,000 characters a call: limit 32000 at offsets 0, 32000 and 64000). "
    + "Sections 5-7 are references/diagnosis-rules.md. Then write analysis/video_judgment.json as section 7 says.");
  assert.equal(last, "Make the frame reads above before writing anything.");
  assert.doesNotMatch(probe.stdout, /# Analysis brief/);
});

// --- 2. A viewing waiting only for the duration ---------------------------------------------------------------------

const TIKTOK = "https://www.tiktok.com/@cook/video/7300000000000000001";
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const JOB_NUMBER = { collect_public_metadata: 1, fetch_transcript: 2, extract_keyframes: 3, measure_media_signals: 4 };

/** collect_video_media's answer with `done` operations completed (the metadata reporting `duration`) and the rest running. */
function reading(args, done, duration = 30) {
  const jobs = [], calls = [];
  for (const request of args.requests) {
    const jobId = uuid(JOB_NUMBER[request.operation]);
    const group = `${request.content_id}/${request.operation}`;
    const finished = done.includes(request.operation);
    jobs.push({ group, content_id: request.content_id, operation: request.operation, attempt: 1, job_id: jobId, status: finished ? "completed" : "running" });
    if (!finished) continue;
    const data = request.operation === "collect_public_metadata"
      ? { artifacts: [], video: { id: "7300000000000000001", title: "Why your pan burns", duration_seconds: duration, webpage_url: TIKTOK } }
      : { artifacts: [] };
    calls.push({ tool: `public_video_${request.operation}`, parameters: request.parameters, group, attempts: 1,
      result: { schema_version: "1.0", connector_id: "public-video-media", operation: request.operation, provider: "fixture", status: "completed",
        summary: "ok", limitations: [], credential_values_recorded: false, job_id: jobId, evidence_ref: `ev-${jobId}`,
        raw_sha256: jobId.replace(/-/g, "").padEnd(64, "a"), request_id: `req-${jobId}`, retrieved_at: "2026-11-16T00:00:00Z",
        observation_refs: [], data } });
  }
  const pending = jobs.filter((job) => job.status === "running").length;
  return { schema_version: "kabo-composite-fetch.v1", tool: "collect_video_media", status: pending ? "running" : "completed", calls,
    summary: { requests: jobs.length, pending, jobs },
    coverage: { deadline_reached: false, unfinished: jobs.filter((job) => job.status === "running").map((job) => job.group), provider_calls: 0, pending },
    limitations: [] };
}
const SONG_NO_MATCH = { status: "no_match", source: null, reason: null, platform: "tiktok", sample_start_s: 0, song: null, platform_audio: null };

async function answer(out, media) {
  const calls = callLines(out), files = slotFiles(out);
  for (const [index, call] of calls.entries()) {
    if (call.tool === "collect_video_media") await writeFile(files[index], mcp(media(call.arguments)));
    else if (call.tool === "identify_video_song") await writeFile(files[index], mcp(SONG_NO_MATCH));
  }
  const resumed = shell(resumeOf(out).replace("'--placed'", "'--placed' --poll-sleep-s 0"));
  assert.equal(resumed.code, 0, resumed.out);
  return resumed.out;
}

async function soundRun(t) {
  const run = await newRun(t);
  const chosen = python("select_method.py", ["--mode", "diagnosis", "--focus", "sound", "--out", "analysis/method.json"], run);
  assert.equal(chosen.code, 0, chosen.out);
  const first = python("observe_video.py", ["--url", TIKTOK, "--mode", "diagnosis"], run);
  assert.equal(first.code, 0, first.out);
  return { run, first };
}

test("duration wait: the sound card's viewing starts the round the metadata reports the duration, not when the frames are done", async (t) => {
  const { first } = await soundRun(t);
  const calls = callLines(first.out);
  // The same first calls as before; only the media call's wait is short while the viewing waits for the duration.
  assert.deepEqual(calls.map((call) => call.tool), ["collect_video_media", "identify_video_song"]);
  assert.equal(calls[0].arguments.wait_s, 10);
  // The metadata is back with the duration, the frames and words still running: the viewing starts now, and the
  // media poll beside it waits the tool's full time again.
  const second = await answer(first.out, (args) => reading(args, ["collect_public_metadata"]));
  assert.match(second, /The video runs 30s, within the whole-video limit: starting the viewing The media jobs are still running\./);
  const next = callLines(second);
  assert.deepEqual(next.map((call) => call.tool), ["analyze_content_video", "collect_video_media"]);
  assert.equal(next[0].arguments.source_url, TIKTOK);
  assert.equal(next[1].arguments.wait_s, undefined);
  assert.deepEqual(next[1].arguments.requests.map((request) => request.operation), calls[0].arguments.requests.map((request) => request.operation));
  assert.equal(next[1].arguments.run_key, calls[0].arguments.run_key);
});

test("duration wait: at most two short waits; with the duration still unknown the media call waits its full time again", async (t) => {
  const { first } = await soundRun(t);
  assert.equal(callLines(first.out)[0].arguments.wait_s, 10);
  const second = await answer(first.out, (args) => reading(args, []));
  assert.deepEqual(callLines(second).map((call) => call.tool), ["collect_video_media"]);
  assert.equal(callLines(second)[0].arguments.wait_s, 10);
  const third = await answer(second, (args) => reading(args, []));
  assert.deepEqual(callLines(third).map((call) => call.tool), ["collect_video_media"]);
  assert.equal(callLines(third)[0].arguments.wait_s, undefined);
  // An over-long video is still refused before any viewing starts, as before.
  const fourth = await answer(third, (args) => reading(args, ["collect_public_metadata"], 900));
  assert.equal(callLines(fourth).some((call) => call.tool === "analyze_content_video"), false, fourth);
});

test("duration wait: without a viewing waiting for the duration, the media call keeps the tool's full wait", async (t) => {
  for (const [focus, extra] of [[null, []], ["sound", ["--duration-s", "30"]]]) {
    const run = await newRun(t);
    const chosen = python("select_method.py", ["--mode", "diagnosis", ...(focus ? ["--focus", focus] : []), "--out", "analysis/method.json"], run);
    assert.equal(chosen.code, 0, chosen.out);
    const first = python("observe_video.py", ["--url", TIKTOK, "--mode", "diagnosis", ...extra], run);
    assert.equal(first.code, 0, first.out);
    const media = callLines(first.out).find((call) => call.tool === "collect_video_media");
    assert.equal(media.arguments.wait_s, undefined, first.out);
  }
});

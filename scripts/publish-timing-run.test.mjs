// What the host model reads during a recommend-publish-timing run, and how few steps it takes.
// Kabo Web measured 2026-11 production runs at 8-14 model calls each: one page of YouTube uploads
// (about 34k tokens) or a set of Instagram posts and reels (about 55k tokens) rode in the context of
// every later call, although the scripts read the staged copies and the model never needs the rows.
// The Skill therefore declares `metadata.data_results: "staged"` (a host may show only the result's
// header), preloads its three authoring references, chains placement with the six compute steps, and
// lets the validator print the recommendation the model must read. Without the rows the model cannot
// pick a cohort from them, so `auto` lets the projection take the format the account posted most.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const skill = path.join(root, "skills", "kabo-publishing");
const scripts = path.join(skill, "scripts", "recommend-publish-timing");
const env = { ...process.env, PYTHONDONTWRITEBYTECODE: "1" };

function row(id, format, publishedAt, creator = "UC1") {
  return { content_id: id, creator_id: creator, format, published_at: publishedAt,
    metrics: { views: { value: 1000, status: "available" }, likes: { value: 10, status: "available" }, comments: { value: 1, status: "available" } } };
}

function snapshot(items) {
  return { platform: "youtube", observed_at: "2026-11-26T07:55:03Z", snapshot_id: "s1", source: { raw_sha256: "a".repeat(64), connector_id: "youtube-public" },
    scope: { window: { start: "2026-06-01T00:00:00Z", end: "2026-11-26T00:00:00Z" } }, items };
}

async function workdir(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "kabo-timing-run-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

function run(dir, script, args) {
  const out = spawnSync("python3", [path.join(scripts, script), ...args], { cwd: dir, encoding: "utf8", env });
  return { status: out.status, stdout: out.stdout, stderr: out.stderr };
}

async function project(t, items, format = "auto") {
  const dir = await workdir(t);
  await writeFile(path.join(dir, "snapshot.json"), JSON.stringify(snapshot(items)));
  const out = run(dir, "project_publish_history.py", ["--channel-snapshot", "snapshot.json", "--content-format", format,
    "--account-ref", "@creator", "--owner-id", "UC1", "--output", "history.json"]);
  return { dir, out, printed: out.status === 0 ? JSON.parse(out.stdout) : null };
}

test("--content-format auto takes the format the account posted most and prints it with every format's count", async (t) => {
  const items = [
    row("a", "youtube_long", "2026-09-01T14:30:00Z"), row("b", "youtube_long", "2026-09-08T14:30:00Z"),
    row("c", "youtube_long", "2026-09-15T14:30:00Z"), row("d", "youtube_short", "2026-11-20T09:00:00Z"),
    // Another account's collab post is not this creator's publishing decision and is not counted.
    row("e", "youtube_short", "2026-11-21T09:00:00Z", "UC2"), row("f", "youtube_short", "2026-11-22T09:00:00Z", "UC2"),
    row("g", "youtube_short", "2026-11-23T09:00:00Z", "UC2"),
  ];
  const { out, printed } = await project(t, items);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.equal(printed.content_format, "youtube_long");
  assert.equal(printed.history_id, "ph-@creator-youtube_long");
  assert.deepEqual(printed.formats, { youtube_long: 3, youtube_short: 1 });
});

test("auto breaks a tie by the format of the most recent post, so a rerun picks the same cohort", async (t) => {
  const items = [row("a", "youtube_long", "2026-09-01T14:30:00Z"), row("b", "youtube_short", "2026-10-01T09:00:00Z"),
    row("c", "youtube_long", "2026-09-08T14:30:00Z"), row("d", "youtube_short", "2026-10-08T09:00:00Z")];
  const first = await project(t, items);
  const second = await project(t, [...items].reverse());
  assert.equal(first.printed.content_format, "youtube_short");
  assert.equal(second.printed.content_format, "youtube_short");
});

test("a named format is kept as given, and a format the account never posted still refuses", async (t) => {
  const items = [row("a", "youtube_long", "2026-09-01T14:30:00Z"), row("b", "youtube_long", "2026-09-08T14:30:00Z"),
    row("c", "youtube_short", "2026-10-01T09:00:00Z")];
  const named = await project(t, items, "youtube_short");
  assert.equal(named.printed.content_format, "youtube_short");
  const missing = await project(t, items, "instagram_reel");
  assert.notEqual(missing.out.status, 0);
  assert.match(missing.out.stdout + missing.out.stderr, /matched 0 account rows; available formats: \['youtube_long', 'youtube_short'\]/);
});

test("an intent written with format auto takes the projection's format; a named format is unchanged", async (t) => {
  const items = [row("a", "youtube_long", "2026-09-01T14:30:00Z"), row("b", "youtube_short", "2026-09-08T14:30:00Z"),
    row("c", "youtube_short", "2026-09-15T14:30:00Z")];
  const { dir } = await project(t, items);
  const intent = (format) => ({ schema_version: "publish-request.v1", request_id: "r1", content: { platform: "youtube", format },
    creator: { account_ref: "@creator", timezone: "", timezone_source: "not_supplied" } });
  await writeFile(path.join(dir, "intent.json"), JSON.stringify(intent("auto")));
  const auto = run(dir, "build_publish_request.py", ["--intent", "intent.json", "--history", "history.json", "--output", "request.json"]);
  assert.equal(auto.status, 0, auto.stdout + auto.stderr);
  assert.equal(JSON.parse(await readFile(path.join(dir, "request.json"), "utf8")).content.format, "youtube_short");
  await writeFile(path.join(dir, "intent.json"), JSON.stringify(intent("youtube_long")));
  const named = run(dir, "build_publish_request.py", ["--intent", "intent.json", "--history", "history.json", "--output", "request.json"]);
  assert.equal(named.status, 0, named.stdout + named.stderr);
  assert.equal(JSON.parse(await readFile(path.join(dir, "request.json"), "utf8")).content.format, "youtube_long");
});

test("the validator prints the complete recommendation with --print only after it passes, and nothing more without it", async (t) => {
  const items = Array.from({ length: 24 }, (_, i) => row(`v${i}`, "youtube_long",
    new Date(Date.UTC(2026, 6, 1 + i * 3, i % 2 ? 14 : 18, 30)).toISOString().replace(".000", "")));
  const { dir } = await project(t, items);
  await writeFile(path.join(dir, "intent.json"), JSON.stringify({ schema_version: "publish-request.v1", request_id: "r1",
    content: { platform: "youtube", format: "auto" }, creator: { account_ref: "@creator", timezone: "", timezone_source: "not_supplied" } }));
  for (const [script, args] of [
    ["build_publish_request.py", ["--intent", "intent.json", "--history", "history.json", "--output", "request.json"]],
    ["compute_timing.py", ["request.json", "history.json", "--full", "--run-id", "r1", "--generated-at", "2026-11-26T08:00:00Z", "--output", "rec.json"]],
  ]) {
    const out = run(dir, script, args);
    assert.equal(out.status, 0, `${script}\n${out.stdout}${out.stderr}`);
  }
  const plain = run(dir, "validate_publish_recommendation.py", ["rec.json", "history.json", "request.json"]);
  assert.equal(plain.stdout, "OK\n");
  const printed = run(dir, "validate_publish_recommendation.py", ["rec.json", "history.json", "request.json", "--print"]);
  const lines = printed.stdout.split("\n");
  assert.deepEqual(lines.slice(0, 2), ["OK", "rec.json:"]);
  assert.deepEqual(JSON.parse(lines[2]), JSON.parse(await readFile(path.join(dir, "rec.json"), "utf8")));
  await writeFile(path.join(dir, "bad.json"), JSON.stringify({ outcome: "recommended" }));
  const failed = run(dir, "validate_publish_recommendation.py", ["bad.json", "history.json", "request.json", "--print"]);
  assert.notEqual(failed.status, 0);
  assert.doesNotMatch(failed.stdout, /^bad\.json:$/m);
});

test("compute_publish_timing.py runs the six steps in order with the procedure's arguments and stops at the first failure", async (t) => {
  const dir = await workdir(t);
  await mkdir(path.join(dir, "snapshot"));
  await mkdir(path.join(dir, "analysis"));
  const uploads = Array.from({ length: 24 }, (_, i) => ({ id: `v${i}`, title: `Video ${i}`, channel_id: "UC1", channel_title: "Creator",
    published_at: new Date(Date.UTC(2026, 6, 1 + i * 3, i % 2 ? 14 : 18, 30)).toISOString().replace(".000", ""),
    duration_seconds: 600, source_url: `https://www.youtube.com/watch?v=v${i}`, metrics: { views: String(1000 + i * 10), likes: "10", comments: "1" } }));
  const envelope = (operation, data) => ({ connector_id: "youtube-public", operation, status: "completed", summary: "", limitations: [],
    retrieved_at: "2026-11-26T07:55:03Z", observed_at: "2026-11-26T07:55:03Z", raw_sha256: operation.padEnd(64, "0").slice(0, 64), request_id: `req-${operation}`, data });
  await writeFile(path.join(dir, "snapshot", "envelope-01.json"), JSON.stringify(envelope("get_channel", { rows: [{ id: "UC1", title: "Creator", custom_url: "@creator" }] })));
  await writeFile(path.join(dir, "snapshot", "envelope-02.json"), JSON.stringify(envelope("list_channel_uploads", { channel: { id: "UC1" }, rows: uploads, count: 24 })));
  await writeFile(path.join(dir, "analysis", "intent.json"), JSON.stringify({ schema_version: "publish-request.v1", request_id: "r1",
    content: { platform: "youtube", format: "auto" }, creator: { account_ref: "@creator", timezone: "", timezone_source: "not_supplied" } }));
  const args = ["--platform", "youtube", "--window", "auto", "--content-format", "auto", "--account-ref", "@creator",
    "--profile-envelope", "envelope-01.json", "--run-id", "r1", "--now", "2026-11-26T08:00:00Z", "--draft-ref", "next-video"];
  const out = run(dir, "compute_publish_timing.py", args);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  const names = out.stdout.split("\n").filter((line) => line.startsWith("== ")).map((line) => line.slice(3));
  assert.deepEqual(names, ["build_history_snapshot.py", "project_publish_history.py", "build_publish_request.py", "compute_timing.py",
    "validate_publish_recommendation.py", "build_publish_schedule.py"]);
  assert.match(out.stdout, /"content_format": "youtube_long"/);
  const recommendation = JSON.parse(await readFile(path.join(dir, "analysis", "publish_recommendation.json"), "utf8"));
  const printed = out.stdout.split("analysis/publish_recommendation.json:\n")[1].split("\n")[0];
  assert.deepEqual(JSON.parse(printed), recommendation);
  assert.ok((await readFile(path.join(dir, "analysis", "publish_schedule.json"), "utf8")).length > 0);

  await writeFile(path.join(dir, "analysis", "intent.json"), JSON.stringify({ schema_version: "publish-request.v1", request_id: "r1" }));
  const failed = run(dir, "compute_publish_timing.py", args);
  assert.notEqual(failed.status, 0);
  assert.match(failed.stdout, /== build_publish_request\.py failed with exit status \d+; the steps after it did not run/);
  assert.doesNotMatch(failed.stdout, /== compute_timing\.py/);
});

test("SKILL.md declares staged data results, preloads its authoring references, and runs placement and compute as one chain", async () => {
  const text = await readFile(path.join(skill, "SKILL.md"), "utf8") +
    await readFile(path.join(skill, "references/recommend-publish-timing.md"), "utf8");
  const front = text.split("\n---\n")[0];
  assert.match(front, /^metadata:\n  data_results: "staged"\n  preload: "references\/answer-rules\.md references\/creator-result\.md references\/creator-view-authoring\.md"$/m);
  assert.match(text, /You never read the returned rows yourself/);
  assert.match(text, /Then run the placement command above and this non-final compute\s+command as one chain/);
  assert.match(text, /scripts\/recommend-publish-timing\/compute_publish_timing\.py' --platform <platform> --window <window> --content-format <content_format> --account-ref <account_ref> --profile-envelope <profile_envelope> --run-id <run_id> --now <now> --draft-ref <draft_ref>/);
  // Each retrieval rule is stated once: a repeated bullet is re-sent with every later model call.
  for (const rule of ["Extract the Instagram handle", "Make the account call and the history calls in one response"])
    assert.equal(text.split(rule).length - 1, 1, rule);
});

// analyze-content-video: what the frames actually show (viewed spans, read order, unseen visual claims) and the
// before-posting edit plan (stage scores, an edit list taken only from footage inside the uploaded videos).
// Each probe runs the Skill's Python with -I -B and prints JSON; nothing touches the network.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const skill = path.join(root, "skills", "analyze-content-video");
const scripts = path.join(skill, "scripts");
const env = { ...process.env, PYTHONDONTWRITEBYTECODE: "1" };
delete env.KABO_STATIC_RUN_DIR;
const readSchema = (name) => JSON.parse(readFileSync(path.join(skill, "references", name), "utf8"));

function probe(code) {
  const result = spawnSync("python3", ["-I", "-B", "-c", `import json, sys\nsys.path.insert(0, sys.argv[1])\n${code}`, scripts],
    { encoding: "utf8", env });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

function editPlan(args, cwd) {
  const result = spawnSync("python3", ["-I", "-B", path.join(scripts, "edit_plan.py"), ...args], { encoding: "utf8", env, cwd });
  return { code: result.status, out: result.stdout, err: result.stderr };
}

async function tempDir(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "kabo-acv-prepublish-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

// ---- Part 1: what the frames show ----

test("frame reads: the opening and the close come first, then the body widest-gap first, every frame once", () => {
  const out = probe(`
from observe_video import read_order, READ_CHUNK
frames = [{"object_ref": f"f{t:05.1f}", "t_seconds": t, "source": "hook" if t < 3 else ("closing" if t >= 57 else "body")}
          for t in [i * 0.5 for i in range(6)] + list(range(3, 57, 2)) + [57.0, 58.5, 59.5]]
plain = [{"object_ref": f"p{t}", "t_seconds": t} for t in range(0, 60, 2)]
print(json.dumps({"order": read_order(frames), "plain": read_order(plain), "chunk": READ_CHUNK, "count": len(frames)}))`);
  const first = out.order.slice(0, out.chunk);
  for (const ref of ["f000.0", "f002.5", "f057.0", "f058.5", "f059.5"]) assert.ok(first.includes(ref), `${ref} not in the first read`);
  assert.deepEqual(out.order.slice(0, 9), ["f000.0", "f000.5", "f001.0", "f001.5", "f002.0", "f002.5", "f057.0", "f058.5", "f059.5"]);
  // The first body frame read is the middle of the widest gap, not the next one in time.
  assert.equal(out.order[9], "f029.0");
  assert.equal(new Set(out.order).size, out.count);
  // Without plan sources: the earliest quarter (at most 8) and the latest frame first.
  assert.ok(out.plain.slice(0, 8).includes("p58"));
  assert.equal(out.plain[0], "p0");
});

test("viewed spans: frames vouch for 2 s either side and join up to 10 s apart; the ending no frame reached is unseen and named", () => {
  const out = probe(`
from build_content_evidence import viewed_spans, unseen_limitation
body = {"items": [{"t_seconds": float(t)} for t in range(0, 41, 4)]}
islands = {"items": [{"t_seconds": t} for t in (0.0, 120.0, 240.0, 299.0)]}
sheets = {"items": [{"t_seconds": 1.0}], "overview": {"sheets": [{"from_s": 0, "to_s": 29}, {"from_s": 30, "to_s": 59}], "read_until_s": 45}}
spans, unseen = viewed_spans(body, 60.0)
print(json.dumps({"body": [spans, unseen], "islands": viewed_spans(islands, 300.0), "sheets": viewed_spans(sheets, 60.0),
                  "unknown": viewed_spans(body, None), "note": unseen_limitation(unseen, 60.0)}))`);
  assert.deepEqual(out.body, [[[0, 42]], [[42, 60]]]);
  assert.deepEqual(out.islands, [[[0, 2], [118, 122], [238, 242], [297, 300]], [[2, 118], [122, 238], [242, 297]]]);
  // Overview sheets cover their seconds, but only as far as they were read.
  assert.deepEqual(out.sheets, [[[0, 47]], [[47, 60]]]);
  assert.deepEqual(out.unknown, [[[0, 42]], []]);
  assert.match(out.note, /never show 42–60s of the 60s video/);
});

test("evidence schema: frames carry viewed_spans and unseen_spans; an observation may be marked unseen", () => {
  const evidence = readSchema("content-evidence.schema.json");
  assert.ok(evidence.properties.frames.properties.viewed_spans);
  assert.ok(evidence.properties.frames.properties.unseen_spans);
  const analysis = readSchema("video-analysis.schema.json");
  assert.equal(analysis.properties.observations.items.properties.unseen.type, "boolean");
});

test("validator: a visual claim outside the viewed spans needs unseen and less than high confidence; words and notes are not judged", () => {
  const out = probe(`
from validate_video_analysis import unseen_claim_errors
evidence = {"frames": {"viewed_spans": [[0, 42]], "unseen_spans": [[42, 60]]}}
def obs(i, **kw):
    base = {"observation_id": f"o{i}", "dimension": "payoff", "statement": "s", "basis": "frame", "evidence_refs": ["f"],
            "confidence": "high", "t_start_s": 50, "t_end_s": 55}
    base.update(kw)
    return base
cases = {
  "outside": [obs(1)],
  "half_outside": [obs(2, t_start_s=40, t_end_s=50)],
  "inside": [obs(3, t_start_s=10, t_end_s=41.9)],
  "marked": [obs(4, unseen=True, confidence="low")],
  "marked_high": [obs(5, unseen=True)],
  "transcript": [obs(6, basis="transcript")],
  "viewer": [obs(7, basis="viewer_observation")],
  "inference_visual": [obs(8, basis="model_inference", dimension="framing")],
  "inference_other": [obs(9, basis="model_inference", dimension="structure")],
  "untimed": [obs(10, t_start_s=None, t_end_s=None)],
}
result = {name: unseen_claim_errors({"observations": items}, evidence) for name, items in cases.items()}
result["no_spans"] = unseen_claim_errors({"observations": [obs(11)]}, {"frames": {"items": []}})
print(json.dumps(result))`);
  assert.equal(out.outside.length, 1);
  assert.match(out.outside[0], /o1 makes a visual claim at 50s, 55s, outside every span the frames show \(0–42s\)/);
  assert.match(out.outside[0], /"unseen": true/);
  assert.equal(out.half_outside.length, 1);
  assert.deepEqual(out.inside, []);
  assert.deepEqual(out.marked, []);
  assert.match(out.marked_high[0], /marked unseen but claims high confidence/);
  assert.deepEqual(out.transcript, []);
  assert.deepEqual(out.viewer, []);
  assert.equal(out.inference_visual.length, 1);
  assert.deepEqual(out.inference_other, []);
  assert.deepEqual(out.untimed, []);
  assert.deepEqual(out.no_spans, [], "evidence built before viewed spans existed is not judged");
});

test("brief: section 3 names the spans no frame shows", () => {
  const out = probe(`
import prepare_analysis
print(json.dumps(open(prepare_analysis.__file__, encoding="utf-8").read().count("Never seen: ")))`);
  assert.equal(out, 1);
  const runtime = readFileSync(path.join(skill, "references/diagnosis-runtime.md"), "utf8");
  assert.match(runtime, /frames\.viewed_spans/);
  assert.match(runtime, /opening and close first, then the body evenly/);
  const rules = readFileSync(path.join(skill, "references/diagnosis-rules.md"), "utf8");
  assert.match(rules, /Unseen spans stay unconfirmed[^\n]*\n[^\n]*"unseen": true/);
});

// ---- Part 2: before posting ----

function evidenceFor(duration, viewed = [[0, duration]]) {
  return { media: { duration_s: duration }, frames: { items: [{ frame_id: "f1", t_seconds: 0 }], viewed_spans: viewed },
    transcript: { cues: [] } };
}
const analysis = { observations: ["o1", "o2", "o3", "o4"].map((id) => ({ observation_id: id })) };
function scores(values = [5, 7, 6, 8]) {
  return ["opening", "middle", "close", "craft"].map((stage, i) => ({ stage, label: stage.toUpperCase(), score: values[i],
    reason: `reason ${stage}`, evidence_refs: [`observations.o${i + 1}`] }));
}
function plan(version, rows, extra = {}) {
  return { schema_version: "edit-plan.v1", version, title: "Before you post", scores: scores(), edit_list: rows, ...extra };
}
const row = (start, end, action, src, srcStart, srcEnd, note = "n") =>
  ({ start_s: start, end_s: end, action, source: { version: src, start_s: srcStart, end_s: srcEnd }, note });
const goodRows = [row(0, 3, "move", "A", 21, 24, "lead with the result"), row(3, 18, "keep", "A", 0, 15, "setup"),
  row(null, null, "cut", "A", 15, 21, "drop the repeat"), row(18, 30, "trim", "A", 24, 36, "tighter close")];

async function writeRun(dir, name, planBody, evidence) {
  const run = path.join(dir, name);
  await mkdir(path.join(run, "analysis"), { recursive: true });
  await writeFile(path.join(run, "analysis/edit_plan.json"), JSON.stringify(planBody));
  await writeFile(path.join(run, "analysis/content_evidence.json"), JSON.stringify(evidence));
  await writeFile(path.join(run, "analysis/video_analysis.json"), JSON.stringify(analysis));
  return run;
}

test("edit plan schema: a valid plan and a combined plan pass; an invented field or a fifth action does not", () => {
  const ajv = new Ajv2020({ allErrors: true, strict: false, logger: false });
  const validate = ajv.compile(readSchema("edit-plan.schema.json"));
  assert.ok(validate(plan("A", goodRows)), JSON.stringify(validate.errors));
  assert.ok(validate({ schema_version: "edit-plan.v1", version: "A+B", title: "t", edit_list: goodRows }));
  assert.ok(!validate(plan("A", [{ ...goodRows[0], new_footage: "shoot a close-up" }])));
  assert.ok(!validate(plan("A", [{ ...goodRows[0], action: "reshoot" }])));
  assert.ok(!validate(plan("A", goodRows, { scores: scores([0, 7, 6, 11]) })));
});

test("edit plan check: every segment exists inside the uploaded video, rows run back to back, nothing is stretched", async (t) => {
  const dir = await tempDir(t);
  const run = await writeRun(dir, "a", plan("A", goodRows), evidenceFor(40, [[0, 40]]));
  const args = (p) => ["check", "--plan", p, "--evidence", path.join(run, "analysis/content_evidence.json"),
    "--analysis", path.join(run, "analysis/video_analysis.json")];
  const ok = editPlan(args(path.join(run, "analysis/edit_plan.json")));
  assert.equal(ok.code, 0, ok.out + ok.err);
  assert.match(ok.out, /"status": "ok"/);
  const cases = {
    pastEnd: [plan("A", [row(0, 5, "keep", "A", 38, 43)]), /ends at 43s, past the end of A \(40s, its duration\)/],
    otherVideo: [plan("A", [row(0, 5, "move", "B", 0, 5)]), /only footage from the uploaded video\(s\) can be used \(A\)/],
    gap: [plan("A", [row(0, 3, "keep", "A", 0, 3), row(4, 6, "keep", "A", 5, 7)]), /starts at 4s of the new cut; the previous row ends at 3s/],
    stretched: [plan("A", [row(0, 6, "keep", "A", 0, 3)]), /never stretched/],
    cutPlaced: [plan("A", [row(0, 3, "keep", "A", 0, 3), row(3, 5, "cut", "A", 3, 5)]), /a cut: it has no place in the new cut/],
    allCut: [plan("A", [row(null, null, "cut", "A", 0, 3)]), /cuts everything/],
    foreignLabel: [plan("B", goodRows), /source\.version is 'A'; only footage from the uploaded video\(s\) can be used \(B\)/],
    stages: [plan("A", goodRows, { scores: scores().slice(0, 3) }), /four stages/],
    range: [plan("A", goodRows, { scores: scores([0, 7, 6, 8]) }), /whole number from 1 to 10/],
    unknownObs: [plan("A", goodRows, { scores: scores().map((s) => ({ ...s, evidence_refs: ["observations.o9"] })) }), /unknown observation observations\.o9/],
    newFootage: [plan("A", [{ ...goodRows[0], new_footage: "shoot a close-up" }]), /unknown field new_footage/],
  };
  for (const [name, [body, pattern]] of Object.entries(cases)) {
    const file = path.join(dir, `${name}.json`);
    await writeFile(file, JSON.stringify(body));
    const result = editPlan(args(file));
    assert.equal(result.code, 1, `${name}: ${result.out}${result.err}`);
    assert.match(result.out, pattern, name);
    assert.match(result.out, /^ERROR: /m, name);
  }
});

test("edit plan check: footage no frame shows can stay, but is never moved, trimmed or cut", async (t) => {
  const dir = await tempDir(t);
  const rows = [row(0, 30, "keep", "A", 0, 30), row(null, null, "cut", "A", 50, 55)];
  const run = await writeRun(dir, "a", plan("A", rows), evidenceFor(60, [[0, 42]]));
  const result = editPlan(["check", "--plan", path.join(run, "analysis/edit_plan.json"), "--evidence", path.join(run, "analysis/content_evidence.json")]);
  assert.equal(result.code, 1);
  assert.match(result.out, /would cut 50–55s of A, which no frame shows/);
  await writeFile(path.join(run, "analysis/edit_plan.json"), JSON.stringify(plan("A", [row(0, 60, "keep", "A", 0, 60)])));
  assert.equal(editPlan(["check", "--plan", path.join(run, "analysis/edit_plan.json"), "--evidence", path.join(run, "analysis/content_evidence.json")]).code, 0);
  // Without a probed duration the latest recorded moment bounds the video.
  const noDuration = { frames: { items: [{ frame_id: "f", t_seconds: 20 }] }, transcript: { cues: [{ start_s: 0, end_s: 25 }] } };
  await writeFile(path.join(run, "analysis/content_evidence.json"), JSON.stringify(noDuration));
  await writeFile(path.join(run, "analysis/edit_plan.json"), JSON.stringify(plan("A", [row(0, 30, "keep", "A", 0, 30)])));
  const bounded = editPlan(["check", "--plan", path.join(run, "analysis/edit_plan.json"), "--evidence", path.join(run, "analysis/content_evidence.json")]);
  assert.equal(bounded.code, 1);
  assert.match(bounded.out, /past the end of A \(25s, its last recorded moment\)/);
});

test("edit plan append: the scores and the edit list follow the report, in timecodes, with the creator's own words", async (t) => {
  const dir = await tempDir(t);
  const run = await writeRun(dir, "a", plan("A", goodRows), evidenceFor(40));
  const report = path.join(run, "report.md");
  await writeFile(report, "# Report\n\nbody\n");
  const result = editPlan(["append", "--plan", path.join(run, "analysis/edit_plan.json"), "--evidence",
    path.join(run, "analysis/content_evidence.json"), "--report", report]);
  assert.equal(result.code, 0, result.out + result.err);
  const text = readFileSync(report, "utf8");
  assert.match(text, /body\n\n## Before you post\n\n- \*\*OPENING\*\* 5\/10 · reason opening\n/);
  assert.match(text, /1\. \[0:00–0:03\] ← 0:21–0:24 · lead with the result\n2\. \[0:03–0:18\] ← 0:00–0:15 · setup\n- ~~0:15–0:21~~ drop the repeat\n3\. \[0:18–0:30\] ← 0:24–0:36 · tighter close\n$/);
  const check = spawnSync("python3", ["-I", "-B", path.join(scripts, "validate_creator_report.py"), report], { encoding: "utf8", env });
  assert.equal(check.status, 0, check.stdout);
});

test("edit plan compare: versions side by side on the same four stages; a combined plan may take any compared version's footage", async (t) => {
  const dir = await tempDir(t);
  const a = await writeRun(dir, "a", plan("A", goodRows), evidenceFor(40));
  const bRows = [row(0, 20, "keep", "B", 0, 20)];
  const b = await writeRun(dir, "b", { ...plan("B", bRows), scores: scores([8, 7, 4, 8]) }, evidenceFor(25));
  const table = editPlan(["compare", "--run", a, "--run", b]);
  assert.equal(table.code, 0, table.out + table.err);
  assert.equal(table.out, "| | A | B |\n|---|---:|---:|\n| OPENING | 5 | **8** |\n| MIDDLE | 7 | 7 |\n| CLOSE | **6** | 4 |\n| CRAFT | 8 | 8 |\n");
  const combined = path.join(dir, "combined.json");
  await writeFile(combined, JSON.stringify({ schema_version: "edit-plan.v1", version: "A+B", title: "Best of both",
    edit_list: [row(0, 3, "move", "B", 0, 3, "B's opening"), row(3, 18, "keep", "A", 0, 15, "A's body")] }));
  const both = editPlan(["compare", "--run", a, "--run", b, "--plan", combined]);
  assert.equal(both.code, 0, both.out + both.err);
  assert.match(both.out, /## Best of both\n\n1\. \[0:00–0:03\] ← B 0:00–0:03 · B's opening\n2\. \[0:03–0:18\] ← A 0:00–0:15 · A's body\n$/);
  await writeFile(combined, JSON.stringify({ schema_version: "edit-plan.v1", version: "A+B", title: "t",
    edit_list: [row(0, 5, "move", "B", 22, 27)] }));
  const past = editPlan(["compare", "--run", a, "--run", b, "--plan", combined]);
  assert.equal(past.code, 1);
  assert.match(past.out, /combined plan: edit_list\[0\]\.source ends at 27s, past the end of B/);
  const same = await writeRun(dir, "c", plan("A", goodRows), evidenceFor(40));
  const clash = editPlan(["compare", "--run", a, "--run", same]);
  assert.equal(clash.code, 1);
  assert.match(clash.out, /both labelled 'A'/);
  assert.equal(editPlan(["compare", "--run", a]).code, 2);
});

test("finish_diagnosis: the pre-publish card adds the plan check after the analysis and the append after the render", () => {
  const out = probe(`
import tempfile
from pathlib import Path
import finish_diagnosis as fd
def steps(cards, plan=False):
    with tempfile.TemporaryDirectory() as run:
        run = Path(run)
        (run / "analysis").mkdir()
        (run / "analysis" / "method.json").write_text(json.dumps({"cards": [{"id": c} for c in cards]}))
        if plan:
            (run / "analysis" / "edit_plan.json").write_text("{}")
        return [Path(c[2]).name + (" " + c[3] if Path(c[2]).name == "edit_plan.py" else "")
                for c in fd.commands(run, run / "a.json", run / "r.json", run / "report.md")]
print(json.dumps({"card": steps(["diagnosis-default", "pre-publish"]), "plain": steps(["diagnosis-default"]),
                  "plan_only": steps([], plan=True)}))`);
  assert.deepEqual(out.card, ["compose_video_analysis.py", "validate_video_analysis.py", "edit_plan.py check",
    "build_creator_result.py", "render_video_report.py", "edit_plan.py append", "validate_creator_shape.py",
    "validate_creator_report.py"]);
  assert.deepEqual(out.plain, ["compose_video_analysis.py", "validate_video_analysis.py", "build_creator_result.py",
    "render_video_report.py", "validate_creator_shape.py", "validate_creator_report.py"]);
  assert.deepEqual(out.plan_only, out.card);
});

test("pre-publish card: a topic card that needs no evidence, adds a frame after each cut, and is routed from SKILL.md and the local-file entry", () => {
  const out = probe(`
import select_method
index = select_method.load_index(select_method.LIBRARY)
chosen = select_method.select(index, "diagnosis", ["pre-publish"], None)
print(json.dumps({"cards": [c["id"] for c in chosen["cards"]], "shots": chosen["frames"]["include_shot_starts"]}))`);
  assert.deepEqual(out.cards, ["diagnosis-default", "pre-publish"]);
  assert.equal(out.shots, true);
  const card = readFileSync(path.join(skill, "references/video-method/pre-publish.md"), "utf8");
  for (const rule of [/Only footage already in the video/, /edit_plan\.json/, /no single total/i, /one per version, at most three/,
    /edit_plan\.py compare/, /fix_stage: reshoot/]) assert.match(card, rule);
  const skillMd = readFileSync(path.join(skill, "SKILL.md"), "utf8");
  assert.match(skillMd, /--focus pre-publish/);
  assert.match(skillMd, /scripts\/edit_plan\.py compare --run/);
  assert.match(skillMd, /description: "[^"]*before posting/);
  assert.match(readFileSync(path.join(skill, "references/local-file.md"), "utf8"), /`pre-publish`\s+card/);
});

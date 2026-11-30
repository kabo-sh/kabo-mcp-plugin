// diagnose-reach-drop: a question that asks about a restriction or a sudden drop sets platform_status_check, and the
//   report then opens with that platform's own status screens. Each limitation is a plain sentence plus one step.
//   The fixture is a neutral synthetic account's data.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const scripts = path.join(root, "skills", "diagnose-reach-drop", "scripts");
const workflow = path.join(scripts, "run_traffic_workflow.py");
const OBSERVED = "2026-11-01T00:00:00Z";
const daysAgo = (days) => new Date(Date.parse(OBSERVED) - days * 86400000).toISOString().replace(".000", "");

function group(label, rows) {
  return {
    label, values: rows.map(([, value]) => value), content_ids: rows.map(([days]) => `${label}-${days}`),
    published_at: rows.map(([days]) => daysAgo(days)), observed_at: rows.map(() => OBSERVED),
  };
}

function brief(platform, extra = {}) {
  return {
    schema_version: "traffic-workflow-brief.v1", platform, account: "user-supplied-account",
    source: { kind: "user_supplied", locator: "numbers in the user's message" }, coverage: [],
    user_request: "My views fell a lot on recent posts. Am I restricted?",
    questions: [{ id: "drop", kind: "recent_drop", intent: "act", metric: "views", format: "short_video",
      ask: "Did recent views drop?", selection_reason: "The user supplied per-post views.",
      groups: [group("earlier", [[40, 9000], [36, 10000], [32, 11000]]), group("recent", [[12, 400], [9, 500], [3, 80]])],
      ...extra }],
  };
}

async function report(payload, language) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "reach-status-"));
  try {
    const env = { ...process.env, PYTHONDONTWRITEBYTECODE: "1" };
    delete env.KABO_STATIC_RUN_DIR;
    const prepared = spawnSync("python3", ["-B", workflow, "prepare", "-", "--output-dir", dir, "--language", language],
      { input: JSON.stringify(payload), env, encoding: "utf8" });
    const out = prepared.stdout + prepared.stderr;
    const file = path.join(dir, "reach_drop_assessment.json");
    const assessment = JSON.parse(await readFile(file, "utf8").catch(() => "null"));
    if (!assessment) return { out, assessment, text: "" };
    const composed = spawnSync("python3", ["-B", "-c",
      "import json,sys; sys.path.insert(0, sys.argv[1]); from compose_traffic import compose; "
      + "print(compose(json.load(open(sys.argv[2])), {}, sys.argv[3]), end='')",
      scripts, file, language], { env, encoding: "utf8" });
    return { out, assessment, text: composed.stdout + composed.stderr };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("a status-check question opens the report with the platform's own status screens", async () => {
  for (const [platform, screen] of [["tiktok", /For You feed/], ["youtube", /Restrictions column/],
    ["instagram", /Account Status/]]) {
    const { out, assessment, text } = await report(brief(platform, { platform_status_check: true }), "en");
    assert.equal(assessment?.questions[0].platform_status_check, true, out);
    assert.match(text, /^## Check for a platform restriction first$/m, text);
    assert.match(text, screen, text);
    assert.ok(text.indexOf("platform restriction first") < text.indexOf("## Did recent views drop?"), text);
  }
  const zh = await report(brief("tiktok", { platform_status_check: true }), "zh-CN");
  assert.match(zh.text, /^## \u5148\u6392\u67e5\u5e73\u53f0\u9650\u5236$/m, zh.text);
});

test("without the flag there is no status section, and a false flag is not recorded", async () => {
  for (const extra of [{}, { platform_status_check: false }]) {
    const { out, assessment, text } = await report(brief("tiktok", extra), "en");
    assert.ok(assessment, out);
    assert.equal(assessment.questions[0].platform_status_check, undefined);
    assert.doesNotMatch(text, /platform restriction first/);
  }
});

test("a non-boolean flag is sent back for correction", async () => {
  const { out, assessment } = await report(brief("tiktok", { platform_status_check: "yes" }), "en");
  assert.equal(assessment, null);
  assert.ok(out.includes("platform_status_check must be true or false"), out);
});

test("every limitation is a plain sentence followed by one next step", () => {
  const result = spawnSync("python3", ["-B", "-c",
    "import json,sys; sys.path.insert(0, sys.argv[1]); from render_traffic import LIMITS; print(json.dumps(LIMITS))",
    scripts], { encoding: "utf8" });
  const limits = JSON.parse(result.stdout);
  for (const [code, sentence] of Object.entries(limits)) {
    assert.match(sentence, /^[^]+\. Next: [^]+\.$/, code);
    assert.equal(sentence.match(/Next:/g).length, 1, code);
  }
});

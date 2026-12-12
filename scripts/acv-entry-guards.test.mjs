import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function instructions(file) {
  const url = new URL("../skills/analyze-content-video/" + file, import.meta.url);
  return readFileSync(url, "utf8").replace(/\s+/g, " ");
}

const entry = instructions("SKILL.md");
const brief = instructions("references/analysis-brief.md");

test("analysis reuses preloads but still requires the full rules on a cold start", () => {
  const preloads = entry.match(/preload: "([^"]+)"/)?.[1].split(" ");
  assert.deepEqual(preloads, [
    "references/diagnosis-runtime.md",
    "references/video-method/index.md",
    "references/diagnosis-rules.md",
  ]);
  assert.match(entry, /Never fetch a preloaded file again.*Read only missing files/);
  assert.match(entry, /Use the named rules in full, reusing any preloaded text/);
});

test("content and craft answers keep evidence and timing checks before delivery", () => {
  assert.match(entry, /Ground each editing decision in a timestamp or slide number/);
  assert.match(entry, /Never infer a continuous transition across an unobserved interval/);
  assert.match(entry, /acv_timing\.py answer` command on the saved text before replying/);
  for (const file of ["analysis/answer.md", "report/craft-teardown.md"]) {
    assert.ok(brief.includes("acv_timing.py answer --run '<run directory>' --answer " + file));
  }
  assert.ok(brief.includes("validate_creator_report.py report/craft-teardown.md --emit-report"));
});

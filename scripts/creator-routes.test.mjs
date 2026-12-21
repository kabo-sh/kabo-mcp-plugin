import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function document(skill, file = "SKILL.md") {
  const text = readFileSync(new URL(`../skills/${skill}/${file}`, import.meta.url), "utf8");
  return text.replace(/\s+/g, " ");
}

test("a review retains the printed download arguments and final report pointer", () => {
  const skill = "kabo-review-account";
  const entry = document(skill, "references/review-creator-account.md");
  assert.match(entry, /"delivery": "download".*collect_account_history/);
  assert.match(entry, /KABO_FINAL_REPLY_BEGIN.*KABO_FINAL_REPLY_END.*exact `creator_report:` line/);
  assert.match(entry, /references\/complete-review\.md/);
  assert.match(document(skill, "references/complete-review.md"), /arguments verbatim/);
});

test("comment-based ideas check tool availability and keep the staged workflow reachable", () => {
  const skill = "kabo-content-ideas";
  const entry = document(skill);
  assert.match(entry, /references\/comment-evidence\.md.*Check `get_research_capabilities` once/);
  assert.match(document(skill, "references/comment-evidence.md"), /youtube_list_comments/);
  assert.match(entry, /references\/run-stages\.md/);
  assert.match(document(skill, "references/run-stages.md"), /needs_revision/);
});

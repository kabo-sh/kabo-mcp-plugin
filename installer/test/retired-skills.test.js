"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { RETIRED_SKILLS, RETIRED_MANIFESTS, removeRetiredSkills } = require("../bin/retired-skills.js");

// The header of the 1.x Kabo Skill that kabo-make-video replaced (as shipped on the stable branch).
const RETIRED_SKILL_MD = [
  "---",
  "name: remake-viral-video",
  'description: "Have Kabo make a finished MP4: remake a reference video with the creator."',
  'compatibility: "Requires the Kabo MCP server at https://kabo.sh/mcp-pub with its video tools."',
  "---",
  "",
  "# Remake Viral Video",
  "",
].join("\n");

function skillsDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kabo-retired-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function writeSkill(dir, folder, text, extra = {}) {
  fs.mkdirSync(path.join(dir, folder, "scripts"), { recursive: true });
  fs.writeFileSync(path.join(dir, folder, "SKILL.md"), text);
  for (const [file, body] of Object.entries(extra)) {
    fs.mkdirSync(path.dirname(path.join(dir, folder, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, folder, file), body);
  }
}

test("only remake-viral-video is retired", () => {
  assert.deepEqual(RETIRED_SKILLS, ["remake-viral-video"]);
});

test("an upgrade removes the installer-owned remake-viral-video copy and keeps everything else", (t) => {
  const dir = skillsDir(t);
  writeSkill(dir, "remake-viral-video", RETIRED_SKILL_MD, {
    "scripts/static_host.py": "print(1)\n",
    "references/steps/plan.md": "# Plan\n",
  });
  writeSkill(dir, "kabo-make-video", "---\nname: kabo-make-video\n---\n# Kabo\n");
  writeSkill(dir, "my-own-skill", "---\nname: my-own-skill\n---\n# Mine\n");
  fs.writeFileSync(path.join(dir, "notes.txt"), "keep me\n");

  const { removed, skipped } = removeRetiredSkills(dir);

  assert.deepEqual(removed, [path.join(dir, "remake-viral-video")]);
  assert.deepEqual(skipped, []);
  assert.equal(fs.existsSync(path.join(dir, "remake-viral-video")), false);
  assert.deepEqual(fs.readdirSync(dir).sort(), ["kabo-make-video", "my-own-skill", "notes.txt"]);
  assert.equal(fs.readFileSync(path.join(dir, "notes.txt"), "utf8"), "keep me\n");
  assert.deepEqual(removeRetiredSkills(dir), { removed: [], skipped: [] }, "running again changes nothing");
});

test("a folder named remake-viral-video that is not the Kabo Skill is left alone", (t) => {
  const dir = skillsDir(t);
  // The user's own Skill under the same folder name, a folder without SKILL.md, and a header naming another Skill.
  writeSkill(dir, "remake-viral-video", "---\nname: remake-viral-video\ndescription: my personal remix helper\n---\n# Mine\n");
  assert.deepEqual(removeRetiredSkills(dir).removed, []);
  fs.rmSync(path.join(dir, "remake-viral-video", "SKILL.md"));
  assert.deepEqual(removeRetiredSkills(dir).removed, []);
  fs.writeFileSync(path.join(dir, "remake-viral-video", "SKILL.md"), "---\nname: something-else\n---\nKabo\n");
  assert.deepEqual(removeRetiredSkills(dir).removed, []);
  assert.ok(fs.existsSync(path.join(dir, "remake-viral-video", "scripts")));
});

test("a symlinked remake-viral-video is not followed or removed", (t) => {
  const dir = skillsDir(t);
  const elsewhere = skillsDir(t);
  writeSkill(elsewhere, "remake-viral-video", RETIRED_SKILL_MD);
  fs.symlinkSync(path.join(elsewhere, "remake-viral-video"), path.join(dir, "remake-viral-video"), "dir");
  assert.deepEqual(removeRetiredSkills(dir).removed, []);
  assert.ok(fs.existsSync(path.join(elsewhere, "remake-viral-video", "SKILL.md")));
});

test("Muse's kabo- prefixed folder is matched, and a dry run removes nothing", (t) => {
  const dir = skillsDir(t);
  writeSkill(dir, "kabo-remake-viral-video", RETIRED_SKILL_MD, { "skill.yaml": "name: kabo_remake_viral_video\n" });
  writeSkill(dir, "remake-viral-video-notes", RETIRED_SKILL_MD);
  const folderName = (name) => `kabo-${name}`;
  assert.deepEqual(removeRetiredSkills(dir, { folderName, dryRun: true }).removed, [path.join(dir, "kabo-remake-viral-video")]);
  assert.ok(fs.existsSync(path.join(dir, "kabo-remake-viral-video")));
  assert.deepEqual(removeRetiredSkills(dir, { folderName }), { removed: [path.join(dir, "kabo-remake-viral-video")], skipped: [] });
  assert.deepEqual(fs.readdirSync(dir), ["remake-viral-video-notes"]);
});

test("a missing skills folder is not an error", () => {
  assert.deepEqual(removeRetiredSkills(path.join(os.tmpdir(), "kabo-no-such-dir-" + process.pid)), { removed: [], skipped: [] });
});

// A full historical copy: every path from the released manifest, as main or stable shipped it.
function writeFullHistoricalCopy(dir, folder) {
  const files = {};
  for (const rel of RETIRED_MANIFESTS["remake-viral-video"]) if (rel !== "SKILL.md") files[rel] = `# ${rel}\n`;
  writeSkill(dir, folder, RETIRED_SKILL_MD, files);
}

test("the manifest holds every file main and stable shipped under skills/remake-viral-video", () => {
  const manifest = RETIRED_MANIFESTS["remake-viral-video"];
  for (const rel of ["SKILL.md", "scripts/static_host.py", "references/steps/plan.md", "references/workflows/narration.md"]) {
    assert.ok(manifest.has(rel), rel);
  }
});

test("a clean historical copy is removed, plain and Muse-prefixed, with Python and Finder byproducts", (t) => {
  const dir = skillsDir(t);
  writeFullHistoricalCopy(dir, "remake-viral-video");
  fs.mkdirSync(path.join(dir, "remake-viral-video", "scripts", "__pycache__"));
  fs.writeFileSync(path.join(dir, "remake-viral-video", "scripts", "__pycache__", "static_host.cpython-312.pyc"), "x");
  fs.writeFileSync(path.join(dir, "remake-viral-video", ".DS_Store"), "x");
  assert.deepEqual(removeRetiredSkills(dir), { removed: [path.join(dir, "remake-viral-video")], skipped: [] });
  assert.deepEqual(fs.readdirSync(dir), []);

  writeFullHistoricalCopy(dir, "kabo-remake-viral-video");
  fs.writeFileSync(path.join(dir, "kabo-remake-viral-video", "skill.yaml"), "name: kabo_remake_viral_video\n");
  const folderName = (name) => `kabo-${name}`;
  assert.deepEqual(removeRetiredSkills(dir, { folderName }).removed, [path.join(dir, "kabo-remake-viral-video")]);
  assert.deepEqual(fs.readdirSync(dir), []);
});

test("a symlinked SKILL.md is not followed and the folder is kept for review", (t) => {
  const dir = skillsDir(t);
  const elsewhere = skillsDir(t);
  fs.writeFileSync(path.join(elsewhere, "SKILL.md"), RETIRED_SKILL_MD);
  fs.mkdirSync(path.join(dir, "remake-viral-video"));
  fs.symlinkSync(path.join(elsewhere, "SKILL.md"), path.join(dir, "remake-viral-video", "SKILL.md"));
  const { removed, skipped } = removeRetiredSkills(dir);
  assert.deepEqual(removed, []);
  assert.deepEqual(skipped, [{ dir: path.join(dir, "remake-viral-video"), reason: "SKILL.md is a symlink" }]);
  assert.ok(fs.lstatSync(path.join(dir, "remake-viral-video", "SKILL.md")).isSymbolicLink());
  assert.equal(fs.readFileSync(path.join(elsewhere, "SKILL.md"), "utf8"), RETIRED_SKILL_MD);
});

test("a folder with an extra user-created file is not deleted and is reported for manual review", (t) => {
  const dir = skillsDir(t);
  writeFullHistoricalCopy(dir, "remake-viral-video");
  fs.writeFileSync(path.join(dir, "remake-viral-video", "my-notes.md"), "mine\n");
  const { removed, skipped } = removeRetiredSkills(dir);
  assert.deepEqual(removed, []);
  assert.equal(skipped.length, 1);
  assert.equal(skipped[0].dir, path.join(dir, "remake-viral-video"));
  assert.match(skipped[0].reason, /my-notes\.md/);
  assert.equal(fs.readFileSync(path.join(dir, "remake-viral-video", "my-notes.md"), "utf8"), "mine\n");
  assert.ok(fs.existsSync(path.join(dir, "remake-viral-video", "SKILL.md")));
  assert.ok(fs.existsSync(path.join(dir, "remake-viral-video", "scripts", "static_host.py")));
});

test("an extra folder, even an empty-looking one with a file, is not deleted", (t) => {
  const dir = skillsDir(t);
  writeSkill(dir, "remake-viral-video", RETIRED_SKILL_MD, { "drafts/take-2.md": "mine\n" });
  assert.deepEqual(removeRetiredSkills(dir).removed, []);
  assert.ok(fs.existsSync(path.join(dir, "remake-viral-video", "drafts", "take-2.md")));
});

test("a symlinked nested file or folder is not followed and nothing is deleted", (t) => {
  const dir = skillsDir(t);
  const elsewhere = skillsDir(t);
  fs.writeFileSync(path.join(elsewhere, "static_host.py"), "precious\n");
  writeSkill(dir, "remake-viral-video", RETIRED_SKILL_MD, { "references/steps/plan.md": "# Plan\n" });
  fs.symlinkSync(path.join(elsewhere, "static_host.py"), path.join(dir, "remake-viral-video", "scripts", "static_host.py"));
  let result = removeRetiredSkills(dir);
  assert.deepEqual(result.removed, []);
  assert.deepEqual(result.skipped[0].reason, "scripts/static_host.py is a symlink");
  assert.ok(fs.existsSync(path.join(dir, "remake-viral-video", "references", "steps", "plan.md")));
  assert.equal(fs.readFileSync(path.join(elsewhere, "static_host.py"), "utf8"), "precious\n");

  fs.unlinkSync(path.join(dir, "remake-viral-video", "scripts", "static_host.py"));
  fs.symlinkSync(elsewhere, path.join(dir, "remake-viral-video", "references", "formats"), "dir");
  result = removeRetiredSkills(dir);
  assert.deepEqual(result.removed, []);
  assert.deepEqual(result.skipped[0].reason, "references/formats is a symlink");
  assert.equal(fs.readFileSync(path.join(elsewhere, "static_host.py"), "utf8"), "precious\n");
});

test("a SKILL.md without the released Kabo header is the user's own and is left silently", (t) => {
  const dir = skillsDir(t);
  writeSkill(dir, "remake-viral-video", "---\nname: remake-viral-video\ndescription: Kabo-style remix, my own\n---\n# Kabo\n");
  assert.deepEqual(removeRetiredSkills(dir), { removed: [], skipped: [] });
  assert.ok(fs.existsSync(path.join(dir, "remake-viral-video", "SKILL.md")));
});

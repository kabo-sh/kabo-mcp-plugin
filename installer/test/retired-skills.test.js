"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { RETIRED_SKILLS, removeRetiredSkills } = require("../bin/retired-skills.js");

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
  for (const [file, body] of Object.entries(extra)) fs.writeFileSync(path.join(dir, folder, file), body);
}

test("only remake-viral-video is retired", () => {
  assert.deepEqual(RETIRED_SKILLS, ["remake-viral-video"]);
});

test("an upgrade removes the installer-owned remake-viral-video copy and keeps everything else", (t) => {
  const dir = skillsDir(t);
  writeSkill(dir, "remake-viral-video", RETIRED_SKILL_MD, { "scripts/upload.py": "print(1)\n" });
  writeSkill(dir, "kabo-make-video", "---\nname: kabo-make-video\n---\n# Kabo\n");
  writeSkill(dir, "my-own-skill", "---\nname: my-own-skill\n---\n# Mine\n");
  fs.writeFileSync(path.join(dir, "notes.txt"), "keep me\n");

  const removed = removeRetiredSkills(dir);

  assert.deepEqual(removed, [path.join(dir, "remake-viral-video")]);
  assert.equal(fs.existsSync(path.join(dir, "remake-viral-video")), false);
  assert.deepEqual(fs.readdirSync(dir).sort(), ["kabo-make-video", "my-own-skill", "notes.txt"]);
  assert.equal(fs.readFileSync(path.join(dir, "notes.txt"), "utf8"), "keep me\n");
  assert.deepEqual(removeRetiredSkills(dir), [], "running again changes nothing");
});

test("a folder named remake-viral-video that is not the Kabo Skill is left alone", (t) => {
  const dir = skillsDir(t);
  // The user's own Skill under the same folder name, a folder without SKILL.md, and a header naming another Skill.
  writeSkill(dir, "remake-viral-video", "---\nname: remake-viral-video\ndescription: my personal remix helper\n---\n# Mine\n");
  assert.deepEqual(removeRetiredSkills(dir), []);
  fs.rmSync(path.join(dir, "remake-viral-video", "SKILL.md"));
  assert.deepEqual(removeRetiredSkills(dir), []);
  fs.writeFileSync(path.join(dir, "remake-viral-video", "SKILL.md"), "---\nname: something-else\n---\nKabo\n");
  assert.deepEqual(removeRetiredSkills(dir), []);
  assert.ok(fs.existsSync(path.join(dir, "remake-viral-video", "scripts")));
});

test("a symlinked remake-viral-video is not followed or removed", (t) => {
  const dir = skillsDir(t);
  const elsewhere = skillsDir(t);
  writeSkill(elsewhere, "remake-viral-video", RETIRED_SKILL_MD);
  fs.symlinkSync(path.join(elsewhere, "remake-viral-video"), path.join(dir, "remake-viral-video"), "dir");
  assert.deepEqual(removeRetiredSkills(dir), []);
  assert.ok(fs.existsSync(path.join(elsewhere, "remake-viral-video", "SKILL.md")));
});

test("Muse's kabo- prefixed folder is matched, and a dry run removes nothing", (t) => {
  const dir = skillsDir(t);
  writeSkill(dir, "kabo-remake-viral-video", RETIRED_SKILL_MD, { "skill.yaml": "name: kabo_remake_viral_video\n" });
  writeSkill(dir, "remake-viral-video-notes", RETIRED_SKILL_MD);
  const folderName = (name) => `kabo-${name}`;
  assert.deepEqual(removeRetiredSkills(dir, { folderName, dryRun: true }), [path.join(dir, "kabo-remake-viral-video")]);
  assert.ok(fs.existsSync(path.join(dir, "kabo-remake-viral-video")));
  assert.deepEqual(removeRetiredSkills(dir, { folderName }), [path.join(dir, "kabo-remake-viral-video")]);
  assert.deepEqual(fs.readdirSync(dir), ["remake-viral-video-notes"]);
});

test("a missing skills folder is not an error", () => {
  assert.deepEqual(removeRetiredSkills(path.join(os.tmpdir(), "kabo-no-such-dir-" + process.pid)), []);
});

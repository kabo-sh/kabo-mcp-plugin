"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");
const { RETIRED_SKILLS, RETIRED_MANIFESTS, RETIRED_HASHES, removeRetiredSkills: removeWithHashes } = require("../bin/retired-skills.js");
const { museSkillYaml } = require("../bin/muse-skill.js");

const sha256 = (body) => crypto.createHash("sha256").update(body).digest("hex");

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

// Unit tests write small stand-in files, so they treat the bytes these helpers write at a released path as the
// released version. The real released hashes are exercised against git history at the end of this file.
let FAKE_RELEASED;
function resetFakeReleased() {
  FAKE_RELEASED = Object.fromEntries([...RETIRED_MANIFESTS["remake-viral-video"]].map((rel) => [rel, []]));
}
resetFakeReleased();
function release(rel, body) {
  if (FAKE_RELEASED[rel] && !FAKE_RELEASED[rel].includes(sha256(body))) FAKE_RELEASED[rel].push(sha256(body));
}
function removeRetiredSkills(target, options = {}) {
  return removeWithHashes(target, { releasedHashes: { "remake-viral-video": FAKE_RELEASED }, ...options });
}

function writeSkill(dir, folder, text, extra = {}) {
  fs.mkdirSync(path.join(dir, folder, "scripts"), { recursive: true });
  fs.writeFileSync(path.join(dir, folder, "SKILL.md"), text);
  release("SKILL.md", text);
  for (const [file, body] of Object.entries(extra)) {
    fs.mkdirSync(path.dirname(path.join(dir, folder, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, folder, file), body);
    release(file, body);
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
  writeSkill(dir, "kabo-remake-viral-video", RETIRED_SKILL_MD);
  writeMuseDescriptor(dir, "kabo-remake-viral-video");
  writeSkill(dir, "remake-viral-video-notes", RETIRED_SKILL_MD);
  const folderName = (name) => `kabo-${name}`;
  const muse = { folderName, allowMuseDescriptor: true };
  assert.deepEqual(removeRetiredSkills(dir, { ...muse, dryRun: true }).removed, [path.join(dir, "kabo-remake-viral-video")]);
  assert.ok(fs.existsSync(path.join(dir, "kabo-remake-viral-video")));
  assert.deepEqual(removeRetiredSkills(dir, muse), { removed: [path.join(dir, "kabo-remake-viral-video")], skipped: [] });
  assert.deepEqual(fs.readdirSync(dir), ["remake-viral-video-notes"]);
});

// The descriptor Muse's install writes next to the copied SKILL.md.
function writeMuseDescriptor(dir, folder) {
  fs.writeFileSync(path.join(dir, folder, "skill.yaml"), museSkillYaml("remake-viral-video", path.join(dir, folder)));
}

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

test("a clean historical copy is removed, plain and Muse-prefixed", (t) => {
  const dir = skillsDir(t);
  writeFullHistoricalCopy(dir, "remake-viral-video");
  assert.deepEqual(removeRetiredSkills(dir), { removed: [path.join(dir, "remake-viral-video")], skipped: [] });
  assert.deepEqual(fs.readdirSync(dir), []);

  writeFullHistoricalCopy(dir, "kabo-remake-viral-video");
  writeMuseDescriptor(dir, "kabo-remake-viral-video");
  const folderName = (name) => `kabo-${name}`;
  assert.deepEqual(removeRetiredSkills(dir, { folderName, allowMuseDescriptor: true }).removed, [
    path.join(dir, "kabo-remake-viral-video"),
  ]);
  assert.deepEqual(fs.readdirSync(dir), []);
});

test("unhashed __pycache__/*.pyc or .DS_Store bytes keep the folder for manual review, untouched", (t) => {
  const cases = [
    ["scripts/__pycache__/static_host.personal-copy.pyc", "personal bytecode"],
    ["scripts/__pycache__/static_host.cpython-312.pyc", "x"],
    [".DS_Store", "finder"],
    ["references/.DS_Store", "finder"],
  ];
  for (const [rel, body] of cases) {
    for (const muse of [false, true]) {
      const dir = skillsDir(t);
      const folder = muse ? "kabo-remake-viral-video" : "remake-viral-video";
      writeFullHistoricalCopy(dir, folder);
      if (muse) writeMuseDescriptor(dir, folder);
      const file = path.join(dir, folder, ...rel.split("/"));
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, body);
      const before = fs.readdirSync(path.join(dir, folder), { recursive: true }).sort();
      const options = muse ? { folderName: (name) => `kabo-${name}`, allowMuseDescriptor: true } : {};
      const { removed, skipped } = removeRetiredSkills(dir, options);
      assert.deepEqual(removed, [], rel);
      assert.equal(skipped.length, 1, rel);
      assert.equal(skipped[0].dir, path.join(dir, folder));
      assert.match(skipped[0].reason, /did not install/);
      assert.ok(skipped[0].reason.includes(rel.includes("__pycache__") ? "scripts/__pycache__" : rel), skipped[0].reason);
      assert.equal(fs.readFileSync(file, "utf8"), body);
      assert.deepEqual(fs.readdirSync(path.join(dir, folder), { recursive: true }).sort(), before);
    }
  }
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

test("a skill.yaml in a non-Muse remake-viral-video is the user's: the folder is kept for review", (t) => {
  const dir = skillsDir(t);
  writeFullHistoricalCopy(dir, "remake-viral-video");
  // Byte-identical to what Muse's install would write, but only Muse's install may treat it as Kabo's.
  writeMuseDescriptor(dir, "remake-viral-video");
  const { removed, skipped } = removeRetiredSkills(dir);
  assert.deepEqual(removed, []);
  assert.equal(skipped.length, 1);
  assert.match(skipped[0].reason, /contains files Kabo did not install \(skill\.yaml\)/);
  assert.ok(fs.existsSync(path.join(dir, "remake-viral-video", "skill.yaml")));
  assert.ok(fs.existsSync(path.join(dir, "remake-viral-video", "SKILL.md")));

  // A Muse-prefixed folder name without Muse's install (folderName alone) does not allow it either.
  writeFullHistoricalCopy(dir, "kabo-remake-viral-video");
  writeMuseDescriptor(dir, "kabo-remake-viral-video");
  assert.deepEqual(removeRetiredSkills(dir, { folderName: (name) => `kabo-${name}` }).removed, []);
  assert.ok(fs.existsSync(path.join(dir, "kabo-remake-viral-video", "skill.yaml")));
});

test("on Muse, a skill.yaml the user edited keeps the folder", (t) => {
  const dir = skillsDir(t);
  writeFullHistoricalCopy(dir, "kabo-remake-viral-video");
  writeMuseDescriptor(dir, "kabo-remake-viral-video");
  fs.appendFileSync(path.join(dir, "kabo-remake-viral-video", "skill.yaml"), "include_in_prompt: true\n");
  const { removed, skipped } = removeRetiredSkills(dir, { folderName: (name) => `kabo-${name}`, allowMuseDescriptor: true });
  assert.deepEqual(removed, []);
  assert.deepEqual(skipped, [
    { dir: path.join(dir, "kabo-remake-viral-video"), reason: "skill.yaml differs from the one the Kabo installer writes" },
  ]);
});

test("a released file the user edited by one byte keeps the folder, SKILL.md or a script", (t) => {
  const dir = skillsDir(t);
  for (const rel of ["SKILL.md", "scripts/static_host.py"]) {
    writeFullHistoricalCopy(dir, "remake-viral-video");
    const file = path.join(dir, "remake-viral-video", ...rel.split("/"));
    fs.appendFileSync(file, " ");
    const { removed, skipped } = removeRetiredSkills(dir);
    assert.deepEqual(removed, [], rel);
    assert.deepEqual(skipped, [
      { dir: path.join(dir, "remake-viral-video"), reason: `has files that differ from every released Kabo version (${rel})` },
    ]);
    assert.ok(fs.readFileSync(file, "utf8").endsWith(" "), rel);
    fs.rmSync(path.join(dir, "remake-viral-video"), { recursive: true });
  }
});

// ---------- Against the real released files (needs this repository's git history) ----------

const REPO = path.resolve(__dirname, "..", "..");
function git(...args) {
  const run = spawnSync("git", ["-C", REPO, ...args], { maxBuffer: 64 * 1024 * 1024 });
  return run.status === 0 ? run.stdout : null;
}
const STABLE = ["origin/stable", "stable"].find((ref) => git("rev-parse", "--verify", "--quiet", `${ref}^{commit}`));

// Writes the remake-viral-video folder exactly as `ref` shipped it.
function writeReleasedCopy(dir, folder, ref) {
  const listing = git("ls-tree", "-r", "-z", ref, "skills/remake-viral-video").toString("utf8").split("\0").filter(Boolean);
  for (const entry of listing) {
    const [meta, file] = entry.split("\t");
    const rel = file.slice("skills/remake-viral-video/".length);
    const dest = path.join(dir, folder, ...rel.split("/"));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, git("cat-file", "blob", meta.split(" ")[2]));
  }
}

test("the released hash set holds every version of every file ever shipped under skills/remake-viral-video", (t) => {
  const commits = git("log", "--all", "--format=%H", "--", "skills/remake-viral-video");
  if (!commits || !STABLE) return t.skip("needs the kabo-mcp-plugin git history with the stable branch");
  const blobs = new Map(); // "<blob> <rel>" -> first commit seen
  for (const commit of commits.toString("utf8").trim().split("\n")) {
    const listing = git("ls-tree", "-r", commit, "skills/remake-viral-video").toString("utf8").trim();
    for (const line of listing ? listing.split("\n") : []) {
      const [meta, file] = line.split("\t");
      const key = `${meta.split(" ")[2]} ${file.slice("skills/remake-viral-video/".length)}`;
      if (!blobs.has(key)) blobs.set(key, commit);
    }
  }
  const missing = [];
  for (const [key, commit] of blobs) {
    const [blob, rel] = key.split(" ");
    const hash = sha256(git("cat-file", "blob", blob));
    if (!(RETIRED_HASHES["remake-viral-video"][rel] || []).includes(hash)) missing.push(`${commit.slice(0, 9)} ${rel}`);
  }
  assert.ok(blobs.size >= Object.keys(RETIRED_HASHES["remake-viral-video"]).length);
  assert.deepEqual([...new Set(missing)], []);
});

test("the released stable copy is removed, plain and on Muse with its installer-written skill.yaml", (t) => {
  if (!STABLE) return t.skip("needs the kabo-mcp-plugin git history with the stable branch");
  const dir = skillsDir(t);
  writeReleasedCopy(dir, "remake-viral-video", STABLE);
  assert.deepEqual(removeWithHashes(dir), { removed: [path.join(dir, "remake-viral-video")], skipped: [] });
  assert.deepEqual(fs.readdirSync(dir), []);

  writeReleasedCopy(dir, "kabo-remake-viral-video", STABLE);
  writeMuseDescriptor(dir, "kabo-remake-viral-video");
  const muse = { folderName: (name) => `kabo-${name}`, allowMuseDescriptor: true };
  assert.deepEqual(removeWithHashes(dir, muse), { removed: [path.join(dir, "kabo-remake-viral-video")], skipped: [] });
  assert.deepEqual(fs.readdirSync(dir), []);
});

test("the released stable copy with a user-added skill.yaml on a non-Muse host is skipped", (t) => {
  if (!STABLE) return t.skip("needs the kabo-mcp-plugin git history with the stable branch");
  const dir = skillsDir(t);
  writeReleasedCopy(dir, "remake-viral-video", STABLE);
  fs.writeFileSync(path.join(dir, "remake-viral-video", "skill.yaml"), "name: my_remix\n");
  const { removed, skipped } = removeWithHashes(dir);
  assert.deepEqual(removed, []);
  assert.match(skipped[0].reason, /skill\.yaml/);
  assert.equal(fs.readFileSync(path.join(dir, "remake-viral-video", "skill.yaml"), "utf8"), "name: my_remix\n");
});

test("the released stable copy with SKILL.md or a script edited by one byte is skipped", (t) => {
  if (!STABLE) return t.skip("needs the kabo-mcp-plugin git history with the stable branch");
  const dir = skillsDir(t);
  for (const rel of ["SKILL.md", "scripts/static_host.py"]) {
    writeReleasedCopy(dir, "remake-viral-video", STABLE);
    const file = path.join(dir, "remake-viral-video", ...rel.split("/"));
    const bytes = fs.readFileSync(file);
    bytes[bytes.length - 1] ^= 1; // flip one bit of the last byte; the size stays the same
    fs.writeFileSync(file, bytes);
    const { removed, skipped } = removeWithHashes(dir);
    assert.deepEqual(removed, [], rel);
    assert.deepEqual(skipped, [
      { dir: path.join(dir, "remake-viral-video"), reason: `has files that differ from every released Kabo version (${rel})` },
    ]);
    assert.deepEqual(fs.readFileSync(file), bytes, rel);
    fs.rmSync(path.join(dir, "remake-viral-video"), { recursive: true });
  }
});

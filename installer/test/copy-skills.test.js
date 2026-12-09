"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { MANAGED_MARKER, installSkillFolder } = require("../bin/copy-skills.js");
const { museSkillYaml } = require("../bin/muse-skill.js");

function tmpDir(t, prefix = "kabo-copy-") {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function makeSkillSource(root, name, files) {
  const dir = path.join(root, name);
  fs.mkdirSync(dir, { recursive: true });
  for (const [rel, body] of Object.entries(files)) {
    const full = path.join(dir, ...rel.split("/"));
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, body);
  }
  return dir;
}

const V1_SKILL_MD = [
  "---",
  "name: demo-skill",
  'description: "Demo Kabo skill v1"',
  'compatibility: "Requires the Kabo MCP server at https://kabo.sh/mcp-pub."',
  "---",
  "",
  "# Demo v1",
  "",
].join("\n");

const V2_SKILL_MD = [
  "---",
  "name: demo-skill",
  'description: "Demo Kabo skill v2"',
  'compatibility: "Requires the Kabo MCP server at https://kabo.sh/mcp."',
  "---",
  "",
  "# Demo v2",
  "",
].join("\n");

test("fresh install stages files, writes .kabo-managed.json, and cleanly upgrades on next run", (t) => {
  const work = tmpDir(t);
  const target = path.join(work, "target");
  const srcV1 = makeSkillSource(path.join(work, "src-v1"), "demo-skill", {
    "SKILL.md": V1_SKILL_MD,
    "scripts/run.py": "print('v1')\n",
  });
  const srcV2 = makeSkillSource(path.join(work, "src-v2"), "demo-skill", {
    "SKILL.md": V2_SKILL_MD,
    "scripts/run.py": "print('v2')\n",
    "references/guide.md": "# Guide\n",
  });

  const first = installSkillFolder({ target, source: srcV1, name: "demo-skill" });
  assert.equal(first.status, "installed");
  const dest = path.join(target, "demo-skill");
  assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), V1_SKILL_MD);
  assert.ok(fs.existsSync(path.join(dest, MANAGED_MARKER)));

  const second = installSkillFolder({ target, source: srcV2, name: "demo-skill" });
  assert.equal(second.status, "replaced");
  assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), V2_SKILL_MD);
  assert.equal(fs.readFileSync(path.join(dest, "scripts", "run.py"), "utf8"), "print('v2')\n");
  assert.equal(fs.readFileSync(path.join(dest, "references", "guide.md"), "utf8"), "# Guide\n");
  // No leftover staging or backup folders in target.
  assert.deepEqual(fs.readdirSync(target), ["demo-skill"]);
});

test("Muse install writes skill.yaml, tracks it in .kabo-managed.json, and preserves user-edited skill.yaml", (t) => {
  const work = tmpDir(t);
  const target = path.join(work, "custom-skills");
  const srcV1 = makeSkillSource(path.join(work, "src-v1"), "demo-skill", { "SKILL.md": V1_SKILL_MD });
  const srcV2 = makeSkillSource(path.join(work, "src-v2"), "demo-skill", { "SKILL.md": V2_SKILL_MD });

  const first = installSkillFolder({
    target,
    source: srcV1,
    name: "demo-skill",
    folderName: "kabo-demo-skill",
    allowMuseDescriptor: true,
  });
  assert.equal(first.status, "installed");
  const dest = path.join(target, "kabo-demo-skill");
  assert.equal(fs.readFileSync(path.join(dest, "skill.yaml"), "utf8"), museSkillYaml("demo-skill", srcV1));

  // Unmodified Muse copy upgrades cleanly.
  const upgraded = installSkillFolder({
    target,
    source: srcV2,
    name: "demo-skill",
    folderName: "kabo-demo-skill",
    allowMuseDescriptor: true,
  });
  assert.equal(upgraded.status, "replaced");
  assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), V2_SKILL_MD);
  assert.equal(fs.readFileSync(path.join(dest, "skill.yaml"), "utf8"), museSkillYaml("demo-skill", srcV2));

  // Editing skill.yaml preserves the folder untouched.
  fs.appendFileSync(path.join(dest, "skill.yaml"), "include_in_prompt: true\n");
  const skipped = installSkillFolder({
    target,
    source: srcV1,
    name: "demo-skill",
    folderName: "kabo-demo-skill",
    allowMuseDescriptor: true,
  });
  assert.equal(skipped.status, "skipped");
  assert.match(skipped.reason, /locally modified files \(skill\.yaml\)/);
  assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), V2_SKILL_MD);
  assert.ok(fs.readFileSync(path.join(dest, "skill.yaml"), "utf8").includes("include_in_prompt: true"));
});

test("user edits or extra files in a managed Kabo skill folder prevent replacement and keep everything intact", (t) => {
  const work = tmpDir(t);
  const srcV1 = makeSkillSource(path.join(work, "src-v1"), "demo-skill", {
    "SKILL.md": V1_SKILL_MD,
    "scripts/run.py": "print('v1')\n",
  });
  const srcV2 = makeSkillSource(path.join(work, "src-v2"), "demo-skill", {
    "SKILL.md": V2_SKILL_MD,
    "scripts/run.py": "print('v2')\n",
  });

  // Case 1: edited file
  {
    const target = path.join(work, "t-edit");
    installSkillFolder({ target, source: srcV1, name: "demo-skill" });
    fs.appendFileSync(path.join(target, "demo-skill", "SKILL.md"), "\nMy custom note.\n");
    const res = installSkillFolder({ target, source: srcV2, name: "demo-skill" });
    assert.equal(res.status, "skipped");
    assert.match(res.reason, /locally modified files \(SKILL\.md\)/);
    assert.ok(fs.readFileSync(path.join(target, "demo-skill", "SKILL.md"), "utf8").includes("My custom note."));
  }

  // Case 2: extra user file
  {
    const target = path.join(work, "t-extra");
    installSkillFolder({ target, source: srcV1, name: "demo-skill" });
    fs.writeFileSync(path.join(target, "demo-skill", "my-notes.md"), "precious\n");
    const res = installSkillFolder({ target, source: srcV2, name: "demo-skill" });
    assert.equal(res.status, "skipped");
    assert.match(res.reason, /did not install \(my-notes\.md\)/);
    assert.equal(fs.readFileSync(path.join(target, "demo-skill", "my-notes.md"), "utf8"), "precious\n");
    assert.equal(fs.readFileSync(path.join(target, "demo-skill", "SKILL.md"), "utf8"), V1_SKILL_MD);
  }

  // Case 3: deleted installed file
  {
    const target = path.join(work, "t-missing");
    installSkillFolder({ target, source: srcV1, name: "demo-skill" });
    fs.unlinkSync(path.join(target, "demo-skill", "scripts", "run.py"));
    const res = installSkillFolder({ target, source: srcV2, name: "demo-skill" });
    assert.equal(res.status, "skipped");
    assert.match(res.reason, /missing installed files \(scripts\/run\.py\)/);
    assert.equal(fs.readFileSync(path.join(target, "demo-skill", "SKILL.md"), "utf8"), V1_SKILL_MD);
  }
});

test("an unrelated same-name skill folder is preserved untouched", (t) => {
  const work = tmpDir(t);
  const target = path.join(work, "target");
  const srcV2 = makeSkillSource(path.join(work, "src-v2"), "demo-skill", { "SKILL.md": V2_SKILL_MD });

  const dest = path.join(target, "demo-skill");
  fs.mkdirSync(dest, { recursive: true });
  const customSkill = "---\nname: demo-skill\ndescription: my personal skill\n---\n# Personal\n";
  fs.writeFileSync(path.join(dest, "SKILL.md"), customSkill);

  const res = installSkillFolder({ target, source: srcV2, name: "demo-skill" });
  assert.equal(res.status, "skipped");
  assert.match(res.reason, /not a Kabo demo-skill Skill/);
  assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), customSkill);
});

test("legacy 1.x copy without .kabo-managed.json upgrades cleanly when verified against git history, and skips if edited", (t) => {
  const work = tmpDir(t);
  const repo = path.join(work, "repo");
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: repo,
      stdio: "pipe",
      env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1" },
    });

  fs.mkdirSync(path.join(repo, "skills", "demo-skill", "scripts"), { recursive: true });
  fs.writeFileSync(path.join(repo, "skills", "demo-skill", "SKILL.md"), V1_SKILL_MD);
  fs.writeFileSync(path.join(repo, "skills", "demo-skill", "scripts", "run.py"), "print('v1')\n");
  git("init", "-q", "-b", "stable");
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "v1");

  // Advance repo to v2.
  fs.writeFileSync(path.join(repo, "skills", "demo-skill", "SKILL.md"), V2_SKILL_MD);
  fs.writeFileSync(path.join(repo, "skills", "demo-skill", "scripts", "run.py"), "print('v2')\n");
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "v2");

  const source = path.join(repo, "skills", "demo-skill");

  // Clean legacy v1 copy (even with CRLF line endings) upgrades to v2 and gains .kabo-managed.json.
  {
    const target = path.join(work, "t-clean-legacy");
    const dest = path.join(target, "demo-skill");
    fs.mkdirSync(path.join(dest, "scripts"), { recursive: true });
    fs.writeFileSync(path.join(dest, "SKILL.md"), V1_SKILL_MD.replace(/\n/g, "\r\n"));
    fs.writeFileSync(path.join(dest, "scripts", "run.py"), "print('v1')\r\n");

    const res = installSkillFolder({ target, source, name: "demo-skill", repoDir: repo });
    assert.equal(res.status, "replaced");
    assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), V2_SKILL_MD);
    assert.ok(fs.existsSync(path.join(dest, MANAGED_MARKER)));
  }

  // Edited legacy v1 copy is preserved untouched.
  {
    const target = path.join(work, "t-edited-legacy");
    const dest = path.join(target, "demo-skill");
    fs.mkdirSync(path.join(dest, "scripts"), { recursive: true });
    fs.writeFileSync(path.join(dest, "SKILL.md"), `${V1_SKILL_MD}\n# Local tweak\n`);
    fs.writeFileSync(path.join(dest, "scripts", "run.py"), "print('v1')\n");

    const res = installSkillFolder({ target, source, name: "demo-skill", repoDir: repo });
    assert.equal(res.status, "skipped");
    assert.match(res.reason, /differ from every released Kabo version \(SKILL\.md\)/);
    assert.ok(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8").includes("# Local tweak"));
  }
});

test("symlinked destination folder or nested symlink is never followed or deleted", (t) => {
  const work = tmpDir(t);
  const srcV2 = makeSkillSource(path.join(work, "src-v2"), "demo-skill", { "SKILL.md": V2_SKILL_MD });

  // Symlinked folder
  {
    const target = path.join(work, "t-link-dir");
    const elsewhere = path.join(work, "elsewhere");
    fs.mkdirSync(target, { recursive: true });
    fs.mkdirSync(elsewhere, { recursive: true });
    fs.writeFileSync(path.join(elsewhere, "SKILL.md"), V2_SKILL_MD);
    fs.symlinkSync(elsewhere, path.join(target, "demo-skill"), "dir");

    const res = installSkillFolder({ target, source: srcV2, name: "demo-skill" });
    assert.equal(res.status, "skipped");
    assert.equal(res.reason, "folder is a symlink");
    assert.ok(fs.lstatSync(path.join(target, "demo-skill")).isSymbolicLink());
    assert.equal(fs.readFileSync(path.join(elsewhere, "SKILL.md"), "utf8"), V2_SKILL_MD);
  }

  // Symlinked nested file inside managed folder
  {
    const target = path.join(work, "t-link-file");
    const elsewhere = path.join(work, "elsewhere-file.txt");
    fs.writeFileSync(elsewhere, "secret\n");
    installSkillFolder({ target, source: srcV2, name: "demo-skill" });
    fs.symlinkSync(elsewhere, path.join(target, "demo-skill", "link.txt"));

    const res = installSkillFolder({ target, source: srcV2, name: "demo-skill" });
    assert.equal(res.status, "skipped");
    assert.equal(res.reason, "link.txt is a symlink");
    assert.equal(fs.readFileSync(elsewhere, "utf8"), "secret\n");
  }
});

test("staged copy failure or swap failure leaves the existing working skill intact and cleans up temp dirs", (t) => {
  const work = tmpDir(t);
  const srcV1 = makeSkillSource(path.join(work, "src-v1"), "demo-skill", {
    "SKILL.md": V1_SKILL_MD,
    "scripts/run.py": "print('v1')\n",
  });
  const srcV2 = makeSkillSource(path.join(work, "src-v2"), "demo-skill", {
    "SKILL.md": V2_SKILL_MD,
    "scripts/run.py": "print('v2')\n",
  });

  // Failure mid-copy: existing v1 stays untouched.
  {
    const target = path.join(work, "t-copy-fail");
    installSkillFolder({ target, source: srcV1, name: "demo-skill" });
    assert.throws(
      () =>
        installSkillFolder({
          target,
          source: srcV2,
          name: "demo-skill",
          copyFn: (src, dst) => {
            fs.writeFileSync(path.join(dst, "partial.txt"), "half");
            throw new Error("ENOSPC simulated");
          },
        }),
      /ENOSPC simulated/,
    );
    assert.equal(fs.readFileSync(path.join(target, "demo-skill", "SKILL.md"), "utf8"), V1_SKILL_MD);
    assert.equal(fs.readFileSync(path.join(target, "demo-skill", "scripts", "run.py"), "utf8"), "print('v1')\n");
    assert.deepEqual(fs.readdirSync(target), ["demo-skill"]);
  }

  // Failure during second rename (swap): backup is rolled back to dest, existing v1 stays intact.
  {
    const target = path.join(work, "t-swap-fail");
    installSkillFolder({ target, source: srcV1, name: "demo-skill" });
    let calls = 0;
    assert.throws(
      () =>
        installSkillFolder({
          target,
          source: srcV2,
          name: "demo-skill",
          renameFn: (oldPath, newPath) => {
            calls += 1;
            if (calls === 2) throw new Error("EPERM simulated swap failure");
            fs.renameSync(oldPath, newPath);
          },
        }),
      /EPERM simulated swap failure/,
    );
    assert.equal(fs.readFileSync(path.join(target, "demo-skill", "SKILL.md"), "utf8"), V1_SKILL_MD);
    assert.equal(fs.readFileSync(path.join(target, "demo-skill", "scripts", "run.py"), "utf8"), "print('v1')\n");
    assert.deepEqual(fs.readdirSync(target), ["demo-skill"]);
  }
});

test("dryRun inspects without modifying disk", (t) => {
  const work = tmpDir(t);
  const target = path.join(work, "target");
  const srcV1 = makeSkillSource(path.join(work, "src-v1"), "demo-skill", { "SKILL.md": V1_SKILL_MD });

  const res = installSkillFolder({ target, source: srcV1, name: "demo-skill", dryRun: true });
  assert.equal(res.status, "installed");
  assert.equal(fs.existsSync(target), false);
});

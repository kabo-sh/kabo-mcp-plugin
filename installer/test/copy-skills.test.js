"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { MANAGED_MARKER, installSkillFolder, verifyCleanTrustedCheckout } = require("../bin/copy-skills.js");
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

test("legacy 1.x copy without .kabo-managed.json upgrades cleanly when verified against trusted release history, and skips if edited", (t) => {
  const work = tmpDir(t);
  const upstream = path.join(work, "upstream");
  const repo = path.join(work, "repo");
  const git = (cwd, ...args) =>
    execFileSync("git", args, {
      cwd,
      stdio: "pipe",
      env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1" },
    });

  fs.mkdirSync(path.join(upstream, "skills", "demo-skill", "scripts"), { recursive: true });
  fs.writeFileSync(path.join(upstream, "skills", "demo-skill", "SKILL.md"), V1_SKILL_MD);
  fs.writeFileSync(path.join(upstream, "skills", "demo-skill", "scripts", "run.py"), "print('v1')\n");
  git(upstream, "init", "-q", "-b", "stable");
  git(upstream, "add", "-A");
  git(upstream, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "v1");

  // Advance upstream to v2.
  fs.writeFileSync(path.join(upstream, "skills", "demo-skill", "SKILL.md"), V2_SKILL_MD);
  fs.writeFileSync(path.join(upstream, "skills", "demo-skill", "scripts", "run.py"), "print('v2')\n");
  git(upstream, "add", "-A");
  git(upstream, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "v2");

  // Clone just as the installer clones ~/kabo-mcp-plugin so refs/remotes/origin/stable exists.
  git(work, "clone", "-q", "--branch", "stable", "--single-branch", upstream, repo);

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

test("TOCTOU: edit saved into destination folder between pre-check and swap is never deleted", (t) => {
  const work = tmpDir(t);
  const srcV1 = makeSkillSource(path.join(work, "src-v1"), "demo-skill", {
    "SKILL.md": V1_SKILL_MD,
    "scripts/run.py": "print('v1')\n",
  });
  const srcV2 = makeSkillSource(path.join(work, "src-v2"), "demo-skill", {
    "SKILL.md": V2_SKILL_MD,
    "scripts/run.py": "print('v2')\n",
  });

  // Case 1: New draft saved during staging -> detected after moving to backup, restored to dest, draft intact!
  {
    const target = path.join(work, "t-toctou-restore");
    installSkillFolder({ target, source: srcV1, name: "demo-skill" });
    const dest = path.join(target, "demo-skill");
    const res = installSkillFolder({
      target,
      source: srcV2,
      name: "demo-skill",
      copyFn: (src, dst) => {
        fs.cpSync(src, dst, { recursive: true });
        // Simulate concurrent user save into destination between pre-check and swap.
        fs.writeFileSync(path.join(dest, "draft.md"), "my unsaved draft\n");
      },
    });
    assert.equal(res.status, "skipped");
    assert.match(res.reason, /draft\.md/);
    assert.match(res.reason, /restored/);
    assert.equal(fs.readFileSync(path.join(dest, "draft.md"), "utf8"), "my unsaved draft\n");
    assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), V1_SKILL_MD);
    // Staging temp dir cleaned up; no stray staging dirs left.
    assert.deepEqual(fs.readdirSync(target), ["demo-skill"]);
  }

  // Case 2: Concurrent edit + restore blocked because something else appeared at dest -> backup is RETAINED on disk!
  {
    const target = path.join(work, "t-toctou-retain");
    installSkillFolder({ target, source: srcV1, name: "demo-skill" });
    const dest = path.join(target, "demo-skill");
    const res = installSkillFolder({
      target,
      source: srcV2,
      name: "demo-skill",
      copyFn: (src, dst) => {
        fs.cpSync(src, dst, { recursive: true });
        fs.appendFileSync(path.join(dest, "SKILL.md"), "\n# Edited mid-upgrade\n");
      },
      renameFn: (oldPath, newPath) => {
        fs.renameSync(oldPath, newPath);
        // Simulate another process recreating dest immediately after dest -> backup rename.
        fs.mkdirSync(oldPath, { recursive: true });
      },
    });
    assert.equal(res.status, "skipped");
    assert.ok(res.retainedBackup && fs.existsSync(res.retainedBackup), "backup must be retained on disk");
    assert.match(res.reason, /manual recovery/);
    assert.ok(fs.readFileSync(path.join(res.retainedBackup, "SKILL.md"), "utf8").includes("# Edited mid-upgrade"));
  }
});

test("legacy ownership requires ONE complete release tree: partial or mixed-version folders are preserved", (t) => {
  const work = tmpDir(t);
  const upstream = path.join(work, "upstream");
  const repo = path.join(work, "repo");
  const git = (cwd, ...args) =>
    execFileSync("git", args, {
      cwd,
      stdio: "pipe",
      env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1" },
    });

  const SCRIPT_PACKAGING_V1 = [
    "---",
    "name: create-script-and-packaging",
    'description: "Script and packaging v1"',
    'compatibility: "Requires the Kabo MCP server at https://kabo.sh/mcp-pub."',
    "---",
    "",
    "# Script & Packaging v1",
    "",
  ].join("\n");
  const SCRIPT_PACKAGING_V2 = [
    "---",
    "name: create-script-and-packaging",
    'description: "Script and packaging v2"',
    'compatibility: "Requires the Kabo MCP server at https://kabo.sh/mcp."',
    "---",
    "",
    "# Script & Packaging v2",
    "",
  ].join("\n");

  fs.mkdirSync(path.join(upstream, "skills", "create-script-and-packaging", "scripts"), { recursive: true });
  fs.mkdirSync(path.join(upstream, "skills", "create-script-and-packaging", "references"), { recursive: true });
  fs.writeFileSync(path.join(upstream, "skills", "create-script-and-packaging", "SKILL.md"), SCRIPT_PACKAGING_V1);
  fs.writeFileSync(path.join(upstream, "skills", "create-script-and-packaging", "scripts", "pack.py"), "print('v1')\n");
  fs.writeFileSync(path.join(upstream, "skills", "create-script-and-packaging", "references", "guide.md"), "# Ref v1\n");
  git(upstream, "init", "-q", "-b", "stable");
  git(upstream, "add", "-A");
  git(upstream, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "v1");

  fs.writeFileSync(path.join(upstream, "skills", "create-script-and-packaging", "SKILL.md"), SCRIPT_PACKAGING_V2);
  fs.writeFileSync(path.join(upstream, "skills", "create-script-and-packaging", "scripts", "pack.py"), "print('v2')\n");
  fs.writeFileSync(path.join(upstream, "skills", "create-script-and-packaging", "references", "guide.md"), "# Ref v2\n");
  git(upstream, "add", "-A");
  git(upstream, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "v2");

  git(work, "clone", "-q", "--branch", "stable", "--single-branch", upstream, repo);

  const source = path.join(repo, "skills", "create-script-and-packaging");

  // Case 1: Marker-free partial create-script-and-packaging containing ONLY v1 SKILL.md (missing scripts & references) -> preserved!
  {
    const target = path.join(work, "t-partial");
    const dest = path.join(target, "create-script-and-packaging");
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, "SKILL.md"), SCRIPT_PACKAGING_V1);

    const res = installSkillFolder({ target, source, name: "create-script-and-packaging", repoDir: repo });
    assert.equal(res.status, "skipped");
    assert.match(res.reason, /missing files/);
    assert.deepEqual(fs.readdirSync(dest), ["SKILL.md"]);
    assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), SCRIPT_PACKAGING_V1);
  }

  // Case 2: Mixed-version tree (v1 SKILL.md + v2 scripts/pack.py + v1 references/guide.md) -> preserved!
  {
    const target = path.join(work, "t-mixed");
    const dest = path.join(target, "create-script-and-packaging");
    fs.mkdirSync(path.join(dest, "scripts"), { recursive: true });
    fs.mkdirSync(path.join(dest, "references"), { recursive: true });
    fs.writeFileSync(path.join(dest, "SKILL.md"), SCRIPT_PACKAGING_V1);
    fs.writeFileSync(path.join(dest, "scripts", "pack.py"), "print('v2')\n");
    fs.writeFileSync(path.join(dest, "references", "guide.md"), "# Ref v1\n");

    const res = installSkillFolder({ target, source, name: "create-script-and-packaging", repoDir: repo });
    assert.equal(res.status, "skipped");
    assert.match(res.reason, /single complete released Kabo version/);
    assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), SCRIPT_PACKAGING_V1);
    assert.equal(fs.readFileSync(path.join(dest, "scripts", "pack.py"), "utf8"), "print('v2')\n");
  }
});

test("Muse rejects symlinked skill.yaml in source or staging BEFORE writing, and rejects symlinked skills root", (t) => {
  const work = tmpDir(t);

  // Case 1: Symlinked skill.yaml in source tree -> rejected before copy/staging/writing; external target untouched!
  {
    const target = path.join(work, "t-src-link");
    const victim = path.join(work, "victim-src.txt");
    fs.writeFileSync(victim, "DO NOT OVERWRITE\n");
    const src = makeSkillSource(path.join(work, "src-link"), "demo-skill", { "SKILL.md": V2_SKILL_MD });
    fs.symlinkSync(victim, path.join(src, "skill.yaml"));

    assert.throws(
      () =>
        installSkillFolder({
          target,
          source: src,
          name: "demo-skill",
          folderName: "kabo-demo-skill",
          allowMuseDescriptor: true,
        }),
      /source Skill is invalid: skill\.yaml is a symlink/,
    );
    assert.equal(fs.readFileSync(victim, "utf8"), "DO NOT OVERWRITE\n");
    assert.equal(fs.existsSync(target), false);
  }

  // Case 2: Symlinked skill.yaml injected into staging before Muse descriptor write -> rejected before writing!
  {
    const target = path.join(work, "t-stage-link");
    const victim = path.join(work, "victim-stage.txt");
    fs.writeFileSync(victim, "STILL SAFE\n");
    const src = makeSkillSource(path.join(work, "src-clean"), "demo-skill", { "SKILL.md": V2_SKILL_MD });

    assert.throws(
      () =>
        installSkillFolder({
          target,
          source: src,
          name: "demo-skill",
          folderName: "kabo-demo-skill",
          allowMuseDescriptor: true,
          copyFn: (s, d) => {
            fs.cpSync(s, d, { recursive: true });
            fs.symlinkSync(victim, path.join(d, "skill.yaml"));
          },
        }),
      /staged Skill is invalid: skill\.yaml is a symlink/,
    );
    assert.equal(fs.readFileSync(victim, "utf8"), "STILL SAFE\n");
    assert.deepEqual(fs.readdirSync(target), []);
  }

  // Case 3: Symlinked destination skills root -> rejected before staging/writing; outside folder untouched!
  {
    const outside = path.join(work, "outside-root");
    fs.mkdirSync(outside, { recursive: true });
    const linkedRoot = path.join(work, "skills-root-link");
    fs.symlinkSync(outside, linkedRoot, "dir");
    const src = makeSkillSource(path.join(work, "src-root"), "demo-skill", { "SKILL.md": V2_SKILL_MD });

    const res = installSkillFolder({ target: linkedRoot, source: src, name: "demo-skill" });
    assert.equal(res.status, "skipped");
    assert.match(res.reason, /Skills folder is a symlink/);
    assert.deepEqual(fs.readdirSync(outside), []);
  }

  // Case 4: Symlinked parent of destination skills root -> rejected before creating/writing; outside folder untouched!
  {
    const outside = path.join(work, "outside-parent");
    fs.mkdirSync(outside, { recursive: true });
    const linkedParent = path.join(work, "parent-link");
    fs.symlinkSync(outside, linkedParent, "dir");
    const target = path.join(linkedParent, "skills");
    const src = makeSkillSource(path.join(work, "src-parent"), "demo-skill", { "SKILL.md": V2_SKILL_MD });

    const res = installSkillFolder({ target, source: src, name: "demo-skill" });
    assert.equal(res.status, "skipped");
    assert.match(res.reason, /Skills parent folder is a symlink/);
    assert.deepEqual(fs.readdirSync(outside), []);
  }
});

test("single-pass snapshot derives hashes from the exact verified bytes (no second read race)", (t) => {
  const work = tmpDir(t);
  const srcV1 = makeSkillSource(path.join(work, "src-v1"), "demo-skill", {
    "SKILL.md": V1_SKILL_MD,
    "scripts/run.py": "print('v1')\n",
  });
  const srcV2 = makeSkillSource(path.join(work, "src-v2"), "demo-skill", {
    "SKILL.md": V2_SKILL_MD,
    "scripts/run.py": "print('v2')\n",
  });

  // Case 1: Managed folder — simulate an edit saved immediately after SKILL.md is read for ownership verification.
  // Because the snapshot is built directly from the verified bytes (single pass), the edit NEVER enters the snapshot
  // and the post-move check catches it and restores the user's edited folder intact.
  {
    const target = path.join(work, "t-single-pass-managed");
    installSkillFolder({ target, source: srcV1, name: "demo-skill" });
    const dest = path.join(target, "demo-skill");
    const readCounts = new Map();
    const res = installSkillFolder({
      target,
      source: srcV2,
      name: "demo-skill",
      readFileFn: (filePath) => {
        const key = path.basename(filePath);
        readCounts.set(key, (readCounts.get(key) || 0) + 1);
        const buf = fs.readFileSync(filePath);
        if (key === "SKILL.md") {
          // Concurrent user edit right after ownership verification read completes!
          fs.appendFileSync(filePath, "\n# Saved right after verify read\n");
        }
        return buf;
      },
    });
    assert.equal(readCounts.get("SKILL.md"), 1, "SKILL.md must be read exactly once during verification");
    assert.equal(readCounts.get("run.py"), 1, "run.py must be read exactly once during verification");
    assert.equal(readCounts.get(MANAGED_MARKER), 1, "marker must be read exactly once during verification");
    assert.equal(res.status, "skipped");
    assert.match(res.reason, /modified during upgrade \(SKILL\.md\)/);
    assert.match(res.reason, /restored/);
    assert.ok(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8").includes("# Saved right after verify read"));
  }

  // Case 2: Legacy (marker-free) folder — same single-pass guarantee (SKILL.md read once, concurrent edit caught).
  {
    const target = path.join(work, "t-single-pass-legacy");
    const dest = path.join(target, "demo-skill");
    fs.mkdirSync(path.join(dest, "scripts"), { recursive: true });
    fs.writeFileSync(path.join(dest, "SKILL.md"), V2_SKILL_MD);
    fs.writeFileSync(path.join(dest, "scripts", "run.py"), "print('v2')\n");
    const readCounts = new Map();
    const res = installSkillFolder({
      target,
      source: srcV2,
      name: "demo-skill",
      readFileFn: (filePath) => {
        const key = path.basename(filePath);
        readCounts.set(key, (readCounts.get(key) || 0) + 1);
        const buf = fs.readFileSync(filePath);
        if (key === "SKILL.md") {
          fs.appendFileSync(filePath, "\n# Legacy concurrent edit\n");
        }
        return buf;
      },
    });
    assert.equal(readCounts.get("SKILL.md"), 1, "legacy SKILL.md must be read exactly once during verification");
    assert.equal(readCounts.get("run.py"), 1, "legacy run.py must be read exactly once during verification");
    assert.equal(res.status, "skipped");
    assert.match(res.reason, /modified during upgrade \(SKILL\.md\)/);
    assert.ok(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8").includes("# Legacy concurrent edit"));
  }
});

test("legacy ownership ignores unpushed local branches, local-only v* tags, and stashes, trusting only upstream remote release refs", (t) => {
  const work = tmpDir(t);
  const upstream = path.join(work, "upstream");
  const repo = path.join(work, "repo");
  const git = (cwd, ...args) =>
    execFileSync("git", args, {
      cwd,
      stdio: "pipe",
      env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1" },
    });

  const V_TAG_SKILL_MD = V1_SKILL_MD.replace("# Demo v1", "# Demo tagged v0.9.0");
  const V_LOCAL_BRANCH_MD = V1_SKILL_MD.replace("# Demo v1", "# Demo unpushed local branch");
  const V_LOCAL_TAG_MD = V1_SKILL_MD.replace("# Demo v1", "# Demo unpushed local v-tag");
  const V_STASH_MD = V1_SKILL_MD.replace("# Demo v1", "# Demo local git stash");

  // Seed upstream with v0.9.0 (tagged) -> v2 on stable.
  fs.mkdirSync(path.join(upstream, "skills", "demo-skill"), { recursive: true });
  fs.writeFileSync(path.join(upstream, "skills", "demo-skill", "SKILL.md"), V_TAG_SKILL_MD);
  git(upstream, "init", "-q", "-b", "stable");
  git(upstream, "add", "-A");
  git(upstream, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "v0.9.0");
  git(upstream, "tag", "v0.9.0");

  fs.writeFileSync(path.join(upstream, "skills", "demo-skill", "SKILL.md"), V2_SKILL_MD);
  git(upstream, "add", "-A");
  git(upstream, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "v2");

  // Clone into reusable checkout `repo` (like ~/kabo-mcp-plugin).
  git(work, "clone", "-q", "--branch", "stable", "--single-branch", upstream, repo);

  // Create an unpushed local branch commit in `repo`.
  git(repo, "checkout", "-q", "-b", "local-wip");
  fs.writeFileSync(path.join(repo, "skills", "demo-skill", "SKILL.md"), V_LOCAL_BRANCH_MD);
  git(repo, "add", "-A");
  git(repo, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "local wip");

  // Create a local-only v* tag pointing to an unpushed commit (never pushed to origin/stable or origin/main).
  fs.writeFileSync(path.join(repo, "skills", "demo-skill", "SKILL.md"), V_LOCAL_TAG_MD);
  git(repo, "add", "-A");
  git(repo, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "local unpushed v9.9.9");
  git(repo, "tag", "v9.9.9");
  git(repo, "checkout", "-q", "stable");

  // Create a local stash entry in `repo`.
  fs.writeFileSync(path.join(repo, "skills", "demo-skill", "SKILL.md"), V_STASH_MD);
  git(repo, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "stash", "push", "-q", "-m", "local stash");

  const source = path.join(repo, "skills", "demo-skill");

  // 1. Folder matching ONLY the unpushed local branch commit MUST NOT be treated as installer-owned!
  {
    const target = path.join(work, "t-local-branch");
    const dest = path.join(target, "demo-skill");
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, "SKILL.md"), V_LOCAL_BRANCH_MD);

    const res = installSkillFolder({ target, source, name: "demo-skill", repoDir: repo });
    assert.equal(res.status, "skipped");
    assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), V_LOCAL_BRANCH_MD);
  }

  // 2. Folder matching ONLY a local-only v* tag pointing to an unpushed commit MUST NOT authorize replacement!
  {
    const target = path.join(work, "t-local-v-tag");
    const dest = path.join(target, "demo-skill");
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, "SKILL.md"), V_LOCAL_TAG_MD);

    const res = installSkillFolder({ target, source, name: "demo-skill", repoDir: repo });
    assert.equal(res.status, "skipped");
    assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), V_LOCAL_TAG_MD);
  }

  // 3. Folder matching ONLY the local git stash commit MUST NOT be treated as installer-owned!
  {
    const target = path.join(work, "t-stash");
    const dest = path.join(target, "demo-skill");
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, "SKILL.md"), V_STASH_MD);

    const res = installSkillFolder({ target, source, name: "demo-skill", repoDir: repo });
    assert.equal(res.status, "skipped");
    assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), V_STASH_MD);
  }

  // 4. Folder matching the trusted release tag reachable from origin/stable (v0.9.0) upgrades cleanly!
  {
    const target = path.join(work, "t-trusted-tag");
    const dest = path.join(target, "demo-skill");
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, "SKILL.md"), V_TAG_SKILL_MD);

    const res = installSkillFolder({ target, source, name: "demo-skill", repoDir: repo });
    assert.equal(res.status, "replaced");
    assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), V2_SKILL_MD);
  }
});

test("dirty or untrusted reused clone working-tree bytes do NOT authorize replacing a legacy skill", (t) => {
  const work = tmpDir(t);
  const upstream = path.join(work, "upstream");
  const git = (cwd, ...args) =>
    execFileSync("git", args, {
      cwd,
      stdio: "pipe",
      env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1" },
    });

  const USER_CUSTOM_MD = V2_SKILL_MD.replace("# Demo v2", "# User customized skill");

  fs.mkdirSync(path.join(upstream, "skills", "demo-skill"), { recursive: true });
  fs.writeFileSync(path.join(upstream, "skills", "demo-skill", "SKILL.md"), V2_SKILL_MD);
  git(upstream, "init", "-q", "-b", "stable");
  git(upstream, "add", "-A");
  git(upstream, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "v2");

  // Case 1: Reused clone has dirty working-tree modification matching the user's customized skill.
  {
    const repo = path.join(work, "repo-dirty");
    git(work, "clone", "-q", "--branch", "stable", "--single-branch", upstream, repo);
    const source = path.join(repo, "skills", "demo-skill");
    fs.writeFileSync(path.join(source, "SKILL.md"), USER_CUSTOM_MD);

    const target = path.join(work, "t-dirty-working-tree");
    const dest = path.join(target, "demo-skill");
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, "SKILL.md"), USER_CUSTOM_MD);

    const res = installSkillFolder({ target, source, name: "demo-skill", repoDir: repo });
    assert.equal(res.status, "skipped");
    assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), USER_CUSTOM_MD);

    // Even if repoDir is omitted, enclosing dirty git repo must NOT certify working-tree bytes!
    const resNoRepoDir = installSkillFolder({ target, source, name: "demo-skill" });
    assert.equal(resNoRepoDir.status, "skipped");
    assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), USER_CUSTOM_MD);
  }

  // Case 2: Reused clone has an untracked file matching an extra file in the user's skill folder.
  {
    const repo = path.join(work, "repo-untracked");
    git(work, "clone", "-q", "--branch", "stable", "--single-branch", upstream, repo);
    const source = path.join(repo, "skills", "demo-skill");
    fs.writeFileSync(path.join(source, "notes.md"), "user notes\n");

    const target = path.join(work, "t-untracked");
    const dest = path.join(target, "demo-skill");
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, "SKILL.md"), V2_SKILL_MD);
    fs.writeFileSync(path.join(dest, "notes.md"), "user notes\n");

    const res = installSkillFolder({ target, source, name: "demo-skill", repoDir: repo });
    assert.equal(res.status, "skipped");
    assert.equal(fs.readFileSync(path.join(dest, "notes.md"), "utf8"), "user notes\n");
  }

  // Case 3: Reused clone is clean on disk, but HEAD is an unpushed local commit ahead of origin/stable.
  {
    const repo = path.join(work, "repo-unpushed-head");
    git(work, "clone", "-q", "--branch", "stable", "--single-branch", upstream, repo);
    const source = path.join(repo, "skills", "demo-skill");
    fs.writeFileSync(path.join(source, "SKILL.md"), USER_CUSTOM_MD);
    git(repo, "add", "-A");
    git(repo, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "unpushed local commit");

    const target = path.join(work, "t-unpushed-head");
    const dest = path.join(target, "demo-skill");
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, "SKILL.md"), USER_CUSTOM_MD);

    const res = installSkillFolder({ target, source, name: "demo-skill", repoDir: repo });
    assert.equal(res.status, "skipped");
    assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), USER_CUSTOM_MD);
  }
});

test("rejects non-system symlink ancestors two or more levels above destination skills root (existing and missing)", (t) => {
  const work = tmpDir(t);
  const src = makeSkillSource(path.join(work, "src"), "demo-skill", { "SKILL.md": V2_SKILL_MD });

  // Case 1: Symlink two levels above an EXISTING skills root (grandparent-link/sub/skills).
  {
    const outside = path.join(work, "outside-existing");
    fs.mkdirSync(path.join(outside, "sub", "skills"), { recursive: true });
    const grandparentLink = path.join(work, "grandparent-existing-link");
    fs.symlinkSync(outside, grandparentLink, "dir");
    const target = path.join(grandparentLink, "sub", "skills");

    const res = installSkillFolder({ target, source: src, name: "demo-skill" });
    assert.equal(res.status, "skipped");
    assert.match(res.reason, /Skills ancestor folder is a symlink/);
    assert.deepEqual(fs.readdirSync(path.join(outside, "sub", "skills")), []);
  }

  // Case 2: Symlink two levels above a MISSING skills root where intermediate dir exists (grandparent-link/sub/skills).
  {
    const outside = path.join(work, "outside-partial");
    fs.mkdirSync(path.join(outside, "sub"), { recursive: true });
    const grandparentLink = path.join(work, "grandparent-partial-link");
    fs.symlinkSync(outside, grandparentLink, "dir");
    const target = path.join(grandparentLink, "sub", "skills");

    const res = installSkillFolder({ target, source: src, name: "demo-skill" });
    assert.equal(res.status, "skipped");
    assert.match(res.reason, /Skills ancestor folder is a symlink/);
    assert.equal(fs.existsSync(path.join(outside, "sub", "skills")), false);
  }

  // Case 3: Symlink two levels above a MISSING skills root where neither intermediate nor skills dir exists.
  {
    const outside = path.join(work, "outside-missing");
    fs.mkdirSync(outside, { recursive: true });
    const grandparentLink = path.join(work, "grandparent-missing-link");
    fs.symlinkSync(outside, grandparentLink, "dir");
    const target = path.join(grandparentLink, "sub", "skills");

    const res = installSkillFolder({ target, source: src, name: "demo-skill" });
    assert.equal(res.status, "skipped");
    assert.match(res.reason, /Skills ancestor folder is a symlink/);
    assert.deepEqual(fs.readdirSync(outside), []);
  }
});

test("P1-5a: trustedReleaseRefs rejects slash descendants like refs/remotes/origin/stable/evil and refs/remotes/origin/main/evil", (t) => {
  const work = tmpDir(t);
  const upstream = path.join(work, "upstream");
  const git = (cwd, ...args) =>
    execFileSync("git", args, {
      cwd,
      stdio: "pipe",
      env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1" },
    });

  const USER_CUSTOM_MD = V2_SKILL_MD.replace("# Demo v2", "# User customized skill");

  fs.mkdirSync(path.join(upstream, "skills", "demo-skill"), { recursive: true });
  fs.writeFileSync(path.join(upstream, "skills", "demo-skill", "SKILL.md"), V2_SKILL_MD);
  git(upstream, "init", "-q", "-b", "stable");
  git(upstream, "add", "-A");
  git(upstream, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "v2");

  // Case 1: Only refs/remotes/origin/stable/evil exists (pointing at an unpushed commit with user's custom content).
  {
    const repo = path.join(work, "repo-stable-evil");
    git(work, "clone", "-q", "--branch", "stable", "--single-branch", upstream, repo);
    const source = path.join(repo, "skills", "demo-skill");
    fs.writeFileSync(path.join(source, "SKILL.md"), USER_CUSTOM_MD);
    git(repo, "add", "-A");
    git(repo, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "evil commit");
    git(repo, "update-ref", "-d", "refs/remotes/origin/stable");
    git(repo, "update-ref", "refs/remotes/origin/stable/evil", "HEAD");

    const checkout = verifyCleanTrustedCheckout(repo);
    assert.equal(checkout.ok, false, "refs/remotes/origin/stable/evil must NEVER be treated as a trusted release ref");

    const target = path.join(work, "t-stable-evil");
    const dest = path.join(target, "demo-skill");
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, "SKILL.md"), USER_CUSTOM_MD);

    const res = installSkillFolder({ target, source, name: "demo-skill", repoDir: repo });
    assert.equal(res.status, "skipped");
    assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), USER_CUSTOM_MD);
  }

  // Case 2: Valid refs/remotes/origin/stable exists, plus refs/remotes/origin/main/evil pointing at an unpushed commit.
  {
    const repo = path.join(work, "repo-main-evil");
    git(work, "clone", "-q", "--branch", "stable", "--single-branch", upstream, repo);
    const source = path.join(repo, "skills", "demo-skill");
    fs.writeFileSync(path.join(source, "SKILL.md"), USER_CUSTOM_MD);
    git(repo, "add", "-A");
    git(repo, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "evil main descendant");
    git(repo, "update-ref", "refs/remotes/origin/main/evil", "HEAD");

    const checkout = verifyCleanTrustedCheckout(repo);
    assert.equal(checkout.ok, false, "refs/remotes/origin/main/evil must NEVER match HEAD as a trusted release ref");

    // Reset working tree to clean origin/stable, but keep refs/remotes/origin/main/evil in git refs.
    // releasedGitTrees must ALSO exclude refs/remotes/origin/main/evil so USER_CUSTOM_MD is NOT certified!
    git(repo, "reset", "--hard", "refs/remotes/origin/stable");
    assert.equal(verifyCleanTrustedCheckout(repo).ok, true);

    const target = path.join(work, "t-main-evil");
    const dest = path.join(target, "demo-skill");
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, "SKILL.md"), USER_CUSTOM_MD);

    const res = installSkillFolder({ target, source, name: "demo-skill", repoDir: repo });
    assert.equal(res.status, "skipped");
    assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), USER_CUSTOM_MD);
  }
});

test("P1-5b: verifyCleanTrustedCheckout and legacy replacement reject assume-unchanged and skip-worktree modifications", (t) => {
  const work = tmpDir(t);
  const upstream = path.join(work, "upstream");
  const git = (cwd, ...args) =>
    execFileSync("git", args, {
      cwd,
      stdio: "pipe",
      encoding: "utf8",
      env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1" },
    });

  const USER_CUSTOM_MD = V2_SKILL_MD.replace("# Demo v2", "# User customized skill");

  fs.mkdirSync(path.join(upstream, "skills", "demo-skill"), { recursive: true });
  fs.writeFileSync(path.join(upstream, "skills", "demo-skill", "SKILL.md"), V2_SKILL_MD);
  git(upstream, "init", "-q", "-b", "stable");
  git(upstream, "add", "-A");
  git(upstream, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "v2");

  // Case 1: --assume-unchanged hides modified skills/demo-skill/SKILL.md from git status.
  {
    const repo = path.join(work, "repo-assume-unchanged");
    git(work, "clone", "-q", "--branch", "stable", "--single-branch", upstream, repo);
    const source = path.join(repo, "skills", "demo-skill");
    git(repo, "update-index", "--assume-unchanged", "skills/demo-skill/SKILL.md");
    fs.writeFileSync(path.join(source, "SKILL.md"), USER_CUSTOM_MD);

    // Confirm git status is blind to this modification.
    assert.equal(git(repo, "status", "--porcelain=v1").trim(), "");

    const checkout = verifyCleanTrustedCheckout(repo);
    assert.equal(checkout.ok, false, "assume-unchanged modification must fail verifyCleanTrustedCheckout");

    const target = path.join(work, "t-assume-unchanged");
    const dest = path.join(target, "demo-skill");
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, "SKILL.md"), USER_CUSTOM_MD);

    const res = installSkillFolder({ target, source, name: "demo-skill", repoDir: repo });
    assert.equal(res.status, "skipped");
    assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), USER_CUSTOM_MD);
  }

  // Case 2: --skip-worktree hides modified skills/demo-skill/SKILL.md from git status.
  {
    const repo = path.join(work, "repo-skip-worktree");
    git(work, "clone", "-q", "--branch", "stable", "--single-branch", upstream, repo);
    const source = path.join(repo, "skills", "demo-skill");
    git(repo, "update-index", "--skip-worktree", "skills/demo-skill/SKILL.md");
    fs.writeFileSync(path.join(source, "SKILL.md"), USER_CUSTOM_MD);

    assert.equal(git(repo, "status", "--porcelain=v1").trim(), "");

    const checkout = verifyCleanTrustedCheckout(repo);
    assert.equal(checkout.ok, false, "skip-worktree modification must fail verifyCleanTrustedCheckout");

    const target = path.join(work, "t-skip-worktree");
    const dest = path.join(target, "demo-skill");
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, "SKILL.md"), USER_CUSTOM_MD);

    const res = installSkillFolder({ target, source, name: "demo-skill", repoDir: repo });
    assert.equal(res.status, "skipped");
    assert.equal(fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"), USER_CUSTOM_MD);
  }
});

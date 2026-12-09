"use strict";

const { spawnSync } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { museSkillYaml, skillFrontmatter } = require("./muse-skill.js");

// Marker file written inside every skill folder copied by this installer, recording the exact SHA-256 of every
// file the installer placed there. On a later update, a destination folder is replaced only when every file and
// subdirectory inside it matches either this manifest or an unmodified released Kabo version; anything with user
// edits, extra files, symlinks, or an unrelated SKILL.md is left untouched for manual review.
const MANAGED_MARKER = ".kabo-managed.json";
const MUSE_DESCRIPTOR = "skill.yaml";

function sha256Buffer(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function sha256File(file) {
  return sha256Buffer(fs.readFileSync(file));
}

function gitBlobSha1(buf) {
  return crypto.createHash("sha1").update(`blob ${buf.length}\0`).update(buf).digest("hex");
}

// Walks `dir` without following symlinks. Returns { files, dirs } (relative POSIX paths) or { reason } on any
// symlink, non-regular file or unreadable entry.
function walkRegularTree(dir) {
  const files = [];
  const dirs = [];
  const stack = [""];
  while (stack.length) {
    const rel = stack.pop();
    const abs = rel ? path.join(dir, ...rel.split("/")) : dir;
    let entries;
    try {
      entries = fs.readdirSync(abs, { withFileTypes: true });
    } catch (error) {
      return { reason: `could not read ${rel || "."}: ${error.code || error.message}` };
    }
    for (const entry of entries) {
      const childRel = rel ? `${rel}/${entry.name}` : entry.name;
      let stat;
      try {
        stat = fs.lstatSync(path.join(abs, entry.name));
      } catch (error) {
        return { reason: `could not inspect ${childRel}: ${error.code || error.message}` };
      }
      if (stat.isSymbolicLink()) return { reason: `${childRel} is a symlink` };
      if (stat.isDirectory()) {
        dirs.push(childRel);
        stack.push(childRel);
      } else if (stat.isFile()) {
        files.push(childRel);
      } else {
        return { reason: `${childRel} is not a regular file` };
      }
    }
  }
  return { files: files.sort(), dirs: dirs.sort() };
}

function isParentOfAny(rel, paths) {
  const prefix = `${rel}/`;
  for (const p of paths) if (p.startsWith(prefix)) return true;
  return false;
}

function isSafeRelPath(rel) {
  if (typeof rel !== "string" || !rel || rel === MANAGED_MARKER) return false;
  if (rel.startsWith("/") || rel.endsWith("/") || rel.includes("\\")) return false;
  return !rel.split("/").some((part) => !part || part === "." || part === "..");
}

// Parses `.kabo-managed.json` if present and valid.
function verifyManagedManifest(dir, name, tree) {
  const markerPath = path.join(dir, MANAGED_MARKER);
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(markerPath, "utf8"));
  } catch {
    return { ok: false, reason: `${MANAGED_MARKER} is not valid JSON` };
  }
  if (
    !raw ||
    typeof raw !== "object" ||
    raw.managedBy !== "kabo-sh" ||
    raw.schemaVersion !== 1 ||
    raw.skill !== name ||
    !raw.files ||
    typeof raw.files !== "object" ||
    Array.isArray(raw.files)
  ) {
    return { ok: false, reason: `${MANAGED_MARKER} does not match an installer-managed ${name} copy` };
  }
  const manifestPaths = Object.keys(raw.files);
  for (const rel of manifestPaths) {
    if (!isSafeRelPath(rel) || typeof raw.files[rel] !== "string" || !/^[0-9a-f]{64}$/.test(raw.files[rel])) {
      return { ok: false, reason: `${MANAGED_MARKER} contains an invalid entry` };
    }
  }
  const manifestSet = new Set(manifestPaths);
  if (!manifestSet.has("SKILL.md")) {
    return { ok: false, reason: `${MANAGED_MARKER} does not list SKILL.md` };
  }
  const actualFiles = tree.files.filter((f) => f !== MANAGED_MARKER);
  const extraFiles = actualFiles.filter((f) => !manifestSet.has(f));
  const extraDirs = tree.dirs.filter((d) => !isParentOfAny(d, manifestPaths)).map((d) => `${d}/`);
  const extra = [...extraFiles, ...extraDirs].sort();
  if (extra.length) {
    const shown = extra.slice(0, 3).join(", ");
    return { ok: false, reason: `contains files Kabo did not install (${shown}${extra.length > 3 ? ", ..." : ""})` };
  }
  const actualSet = new Set(actualFiles);
  const missing = manifestPaths.filter((f) => !actualSet.has(f)).sort();
  if (missing.length) {
    const shown = missing.slice(0, 3).join(", ");
    return { ok: false, reason: `is missing installed files (${shown}${missing.length > 3 ? ", ..." : ""})` };
  }
  const modified = [];
  for (const rel of actualFiles) {
    let hash;
    try {
      hash = sha256File(path.join(dir, ...rel.split("/")));
    } catch (error) {
      return { ok: false, reason: `could not read ${rel}: ${error.code || error.message}` };
    }
    if (hash !== raw.files[rel]) modified.push(rel);
  }
  if (modified.length) {
    const shown = modified.slice(0, 3).join(", ");
    return { ok: false, reason: `has locally modified files (${shown}${modified.length > 3 ? ", ..." : ""})` };
  }
  return { ok: true };
}

// Collects the union of git blob SHA-1s per relative path under `skills/<name>` across all commits in `repoDir`.
// Used to verify unmodified legacy (pre-marker) Kabo skill copies when upgrading from 1.x to 2.x.
function releasedGitBlobs(repoDir, name) {
  if (!repoDir || !fs.existsSync(path.join(repoDir, ".git"))) return null;
  const skillPrefix = `skills/${name}/`;
  const log = spawnSync("git", ["-C", repoDir, "log", "--all", "--format=%H", "--", `skills/${name}`], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  if (log.error || log.status !== 0) return null;
  const commits = log.stdout.trim().split("\n").filter(Boolean);
  if (!commits.length) return null;
  const blobsByPath = new Map();
  for (const commit of commits) {
    const tree = spawnSync("git", ["-C", repoDir, "ls-tree", "-r", "-z", commit, `skills/${name}`], {
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    });
    if (tree.error || tree.status !== 0) continue;
    for (const entry of tree.stdout.split("\0").filter(Boolean)) {
      const tab = entry.indexOf("\t");
      if (tab < 0) continue;
      const meta = entry.slice(0, tab).split(" ");
      const file = entry.slice(tab + 1);
      if (meta[1] !== "blob" || !file.startsWith(skillPrefix)) continue;
      const rel = file.slice(skillPrefix.length);
      if (!blobsByPath.has(rel)) blobsByPath.set(rel, new Set());
      blobsByPath.get(rel).add(meta[2]);
    }
  }
  return blobsByPath.size ? blobsByPath : null;
}

function matchesExpectedMuseDescriptor(dir, name) {
  try {
    const content = fs.readFileSync(path.join(dir, MUSE_DESCRIPTOR), "utf8");
    return content === museSkillYaml(name, dir);
  } catch {
    return false;
  }
}

// Verifies a legacy copy (one without `.kabo-managed.json`) against either the incoming `source` tree or the
// git history in `repoDir`. Every file must be byte-identical to a known Kabo file (plus Muse's exact skill.yaml
// when `allowMuseDescriptor` is true) and SKILL.md must carry the Kabo header.
function verifyLegacyCopy(dir, name, source, tree, { allowMuseDescriptor = false, repoDir } = {}) {
  if (!tree.files.includes("SKILL.md")) {
    return { ok: false, reason: "existing folder has no SKILL.md" };
  }
  let meta;
  try {
    meta = skillFrontmatter(path.join(dir, "SKILL.md"));
  } catch (error) {
    return { ok: false, reason: `could not read SKILL.md: ${error.code || error.message}` };
  }
  if (meta.name !== name || !/\bKabo\b/.test(meta.compatibility || "")) {
    return { ok: false, reason: `existing folder is not a Kabo ${name} Skill` };
  }

  const hasMuseDescriptor = tree.files.includes(MUSE_DESCRIPTOR);
  if (hasMuseDescriptor && !allowMuseDescriptor) {
    return { ok: false, reason: `contains files Kabo did not install (${MUSE_DESCRIPTOR})` };
  }
  if (hasMuseDescriptor && !matchesExpectedMuseDescriptor(dir, name)) {
    return { ok: false, reason: `${MUSE_DESCRIPTOR} differs from the one the Kabo installer writes` };
  }

  const checkedFiles = tree.files.filter((f) => !(allowMuseDescriptor && f === MUSE_DESCRIPTOR));

  // Fast path: check byte-for-byte identity against the incoming source tree (handles pre-marker copies of the
  // same version, including in offline/non-git tests).
  const sourceTree = walkRegularTree(source);
  if (!sourceTree.reason) {
    const sourceSet = new Set(sourceTree.files);
    const sameFiles =
      checkedFiles.length === sourceTree.files.length &&
      checkedFiles.every((f) => sourceSet.has(f)) &&
      tree.dirs.every((d) => isParentOfAny(d, sourceTree.files));
    if (sameFiles) {
      const identical = checkedFiles.every((rel) => {
        try {
          return sha256File(path.join(dir, ...rel.split("/"))) === sha256File(path.join(source, ...rel.split("/")));
        } catch {
          return false;
        }
      });
      if (identical) return { ok: true };
    }
  }

  // Upgrade path: check every file against git history of `skills/<name>` in `repoDir`.
  const released = releasedGitBlobs(repoDir, name);
  if (!released) {
    return { ok: false, reason: "existing folder is not managed by kabo-sh and differs from the incoming Skill" };
  }
  const knownPaths = [...released.keys()];
  const extraFiles = checkedFiles.filter((f) => !released.has(f));
  const extraDirs = tree.dirs.filter((d) => !isParentOfAny(d, knownPaths)).map((d) => `${d}/`);
  const extra = [...extraFiles, ...extraDirs].sort();
  if (extra.length) {
    const shown = extra.slice(0, 3).join(", ");
    return { ok: false, reason: `contains files Kabo did not install (${shown}${extra.length > 3 ? ", ..." : ""})` };
  }
  const changed = [];
  for (const rel of checkedFiles) {
    let buf;
    try {
      buf = fs.readFileSync(path.join(dir, ...rel.split("/")));
    } catch (error) {
      return { ok: false, reason: `could not read ${rel}: ${error.code || error.message}` };
    }
    const allowed = released.get(rel);
    const rawBlob = gitBlobSha1(buf);
    if (allowed.has(rawBlob)) continue;
    // Also accept CRLF -> LF normalized checkout for text files on Windows.
    if (!buf.includes(0) && buf.includes(0x0d)) {
      const lfBuf = Buffer.from(buf.toString("utf8").replace(/\r\n/g, "\n"), "utf8");
      if (allowed.has(gitBlobSha1(lfBuf))) continue;
    }
    changed.push(rel);
  }
  if (changed.length) {
    const shown = changed.slice(0, 3).join(", ");
    return { ok: false, reason: `has files that differ from every released Kabo version (${shown}${changed.length > 3 ? ", ..." : ""})` };
  }
  return { ok: true };
}

// Inspects an existing destination folder before replacing it.
// Returns:
//   { action: "install" }            destination does not exist yet
//   { action: "replace" }            destination is a verifiably unmodified Kabo copy
//   { action: "skip", reason }       destination may hold user files/edits or an unrelated skill; leave untouched
function inspectSkillDestination(target, dest, name, source, { allowMuseDescriptor = false, repoDir } = {}) {
  const resolvedTarget = path.resolve(target);
  const resolvedDest = path.resolve(dest);
  const rel = path.relative(resolvedTarget, resolvedDest);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel) || rel.includes(path.sep)) {
    return { action: "skip", reason: "folder is not directly inside the Skills folder" };
  }
  let stat;
  try {
    stat = fs.lstatSync(resolvedDest);
  } catch (error) {
    if (error && error.code === "ENOENT") return { action: "install" };
    return { action: "skip", reason: `could not inspect folder: ${error.code || error.message}` };
  }
  if (stat.isSymbolicLink()) return { action: "skip", reason: "folder is a symlink" };
  if (!stat.isDirectory()) return { action: "skip", reason: "destination exists and is not a folder" };

  const tree = walkRegularTree(resolvedDest);
  if (tree.reason) return { action: "skip", reason: tree.reason };

  if (tree.files.includes(MANAGED_MARKER)) {
    const check = verifyManagedManifest(resolvedDest, name, tree);
    return check.ok ? { action: "replace" } : { action: "skip", reason: check.reason };
  }
  const check = verifyLegacyCopy(resolvedDest, name, source, tree, { allowMuseDescriptor, repoDir });
  return check.ok ? { action: "replace" } : { action: "skip", reason: check.reason };
}

function buildManagedManifest(dir, name) {
  const tree = walkRegularTree(dir);
  if (tree.reason) throw new Error(`staged Skill is invalid: ${tree.reason}`);
  const files = {};
  for (const rel of tree.files) {
    if (rel === MANAGED_MARKER) continue;
    files[rel] = sha256File(path.join(dir, ...rel.split("/")));
  }
  return {
    managedBy: "kabo-sh",
    schemaVersion: 1,
    skill: name,
    files,
  };
}

// Safely installs or upgrades one Skill folder using ownership verification and a sibling staged swap so a copy or
// swap failure never deletes an existing working copy.
function installSkillFolder({
  target,
  source,
  name,
  folderName = name,
  allowMuseDescriptor = false,
  repoDir,
  dryRun = false,
  copyFn = (src, dst) => fs.cpSync(src, dst, { recursive: true }),
  renameFn = (oldPath, newPath) => fs.renameSync(oldPath, newPath),
}) {
  const dest = path.join(target, folderName);
  const verdict = inspectSkillDestination(target, dest, name, source, { allowMuseDescriptor, repoDir });
  if (verdict.action === "skip") {
    return { status: "skipped", dir: dest, reason: verdict.reason };
  }
  if (dryRun) {
    return { status: verdict.action === "install" ? "installed" : "replaced", dir: dest };
  }

  fs.mkdirSync(target, { recursive: true });
  const stage = fs.mkdtempSync(path.join(target, `.kabo-stage-${folderName}-`));
  let backup = null;
  let movedOldToBackup = false;
  try {
    copyFn(source, stage);
    if (allowMuseDescriptor) {
      fs.writeFileSync(path.join(stage, MUSE_DESCRIPTOR), museSkillYaml(name, stage));
    }
    const manifest = buildManagedManifest(stage, name);
    fs.writeFileSync(path.join(stage, MANAGED_MARKER), `${JSON.stringify(manifest, null, 2)}\n`);
    if (!fs.existsSync(path.join(stage, "SKILL.md"))) {
      throw new Error("staged copy is missing SKILL.md");
    }

    if (verdict.action === "replace") {
      backup = path.join(target, `.kabo-prev-${folderName}-${process.pid}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`);
      renameFn(dest, backup);
      movedOldToBackup = true;
    }
    renameFn(stage, dest);
    if (movedOldToBackup && backup) {
      fs.rmSync(backup, { recursive: true, force: true });
    }
    return { status: verdict.action === "install" ? "installed" : "replaced", dir: dest };
  } catch (error) {
    if (movedOldToBackup && backup && !fs.existsSync(dest) && fs.existsSync(backup)) {
      try {
        fs.renameSync(backup, dest);
      } catch {
        // Preserve backup on disk if restore fails so nothing is lost.
      }
    }
    try {
      fs.rmSync(stage, { recursive: true, force: true });
    } catch {
      /* best-effort cleanup */
    }
    throw error;
  }
}

module.exports = {
  MANAGED_MARKER,
  inspectSkillDestination,
  installSkillFolder,
};

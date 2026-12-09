"use strict";

const { spawnSync } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { museSkillYaml, museSkillYamlFromMeta, parseSkillFrontmatter } = require("./muse-skill.js");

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

// Parses `.kabo-managed.json` if present and valid, verifying every installed file in a single read pass and
// returning the backup snapshot derived from those exact verified bytes.
function verifyManagedManifest(dir, name, tree, readFileFn = fs.readFileSync) {
  const markerPath = path.join(dir, MANAGED_MARKER);
  let markerBuf;
  let raw;
  try {
    markerBuf = readFileFn(markerPath);
    raw = JSON.parse(markerBuf.toString("utf8"));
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
  const verifiedFiles = { [MANAGED_MARKER]: sha256Buffer(markerBuf) };
  const modified = [];
  for (const rel of actualFiles) {
    let hash;
    try {
      hash = sha256Buffer(readFileFn(path.join(dir, ...rel.split("/"))));
    } catch (error) {
      return { ok: false, reason: `could not read ${rel}: ${error.code || error.message}` };
    }
    if (hash !== raw.files[rel]) modified.push(rel);
    else verifiedFiles[rel] = hash;
  }
  if (modified.length) {
    const shown = modified.slice(0, 3).join(", ");
    return { ok: false, reason: `has locally modified files (${shown}${modified.length > 3 ? ", ..." : ""})` };
  }
  return { ok: true, snapshot: { dirs: [...tree.dirs], files: verifiedFiles } };
}

const TRUSTED_RELEASE_REFS = ["refs/remotes/origin/stable", "refs/remotes/origin/main"];
const TRUSTED_RELEASE_REF_SET = new Set(TRUSTED_RELEASE_REFS);

// Lists ONLY exact trusted upstream remote tracking refs (origin/stable and origin/main),
// strictly excluding arbitrary local branches, local-only tags (including unpushed refs/tags/v*),
// stashes, and slash descendants such as refs/remotes/origin/stable/evil.
function trustedReleaseRefs(repoDir) {
  const res = spawnSync(
    "git",
    [
      "-C",
      repoDir,
      "for-each-ref",
      "--format=%(refname)",
      ...TRUSTED_RELEASE_REFS,
    ],
    { encoding: "utf8", maxBuffer: 4 * 1024 * 1024 },
  );
  if (res.error || res.status !== 0) return [];
  return res.stdout
    .split("\n")
    .map((line) => line.trim())
    .filter((ref) => TRUSTED_RELEASE_REF_SET.has(ref));
}

function canonicalPath(p) {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
}

function isPathInside(parent, child) {
  const realParent = canonicalPath(parent);
  const realChild = canonicalPath(child);
  const rel = path.relative(realParent, realChild);
  return Boolean(rel) && !rel.startsWith("..") && !path.isAbsolute(rel);
}

function findEnclosingGitDir(dir) {
  if (!dir) return null;
  let cur = canonicalPath(dir);
  while (true) {
    if (fs.existsSync(path.join(cur, ".git"))) return cur;
    const parent = path.dirname(cur);
    if (parent === cur) return null;
    cur = parent;
  }
}

function resolveGitCommit(repoDir, ref) {
  const res = spawnSync("git", ["-C", repoDir, "rev-parse", "--verify", `${ref}^{commit}`], {
    encoding: "utf8",
    maxBuffer: 1024 * 1024,
  });
  if (res.error || res.status !== 0) return "";
  return res.stdout.trim();
}

function verifySkillsTreeMatchesHead(repoDir, head) {
  const tree = spawnSync("git", ["-C", repoDir, "ls-tree", "-r", "-z", head, "--", "skills"], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  if (tree.error || tree.status !== 0) {
    return { ok: false, reason: "could not inspect HEAD tree under skills/" };
  }
  const headBlobs = new Map();
  for (const entry of tree.stdout.split("\0").filter(Boolean)) {
    const tab = entry.indexOf("\t");
    if (tab < 0) continue;
    const meta = entry.slice(0, tab).split(" ");
    const file = entry.slice(tab + 1);
    if (meta[1] !== "blob" || meta[0] === "120000") {
      return { ok: false, reason: `HEAD contains non-regular entry under skills/ (${file})` };
    }
    if (!file.startsWith("skills/")) continue;
    headBlobs.set(file.slice("skills/".length), meta[2]);
  }

  const skillsDir = path.join(repoDir, "skills");
  let skillsStat;
  try {
    skillsStat = fs.lstatSync(skillsDir);
  } catch (error) {
    if (error && error.code === "ENOENT") {
      return headBlobs.size === 0
        ? { ok: true }
        : { ok: false, reason: "skills/ directory is missing from working tree" };
    }
    return { ok: false, reason: `could not inspect skills/: ${error.code || error.message}` };
  }
  if (skillsStat.isSymbolicLink() || !skillsStat.isDirectory()) {
    return { ok: false, reason: "skills/ is not a regular directory" };
  }
  if (headBlobs.size === 0) {
    return { ok: false, reason: "skills/ exists in working tree but not in HEAD" };
  }

  const diskTree = walkRegularTree(skillsDir);
  if (diskTree.reason) {
    return { ok: false, reason: `skills/ contains invalid entry (${diskTree.reason})` };
  }
  if (diskTree.files.length !== headBlobs.size) {
    return { ok: false, reason: "skills/ working-tree file set does not match HEAD" };
  }
  const headPaths = [...headBlobs.keys()];
  if (!diskTree.dirs.every((d) => isParentOfAny(d, headPaths))) {
    return { ok: false, reason: "skills/ contains unexpected directories not in HEAD" };
  }
  for (const rel of diskTree.files) {
    const expectedOid = headBlobs.get(rel);
    if (!expectedOid) {
      return { ok: false, reason: `skills/${rel} is not in HEAD` };
    }
    let buf;
    try {
      buf = fs.readFileSync(path.join(skillsDir, ...rel.split("/")));
    } catch (error) {
      return { ok: false, reason: `could not read skills/${rel}: ${error.code || error.message}` };
    }
    const digests = bufferDigests(buf);
    const matches =
      digests.rawGitSha1 === expectedOid ||
      (process.platform === "win32" && digests.lfGitSha1 !== null && digests.lfGitSha1 === expectedOid);
    if (!matches) {
      return { ok: false, reason: `skills/${rel} working-tree bytes differ from HEAD` };
    }
  }
  return { ok: true };
}

// Verifies that `repoDir` is a clean git checkout whose HEAD matches a trusted upstream release ref
// (origin/stable or origin/main), with no modified, staged, untracked, ignored-in-skills,
// assume-unchanged, or skip-worktree files, and with working-tree bytes under skills/ matching HEAD.
function verifyCleanTrustedCheckout(repoDir) {
  if (!repoDir || !fs.existsSync(path.join(repoDir, ".git"))) {
    return { ok: false, reason: "not a git checkout" };
  }
  const refs = trustedReleaseRefs(repoDir);
  if (!refs.length) {
    return { ok: false, reason: "no trusted upstream release ref (origin/stable or origin/main) found" };
  }
  const head = resolveGitCommit(repoDir, "HEAD");
  if (!head) {
    return { ok: false, reason: "could not resolve HEAD commit" };
  }
  let matchedRef = "";
  for (const ref of refs) {
    const refCommit = resolveGitCommit(repoDir, ref);
    if (refCommit && refCommit === head) {
      matchedRef = ref;
      break;
    }
  }
  if (!matchedRef) {
    return { ok: false, reason: "HEAD does not match a trusted upstream release ref (origin/stable or origin/main)" };
  }
  const status = spawnSync("git", ["-C", repoDir, "status", "--porcelain=v1", "--untracked-files=all"], {
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024,
  });
  if (status.error || status.status !== 0) {
    return { ok: false, reason: "could not inspect git working tree status" };
  }
  if (status.stdout.trim()) {
    return { ok: false, reason: "working tree has local modifications or untracked files" };
  }
  const ignoredSkills = spawnSync(
    "git",
    ["-C", repoDir, "status", "--porcelain=v1", "--ignored=matching", "--", "skills"],
    { encoding: "utf8", maxBuffer: 4 * 1024 * 1024 },
  );
  if (ignoredSkills.error || ignoredSkills.status !== 0) {
    return { ok: false, reason: "could not inspect ignored files under skills/" };
  }
  if (ignoredSkills.stdout.trim()) {
    return { ok: false, reason: "skills/ contains ignored untracked files" };
  }
  const lsFiles = spawnSync("git", ["-C", repoDir, "ls-files", "-v", "-z"], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  if (lsFiles.error || lsFiles.status !== 0) {
    return { ok: false, reason: "could not inspect git index flags" };
  }
  for (const entry of lsFiles.stdout.split("\0").filter(Boolean)) {
    const tag = entry[0];
    if (tag !== "H") {
      return {
        ok: false,
        reason: "working tree has assume-unchanged, skip-worktree, or modified index entries",
      };
    }
  }
  const skillsMatch = verifySkillsTreeMatchesHead(repoDir, head);
  if (!skillsMatch.ok) {
    return skillsMatch;
  }
  return { ok: true, head, ref: matchedRef };
}

// Collects the complete file tree (relative path -> git blob SHA-1) of `skills/<name>` for each commit reachable
// from trusted release refs in `repoDir`. Used to verify unmodified legacy (pre-marker) Kabo skill copies against
// ONE complete release tree rather than a union of blobs across refs or local unpushed history.
function releasedGitTrees(repoDir, name) {
  if (!repoDir || !fs.existsSync(path.join(repoDir, ".git"))) return null;
  const refs = trustedReleaseRefs(repoDir);
  if (!refs.length) return null;
  const skillPrefix = `skills/${name}/`;
  const log = spawnSync("git", ["-C", repoDir, "log", "--format=%H", ...refs, "--", `skills/${name}`], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  if (log.error || log.status !== 0) return null;
  const commits = log.stdout.trim().split("\n").filter(Boolean);
  if (!commits.length) return null;
  const seenTreeKeys = new Set();
  const releases = [];
  for (const commit of commits) {
    const tree = spawnSync("git", ["-C", repoDir, "ls-tree", "-r", "-z", commit, `skills/${name}`], {
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    });
    if (tree.error || tree.status !== 0) continue;
    const files = new Map();
    for (const entry of tree.stdout.split("\0").filter(Boolean)) {
      const tab = entry.indexOf("\t");
      if (tab < 0) continue;
      const meta = entry.slice(0, tab).split(" ");
      const file = entry.slice(tab + 1);
      if (meta[1] !== "blob" || !file.startsWith(skillPrefix)) continue;
      files.set(file.slice(skillPrefix.length), meta[2]);
    }
    if (!files.size) continue;
    const key = [...files.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([rel, oid]) => `${rel}:${oid}`)
      .join("\0");
    if (seenTreeKeys.has(key)) continue;
    seenTreeKeys.add(key);
    releases.push({ commit, files });
  }
  return releases.length ? releases : null;
}

function readGitBlobSha256(repoDir, oid) {
  const blob = spawnSync("git", ["-C", repoDir, "cat-file", "blob", oid], {
    maxBuffer: 64 * 1024 * 1024,
  });
  if (blob.error || blob.status !== 0 || !Buffer.isBuffer(blob.stdout)) return null;
  return sha256Buffer(blob.stdout);
}

function bufferDigests(buf) {
  const rawSha256 = sha256Buffer(buf);
  const rawGitSha1 = gitBlobSha1(buf);
  let lfSha256 = null;
  let lfGitSha1 = null;
  if (!buf.includes(0) && buf.includes(0x0d)) {
    const lfBuf = Buffer.from(buf.toString("utf8").replace(/\r\n/g, "\n"), "utf8");
    lfSha256 = sha256Buffer(lfBuf);
    lfGitSha1 = gitBlobSha1(lfBuf);
  }
  return { rawSha256, rawGitSha1, lfSha256, lfGitSha1 };
}

// Verifies a legacy copy (one without `.kabo-managed.json`) against either the incoming `source` tree or a SINGLE
// complete release commit tree in `repoDir`. Every file is read once, and the backup snapshot is derived directly
// from those exact verified bytes.
function verifyLegacyCopy(dir, name, source, tree, { allowMuseDescriptor = false, repoDir, readFileFn = fs.readFileSync } = {}) {
  if (!tree.files.includes("SKILL.md")) {
    return { ok: false, reason: "existing folder has no SKILL.md" };
  }
  let skillBuf;
  try {
    skillBuf = readFileFn(path.join(dir, "SKILL.md"));
  } catch (error) {
    return { ok: false, reason: `could not read SKILL.md: ${error.code || error.message}` };
  }
  const meta = parseSkillFrontmatter(skillBuf.toString("utf8"));
  if (meta.name !== name || !/\bKabo\b/.test(meta.compatibility || "")) {
    return { ok: false, reason: `existing folder is not a Kabo ${name} Skill` };
  }

  const hasMuseDescriptor = tree.files.includes(MUSE_DESCRIPTOR);
  if (hasMuseDescriptor && !allowMuseDescriptor) {
    return { ok: false, reason: `contains files Kabo did not install (${MUSE_DESCRIPTOR})` };
  }
  let museSha256 = null;
  if (hasMuseDescriptor) {
    let museBuf;
    try {
      museBuf = readFileFn(path.join(dir, MUSE_DESCRIPTOR));
    } catch (error) {
      return { ok: false, reason: `could not read ${MUSE_DESCRIPTOR}: ${error.code || error.message}` };
    }
    if (museBuf.toString("utf8") !== museSkillYamlFromMeta(name, meta)) {
      return { ok: false, reason: `${MUSE_DESCRIPTOR} differs from the one the Kabo installer writes` };
    }
    museSha256 = sha256Buffer(museBuf);
  }

  const checkedFiles = tree.files.filter((f) => !(allowMuseDescriptor && f === MUSE_DESCRIPTOR));
  const actualByPath = new Map();
  actualByPath.set("SKILL.md", bufferDigests(skillBuf));
  for (const rel of checkedFiles) {
    if (rel === "SKILL.md") continue;
    try {
      actualByPath.set(rel, bufferDigests(readFileFn(path.join(dir, ...rel.split("/")))));
    } catch (error) {
      return { ok: false, reason: `could not read ${rel}: ${error.code || error.message}` };
    }
  }

  const buildVerifiedSnapshot = () => {
    const files = {};
    for (const [rel, digests] of actualByPath.entries()) {
      files[rel] = digests.rawSha256;
    }
    if (hasMuseDescriptor && museSha256 !== null) {
      files[MUSE_DESCRIPTOR] = museSha256;
    }
    return { dirs: [...tree.dirs], files };
  };

  // Fast path: check byte-for-byte identity against the incoming source tree ONLY when `source` is not inside a
  // git repo (offline/non-git tests) OR its git repo is a clean checkout matching a trusted upstream release ref
  // (origin/stable or origin/main). Dirty or unpushed working-tree bytes never establish legacy ownership.
  const effectiveRepoDir = repoDir || findEnclosingGitDir(source);
  const canTrustSourceWorkingTree = !effectiveRepoDir
    ? true
    : verifyCleanTrustedCheckout(effectiveRepoDir).ok && isPathInside(effectiveRepoDir, source);

  if (canTrustSourceWorkingTree) {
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
            const srcHash = sha256File(path.join(source, ...rel.split("/")));
            const actual = actualByPath.get(rel);
            return actual.rawSha256 === srcHash || (actual.lfSha256 !== null && actual.lfSha256 === srcHash);
          } catch {
            return false;
          }
        });
        if (identical) return { ok: true, snapshot: buildVerifiedSnapshot() };
      }
    }
  }

  // Upgrade path: match the COMPLETE relative file set and exact SHA-256 hashes against ONE trusted release tree.
  const releases = releasedGitTrees(effectiveRepoDir, name);
  if (!releases) {
    return {
      ok: false,
      reason: canTrustSourceWorkingTree
        ? "existing folder is not managed by kabo-sh and differs from the incoming Skill"
        : "existing folder is not managed by kabo-sh and could not be verified against a clean upstream Kabo release",
    };
  }

  for (const { files: releaseFiles } of releases) {
    if (releaseFiles.size !== checkedFiles.length) continue;
    const releasePaths = [...releaseFiles.keys()];
    if (!checkedFiles.every((rel) => releaseFiles.has(rel))) continue;
    if (!tree.dirs.every((d) => isParentOfAny(d, releasePaths))) continue;
    const allBlobSha1Match = checkedFiles.every((rel) => {
      const oid = releaseFiles.get(rel);
      const actual = actualByPath.get(rel);
      return actual.rawGitSha1 === oid || (actual.lfGitSha1 !== null && actual.lfGitSha1 === oid);
    });
    if (!allBlobSha1Match) continue;
    const allSha256Match = checkedFiles.every((rel) => {
      const blobSha256 = readGitBlobSha256(effectiveRepoDir, releaseFiles.get(rel));
      if (!blobSha256) return false;
      const actual = actualByPath.get(rel);
      return actual.rawSha256 === blobSha256 || (actual.lfSha256 !== null && actual.lfSha256 === blobSha256);
    });
    if (allSha256Match) return { ok: true, snapshot: buildVerifiedSnapshot() };
  }

  // No single release tree matched completely. Produce a specific diagnostic reason so the user knows why it was kept.
  const anyKnownPaths = new Set();
  const anyKnownBlobs = new Map();
  let closestMissing = null;
  for (const { files: releaseFiles } of releases) {
    let subsetMatches = true;
    for (const [rel, oid] of releaseFiles.entries()) {
      anyKnownPaths.add(rel);
      if (!anyKnownBlobs.has(rel)) anyKnownBlobs.set(rel, new Set());
      anyKnownBlobs.get(rel).add(oid);
    }
    for (const rel of checkedFiles) {
      const oid = releaseFiles.get(rel);
      const actual = actualByPath.get(rel);
      if (!oid || (actual.rawGitSha1 !== oid && actual.lfGitSha1 !== oid)) {
        subsetMatches = false;
        break;
      }
    }
    if (subsetMatches) {
      const actualSet = new Set(checkedFiles);
      const missing = [...releaseFiles.keys()].filter((rel) => !actualSet.has(rel)).sort();
      if (missing.length && (!closestMissing || missing.length < closestMissing.length)) {
        closestMissing = missing;
      }
    }
  }

  const knownPathsList = [...anyKnownPaths];
  const extraFiles = checkedFiles.filter((f) => !anyKnownPaths.has(f));
  const extraDirs = tree.dirs.filter((d) => !isParentOfAny(d, knownPathsList)).map((d) => `${d}/`);
  const extra = [...extraFiles, ...extraDirs].sort();
  if (extra.length) {
    const shown = extra.slice(0, 3).join(", ");
    return { ok: false, reason: `contains files Kabo did not install (${shown}${extra.length > 3 ? ", ..." : ""})` };
  }

  const changed = [];
  for (const rel of checkedFiles) {
    const allowed = anyKnownBlobs.get(rel);
    const actual = actualByPath.get(rel);
    if (!allowed || (!allowed.has(actual.rawGitSha1) && !(actual.lfGitSha1 && allowed.has(actual.lfGitSha1)))) {
      changed.push(rel);
    }
  }
  if (changed.length) {
    const shown = changed.slice(0, 3).join(", ");
    return { ok: false, reason: `has files that differ from every released Kabo version (${shown}${changed.length > 3 ? ", ..." : ""})` };
  }

  if (closestMissing && closestMissing.length) {
    const shown = closestMissing.slice(0, 3).join(", ");
    return {
      ok: false,
      reason: `is missing files from the released Kabo version (${shown}${closestMissing.length > 3 ? ", ..." : ""})`,
    };
  }

  return {
    ok: false,
    reason: "does not match any single complete released Kabo version (mixed versions or extra folders)",
  };
}

const SYSTEM_SYMLINK_TARGETS =
  process.platform === "darwin"
    ? new Map([
        ["/tmp", "/private/tmp"],
        ["/var", "/private/var"],
        ["/etc", "/private/etc"],
      ])
    : new Map();

function isAllowedSystemSymlink(p) {
  const expected = SYSTEM_SYMLINK_TARGETS.get(p);
  if (!expected) return false;
  try {
    return fs.realpathSync(p) === expected;
  } catch {
    return false;
  }
}

// Validates the destination skills root and EVERY existing ancestor up to the filesystem root (for both existing
// and not-yet-existing roots). Rejects any symlink outside known macOS OS system symlinks (/var, /tmp, /etc).
function resolveSkillsRoot(target) {
  const resolvedTarget = path.resolve(target);
  const chain = [];
  let cur = resolvedTarget;
  while (true) {
    chain.push(cur);
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }

  let firstExisting = null;
  let targetExists = false;
  const missingTail = [];

  for (let i = 0; i < chain.length; i += 1) {
    const p = chain[i];
    let stat;
    try {
      stat = fs.lstatSync(p);
    } catch (error) {
      if (error && error.code === "ENOENT") {
        if (firstExisting !== null) {
          return { ok: false, reason: "could not inspect Skills ancestor folder: ENOENT" };
        }
        missingTail.unshift(path.basename(p));
        continue;
      }
      if (error && error.code === "ENOTDIR") {
        return { ok: false, reason: "Skills parent folder is not a folder" };
      }
      return { ok: false, reason: `could not inspect Skills folder: ${error.code || error.message}` };
    }

    if (firstExisting === null) {
      firstExisting = p;
      targetExists = i === 0;
    }

    if (stat.isSymbolicLink()) {
      if (i === 0) return { ok: false, reason: "Skills folder is a symlink" };
      if (!isAllowedSystemSymlink(p)) {
        return {
          ok: false,
          reason: i === 1 ? "Skills parent folder is a symlink" : "Skills ancestor folder is a symlink",
        };
      }
      try {
        if (!fs.statSync(p).isDirectory()) {
          return { ok: false, reason: "Skills parent folder is not a folder" };
        }
      } catch (err) {
        return { ok: false, reason: `could not inspect Skills parent folder: ${err.code || err.message}` };
      }
    } else if (!stat.isDirectory()) {
      return { ok: false, reason: i === 0 ? "Skills folder is not a folder" : "Skills parent folder is not a folder" };
    }
  }

  if (firstExisting === null) {
    return { ok: false, reason: "Skills folder has no existing parent directory" };
  }

  try {
    const realBase = fs.realpathSync(firstExisting);
    const realTarget = missingTail.length ? path.join(realBase, ...missingTail) : realBase;
    return { ok: true, exists: targetExists, realTarget };
  } catch (error) {
    return { ok: false, reason: `could not resolve Skills folder: ${error.code || error.message}` };
  }
}

function verifySnapshot(dir, snapshot) {
  const current = walkRegularTree(dir);
  if (current.reason) return { ok: false, reason: current.reason };
  if (
    current.dirs.length !== snapshot.dirs.length ||
    current.dirs.some((d, i) => d !== snapshot.dirs[i])
  ) {
    return { ok: false, reason: "subdirectories changed during upgrade" };
  }
  const expectedFiles = Object.keys(snapshot.files).sort();
  if (
    current.files.length !== expectedFiles.length ||
    current.files.some((f, i) => f !== expectedFiles[i])
  ) {
    const expectedSet = new Set(expectedFiles);
    const currentSet = new Set(current.files);
    const diff = [
      ...current.files.filter((f) => !expectedSet.has(f)),
      ...expectedFiles.filter((f) => !currentSet.has(f)),
    ].sort();
    const shown = diff.slice(0, 3).join(", ");
    return { ok: false, reason: `files changed during upgrade (${shown}${diff.length > 3 ? ", ..." : ""})` };
  }
  const changed = [];
  for (const rel of current.files) {
    let hash;
    try {
      hash = sha256File(path.join(dir, ...rel.split("/")));
    } catch (error) {
      return { ok: false, reason: `could not re-verify ${rel}: ${error.code || error.message}` };
    }
    if (hash !== snapshot.files[rel]) changed.push(rel);
  }
  if (changed.length) {
    const shown = changed.slice(0, 3).join(", ");
    return { ok: false, reason: `files were modified during upgrade (${shown}${changed.length > 3 ? ", ..." : ""})` };
  }
  return { ok: true };
}

// Inspects an existing destination folder before replacing it.
// Returns:
//   { action: "install", realTarget, realDest, rootExists }     destination does not exist yet
//   { action: "replace", realTarget, realDest, rootExists, snapshot } destination is a verifiably unmodified Kabo copy
//   { action: "skip", reason }                                  destination or root is unsafe or may hold user files
function inspectSkillDestination(target, dest, name, source, { allowMuseDescriptor = false, repoDir, readFileFn = fs.readFileSync } = {}) {
  const resolvedTarget = path.resolve(target);
  const resolvedDest = path.resolve(dest);
  const rel = path.relative(resolvedTarget, resolvedDest);
  if (!rel || rel === "." || rel === ".." || rel.startsWith("..") || path.isAbsolute(rel) || rel.includes(path.sep) || rel.includes("/") || rel.includes("\\")) {
    return { action: "skip", reason: "folder is not directly inside the Skills folder" };
  }

  const root = resolveSkillsRoot(resolvedTarget);
  if (!root.ok) {
    return { action: "skip", reason: root.reason };
  }
  const realTarget = root.realTarget;
  const realDest = path.join(realTarget, rel);
  const realRel = path.relative(realTarget, realDest);
  if (realRel !== rel || realRel.includes(path.sep) || realRel.startsWith("..")) {
    return { action: "skip", reason: "folder escapes the resolved Skills folder" };
  }

  if (!root.exists) {
    return { action: "install", realTarget, realDest, rootExists: false };
  }

  let stat;
  try {
    stat = fs.lstatSync(realDest);
  } catch (error) {
    if (error && error.code === "ENOENT") return { action: "install", realTarget, realDest, rootExists: true };
    return { action: "skip", reason: `could not inspect folder: ${error.code || error.message}` };
  }
  if (stat.isSymbolicLink()) return { action: "skip", reason: "folder is a symlink" };
  if (!stat.isDirectory()) return { action: "skip", reason: "destination exists and is not a folder" };
  try {
    const canonicalDest = fs.realpathSync(realDest);
    if (canonicalDest !== realDest || path.dirname(canonicalDest) !== realTarget) {
      return { action: "skip", reason: "folder escapes the resolved Skills folder" };
    }
  } catch (error) {
    return { action: "skip", reason: `could not resolve folder: ${error.code || error.message}` };
  }

  const tree = walkRegularTree(realDest);
  if (tree.reason) return { action: "skip", reason: tree.reason };

  if (tree.files.includes(MANAGED_MARKER)) {
    const check = verifyManagedManifest(realDest, name, tree, readFileFn);
    return check.ok
      ? { action: "replace", realTarget, realDest, rootExists: true, snapshot: check.snapshot }
      : { action: "skip", reason: check.reason };
  }
  const check = verifyLegacyCopy(realDest, name, source, tree, { allowMuseDescriptor, repoDir, readFileFn });
  return check.ok
    ? { action: "replace", realTarget, realDest, rootExists: true, snapshot: check.snapshot }
    : { action: "skip", reason: check.reason };
}

function validateSourceTree(source) {
  let stat;
  try {
    stat = fs.lstatSync(source);
  } catch (error) {
    throw new Error(`source Skill is invalid: ${error.code || error.message}`);
  }
  if (stat.isSymbolicLink()) throw new Error("source Skill is invalid: source folder is a symlink");
  if (!stat.isDirectory()) throw new Error("source Skill is invalid: source is not a folder");
  const tree = walkRegularTree(source);
  if (tree.reason) throw new Error(`source Skill is invalid: ${tree.reason}`);
  return tree;
}

function writeFileNoFollow(filePath, content) {
  let existing;
  try {
    existing = fs.lstatSync(filePath);
  } catch (error) {
    if (!error || error.code !== "ENOENT") throw error;
  }
  if (existing) {
    if (existing.isSymbolicLink()) throw new Error(`${path.basename(filePath)} is a symlink`);
    if (!existing.isFile()) throw new Error(`${path.basename(filePath)} is not a regular file`);
    fs.unlinkSync(filePath);
  }
  const flags =
    fs.constants.O_WRONLY |
    fs.constants.O_CREAT |
    fs.constants.O_EXCL |
    (fs.constants.O_NOFOLLOW || 0);
  const fd = fs.openSync(filePath, flags, 0o644);
  try {
    fs.writeFileSync(fd, content);
  } finally {
    fs.closeSync(fd);
  }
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
  readFileFn = fs.readFileSync,
}) {
  const dest = path.join(target, folderName);
  const verdict = inspectSkillDestination(target, dest, name, source, { allowMuseDescriptor, repoDir, readFileFn });
  if (verdict.action === "skip") {
    return { status: "skipped", dir: dest, reason: verdict.reason };
  }
  // Validate the input source tree for symlinks and non-regular files before staging or writing anything.
  validateSourceTree(source);

  if (dryRun) {
    return { status: verdict.action === "install" ? "installed" : "replaced", dir: dest };
  }

  const { realTarget, realDest } = verdict;
  fs.mkdirSync(realTarget, { recursive: true });
  // Re-verify the resolved skills root and all ancestors right after ensuring it exists, before any staging or writes.
  const recheck = resolveSkillsRoot(realTarget);
  if (!recheck.ok || !recheck.exists || recheck.realTarget !== realTarget) {
    return { status: "skipped", dir: dest, reason: "Skills folder is a symlink or changed unexpectedly" };
  }

  const stage = fs.mkdtempSync(path.join(realTarget, `.kabo-stage-${folderName}-`));
  let backup = null;
  let movedOldToBackup = false;
  try {
    copyFn(source, stage);
    // Validate the staged tree for symlinks and non-regular files BEFORE writing skill.yaml or .kabo-managed.json.
    const stagedTree = walkRegularTree(stage);
    if (stagedTree.reason) {
      throw new Error(`staged Skill is invalid: ${stagedTree.reason}`);
    }
    if (allowMuseDescriptor) {
      writeFileNoFollow(path.join(stage, MUSE_DESCRIPTOR), museSkillYaml(name, stage));
    }
    const manifest = buildManagedManifest(stage, name);
    writeFileNoFollow(path.join(stage, MANAGED_MARKER), `${JSON.stringify(manifest, null, 2)}\n`);
    if (!fs.existsSync(path.join(stage, "SKILL.md"))) {
      throw new Error("staged copy is missing SKILL.md");
    }

    if (verdict.action === "replace") {
      backup = path.join(realTarget, `.kabo-prev-${folderName}-${process.pid}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`);
      renameFn(realDest, backup);
      movedOldToBackup = true;
      const postMoveCheck = verifySnapshot(backup, verdict.snapshot);
      if (!postMoveCheck.ok) {
        let restored = false;
        try {
          if (!fs.existsSync(realDest)) {
            fs.renameSync(backup, realDest);
            restored = true;
            movedOldToBackup = false;
          }
        } catch {
          restored = false;
        }
        try {
          fs.rmSync(stage, { recursive: true, force: true });
        } catch {
          /* best-effort cleanup */
        }
        if (restored) {
          return {
            status: "skipped",
            dir: dest,
            reason: `${postMoveCheck.reason}; restored your folder untouched`,
          };
        }
        return {
          status: "skipped",
          dir: dest,
          retainedBackup: backup,
          reason: `${postMoveCheck.reason}; retained backup at ${backup} for manual recovery`,
        };
      }
    }
    renameFn(stage, realDest);
    if (movedOldToBackup && backup) {
      const preDeleteCheck = verifySnapshot(backup, verdict.snapshot);
      if (!preDeleteCheck.ok) {
        return {
          status: "replaced",
          dir: dest,
          retainedBackup: backup,
          warning: `Backup at ${backup} changed before cleanup (${preDeleteCheck.reason}); kept it on disk for manual recovery.`,
        };
      }
      fs.rmSync(backup, { recursive: true, force: true });
    }
    return { status: verdict.action === "install" ? "installed" : "replaced", dir: dest };
  } catch (error) {
    if (movedOldToBackup && backup && !fs.existsSync(realDest) && fs.existsSync(backup)) {
      try {
        fs.renameSync(backup, realDest);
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
  resolveSkillsRoot,
  inspectSkillDestination,
  installSkillFolder,
  verifyCleanTrustedCheckout,
};

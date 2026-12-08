"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { museSkillYaml } = require("./muse-skill.js");

// Kabo Skills that left the plugin. A copy-based upgrade replaces only folders named like current Skills, so a
// retired folder would stay discoverable next to its replacement (remake-viral-video beside kabo-make-video) and
// call tools the 2.x connection no longer has. Removal is limited to folders whose every file is byte-identical to a
// file this installer wrote; anything else is left in place and reported for manual review.
const RETIRED_SKILLS = ["remake-viral-video"];

// SHA-256 of every version of every file any released Kabo remake-viral-video ever shipped (union over the whole
// history of skills/remake-viral-video in kabo-mcp-plugin on every branch, including main and stable), keyed by
// relative path. Each text file also carries its CRLF checkout variant (git core.autocrlf on Windows). A file at a
// path outside this list, or whose bytes match no released version, is the user's, so the folder is never deleted.
const RETIRED_HASHES = {
  "remake-viral-video": require("./retired-skill-hashes.json"),
};
const RETIRED_MANIFESTS = Object.fromEntries(
  Object.entries(RETIRED_HASHES).map(([name, hashes]) => [name, new Set(Object.keys(hashes))]),
);

// The descriptor Muse's install writes next to SKILL.md (see muse-skill.js). Only Muse's kabo- folder can hold one.
const MUSE_DESCRIPTOR = "skill.yaml";

function sha256File(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

// Byproducts the host or OS create inside an installed folder without the user writing anything: Python's bytecode
// cache for the Skill's own shipped scripts, and Finder metadata.
function isGeneratedByproduct(rel, manifest) {
  if (path.posix.basename(rel) === ".DS_Store") return true;
  const pyc = /^(.*)\/__pycache__\/([^/.]+)\.[^/]+\.pyc$/.exec(rel);
  return Boolean(pyc && manifest.has(`${pyc[1]}/${pyc[2]}.py`));
}

// The `name:` and `compatibility:` values of a SKILL.md YAML header ("" when absent).
function frontmatter(text) {
  const header = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const field = (key) => {
    if (!header) return "";
    const line = new RegExp(`^${key}:\\s*(.*)$`, "m").exec(header[1]);
    return line ? line[1].trim().replace(/^["']|["']$/g, "") : "";
  };
  return { name: field("name"), compatibility: field("compatibility") };
}

// True when the header is the released Kabo remake-viral-video header: the retired name, and a compatibility line
// naming the Kabo MCP server, which every released version carried.
function hasKaboRetiredHeader(text, name) {
  const meta = frontmatter(text);
  return meta.name === name && /\bKabo MCP server\b/.test(meta.compatibility);
}

// Walks `dir` without following any link. Returns { files } (relative POSIX paths of regular files) or { reason }
// as soon as anything is a symlink or not a regular file or directory.
function listOwnedTree(dir) {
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
      }
      else if (stat.isFile()) files.push(childRel);
      else return { reason: `${childRel} is not a regular file` };
    }
  }
  return { files, dirs };
}

// Folders a released copy can contain: every parent folder of a manifest path, plus Python's __pycache__ beside
// a shipped script.
function isKnownFolder(rel, manifest) {
  const pycache = /^(.*)\/__pycache__$/.exec(rel);
  const folder = pycache ? pycache[1] : rel;
  for (const file of manifest) {
    if (!file.startsWith(`${folder}/`)) continue;
    if (!pycache || (file.endsWith(".py") && !file.slice(folder.length + 1).includes("/"))) return true;
  }
  return false;
}

// Decides what to do with the folder for one retired Skill:
//   { action: "absent" }              nothing there (or a folder without SKILL.md that is clearly not a Kabo copy)
//   { action: "remove" }              a real folder whose every file is byte-identical to a released Kabo file (plus,
//                                     for Muse only, the exact skill.yaml its installer writes)
//   { action: "skip", reason }        something is there that might be the user's; leave it for manual review
function inspectRetiredCopy(target, dir, name, { allowMuseDescriptor = false, released = RETIRED_HASHES[name] } = {}) {
  const resolvedTarget = path.resolve(target);
  const resolvedDir = path.resolve(dir);
  const rel = path.relative(resolvedTarget, resolvedDir);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel) || rel.includes(path.sep)) {
    return { action: "skip", reason: "folder is not directly inside the Skills folder" };
  }
  let stat;
  try {
    stat = fs.lstatSync(resolvedDir);
  } catch {
    return { action: "absent" };
  }
  if (stat.isSymbolicLink()) return { action: "skip", reason: "folder is a symlink" };
  if (!stat.isDirectory()) return { action: "absent" };

  const skillPath = path.join(resolvedDir, "SKILL.md");
  let skillStat;
  try {
    skillStat = fs.lstatSync(skillPath);
  } catch {
    return { action: "absent" }; // A folder without SKILL.md is not a Kabo Skill copy; leave it silently.
  }
  if (skillStat.isSymbolicLink()) return { action: "skip", reason: "SKILL.md is a symlink" };
  if (!skillStat.isFile()) return { action: "skip", reason: "SKILL.md is not a regular file" };
  let text;
  try {
    text = fs.readFileSync(skillPath, "utf8");
  } catch (error) {
    return { action: "skip", reason: `could not read SKILL.md: ${error.code || error.message}` };
  }
  if (!hasKaboRetiredHeader(text, name)) {
    // Same folder name, but not the released Kabo Skill: the user's own Skill. Not ours to report or touch.
    return { action: "absent" };
  }

  const tree = listOwnedTree(resolvedDir);
  if (tree.reason) return { action: "skip", reason: tree.reason };
  const manifest = new Set(Object.keys(released));
  const extra = tree.files.filter(
    (file) =>
      !manifest.has(file) && !(allowMuseDescriptor && file === MUSE_DESCRIPTOR) && !isGeneratedByproduct(file, manifest),
  );
  extra.push(...tree.dirs.filter((dir) => !isKnownFolder(dir, manifest)).map((dir) => `${dir}/`));
  if (extra.length) {
    const shown = extra.sort().slice(0, 3).join(", ");
    return { action: "skip", reason: `contains files Kabo did not install (${shown}${extra.length > 3 ? ", ..." : ""})` };
  }
  const changed = [];
  for (const file of tree.files.filter((rel) => manifest.has(rel)).sort()) {
    let hash;
    try {
      hash = sha256File(path.join(resolvedDir, ...file.split("/")));
    } catch (error) {
      return { action: "skip", reason: `could not read ${file}: ${error.code || error.message}` };
    }
    if (!released[file].includes(hash)) changed.push(file);
  }
  if (changed.length) {
    const shown = changed.slice(0, 3).join(", ");
    return {
      action: "skip",
      reason: `has files that differ from every released Kabo version (${shown}${changed.length > 3 ? ", ..." : ""})`,
    };
  }
  if (tree.files.includes(MUSE_DESCRIPTOR)) {
    // allowMuseDescriptor is true here. SKILL.md is a released version (checked above), so the descriptor Muse's
    // install wrote for it is known exactly; anything else in skill.yaml was edited.
    let descriptor;
    try {
      descriptor = fs.readFileSync(path.join(resolvedDir, MUSE_DESCRIPTOR), "utf8");
    } catch (error) {
      return { action: "skip", reason: `could not read ${MUSE_DESCRIPTOR}: ${error.code || error.message}` };
    }
    if (descriptor !== museSkillYaml(name, resolvedDir)) {
      return { action: "skip", reason: `${MUSE_DESCRIPTOR} differs from the one the Kabo installer writes` };
    }
  }
  return { action: "remove", files: tree.files, dirs: tree.dirs };
}

// Deletes exactly the verified files, then the emptied folders deepest first. rmdir refuses a folder that is not
// empty, so anything that appeared after the check is kept (with its folders) instead of being deleted.
function removeVerifiedTree(dir, files, folders) {
  for (const file of files) fs.unlinkSync(path.join(dir, ...file.split("/")));
  const ordered = ["", ...folders].sort((a, b) => b.split("/").length - a.split("/").length || b.length - a.length);
  for (const rel of ordered) {
    try {
      fs.rmdirSync(rel ? path.join(dir, ...rel.split("/")) : dir);
    } catch (error) {
      if (error.code === "ENOTEMPTY" || error.code === "EEXIST") return false;
      if (error.code !== "ENOENT") throw error;
    }
  }
  return true;
}

// Removes verified copies of retired Kabo Skills from `target`. `folderName` maps a Skill name to the folder name
// the host uses (Muse prefixes kabo-). `allowMuseDescriptor` is true only for Muse's own install, the one host whose
// copies carry an installer-written skill.yaml; elsewhere a skill.yaml is the user's and keeps the folder.
// `releasedHashes` replaces RETIRED_HASHES (tests only). Returns { removed: [dir], skipped: [{ dir, reason }] }; a
// skipped folder is left exactly as it was so the caller can ask the user to review it.
function removeRetiredSkills(
  target,
  { folderName = (name) => name, allowMuseDescriptor = false, dryRun = false, releasedHashes = RETIRED_HASHES } = {},
) {
  const removed = [];
  const skipped = [];
  for (const name of RETIRED_SKILLS) {
    const dir = path.join(target, folderName(name));
    const verdict = inspectRetiredCopy(target, dir, name, { allowMuseDescriptor, released: releasedHashes[name] });
    if (verdict.action === "skip") skipped.push({ dir, reason: verdict.reason });
    if (verdict.action !== "remove") continue;
    if (!dryRun && !removeVerifiedTree(dir, verdict.files, verdict.dirs)) {
      skipped.push({ dir, reason: "new files appeared while it was being removed; the rest was kept" });
      continue;
    }
    removed.push(dir);
  }
  return { removed, skipped };
}

module.exports = { RETIRED_SKILLS, RETIRED_MANIFESTS, RETIRED_HASHES, removeRetiredSkills };

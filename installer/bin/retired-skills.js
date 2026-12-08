"use strict";

const fs = require("node:fs");
const path = require("node:path");

// Kabo Skills that left the plugin. A copy-based upgrade replaces only folders named like current Skills, so a
// retired folder would stay discoverable next to its replacement (remake-viral-video beside kabo-make-video) and
// call tools the 2.x connection no longer has. Removal is limited to folders whose every file this installer could
// have written; anything else is left in place and reported for manual review.
const RETIRED_SKILLS = ["remake-viral-video"];

// Every relative path that any released Kabo remake-viral-video ever shipped (union over the whole history of
// skills/remake-viral-video in kabo-mcp-plugin, including main and stable; `git log --all --name-only --format= --
// skills/remake-viral-video`). A folder holding any path outside this list contains files Kabo did not write.
const RETIRED_MANIFESTS = {
  "remake-viral-video": new Set([
    "SKILL.md",
    "references/approved-script.md",
    "references/atoms.md",
    "references/creator-into-scene.md",
    "references/creator-photos.md",
    "references/edits.md",
    "references/final-review.md",
    "references/formats/narration-compositions.md",
    "references/formats/narration.md",
    "references/formats/talking-head.md",
    "references/formats/talking-with-product.md",
    "references/formats/talking-with-screens.md",
    "references/generation-assets.md",
    "references/host-plugin.md",
    "references/host-web.md",
    "references/local-files.md",
    "references/motion-catalog-fields.md",
    "references/motion-catalog.md",
    "references/opening-review.md",
    "references/rewrite-and-sources.md",
    "references/script-gate.md",
    "references/script-returned.md",
    "references/steps/atoms.md",
    "references/steps/edits.md",
    "references/steps/motion-graphics.md",
    "references/steps/params.md",
    "references/steps/plan.md",
    "references/steps/project.md",
    "references/steps/sound.md",
    "references/steps/talking-head-cards.md",
    "references/tool-errors.md",
    "references/when-it-does-not-finish.md",
    "references/workflows/character-drama.md",
    "references/workflows/narration.md",
    "scripts/check_documents.py",
    "scripts/static_host.py",
  ]),
};

// Files the installer itself adds to a copied Skill folder for a host (Muse reads a skill.yaml descriptor).
const INSTALLER_FILES = new Set(["skill.yaml"]);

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
//   { action: "remove" }              a real folder whose every file belongs to a released Kabo copy
//   { action: "skip", reason }        something is there that might be the user's; leave it for manual review
function inspectRetiredCopy(target, dir, name) {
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
  const manifest = RETIRED_MANIFESTS[name];
  const extra = tree.files.filter(
    (file) => !manifest.has(file) && !INSTALLER_FILES.has(file) && !isGeneratedByproduct(file, manifest),
  );
  extra.push(...tree.dirs.filter((dir) => !isKnownFolder(dir, manifest)).map((dir) => `${dir}/`));
  if (extra.length) {
    const shown = extra.sort().slice(0, 3).join(", ");
    return { action: "skip", reason: `contains files Kabo did not install (${shown}${extra.length > 3 ? ", ..." : ""})` };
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
// the host uses (Muse prefixes kabo-). Returns { removed: [dir], skipped: [{ dir, reason }] }; a skipped folder is
// left exactly as it was so the caller can ask the user to review it.
function removeRetiredSkills(target, { folderName = (name) => name, dryRun = false } = {}) {
  const removed = [];
  const skipped = [];
  for (const name of RETIRED_SKILLS) {
    const dir = path.join(target, folderName(name));
    const verdict = inspectRetiredCopy(target, dir, name);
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

module.exports = { RETIRED_SKILLS, RETIRED_MANIFESTS, removeRetiredSkills };

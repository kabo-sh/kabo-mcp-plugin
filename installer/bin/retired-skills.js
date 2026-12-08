"use strict";

const fs = require("node:fs");
const path = require("node:path");

// Kabo Skills that left the plugin. A copy-based upgrade replaces only folders named like current Skills, so a
// retired folder would stay discoverable next to its replacement (remake-viral-video beside kabo-make-video) and
// call tools the 2.x connection no longer has. Removal is limited to folders this installer could have written.
const RETIRED_SKILLS = ["remake-viral-video"];

// The `name:` value of a SKILL.md YAML header, or "" when there is no header or no name.
function frontmatterName(text) {
  const header = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!header) return "";
  const line = /^name:\s*(.*)$/m.exec(header[1]);
  return line ? line[1].trim().replace(/^["']|["']$/g, "") : "";
}

// True only for a real directory (not a symlink) whose SKILL.md names the retired Kabo Skill and is a Kabo Skill.
function isKaboRetiredCopy(dir, name) {
  let stat;
  try {
    stat = fs.lstatSync(dir);
  } catch {
    return false; // Nothing there: nothing to remove.
  }
  if (!stat.isDirectory()) return false;
  let text;
  try {
    text = fs.readFileSync(path.join(dir, "SKILL.md"), "utf8");
  } catch {
    return false; // A folder without SKILL.md is not a Kabo Skill copy; leave it.
  }
  return frontmatterName(text) === name && /\bkabo\b/i.test(text);
}

// Removes verified copies of retired Kabo Skills from `target`. `folderName` maps a Skill name to the folder name
// the host uses (Muse prefixes kabo-). Returns the removed folder paths; never touches anything else.
function removeRetiredSkills(target, { folderName = (name) => name, dryRun = false } = {}) {
  const removed = [];
  for (const name of RETIRED_SKILLS) {
    const dir = path.join(target, folderName(name));
    if (!isKaboRetiredCopy(dir, name)) continue;
    if (!dryRun) fs.rmSync(dir, { recursive: true, force: true });
    removed.push(dir);
  }
  return removed;
}

module.exports = { RETIRED_SKILLS, removeRetiredSkills };

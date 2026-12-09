"use strict";

const fs = require("node:fs");
const path = require("node:path");

// Parses `name` and `description` from a SKILL.md YAML header string (inline or folded block values).
function parseSkillFrontmatter(text) {
  const match = String(text || "").match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const fields = {};
  if (!match) return fields;
  const lines = match[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(/^([A-Za-z_-]+):\s*(.*)$/);
    if (!m) continue;
    let value = m[2].trim();
    if (/^[>|][-+]?$/.test(value) || value === "") {
      const block = [];
      while (i + 1 < lines.length && /^\s+/.test(lines[i + 1])) block.push(lines[(i += 1)].trim());
      value = block.join(" ");
    }
    fields[m[1]] = value.replace(/^["']|["']$/g, "");
  }
  return fields;
}

// Reads `name` and `description` from a SKILL.md YAML header (inline or folded block values).
function skillFrontmatter(file) {
  return parseSkillFrontmatter(fs.readFileSync(file, "utf8"));
}

function museSkillYamlFromMeta(name, meta) {
  const id = `kabo_${(meta.name || name).replace(/^kabo[-_]/, "")}`.replace(/-/g, "_");
  const title = `Kabo - ${(meta.name || name).replace(/-/g, " ")}`;
  const description = meta.description || `Kabo skill ${name}. Use the Kabo connector for data.`;
  return [
    `name: ${id}`,
    `title: ${JSON.stringify(title)}`,
    `description: ${JSON.stringify(description)}`,
    "category: Learning and customization",
    "include_in_prompt: false",
    "",
  ].join("\n");
}

// Muse finds custom skills through a skill.yaml descriptor next to SKILL.md (checked 2026-11-12:
// a copied folder plus this file shows up in Muse's skill_search immediately). The retired-Skill cleanup also uses
// this to recognise a descriptor the installer wrote, byte for byte.
function museSkillYaml(name, source) {
  const meta = skillFrontmatter(path.join(source, "SKILL.md"));
  return museSkillYamlFromMeta(name, meta);
}

module.exports = { parseSkillFrontmatter, skillFrontmatter, museSkillYamlFromMeta, museSkillYaml };

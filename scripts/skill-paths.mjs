// Tests still exercise each original run mode independently, including its tool allowlist.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");
const routes = JSON.parse(readFileSync(path.join(root, "docs/skill-routing.json")));
const entries = new Map();
for (const [id, route] of Object.entries(routes)) {
  for (const mode of route.from.length > 1 ? route.from : [id]) entries.set(mode, id);
}
export const modes = [...entries.keys()].sort();

export function skillPath(mode, file = "") {
  return path.join(root, "skills", entries.get(mode) ?? mode, file);
}

export function scriptPath(mode, file = "") {
  const scripts = skillPath(mode, "scripts");
  const local = path.join(scripts, mode, file);
  return existsSync(local) ? local : path.join(scripts, file);
}

export function instructions(mode) {
  const entry = readFileSync(skillPath(mode, "SKILL.md"), "utf8");
  if (entries.get(mode) === mode) return entry;
  return entry + "\n" + readFileSync(skillPath(mode, "references/" + mode + ".md"), "utf8");
}

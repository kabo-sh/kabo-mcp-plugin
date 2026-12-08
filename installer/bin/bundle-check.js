"use strict";

const fs = require("node:fs");
const path = require("node:path");

// The MCP config files a Kabo plugin bundle ships. `.mcp.json` is the one Claude Code reads and must exist; `mcp.json`
// (the agent-plugins manifest) is checked too when present, so neither can still point at the 1.x address.
const MCP_CONFIG_FILES = [
  { file: ".mcp.json", required: true },
  { file: "mcp.json", required: false },
];

// Decides whether the cloned bundle in `dir` is a Kabo 2.x bundle that calls `mcpUrl`. Returns { ok: true, version }
// or { ok: false, version, reason }. Both the plugin major version (exactly 2) and every MCP config URL must match:
// a 2.x bundle still pointing at https://kabo.sh/mcp-pub would leave its Skills calling tools the connection lacks.
function checkBundle(dir, mcpUrl) {
  let version = "";
  try {
    version = String(JSON.parse(fs.readFileSync(path.join(dir, "plugin.json"), "utf8")).version ?? "");
  } catch {
    // Reported below as an unknown version.
  }
  const major = /^(\d+)\./.exec(version);
  if (!major || Number(major[1]) !== 2) {
    return { ok: false, version, reason: "version" };
  }
  for (const { file, required } of MCP_CONFIG_FILES) {
    const full = path.join(dir, file);
    if (!fs.existsSync(full)) {
      if (required) return { ok: false, version, reason: "endpoint", detail: `${file} is missing` };
      continue;
    }
    let url;
    try {
      url = JSON.parse(fs.readFileSync(full, "utf8"))?.mcpServers?.kabo?.url;
    } catch {
      return { ok: false, version, reason: "endpoint", detail: `${file} is not valid JSON` };
    }
    if (url !== mcpUrl) {
      return { ok: false, version, reason: "endpoint", detail: `${file} points to ${url || "no Kabo server"}` };
    }
  }
  return { ok: true, version };
}

module.exports = { checkBundle };

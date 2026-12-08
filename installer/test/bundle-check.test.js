"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { checkBundle } = require("../bin/bundle-check.js");

const V2 = "https://kabo.sh/mcp";

function bundle(t, { version, mcpUrl, agentUrl }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kabo-bundle-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  if (version !== undefined) fs.writeFileSync(path.join(dir, "plugin.json"), JSON.stringify({ name: "kabo", version }));
  if (mcpUrl !== undefined) {
    fs.writeFileSync(path.join(dir, ".mcp.json"), JSON.stringify({ mcpServers: { kabo: { type: "http", url: mcpUrl } } }));
  }
  if (agentUrl !== undefined) {
    fs.writeFileSync(path.join(dir, "mcp.json"), JSON.stringify({ mcpServers: { kabo: { type: "streamable-http", url: agentUrl } } }));
  }
  return dir;
}

test("a 2.x bundle on https://kabo.sh/mcp is accepted", (t) => {
  assert.deepEqual(checkBundle(bundle(t, { version: "2.0.0-alpha.1", mcpUrl: V2, agentUrl: V2 }), V2), { ok: true, version: "2.0.0-alpha.1" });
  assert.equal(checkBundle(bundle(t, { version: "2.3.1", mcpUrl: V2 }), V2).ok, true);
});

test("a 2.x bundle still pointing to /mcp-pub is refused", (t) => {
  const verdict = checkBundle(bundle(t, { version: "2.0.0", mcpUrl: "https://kabo.sh/mcp-pub" }), V2);
  assert.equal(verdict.ok, false);
  assert.equal(verdict.reason, "endpoint");
  assert.match(verdict.detail, /mcp-pub/);
  const agent = checkBundle(bundle(t, { version: "2.0.0", mcpUrl: V2, agentUrl: "https://kabo.sh/mcp-pub" }), V2);
  assert.equal(agent.ok, false);
  assert.match(agent.detail, /^mcp\.json points to https:\/\/kabo\.sh\/mcp-pub/);
});

test("a 2.x bundle without an MCP config is refused", (t) => {
  const verdict = checkBundle(bundle(t, { version: "2.0.0" }), V2);
  assert.deepEqual([verdict.ok, verdict.reason], [false, "endpoint"]);
});

test("1.x, 3.x and unknown versions are refused even on the V2 endpoint", (t) => {
  for (const version of ["1.0.70", "3.0.0", "", "two"]) {
    const verdict = checkBundle(bundle(t, { version, mcpUrl: V2 }), V2);
    assert.deepEqual([verdict.ok, verdict.reason], [false, "version"], version);
  }
  assert.deepEqual(checkBundle(bundle(t, { mcpUrl: V2 }), V2).reason, "version");
});

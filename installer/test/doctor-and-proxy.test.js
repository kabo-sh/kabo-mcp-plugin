"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { execFile, spawnSync } = require("node:child_process");
const { promisify } = require("node:util");
const test = require("node:test");

const execFileAsync = promisify(execFile);

const cli = path.resolve(__dirname, "../bin/kabo.js");

function makeHome(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kabo-doctor-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function runCli(args, home, extraEnv = {}) {
  const env = {
    PATH: process.env.PATH || "",
    HOME: home,
    USERPROFILE: home,
    CLAUDE_CONFIG_DIR: path.join(home, ".claude"),
    CODEX_HOME: path.join(home, ".codex"),
    KABO_DETECT_FOLDERS_ONLY: "1",
    KABO_DOCTOR_NO_NETWORK: "1",
    ...extraEnv,
  };
  return spawnSync(process.execPath, [cli, ...args], { env, encoding: "utf8" });
}

test("doctor reports Claude Code and Codex Kabo versions/URLs and never prints proxy credentials", (t) => {
  const home = makeHome(t);
  const claudePluginDir = path.join(home, ".claude/plugins/cache/kabo-mcp-plugin/kabo/1.0.75");
  fs.mkdirSync(path.join(claudePluginDir, ".claude-plugin"), { recursive: true });
  fs.writeFileSync(path.join(claudePluginDir, ".claude-plugin/plugin.json"), JSON.stringify({ name: "kabo", version: "1.0.75" }));
  fs.writeFileSync(path.join(claudePluginDir, ".mcp.json"), JSON.stringify({ mcpServers: { kabo: { url: "https://kabo.sh/mcp-pub?secret=omit" } } }));
  fs.writeFileSync(
    path.join(home, ".claude/plugins/installed_plugins.json"),
    JSON.stringify({ plugins: { "kabo@kabo-mcp-plugin": [{ installPath: claudePluginDir, version: "1.0.75" }] } }),
  );

  const codexPluginDir = path.join(home, ".codex/plugins/cache/kabo-plugin-openai/kabo/1.0.74");
  fs.mkdirSync(codexPluginDir, { recursive: true });
  fs.writeFileSync(path.join(codexPluginDir, "plugin.json"), JSON.stringify({ name: "kabo", version: "1.0.74" }));
  fs.writeFileSync(path.join(codexPluginDir, "mcp.json"), JSON.stringify({ mcpServers: { kabo: { url: "https://kabo.sh/mcp-pub" } } }));

  const res = runCli(["doctor"], home, {
    HTTPS_PROXY: "http://alice:supersecret@127.0.0.1:7890",
    NO_PROXY: "localhost,127.0.0.1",
  });
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /Kabo status:/);
  assert.match(res.stdout, /Claude Code: kabo@kabo-mcp-plugin v1\.0\.75 \(https:\/\/kabo\.sh\/mcp-pub\)/);
  assert.match(res.stdout, /Codex: kabo@kabo-plugin-openai v1\.0\.74 \(https:\/\/kabo\.sh\/mcp-pub\)/);
  assert.match(res.stdout, /proxy: HTTPS_PROXY is set and NO_PROXY does not include kabo\.sh/);
  assert.match(res.stdout, /export NO_PROXY="\$\{NO_PROXY:\+\$NO_PROXY,\}kabo\.sh"/);
  assert.match(res.stdout, /kabo\.sh reachability: skipped/);
  assert.doesNotMatch(res.stdout, /supersecret|alice|secret=omit/);
});

test("doctor recognizes synced Claude Code, manual Codex config.toml, and NO_PROXY bypass", (t) => {
  const home = makeHome(t);
  const syncedKabo = path.join(home, ".claude/plugins/synced/bucket-1/kabo");
  fs.mkdirSync(path.join(syncedKabo, ".claude-plugin"), { recursive: true });
  fs.writeFileSync(path.join(syncedKabo, ".claude-plugin/plugin.json"), JSON.stringify({ version: "1.0.68" }));
  fs.writeFileSync(path.join(syncedKabo, ".mcp.json"), JSON.stringify({ mcpServers: { kabo: { url: "https://kabo.sh/mcp-pub" } } }));

  fs.mkdirSync(path.join(home, ".codex"), { recursive: true });
  fs.writeFileSync(path.join(home, ".codex/config.toml"), '[mcp_servers.kabo]\nurl = "https://kabo.sh/mcp-pub"\n');

  const res = runCli(["doctor"], home, {
    https_proxy: "http://127.0.0.1:7890",
    no_proxy: "localhost, kabo.sh:443",
  });
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /Claude Code: kabo@synced v1\.0\.68 \(https:\/\/kabo\.sh\/mcp-pub\)/);
  assert.match(res.stdout, /Codex: mcp_servers\.kabo \(https:\/\/kabo\.sh\/mcp-pub\)/);
  assert.match(res.stdout, /proxy: HTTPS_PROXY is set \(kabo\.sh is in NO_PROXY\)/);
  assert.doesNotMatch(res.stdout, /tip: export NO_PROXY/);
});

function runCliAsync(args, home, extraEnv = {}) {
  const env = {
    PATH: process.env.PATH || "",
    HOME: home,
    USERPROFILE: home,
    CLAUDE_CONFIG_DIR: path.join(home, ".claude"),
    CODEX_HOME: path.join(home, ".codex"),
    KABO_DETECT_FOLDERS_ONLY: "1",
    KABO_DOCTOR_NO_NETWORK: "1",
    ...extraEnv,
  };
  return execFileAsync(process.execPath, [cli, ...args], { env, encoding: "utf8" });
}

test("doctor reachability probe handles HTTP 200 and unreachable endpoints gracefully", async (t) => {
  const home = makeHome(t);
  const server = http.createServer((req, res) => {
    res.writeHead(200, { "content-type": "application/json" });
    res.end('{"resource":"https://kabo.sh/mcp-pub"}');
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  let closed = false;
  const closeServer = () => (closed ? Promise.resolve() : new Promise((resolve) => { closed = true; server.close(resolve); }));
  t.after(closeServer);

  const ok = await runCliAsync(["doctor"], home, {
    KABO_DOCTOR_NO_NETWORK: "0",
    KABO_DOCTOR_PROBE_URL: `http://127.0.0.1:${port}/probe`,
  });
  assert.match(ok.stdout, /kabo\.sh reachability: ok \(HTTP 200, \d+ ms\)/);

  await closeServer();
  const down = await runCliAsync(["doctor"], home, {
    KABO_DOCTOR_NO_NETWORK: "0",
    KABO_DOCTOR_PROBE_URL: `http://127.0.0.1:${port}/probe`,
  });
  assert.match(down.stdout, /kabo\.sh reachability: unreachable \(.+, \d+ ms\)/);
});

test("install prints the NO_PROXY tip only when HTTPS_PROXY is set without kabo.sh in NO_PROXY", (t) => {
  const home = makeHome(t);
  const withProxy = runCli(["install", "--host", "codex", "--dry-run"], home, {
    HTTPS_PROXY: "http://user:pass@127.0.0.1:7890",
  });
  assert.equal(withProxy.status, 0, withProxy.stderr);
  assert.match(withProxy.stdout, /Tip: HTTPS_PROXY is set without kabo\.sh in NO_PROXY/);
  assert.match(withProxy.stdout, /export NO_PROXY="\$\{NO_PROXY:\+\$NO_PROXY,\}kabo\.sh"/);
  assert.doesNotMatch(withProxy.stdout, /user:pass/);

  const bypassed = runCli(["install", "--host", "codex", "--dry-run"], home, {
    HTTPS_PROXY: "http://127.0.0.1:7890",
    NO_PROXY: "localhost,kabo.sh",
  });
  assert.equal(bypassed.status, 0, bypassed.stderr);
  assert.doesNotMatch(bypassed.stdout, /Tip: HTTPS_PROXY is set/);

  const noProxy = runCli(["install", "--host", "claude-code", "--dry-run"], home);
  assert.equal(noProxy.status, 0, noProxy.stderr);
  assert.doesNotMatch(noProxy.stdout, /Tip: HTTPS_PROXY is set/);
});

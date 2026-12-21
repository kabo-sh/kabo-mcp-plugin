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
    PATH: home,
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
    PATH: home,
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

function fakeCommand(home, name, script) {
  fs.writeFileSync(path.join(home, name), `#!/bin/sh\n${script}\n`, { mode: 0o755 });
}

test("host selection rejects bad arguments before detection and supports --host=name", (t) => {
  const home = makeHome(t);
  fakeCommand(home, "claude", 'echo called >> "$HOME/probes"');
  for (const args of [["--host"], ["--host="], ["--host", "--dry-run"], ["--host=unknown"],
    ["--host", "codex", "--host=codex"], ["--hosts=codex"], ["--host=codex", "extra"]]) {
    const result = runCli(["install", ...args], home);
    assert.equal(result.status, 1, result.stdout);
    assert.match(result.stdout, /Invalid arguments.*--host/);
  }
  const result = runCli(["install", "--host=codex", "--dry-run"], home);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /\$ codex plugin add/);
  assert.equal(fs.existsSync(path.join(home, "probes")), false);
});

test("doctor bounds a hung CLI, probes it once and continues", { timeout: 10000 }, (t) => {
  const home = makeHome(t);
  fakeCommand(home, "claude", 'echo called >> "$HOME/probes"\nexec /bin/sleep 12');
  const result = runCli(["doctor"], home);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /claude: not found/);
  assert.match(result.stdout, /reachability: skipped/);
  assert.equal(fs.readFileSync(path.join(home, "probes"), "utf8"), "called\n");
});

test("a signal stops only that assistant during --host all", (t) => {
  const home = makeHome(t);
  fakeCommand(home, "claude", 'if [ "$1" != "--version" ]; then kill -TERM $$; fi');
  fakeCommand(home, "codex", "exit 0");
  const result = runCli(["install", "--host", "all"], home);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /SIGTERM/);
  assert.match(result.stdout, /Claude Code: not installed/);
  assert.match(result.stdout, /Codex: Kabo plugin installed/);
});

test("doctor isolates bad Claude paths and never prints malformed JSON", (t) => {
  const home = makeHome(t);
  const dir = path.join(home, ".claude/plugins");
  fs.mkdirSync(dir, { recursive: true });
  for (const installPath of [42, " ", null]) {
    fs.writeFileSync(path.join(dir, "installed_plugins.json"), JSON.stringify({ plugins: { "kabo@test": [{ installPath }] } }));
    const result = runCli(["doctor"], home);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /invalid installPath/);
    assert.match(result.stdout, /Codex: not installed/);
    assert.match(result.stdout, /reachability: skipped/);
  }
  const broken = '{"private": DO_NOT_PRINT}';
  fs.writeFileSync(path.join(dir, "installed_plugins.json"), broken);
  fs.mkdirSync(path.join(home, ".qwenworkcn"));
  const file = path.join(home, ".qwenworkcn/mcp.json");
  fs.writeFileSync(file, broken);
  for (const args of [["doctor"], ["install", "--host=qwen-work", "--dry-run"]]) {
    const result = runCli(args, home);
    assert.match(result.stdout, /\.json: invalid JSON/);
    assert.doesNotMatch(result.stdout + result.stderr, /DO_NOT_PRINT|private/);
  }
  assert.equal(fs.readFileSync(file, "utf8"), broken);
});

test("desktop copies preserve conflicts and roll back failed updates", (t) => {
  const home = makeHome(t);
  fakeCommand(home, "git", "exit 0");
  const source = path.join(home, "kabo-mcp-plugin/skills");
  const target = path.join(home, ".agents/skills");
  for (const dir of [source, target]) {
    fs.mkdirSync(path.join(dir, "custom"), { recursive: true });
    fs.writeFileSync(path.join(dir, "custom/SKILL.md"), dir);
  }
  fs.mkdirSync(path.join(source, "managed"));
  const original = path.join(source, "managed/SKILL.md");
  const installed = path.join(target, "managed/SKILL.md");
  fs.writeFileSync(original, "first");
  const install = (env) => runCli(["install", "--host", "doubao"], home, env);
  const first = install();
  assert.equal(first.status, 0, first.stdout);
  assert.ok(first.stdout.includes("Conflict: skipped " + path.join(target, "custom")));
  assert.match(first.stdout, /1 Skills copied/);
  assert.equal(fs.readFileSync(path.join(target, "custom/SKILL.md"), "utf8"), target);
  fs.writeFileSync(original, "second");
  for (const method of ["cpSync", "renameSync"]) {
    const preload = path.join(home, "fail.cjs");
    fs.writeFileSync(preload, `
      const fs = require("node:fs");
      const original = fs.${method};
      fs.${method} = (from, to, ...args) => {
        if (from.endsWith("/managed") && to.endsWith("/next") || from.endsWith("/next") && to.endsWith("/managed"))
          throw new Error("simulated ${method} failure");
        return original(from, to, ...args);
      };`);
    const failed = install({ NODE_OPTIONS: `--require="${preload}"` });
    assert.equal(failed.status, 1, failed.stdout);
    assert.match(failed.stdout, /simulated/);
    assert.equal(fs.readFileSync(installed, "utf8"), "first");
    assert.deepEqual(fs.readdirSync(target).sort(), ["custom", "managed"]);
  }
  assert.equal(install().status, 0);
  assert.equal(fs.readFileSync(installed, "utf8"), "second");
  fs.writeFileSync(installed, "local edit");
  assert.ok(install().stdout.includes("Conflict: skipped " + path.dirname(installed)));
  assert.equal(fs.readFileSync(installed, "utf8"), "local edit");
});

test("upgrades retire managed Skill folders only after a successful replacement", (t) => {
  const home = makeHome(t);
  fakeCommand(home, "git", "exit 0");
  const source = path.join(home, "kabo-mcp-plugin/skills");
  const target = path.join(home, ".agents/skills");
  const install = () => runCli(["install", "--host", "doubao"], home);
  for (const name of ["start-with-kabo", "review-new-posts"]) {
    fs.mkdirSync(path.join(source, name), { recursive: true });
    fs.writeFileSync(path.join(source, name, "SKILL.md"), name);
  }
  assert.equal(install().status, 0);
  fs.appendFileSync(path.join(target, "review-new-posts/SKILL.md"), "edited");
  fs.renameSync(path.join(source, "start-with-kabo"), path.join(source, "kabo-get-started"));
  fs.renameSync(path.join(source, "review-new-posts"), path.join(source, "kabo-new-post-review"));
  fs.mkdirSync(path.join(target, "kabo-get-started"));
  assert.equal(install().status, 0);
  assert.ok(fs.existsSync(path.join(target, "start-with-kabo")));
  fs.rmdirSync(path.join(target, "kabo-get-started"));
  assert.equal(install().status, 0);
  assert.ok(!fs.existsSync(path.join(target, "start-with-kabo")));
  assert.ok(fs.existsSync(path.join(target, "kabo-get-started/SKILL.md")));
  assert.ok(fs.existsSync(path.join(target, "review-new-posts")));
});

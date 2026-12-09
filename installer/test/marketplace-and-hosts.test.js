"use strict";

const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const KABO_BIN = path.resolve(__dirname, "..", "bin", "kabo.js");

function tmpDir(t, prefix = "kabo-hosts-") {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function makeFakeBin(binDir, name, scriptBody) {
  const file = path.join(binDir, name);
  fs.writeFileSync(file, `#!/usr/bin/env node\n${scriptBody}\n`, { mode: 0o755 });
  return file;
}

function runCli(args, env, options = {}) {
  const mergedEnv = { ...process.env, ...env };
  if (!env || !Object.prototype.hasOwnProperty.call(env, "CODEX_HOME")) {
    delete mergedEnv.CODEX_HOME;
  }
  if (!env || !Object.prototype.hasOwnProperty.call(env, "CODEBUDDY_CONFIG_DIR")) {
    delete mergedEnv.CODEBUDDY_CONFIG_DIR;
  }
  if (!env || !Object.prototype.hasOwnProperty.call(env, "CODEBUDDY_FORCE_LITE_WB_BUNDLE")) {
    delete mergedEnv.CODEBUDDY_FORCE_LITE_WB_BUNDLE;
  }
  const res = spawnSync(process.execPath, [KABO_BIN, ...args], {
    env: mergedEnv,
    cwd: options.cwd,
    encoding: "utf8",
  });
  return { status: res.status, stdout: res.stdout || "", stderr: res.stderr || "" };
}

function writeBundle(dir, version, url) {
  fs.mkdirSync(path.join(dir, ".claude-plugin"), { recursive: true });
  fs.writeFileSync(path.join(dir, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "kabo", version }));
  fs.writeFileSync(path.join(dir, ".mcp.json"), JSON.stringify({ mcpServers: { kabo: { type: "http", url } } }));
}

test("Claude Code fresh install installs plugin and verifies V2 bundle", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const binDir = path.join(work, "bin");
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });
  const logFile = path.join(work, "claude.log");
  const installedV2 = path.join(home, ".claude", "plugins", "cache", "kabo-mcp-plugin", "kabo", "2.0.0-alpha.1");
  const stateFile = path.join(work, "claude-state.json");
  fs.writeFileSync(stateFile, JSON.stringify({ marketplaceAdded: false, version: null, installPath: null }));

  makeFakeBin(
    binDir,
    "claude",
    `
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const state = JSON.parse(fs.readFileSync(${JSON.stringify(stateFile)}, "utf8"));
fs.appendFileSync(${JSON.stringify(logFile)}, args.join(" ") + "\\n");
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify(state.marketplaceAdded ? [{ name: "kabo-mcp-plugin", source: "github", repo: "kabo-sh/kabo-mcp-plugin" }] : []));
} else if (args[0] === "plugin" && args[1] === "marketplace" && args[2] === "add") {
  state.marketplaceAdded = true;
  fs.writeFileSync(${JSON.stringify(stateFile)}, JSON.stringify(state));
} else if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify(state.version ? [{ id: "kabo@kabo-mcp-plugin", version: state.version, scope: "user", enabled: true, installPath: state.installPath }] : []));
} else if (args.join(" ") === "plugin install kabo@kabo-mcp-plugin") {
  fs.mkdirSync(path.join(${JSON.stringify(installedV2)}, ".claude-plugin"), { recursive: true });
  fs.writeFileSync(path.join(${JSON.stringify(installedV2)}, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "kabo", version: "2.0.0-alpha.1" }));
  fs.writeFileSync(path.join(${JSON.stringify(installedV2)}, ".mcp.json"), JSON.stringify({ mcpServers: { kabo: { type: "http", url: "https://kabo.sh/mcp" } } }));
  state.version = "2.0.0-alpha.1";
  state.installPath = ${JSON.stringify(installedV2)};
  fs.writeFileSync(${JSON.stringify(stateFile)}, JSON.stringify(state));
}
process.exit(0);
`,
  );

  const env = { PATH: `${binDir}${path.delimiter}${process.env.PATH}`, HOME: home, USERPROFILE: home };
  const res = runCli(["install", "--host", "claude-code"], env);
  assert.equal(res.status, 0, res.stdout);
  assert.match(res.stdout, /Verified installed Kabo 2\.0\.0-alpha\.1 bundle/);
  const calls = fs.readFileSync(logFile, "utf8").trim().split("\n");
  assert.ok(calls.includes("plugin marketplace add kabo-sh/kabo-mcp-plugin"), calls.join("\n"));
  assert.ok(calls.includes("plugin install kabo@kabo-mcp-plugin"), calls.join("\n"));
  assert.ok(!calls.includes("plugin update kabo@kabo-mcp-plugin"), calls.join("\n"));
});

test("Claude Code 1.x -> 2.x upgrade refreshes marketplace, runs plugin update, and enforces V2 verification", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const binDir = path.join(work, "bin");
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });
  const logFile = path.join(work, "claude.log");

  const installedV1 = path.join(home, ".claude", "plugins", "cache", "kabo-mcp-plugin", "kabo", "1.0.56");
  const installedV2 = path.join(home, ".claude", "plugins", "cache", "kabo-mcp-plugin", "kabo", "2.0.0-alpha.1");
  writeBundle(installedV1, "1.0.56", "https://kabo.sh/mcp-pub");
  const stateFile = path.join(work, "claude-state.json");
  fs.writeFileSync(stateFile, JSON.stringify({ version: "1.0.56", installPath: installedV1, upgradeOnUpdate: true }));

  // Simulates real Claude Code 2.1.339: `plugin install` leaves 1.0.56 installed, while `plugin update` upgrades to 2.0.0-alpha.1.
  makeFakeBin(
    binDir,
    "claude",
    `
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const state = JSON.parse(fs.readFileSync(${JSON.stringify(stateFile)}, "utf8"));
fs.appendFileSync(${JSON.stringify(logFile)}, args.join(" ") + "\\n");
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin", source: "github", repo: "kabo-sh/kabo-mcp-plugin" }]));
} else if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify([{ id: "kabo@kabo-mcp-plugin", version: state.version, scope: "user", enabled: true, installPath: state.installPath }]));
} else if (args.join(" ") === "plugin install kabo@kabo-mcp-plugin") {
  console.log("Plugin kabo@kabo-mcp-plugin is already installed (1.0.56). Run claude plugin update kabo@kabo-mcp-plugin.");
} else if (args.join(" ") === "plugin update kabo@kabo-mcp-plugin" && state.upgradeOnUpdate) {
  fs.mkdirSync(path.join(${JSON.stringify(installedV2)}, ".claude-plugin"), { recursive: true });
  fs.writeFileSync(path.join(${JSON.stringify(installedV2)}, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "kabo", version: "2.0.0-alpha.1" }));
  fs.writeFileSync(path.join(${JSON.stringify(installedV2)}, ".mcp.json"), JSON.stringify({ mcpServers: { kabo: { type: "http", url: "https://kabo.sh/mcp" } } }));
  state.version = "2.0.0-alpha.1";
  state.installPath = ${JSON.stringify(installedV2)};
  fs.writeFileSync(${JSON.stringify(stateFile)}, JSON.stringify(state));
}
process.exit(0);
`,
  );

  const env = { PATH: `${binDir}${path.delimiter}${process.env.PATH}`, HOME: home, USERPROFILE: home };
  // Case 1: Existing 1.0.56 plugin upgrades cleanly via `plugin update` -> passes!
  const upgraded = runCli(["install", "--host", "claude-code"], env);
  assert.equal(upgraded.status, 0, upgraded.stdout);
  assert.match(upgraded.stdout, /plugin marketplace update kabo-mcp-plugin/);
  assert.match(upgraded.stdout, /plugin update kabo@kabo-mcp-plugin/);
  assert.match(upgraded.stdout, /Verified installed Kabo 2\.0\.0-alpha\.1 bundle/);
  const calls = fs.readFileSync(logFile, "utf8").trim().split("\n");
  assert.ok(calls.includes("plugin marketplace update kabo-mcp-plugin"), calls.join("\n"));
  assert.ok(calls.includes("plugin update kabo@kabo-mcp-plugin"), calls.join("\n"));
  assert.ok(!calls.includes("plugin install kabo@kabo-mcp-plugin"), calls.join("\n"));
  assert.ok(!calls.some((c) => c.startsWith("plugin marketplace add ")), calls.join("\n"));

  // Case 2: If marketplace/update leaves 1.0.56 installed -> MUST fail the V2 guard!
  fs.writeFileSync(stateFile, JSON.stringify({ version: "1.0.56", installPath: installedV1, upgradeOnUpdate: false }));
  const stuck = runCli(["install", "--host", "claude-code"], env);
  assert.equal(stuck.status, 1, stuck.stdout);
  assert.match(stuck.stdout, /reports Kabo version 1\.0\.56 is installed/);
});

test("Codex upgrades an existing Git marketplace (even when ROOT is a filesystem path) and refuses an outdated local marketplace source", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const binDir = path.join(work, "bin");
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });
  const logFile = path.join(work, "codex.log");

  // Case 1: Real Codex 0.174.0 layout — Git marketplace at ~/.codex/.tmp/marketplaces/kabo-plugin-openai on 1.0.70,
  // while `codex plugin add` installs into ~/.codex/plugins/cache/kabo-plugin-openai/kabo/<version>.
  const codexHome = path.join(home, ".codex");
  const gitSnapshot = path.join(codexHome, ".tmp", "marketplaces", "kabo-plugin-openai");
  const installedCacheV2 = path.join(codexHome, "plugins", "cache", "kabo-plugin-openai", "kabo", "2.0.0-alpha.1");
  writeBundle(gitSnapshot, "1.0.70", "https://kabo.sh/mcp-pub");
  const codexStateFile = path.join(work, "codex-state.json");
  fs.writeFileSync(codexStateFile, JSON.stringify({ version: "1.0.70", installed: false }));

  makeFakeBin(
    binDir,
    "codex",
    `
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const state = JSON.parse(fs.readFileSync(${JSON.stringify(codexStateFile)}, "utf8"));
fs.appendFileSync(${JSON.stringify(logFile)}, args.join(" ") + "\\n");
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify({
    marketplaces: [
      {
        name: "kabo-plugin-openai",
        root: ${JSON.stringify(gitSnapshot)},
        marketplaceSource: {
          sourceType: "git",
          source: "https://github.com/kabo-sh/kabo-mcp-plugin.git"
        }
      }
    ]
  }));
} else if (args.join(" ") === "plugin marketplace list") {
  console.log("MARKETPLACE             ROOT");
  console.log("kabo-plugin-openai      " + ${JSON.stringify(gitSnapshot)});
} else if (args.join(" ") === "plugin marketplace upgrade kabo-plugin-openai") {
  fs.mkdirSync(path.join(${JSON.stringify(gitSnapshot)}, ".claude-plugin"), { recursive: true });
  fs.writeFileSync(path.join(${JSON.stringify(gitSnapshot)}, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "kabo", version: "2.0.0-alpha.1" }));
  fs.writeFileSync(path.join(${JSON.stringify(gitSnapshot)}, ".mcp.json"), JSON.stringify({ mcpServers: { kabo: { type: "http", url: "https://kabo.sh/mcp" } } }));
  state.version = "2.0.0-alpha.1";
  fs.writeFileSync(${JSON.stringify(codexStateFile)}, JSON.stringify(state));
} else if (args.join(" ") === "plugin add kabo@kabo-plugin-openai") {
  fs.mkdirSync(path.join(${JSON.stringify(installedCacheV2)}, ".claude-plugin"), { recursive: true });
  fs.writeFileSync(path.join(${JSON.stringify(installedCacheV2)}, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "kabo", version: "2.0.0-alpha.1" }));
  fs.writeFileSync(path.join(${JSON.stringify(installedCacheV2)}, ".mcp.json"), JSON.stringify({ mcpServers: { kabo: { type: "http", url: "https://kabo.sh/mcp" } } }));
  state.installed = true;
  fs.writeFileSync(${JSON.stringify(codexStateFile)}, JSON.stringify(state));
  console.log("Added plugin \`kabo\` from marketplace \`kabo-plugin-openai\`.");
  console.log("Installed plugin root: " + ${JSON.stringify(installedCacheV2)});
} else if (args[0] === "plugin" && args[1] === "list" && args.includes("--json")) {
  console.log(JSON.stringify({
    installed: state.installed ? [{
      pluginId: "kabo@kabo-plugin-openai",
      name: "kabo",
      marketplaceName: "kabo-plugin-openai",
      version: state.version,
      installed: true,
      enabled: true,
      source: { source: "local", path: ${JSON.stringify(gitSnapshot)} },
      marketplaceSource: { sourceType: "git", source: "https://github.com/kabo-sh/kabo-mcp-plugin.git" }
    }] : []
  }));
}
process.exit(0);
`,
  );
  const env = { PATH: `${binDir}${path.delimiter}${process.env.PATH}`, HOME: home, USERPROFILE: home, CODEX_HOME: codexHome };
  const ok = runCli(["install", "--host", "codex"], env);
  assert.equal(ok.status, 0, ok.stdout);
  assert.doesNotMatch(ok.stdout, /already registered from a local source/);
  assert.match(ok.stdout, /Verified installed Kabo 2\.0\.0-alpha\.1 bundle/);
  assert.ok(ok.stdout.includes(installedCacheV2), `expected active cache path to be verified, got:\n${ok.stdout}`);
  const calls = fs.readFileSync(logFile, "utf8").trim().split("\n");
  assert.ok(calls.includes("plugin marketplace upgrade kabo-plugin-openai"), calls.join("\n"));
  assert.ok(calls.includes("plugin add kabo@kabo-plugin-openai"), calls.join("\n"));
  assert.ok(!calls.some((c) => c.startsWith("plugin marketplace add ")), calls.join("\n"));

  // Case 2: Fallback when `--json` is unavailable — config.toml has source_type = "git", text output shows path,
  // and `plugin add` writes the version-matched cache directory.
  const logFileFallback = path.join(work, "codex-fallback.log");
  fs.rmSync(installedCacheV2, { recursive: true, force: true });
  writeBundle(gitSnapshot, "1.0.56", "https://kabo.sh/mcp-pub");
  fs.writeFileSync(
    path.join(codexHome, "config.toml"),
    '[marketplaces.kabo-plugin-openai]\nsource_type = "git"\nsource = "https://github.com/kabo-sh/kabo-mcp-plugin.git"\n',
  );
  makeFakeBin(
    binDir,
    "codex",
    `
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(logFileFallback)}, args.join(" ") + "\\n");
if (args.includes("--json")) {
  process.exit(2);
}
if (args.join(" ") === "plugin marketplace list") {
  console.log("MARKETPLACE             ROOT");
  console.log("kabo-plugin-openai      " + ${JSON.stringify(gitSnapshot)});
} else if (args.join(" ") === "plugin marketplace upgrade kabo-plugin-openai") {
  fs.writeFileSync(path.join(${JSON.stringify(gitSnapshot)}, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "kabo", version: "2.0.0-alpha.1" }));
  fs.writeFileSync(path.join(${JSON.stringify(gitSnapshot)}, ".mcp.json"), JSON.stringify({ mcpServers: { kabo: { type: "http", url: "https://kabo.sh/mcp" } } }));
} else if (args.join(" ") === "plugin add kabo@kabo-plugin-openai") {
  fs.mkdirSync(path.join(${JSON.stringify(installedCacheV2)}, ".claude-plugin"), { recursive: true });
  fs.writeFileSync(path.join(${JSON.stringify(installedCacheV2)}, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "kabo", version: "2.0.0-alpha.1" }));
  fs.writeFileSync(path.join(${JSON.stringify(installedCacheV2)}, ".mcp.json"), JSON.stringify({ mcpServers: { kabo: { type: "http", url: "https://kabo.sh/mcp" } } }));
} else if (args[0] === "plugin" && args[1] === "list") {
  console.log("PLUGIN                   STATUS              VERSION        SOURCE");
  console.log("kabo@kabo-plugin-openai  installed, enabled  2.0.0-alpha.1  " + ${JSON.stringify(gitSnapshot)});
}
process.exit(0);
`,
  );
  const fallbackOk = runCli(["install", "--host", "codex"], env);
  assert.equal(fallbackOk.status, 0, fallbackOk.stdout);
  assert.match(fallbackOk.stdout, /Verified installed Kabo 2\.0\.0-alpha\.1 bundle/);
  assert.ok(fallbackOk.stdout.includes(installedCacheV2), `expected version-matched cache path, got:\n${fallbackOk.stdout}`);
  const fallbackCalls = fs.readFileSync(logFileFallback, "utf8").trim().split("\n");
  assert.ok(fallbackCalls.includes("plugin marketplace upgrade kabo-plugin-openai"), fallbackCalls.join("\n"));

  // Case 3: Local kabo-plugin-openai (sourceType = "local") pointing to a legacy 2.0.0 /mcp-directory bundle -> refused!
  const localClone = path.join(work, "local-kabo");
  writeBundle(localClone, "2.0.0", "https://kabo.sh/mcp-directory");
  const localLog = path.join(work, "codex-local.log");
  makeFakeBin(
    binDir,
    "codex",
    `
const fs = require("fs");
const args = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(localLog)}, args.join(" ") + "\\n");
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify({
    marketplaces: [
      {
        name: "kabo-plugin-openai",
        root: ${JSON.stringify(localClone)},
        marketplaceSource: {
          sourceType: "local",
          source: ${JSON.stringify(localClone)}
        }
      }
    ]
  }));
}
process.exit(0);
`,
  );
  const refused = runCli(["install", "--host", "codex"], env);
  assert.equal(refused.status, 1, refused.stdout);
  assert.match(refused.stdout, /already registered from a local source/);
  assert.match(refused.stdout, /failed the Kabo 2\.x check/);
  assert.match(refused.stdout, /mcp-directory/);
  const localCalls = fs.readFileSync(localLog, "utf8").trim().split("\n");
  assert.ok(!localCalls.includes("plugin marketplace upgrade kabo-plugin-openai"), localCalls.join("\n"));
});

test("WorkBuddy upgrades 1.x -> 2.x, detects legacy /mcp-pub, and never silently passes when V1 or uninspectable", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const cliDir = path.join(home, "Applications", "WorkBuddy.app", "Contents", "Resources", "app.asar.unpacked", "cli", "bin");
  fs.mkdirSync(cliDir, { recursive: true });
  const wbCli = path.join(cliDir, "codebuddy");
  const wbConfig = path.join(home, ".workbuddy");
  const env = { PATH: process.env.PATH, HOME: home, USERPROFILE: home, KABO_DETECT_FOLDERS_ONLY: "1" };

  // Case 1: Unresolvable / uninspectable WorkBuddy layout (no bundle dirs on disk, no CLI metadata) -> MUST FAIL (no silent pass!).
  fs.writeFileSync(wbCli, "process.exit(0);\n");
  const unverified = runCli(["install", "--host", "workbuddy"], env);
  assert.equal(unverified.status, 1, unverified.stdout);
  assert.match(unverified.stdout, /Could not locate or verify the installed Kabo 2\.x bundle for WorkBuddy/);

  // Case 2: Real WorkBuddy failure mode — CLI reports Version: 1.0.56, Status: enabled in text output, with no guessed bundle paths on disk -> MUST FAIL!
  fs.writeFileSync(
    wbCli,
    `
const args = process.argv.slice(2);
if (args.join(" ") === "plugin list --json") process.exit(1);
if (args.join(" ") === "plugin list") {
  console.log("Installed plugins:\\n\\n  > kabo@kabo-mcp-plugin\\n    Version: 1.0.56\\n    Scope: user\\n    Status: enabled");
}
process.exit(0);
`,
  );
  const v1Enabled = runCli(["install", "--host", "workbuddy"], env);
  assert.equal(v1Enabled.status, 1, v1Enabled.stdout);
  assert.match(v1Enabled.stdout, /WorkBuddy reports Kabo version 1\.0\.56 is installed/);

  // Case 3: WorkBuddy existing 1.0.56 directory marketplace upgraded via `plugin update` -> resolves via known_marketplaces.json & plugin list --json -> PASSES + warns on legacy /mcp-pub!
  const wbBundleDir = path.join(work, "wb-marketplace-v2");
  writeBundle(wbBundleDir, "1.0.56", "https://kabo.sh/mcp-pub");
  fs.mkdirSync(path.join(wbConfig, "plugins"), { recursive: true });
  fs.writeFileSync(
    path.join(wbConfig, "settings.json"),
    JSON.stringify({ mcpServers: { kabo: { url: "https://kabo.sh/mcp-pub" } } }),
  );
  fs.writeFileSync(
    path.join(wbConfig, "plugins", "known_marketplaces.json"),
    JSON.stringify({ "kabo-mcp-plugin": { type: "directory", installLocation: wbBundleDir, source: { source: "directory", path: wbBundleDir } } }),
  );
  const wbLog = path.join(work, "wb.log");
  const wbState = path.join(work, "wb-state.json");
  fs.writeFileSync(wbState, JSON.stringify({ version: "1.0.56" }));
  fs.writeFileSync(
    wbCli,
    `
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const state = JSON.parse(fs.readFileSync(${JSON.stringify(wbState)}, "utf8"));
fs.appendFileSync(${JSON.stringify(wbLog)}, args.join(" ") + "\\n");
if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify([{ id: "kabo@kabo-mcp-plugin", version: state.version, scope: "user", enabled: true, installPath: ${JSON.stringify(wbBundleDir)} }]));
} else if (args.join(" ") === "plugin update kabo@kabo-mcp-plugin") {
  fs.writeFileSync(path.join(${JSON.stringify(wbBundleDir)}, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "kabo", version: "2.0.0-alpha.1" }));
  fs.writeFileSync(path.join(${JSON.stringify(wbBundleDir)}, ".mcp.json"), JSON.stringify({ mcpServers: { kabo: { type: "http", url: "https://kabo.sh/mcp" } } }));
  state.version = "2.0.0-alpha.1";
  fs.writeFileSync(${JSON.stringify(wbState)}, JSON.stringify(state));
}
process.exit(0);
`,
  );
  const res = runCli(["install", "--host", "workbuddy"], env);
  assert.equal(res.status, 0, res.stdout);
  assert.match(res.stdout, /Verified installed Kabo 2\.0\.0-alpha\.1 bundle/);
  assert.match(res.stdout, /Detected an older Kabo 1\.x connection \(\/mcp-pub\)/);
  assert.match(res.stdout, /confirm its address is https:\/\/kabo\.sh\/mcp/);
  assert.doesNotMatch(res.stdout, /If Kabo already shows as connected there, skip this step/);
  const wbCalls = fs.readFileSync(wbLog, "utf8").trim().split("\n");
  assert.ok(wbCalls.includes("plugin marketplace update kabo-mcp-plugin"), wbCalls.join("\n"));
  assert.ok(wbCalls.includes("plugin update kabo@kabo-mcp-plugin"), wbCalls.join("\n"));
  assert.ok(!wbCalls.includes("plugin install kabo@kabo-mcp-plugin"), wbCalls.join("\n"));

  // Case 4: WorkBuddy fresh install (no existing plugin) runs `plugin install` and verifies via known_marketplaces.json -> PASSES!
  const freshHome = path.join(work, "home-fresh");
  const freshCliDir = path.join(freshHome, "Applications", "WorkBuddy.app", "Contents", "Resources", "app.asar.unpacked", "cli", "bin");
  fs.mkdirSync(freshCliDir, { recursive: true });
  const freshWbConfig = path.join(freshHome, ".workbuddy");
  const freshLog = path.join(work, "wb-fresh.log");
  const freshState = path.join(work, "wb-fresh-state.json");
  fs.writeFileSync(freshState, JSON.stringify({ installed: false }));
  fs.writeFileSync(
    path.join(freshCliDir, "codebuddy"),
    `
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const state = JSON.parse(fs.readFileSync(${JSON.stringify(freshState)}, "utf8"));
fs.appendFileSync(${JSON.stringify(freshLog)}, args.join(" ") + "\\n");
if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify(state.installed ? [{ id: "kabo@kabo-mcp-plugin", version: "2.0.0-alpha.1", scope: "user", enabled: true, installPath: ${JSON.stringify(wbBundleDir)} }] : []));
} else if (args.join(" ") === "plugin install kabo@kabo-mcp-plugin") {
  fs.mkdirSync(path.join(${JSON.stringify(freshWbConfig)}, "plugins"), { recursive: true });
  fs.writeFileSync(
    path.join(${JSON.stringify(freshWbConfig)}, "plugins", "known_marketplaces.json"),
    JSON.stringify({ "kabo-mcp-plugin": { type: "directory", installLocation: ${JSON.stringify(wbBundleDir)} } }),
  );
  state.installed = true;
  fs.writeFileSync(${JSON.stringify(freshState)}, JSON.stringify(state));
}
process.exit(0);
`,
  );
  const freshRes = runCli(["install", "--host", "workbuddy"], { ...env, HOME: freshHome, USERPROFILE: freshHome });
  assert.equal(freshRes.status, 0, freshRes.stdout);
  assert.match(freshRes.stdout, /Verified installed Kabo 2\.0\.0-alpha\.1 bundle/);
  const freshCalls = fs.readFileSync(freshLog, "utf8").trim().split("\n");
  assert.ok(freshCalls.includes("plugin marketplace add kabo-sh/kabo-mcp-plugin"), freshCalls.join("\n"));
  assert.ok(freshCalls.includes("plugin install kabo@kabo-mcp-plugin"), freshCalls.join("\n"));
});

test("Muse and Grok Bot verify V2 tools before skipping connector setup, and Grok retires kabo-remake-viral-video", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const upstream = path.join(work, "upstream");
  const git = (cwd, ...args) =>
    execFileSync("git", args, { cwd, stdio: "pipe", env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1" } });

  fs.mkdirSync(path.join(upstream, "skills", "kabo-make-video"), { recursive: true });
  fs.writeFileSync(path.join(upstream, "plugin.json"), JSON.stringify({ name: "kabo", version: "2.0.0-alpha.1" }));
  fs.writeFileSync(path.join(upstream, ".mcp.json"), JSON.stringify({ mcpServers: { kabo: { type: "http", url: "https://kabo.sh/mcp" } } }));
  fs.writeFileSync(
    path.join(upstream, "skills", "kabo-make-video", "SKILL.md"),
    '---\nname: kabo-make-video\ndescription: "Make a video"\ncompatibility: "Requires the Kabo MCP server at https://kabo.sh/mcp."\n---\n# Make\n',
  );
  git(upstream, "init", "-q", "-b", "stable");
  git(upstream, "add", "-A");
  git(upstream, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "v2");
  fs.mkdirSync(home, { recursive: true });
  git(home, "clone", "-q", upstream, path.join(home, "kabo-mcp-plugin"));

  const env = { PATH: process.env.PATH, HOME: home, USERPROFILE: home };

  // Grok Bot output
  const grok = runCli(["install", "--host", "grok-bot"], env);
  assert.equal(grok.status, 0, grok.stdout);
  assert.match(grok.stdout, /RETIRED SKILL CLEANUP:.*kabo-remake-viral-video/);
  assert.match(grok.stdout, /first check whether a Kabo V2 tool \(get_workspace_context or get_video_catalog\)/);
  assert.match(grok.stdout, /Do not skip connector setup just because older Kabo tools from https:\/\/kabo\.sh\/mcp-pub/);

  // Muse output + safe preservation of a customized skill folder
  const customMuseDir = path.join(home, "workspace", "custom-skills", "kabo-kabo-make-video");
  // Note: folderName for kabo-make-video is `kabo-${"kabo-make-video".replace(/^kabo-/, "")}` = "kabo-make-video"
  const customFolder = path.join(home, "workspace", "custom-skills", "kabo-make-video");
  fs.mkdirSync(customFolder, { recursive: true });
  fs.writeFileSync(path.join(customFolder, "SKILL.md"), "---\nname: kabo-make-video\n---\n# User custom\n");
  fs.writeFileSync(path.join(customFolder, "my-notes.md"), "keep me\n");

  const muse = runCli(["install", "--host", "muse"], env);
  assert.equal(muse.status, 0, muse.stdout);
  assert.match(muse.stdout, /Left .*kabo-make-video in place for you to review/);
  assert.equal(fs.readFileSync(path.join(customFolder, "my-notes.md"), "utf8"), "keep me\n");
  assert.match(muse.stdout, /first check whether a Kabo V2 tool \(get_workspace_context or get_video_catalog\)/);
  assert.match(muse.stdout, /Do not skip connector setup just because older Kabo tools from https:\/\/kabo\.sh\/mcp-pub/);
  // Silence unused variable warning if any
  assert.ok(customMuseDir);
});

test("WorkBuddy AI 5.12.3 lite bundle sets CODEBUDDY_FORCE_LITE_WB_BUNDLE=1 while domestic WorkBuddy stays unaffected", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");

  // 1. International WorkBuddy AI with dist/codebuddy-lite-wb.mjs (and no dist/codebuddy.js):
  // CLI fails unless CODEBUDDY_FORCE_LITE_WB_BUNDLE=1 is set.
  const aiCliRoot = path.join(home, "Applications", "WorkBuddy AI.app", "Contents", "Resources", "app.asar.unpacked", "cli");
  fs.mkdirSync(path.join(aiCliRoot, "bin"), { recursive: true });
  fs.mkdirSync(path.join(aiCliRoot, "dist"), { recursive: true });
  fs.writeFileSync(path.join(aiCliRoot, "dist", "codebuddy-lite-wb.mjs"), "// lite bundle\n");
  const aiConfig = path.join(home, ".workbuddy-ai");
  const aiCacheV1 = path.join(aiConfig, "plugins", "cache", "kabo-mcp-plugin", "kabo", "1.0.70");
  const aiCacheV2 = path.join(aiConfig, "plugins", "cache", "kabo-mcp-plugin", "kabo", "2.0.0-alpha.1");
  writeBundle(aiCacheV1, "1.0.70", "https://kabo.sh/mcp-pub");
  const aiState = path.join(work, "wb-ai-state.json");
  const aiLog = path.join(work, "wb-ai.log");
  fs.writeFileSync(aiState, JSON.stringify({ version: "1.0.70", installPath: aiCacheV1 }));
  fs.writeFileSync(
    path.join(aiCliRoot, "bin", "codebuddy"),
    `
const fs = require("fs");
const path = require("path");
if (process.env.CODEBUDDY_FORCE_LITE_WB_BUNDLE !== "1") {
  console.error("Error: Cannot find module '../dist/codebuddy'");
  process.exit(1);
}
const args = process.argv.slice(2);
const state = JSON.parse(fs.readFileSync(${JSON.stringify(aiState)}, "utf8"));
fs.appendFileSync(${JSON.stringify(aiLog)}, args.join(" ") + "\\n");
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin" }]));
} else if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify([{ id: "kabo@kabo-mcp-plugin", version: state.version, scope: "user", enabled: true, installPath: state.installPath }]));
} else if (args.join(" ") === "plugin update kabo@kabo-mcp-plugin") {
  fs.mkdirSync(path.join(${JSON.stringify(aiCacheV2)}, ".claude-plugin"), { recursive: true });
  fs.writeFileSync(path.join(${JSON.stringify(aiCacheV2)}, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "kabo", version: "2.0.0-alpha.1" }));
  fs.writeFileSync(path.join(${JSON.stringify(aiCacheV2)}, ".mcp.json"), JSON.stringify({ mcpServers: { kabo: { type: "http", url: "https://kabo.sh/mcp" } } }));
  state.version = "2.0.0-alpha.1";
  state.installPath = ${JSON.stringify(aiCacheV2)};
  fs.writeFileSync(${JSON.stringify(aiState)}, JSON.stringify(state));
}
process.exit(0);
`,
  );

  const env = { PATH: process.env.PATH, HOME: home, USERPROFILE: home, KABO_DETECT_FOLDERS_ONLY: "1" };
  const aiRes = runCli(["install", "--host", "workbuddy-ai"], env);
  assert.equal(aiRes.status, 0, aiRes.stdout);
  assert.match(aiRes.stdout, /CODEBUDDY_FORCE_LITE_WB_BUNDLE=1/);
  assert.match(aiRes.stdout, /Verified installed Kabo 2\.0\.0-alpha\.1 bundle/);
  const aiCalls = fs.readFileSync(aiLog, "utf8").trim().split("\n");
  assert.ok(aiCalls.includes("plugin update kabo@kabo-mcp-plugin"), aiCalls.join("\n"));

  // 2. Runtime fallback: if dist/codebuddy-lite-wb.mjs is absent but CLI errors on ../dist/codebuddy,
  // installer detects the failure and retries with CODEBUDDY_FORCE_LITE_WB_BUNDLE=1.
  fs.rmSync(path.join(aiCliRoot, "dist"), { recursive: true, force: true });
  const fallbackRes = runCli(["install", "--host", "workbuddy-ai"], env);
  assert.equal(fallbackRes.status, 0, fallbackRes.stdout);
  assert.match(fallbackRes.stdout, /CODEBUDDY_FORCE_LITE_WB_BUNDLE=1/);

  // 3. Domestic WorkBuddy 5.3.14 ships dist/codebuddy.js -> CODEBUDDY_FORCE_LITE_WB_BUNDLE must NOT be set.
  const domCliRoot = path.join(home, "Applications", "WorkBuddy.app", "Contents", "Resources", "app.asar.unpacked", "cli");
  fs.mkdirSync(path.join(domCliRoot, "bin"), { recursive: true });
  fs.mkdirSync(path.join(domCliRoot, "dist"), { recursive: true });
  fs.writeFileSync(path.join(domCliRoot, "dist", "codebuddy.js"), "// full bundle\n");
  const domCacheV2 = path.join(home, ".workbuddy", "plugins", "cache", "kabo-mcp-plugin", "kabo", "2.0.0-alpha.1");
  writeBundle(domCacheV2, "2.0.0-alpha.1", "https://kabo.sh/mcp");
  fs.writeFileSync(
    path.join(domCliRoot, "bin", "codebuddy"),
    `
if (process.env.CODEBUDDY_FORCE_LITE_WB_BUNDLE) {
  console.error("unexpected CODEBUDDY_FORCE_LITE_WB_BUNDLE on domestic WorkBuddy");
  process.exit(2);
}
const args = process.argv.slice(2);
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin" }]));
} else if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify([{ id: "kabo@kabo-mcp-plugin", version: "2.0.0-alpha.1", scope: "user", enabled: true, installPath: ${JSON.stringify(domCacheV2)} }]));
}
process.exit(0);
`,
  );
  // Target only WorkBuddy by removing WorkBuddy AI from this sub-check.
  fs.rmSync(path.join(home, "Applications", "WorkBuddy AI.app"), { recursive: true, force: true });
  const domRes = runCli(["install", "--host", "workbuddy"], env);
  assert.equal(domRes.status, 0, domRes.stdout);
  assert.doesNotMatch(domRes.stdout, /CODEBUDDY_FORCE_LITE_WB_BUNDLE/);
  assert.match(domRes.stdout, /Verified installed Kabo 2\.0\.0-alpha\.1 bundle/);
});

test("V2 marketplace checkout or unrelated newest cache CANNOT certify an uninspectable or missing active install", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const binDir = path.join(work, "bin");
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });

  // Case 1 (Claude Code): Active installPath reported by CLI is missing, even though a valid V2 marketplace checkout
  // AND a valid V2 cache exist elsewhere -> MUST FAIL explicitly!
  const claudeMarketplaceV2 = path.join(home, ".claude", "plugins", "marketplaces", "kabo-mcp-plugin");
  const claudeCacheV2 = path.join(home, ".claude", "plugins", "cache", "kabo-mcp-plugin", "kabo", "2.0.0-alpha.1");
  const missingInstallPath = path.join(home, ".claude", "plugins", "cache", "kabo-mcp-plugin", "kabo", "missing-active-install");
  writeBundle(claudeMarketplaceV2, "2.0.0-alpha.1", "https://kabo.sh/mcp");
  writeBundle(claudeCacheV2, "2.0.0-alpha.1", "https://kabo.sh/mcp");
  fs.mkdirSync(path.join(home, ".claude", "plugins"), { recursive: true });
  fs.writeFileSync(
    path.join(home, ".claude", "plugins", "known_marketplaces.json"),
    JSON.stringify({ "kabo-mcp-plugin": { installLocation: claudeMarketplaceV2 } }),
  );
  makeFakeBin(
    binDir,
    "claude",
    `
const args = process.argv.slice(2);
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin" }]));
} else if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify([{ id: "kabo@kabo-mcp-plugin", version: "2.0.0-alpha.1", scope: "user", enabled: true, installPath: ${JSON.stringify(missingInstallPath)} }]));
}
process.exit(0);
`,
  );
  const env = { PATH: `${binDir}${path.delimiter}${process.env.PATH}`, HOME: home, USERPROFILE: home };
  const claudeFail = runCli(["install", "--host", "claude-code"], env);
  assert.equal(claudeFail.status, 1, claudeFail.stdout);
  assert.match(claudeFail.stdout, /could not be inspected/);
  assert.doesNotMatch(claudeFail.stdout, /Verified installed Kabo/);

  // Case 2 (Codex): V2 marketplace checkout exists at .tmp/marketplaces/kabo-plugin-openai AND an unrelated newer
  // cache (2.0.0-alpha.2) exists, while active installed version (2.0.0-alpha.1) has NO cache dir -> MUST FAIL!
  const codexHome = path.join(home, ".codex");
  const codexMarketplaceV2 = path.join(codexHome, ".tmp", "marketplaces", "kabo-plugin-openai");
  const unrelatedNewerCache = path.join(codexHome, "plugins", "cache", "kabo-plugin-openai", "kabo", "2.0.0-alpha.2");
  writeBundle(codexMarketplaceV2, "2.0.0-alpha.1", "https://kabo.sh/mcp");
  writeBundle(unrelatedNewerCache, "2.0.0-alpha.2", "https://kabo.sh/mcp");
  makeFakeBin(
    binDir,
    "codex",
    `
const args = process.argv.slice(2);
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify({
    marketplaces: [{
      name: "kabo-plugin-openai",
      root: ${JSON.stringify(codexMarketplaceV2)},
      marketplaceSource: { sourceType: "git", source: "https://github.com/kabo-sh/kabo-mcp-plugin.git" }
    }]
  }));
} else if (args[0] === "plugin" && args[1] === "list" && args.includes("--json")) {
  console.log(JSON.stringify({
    installed: [{
      pluginId: "kabo@kabo-plugin-openai",
      name: "kabo",
      marketplaceName: "kabo-plugin-openai",
      version: "2.0.0-alpha.1",
      installed: true,
      enabled: true,
      source: { source: "local", path: ${JSON.stringify(codexMarketplaceV2)} }
    }]
  }));
}
process.exit(0);
`,
  );
  const codexFail = runCli(["install", "--host", "codex"], { ...env, CODEX_HOME: codexHome });
  assert.equal(codexFail.status, 1, codexFail.stdout);
  assert.match(codexFail.stdout, /could not be inspected/);
  assert.doesNotMatch(codexFail.stdout, /Verified installed Kabo/);
});

test("Disabled installed plugin preserves enabled: false and clearly reports that enabling is required", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const binDir = path.join(work, "bin");
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });

  const installedV2 = path.join(home, ".claude", "plugins", "cache", "kabo-mcp-plugin", "kabo", "2.0.0-alpha.1");
  writeBundle(installedV2, "2.0.0-alpha.1", "https://kabo.sh/mcp");
  const logFile = path.join(work, "claude-disabled.log");

  makeFakeBin(
    binDir,
    "claude",
    `
const fs = require("fs");
const args = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(logFile)}, args.join(" ") + "\\n");
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin" }]));
} else if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify([{ id: "kabo@kabo-mcp-plugin", version: "2.0.0-alpha.1", scope: "user", enabled: false, installPath: ${JSON.stringify(installedV2)} }]));
}
process.exit(0);
`,
  );

  const env = { PATH: `${binDir}${path.delimiter}${process.env.PATH}`, HOME: home, USERPROFILE: home };
  const res = runCli(["install", "--host", "claude-code"], env);
  assert.equal(res.status, 0, res.stdout);
  assert.match(res.stdout, /currently disabled in Claude Code/);
  assert.match(res.stdout, /Claude Code: Kabo plugin installed \(currently disabled\)\. Not done yet: the Kabo plugin is disabled in Claude Code and must be enabled/);
  assert.match(res.stdout, /Enable the Kabo plugin in Claude Code first/);
  const calls = fs.readFileSync(logFile, "utf8").trim().split("\n");
  assert.ok(!calls.some((c) => c.includes("plugin enable")), `must not force-enable disabled plugin:\n${calls.join("\n")}`);
});

test("P1-3: missing project-scope install must NOT pass via user-scope bundle or mismatched projectPath", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const binDir = path.join(work, "bin");
  fs.mkdirSync(path.join(home, ".claude", "plugins"), { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });

  const userBundle = path.join(home, ".claude", "plugins", "cache", "kabo-mcp-plugin", "kabo", "2.0.0-alpha.1");
  writeBundle(userBundle, "2.0.0-alpha.1", "https://kabo.sh/mcp");
  const otherProjBundle = path.join(work, "other-proj-bundle");
  writeBundle(otherProjBundle, "2.0.0-alpha.1", "https://kabo.sh/mcp");
  const activeProjBundle = path.join(work, "active-proj-bundle");
  writeBundle(activeProjBundle, "2.0.0-alpha.1", "https://kabo.sh/mcp");

  const projectA = path.join(work, "project-a");
  const projectB = path.join(work, "project-b");
  fs.mkdirSync(projectA, { recursive: true });
  fs.mkdirSync(projectB, { recursive: true });

  const env = { PATH: `${binDir}${path.delimiter}${process.env.PATH}`, HOME: home, USERPROFILE: home };

  // Case 1: CLI selects project scope (without installPath), only a user-scope bundle exists in registry & cache -> MUST FAIL!
  fs.writeFileSync(
    path.join(home, ".claude", "plugins", "installed_plugins.json"),
    JSON.stringify({
      version: 2,
      plugins: {
        "kabo@kabo-mcp-plugin": [
          { scope: "user", version: "2.0.0-alpha.1", installPath: userBundle },
        ],
      },
    }),
  );
  makeFakeBin(
    binDir,
    "claude",
    `
const args = process.argv.slice(2);
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin" }]));
} else if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify([{ id: "kabo@kabo-mcp-plugin", version: "2.0.0-alpha.1", scope: "project", enabled: true }]));
}
process.exit(0);
`,
  );
  const projectMissing = runCli(["install", "--host", "claude-code"], env);
  assert.equal(projectMissing.status, 1, projectMissing.stdout);
  assert.doesNotMatch(projectMissing.stdout, /Verified installed Kabo/);

  // Case 2: CLI selects project scope with projectPath=projectA, registry only has projectB -> MUST FAIL!
  fs.writeFileSync(
    path.join(home, ".claude", "plugins", "installed_plugins.json"),
    JSON.stringify({
      version: 2,
      plugins: {
        "kabo@kabo-mcp-plugin": [
          { scope: "user", version: "2.0.0-alpha.1", installPath: userBundle },
          { scope: "project", projectPath: projectB, version: "2.0.0-alpha.1", installPath: otherProjBundle },
        ],
      },
    }),
  );
  makeFakeBin(
    binDir,
    "claude",
    `
const args = process.argv.slice(2);
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin" }]));
} else if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify([{ id: "kabo@kabo-mcp-plugin", version: "2.0.0-alpha.1", scope: "project", projectPath: ${JSON.stringify(projectA)}, enabled: true }]));
}
process.exit(0);
`,
  );
  const wrongProject = runCli(["install", "--host", "claude-code"], env);
  assert.equal(wrongProject.status, 1, wrongProject.stdout);
  assert.doesNotMatch(wrongProject.stdout, /Verified installed Kabo/);

  // Case 3: Registry includes matching scope=project AND projectPath=projectA -> PASSES and verifies exact activeProjBundle!
  fs.writeFileSync(
    path.join(home, ".claude", "plugins", "installed_plugins.json"),
    JSON.stringify({
      version: 2,
      plugins: {
        "kabo@kabo-mcp-plugin": [
          { scope: "user", version: "2.0.0-alpha.1", installPath: userBundle },
          { scope: "project", projectPath: projectB, version: "2.0.0-alpha.1", installPath: otherProjBundle },
          { scope: "project", projectPath: projectA, version: "2.0.0-alpha.1", installPath: activeProjBundle },
        ],
      },
    }),
  );
  const matchedProject = runCli(["install", "--host", "claude-code"], env);
  assert.equal(matchedProject.status, 0, matchedProject.stdout);
  assert.match(matchedProject.stdout, /Verified installed Kabo 2\.0\.0-alpha\.1 bundle/);
  assert.ok(matchedProject.stdout.includes(activeProjBundle), matchedProject.stdout);
});

test("P1-3: version-named cache dir containing a mismatched 2.x manifest version MUST fail verification", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const binDir = path.join(work, "bin");
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });

  // Case 1 (Claude Code): host reports 2.0.0-alpha.1 (no installPath, no registry), cache dir named 2.0.0-alpha.1
  // actually holds manifest version 2.0.0-alpha.2 -> MUST FAIL!
  const claudeCacheDir = path.join(home, ".claude", "plugins", "cache", "kabo-mcp-plugin", "kabo", "2.0.0-alpha.1");
  writeBundle(claudeCacheDir, "2.0.0-alpha.2", "https://kabo.sh/mcp");
  makeFakeBin(
    binDir,
    "claude",
    `
const args = process.argv.slice(2);
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin" }]));
} else if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify([{ id: "kabo@kabo-mcp-plugin", version: "2.0.0-alpha.1", scope: "user", enabled: true }]));
}
process.exit(0);
`,
  );
  const env = { PATH: `${binDir}${path.delimiter}${process.env.PATH}`, HOME: home, USERPROFILE: home };
  const claudeMismatch = runCli(["install", "--host", "claude-code"], env);
  assert.equal(claudeMismatch.status, 1, claudeMismatch.stdout);
  assert.match(claudeMismatch.stdout, /reported Kabo version 2\.0\.0-alpha\.1.*contains version 2\.0\.0-alpha\.2 instead/);
  assert.doesNotMatch(claudeMismatch.stdout, /Verified installed Kabo/);

  // Case 2 (Codex): host reports 2.0.0-alpha.1 (no Installed plugin root), cache dir named 2.0.0-alpha.1
  // holds manifest version 2.0.0-alpha.9 -> MUST FAIL!
  const codexHome = path.join(home, ".codex");
  const codexMarketplace = path.join(codexHome, ".tmp", "marketplaces", "kabo-plugin-openai");
  const codexCacheDir = path.join(codexHome, "plugins", "cache", "kabo-plugin-openai", "kabo", "2.0.0-alpha.1");
  writeBundle(codexMarketplace, "2.0.0-alpha.1", "https://kabo.sh/mcp");
  writeBundle(codexCacheDir, "2.0.0-alpha.9", "https://kabo.sh/mcp");
  makeFakeBin(
    binDir,
    "codex",
    `
const args = process.argv.slice(2);
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify({
    marketplaces: [{
      name: "kabo-plugin-openai",
      root: ${JSON.stringify(codexMarketplace)},
      marketplaceSource: { sourceType: "git", source: "https://github.com/kabo-sh/kabo-mcp-plugin.git" }
    }]
  }));
} else if (args[0] === "plugin" && args[1] === "list" && args.includes("--json")) {
  console.log(JSON.stringify({
    installed: [{
      pluginId: "kabo@kabo-plugin-openai",
      name: "kabo",
      marketplaceName: "kabo-plugin-openai",
      version: "2.0.0-alpha.1",
      installed: true,
      enabled: true
    }]
  }));
}
process.exit(0);
`,
  );
  const codexMismatch = runCli(["install", "--host", "codex"], { ...env, CODEX_HOME: codexHome });
  assert.equal(codexMismatch.status, 1, codexMismatch.stdout);
  assert.match(codexMismatch.stdout, /reported Kabo version 2\.0\.0-alpha\.1.*contains version 2\.0\.0-alpha\.9 instead/);
  assert.doesNotMatch(codexMismatch.stdout, /Verified installed Kabo/);
});

test("P2-2: omitted enabled field in CLI JSON/text honors disabled status in settings.json and matching registry entry", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const binDir = path.join(work, "bin");
  fs.mkdirSync(path.join(home, ".claude", "plugins"), { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });

  const installedV2 = path.join(home, ".claude", "plugins", "cache", "kabo-mcp-plugin", "kabo", "2.0.0-alpha.1");
  writeBundle(installedV2, "2.0.0-alpha.1", "https://kabo.sh/mcp");
  const logFile = path.join(work, "claude-omitted-enabled.log");

  // Case 1: CLI JSON omits `enabled`, while settings.json has `enabledPlugins["kabo@kabo-mcp-plugin"]: false`.
  fs.writeFileSync(
    path.join(home, ".claude", "settings.json"),
    JSON.stringify({ enabledPlugins: { "kabo@kabo-mcp-plugin": false } }),
  );
  makeFakeBin(
    binDir,
    "claude",
    `
const fs = require("fs");
const args = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(logFile)}, args.join(" ") + "\\n");
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin" }]));
} else if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify([{ id: "kabo@kabo-mcp-plugin", version: "2.0.0-alpha.1", scope: "user", installPath: ${JSON.stringify(installedV2)} }]));
}
process.exit(0);
`,
  );
  const env = { PATH: `${binDir}${path.delimiter}${process.env.PATH}`, HOME: home, USERPROFILE: home };
  const fromSettings = runCli(["install", "--host", "claude-code"], env);
  assert.equal(fromSettings.status, 0, fromSettings.stdout);
  assert.match(fromSettings.stdout, /currently disabled in Claude Code/);
  assert.match(fromSettings.stdout, /Claude Code: Kabo plugin installed \(currently disabled\)\. Not done yet: the Kabo plugin is disabled in Claude Code and must be enabled/);
  assert.match(fromSettings.stdout, /Enable the Kabo plugin in Claude Code first/);
  const calls = fs.readFileSync(logFile, "utf8").trim().split("\n");
  assert.ok(!calls.some((c) => c.includes("plugin enable")), `must not force-enable disabled plugin:\n${calls.join("\n")}`);

  // Case 2: CLI JSON omits `enabled`, settings.json has no enabledPlugins entry, matching registry entry has `enabled: false`.
  fs.rmSync(path.join(home, ".claude", "settings.json"), { force: true });
  fs.writeFileSync(
    path.join(home, ".claude", "plugins", "installed_plugins.json"),
    JSON.stringify({
      version: 2,
      plugins: {
        "kabo@kabo-mcp-plugin": [
          { scope: "user", version: "2.0.0-alpha.1", enabled: false, installPath: installedV2 },
        ],
      },
    }),
  );
  const fromRegistry = runCli(["install", "--host", "claude-code"], env);
  assert.equal(fromRegistry.status, 0, fromRegistry.stdout);
  assert.match(fromRegistry.stdout, /currently disabled in Claude Code/);
  assert.match(fromRegistry.stdout, /Enable the Kabo plugin in Claude Code first/);

  // Case 3: CLI text omits `Status:` while settings.json has `enabledPlugins["kabo@kabo-mcp-plugin"]: false`.
  fs.rmSync(path.join(home, ".claude", "plugins", "installed_plugins.json"), { force: true });
  fs.writeFileSync(
    path.join(home, ".claude", "settings.json"),
    JSON.stringify({ enabledPlugins: { "kabo@kabo-mcp-plugin": false } }),
  );
  makeFakeBin(
    binDir,
    "claude",
    `
const args = process.argv.slice(2);
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin" }]));
} else if (args.join(" ") === "plugin list --json") {
  process.exit(1);
} else if (args.join(" ") === "plugin list") {
  console.log("Installed plugins:\\n\\n  > kabo@kabo-mcp-plugin\\n    Version: 2.0.0-alpha.1\\n    Scope: user\\n    Path: " + ${JSON.stringify(installedV2)});
}
process.exit(0);
`,
  );
  const fromText = runCli(["install", "--host", "claude-code"], env);
  assert.equal(fromText.status, 0, fromText.stdout);
  assert.match(fromText.stdout, /currently disabled in Claude Code/);
  assert.match(fromText.stdout, /Enable the Kabo plugin in Claude Code first/);
});

test("P1-5: installer refuses a dirty or unpushed reused ~/kabo-mcp-plugin clone instead of trusting its working-tree bytes", (t) => {
  const work = tmpDir(t);
  const upstream = path.join(work, "upstream");
  const git = (cwd, ...args) =>
    execFileSync("git", args, { cwd, stdio: "pipe", env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1" } });

  const UPSTREAM_SKILL_MD =
    '---\nname: kabo-make-video\ndescription: "Make a video"\ncompatibility: "Requires the Kabo MCP server at https://kabo.sh/mcp."\n---\n# Upstream V2\n';
  const DIRTY_SKILL_MD =
    '---\nname: kabo-make-video\ndescription: "Make a video"\ncompatibility: "Requires the Kabo MCP server at https://kabo.sh/mcp."\n---\n# Dirty user edit\n';

  fs.mkdirSync(path.join(upstream, "skills", "kabo-make-video"), { recursive: true });
  fs.writeFileSync(path.join(upstream, "plugin.json"), JSON.stringify({ name: "kabo", version: "2.0.0-alpha.1" }));
  fs.writeFileSync(path.join(upstream, ".mcp.json"), JSON.stringify({ mcpServers: { kabo: { type: "http", url: "https://kabo.sh/mcp" } } }));
  fs.writeFileSync(path.join(upstream, "skills", "kabo-make-video", "SKILL.md"), UPSTREAM_SKILL_MD);
  git(upstream, "init", "-q", "-b", "stable");
  git(upstream, "add", "-A");
  git(upstream, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "v2");

  // Case 1: Reused clone has a dirty modification to skills/kabo-make-video/SKILL.md matching user's legacy folder.
  {
    const home = path.join(work, "home-dirty");
    fs.mkdirSync(home, { recursive: true });
    const cloneDir = path.join(home, "kabo-mcp-plugin");
    git(home, "clone", "-q", upstream, cloneDir);
    fs.writeFileSync(path.join(cloneDir, "skills", "kabo-make-video", "SKILL.md"), DIRTY_SKILL_MD);

    const legacyDest = path.join(home, ".agents", "skills", "kabo-make-video");
    fs.mkdirSync(legacyDest, { recursive: true });
    fs.writeFileSync(path.join(legacyDest, "SKILL.md"), DIRTY_SKILL_MD);

    const env = { PATH: process.env.PATH, HOME: home, USERPROFILE: home, KABO_DETECT_FOLDERS_ONLY: "1" };
    const res = runCli(["install", "--host", "doubao"], env);
    assert.equal(res.status, 1, res.stdout);
    assert.match(res.stdout, /could not be verified as a clean upstream release/);
    assert.equal(fs.readFileSync(path.join(legacyDest, "SKILL.md"), "utf8"), DIRTY_SKILL_MD);
    assert.equal(fs.existsSync(path.join(legacyDest, ".kabo-managed.json")), false);
  }

  // Case 2: Reused clone has an unpushed local commit on stable (clean working tree, HEAD !== origin/stable).
  {
    const home = path.join(work, "home-unpushed");
    fs.mkdirSync(home, { recursive: true });
    const cloneDir = path.join(home, "kabo-mcp-plugin");
    git(home, "clone", "-q", upstream, cloneDir);
    fs.writeFileSync(path.join(cloneDir, "skills", "kabo-make-video", "SKILL.md"), DIRTY_SKILL_MD);
    git(cloneDir, "add", "-A");
    git(cloneDir, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "unpushed");

    const legacyDest = path.join(home, ".agents", "skills", "kabo-make-video");
    fs.mkdirSync(legacyDest, { recursive: true });
    fs.writeFileSync(path.join(legacyDest, "SKILL.md"), DIRTY_SKILL_MD);

    const env = { PATH: process.env.PATH, HOME: home, USERPROFILE: home, KABO_DETECT_FOLDERS_ONLY: "1" };
    const res = runCli(["install", "--host", "doubao"], env);
    assert.equal(res.status, 1, res.stdout);
    assert.match(res.stdout, /could not be verified as a clean upstream release/);
    assert.equal(fs.readFileSync(path.join(legacyDest, "SKILL.md"), "utf8"), DIRTY_SKILL_MD);
    assert.equal(fs.existsSync(path.join(legacyDest, ".kabo-managed.json")), false);
  }
});

test("P1-3a: sole project/local registry row for project B MUST NOT match when CLI omits projectPath in cwd project A", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const binDir = path.join(work, "bin");
  fs.mkdirSync(path.join(home, ".claude", "plugins"), { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });

  const projectA = path.join(work, "project-a");
  const projectB = path.join(work, "project-b");
  fs.mkdirSync(projectA, { recursive: true });
  fs.mkdirSync(projectB, { recursive: true });

  const otherProjBundle = path.join(work, "other-proj-bundle");
  writeBundle(otherProjBundle, "2.0.0-alpha.1", "https://kabo.sh/mcp");
  const activeProjBundle = path.join(work, "active-proj-bundle");
  writeBundle(activeProjBundle, "2.0.0-alpha.1", "https://kabo.sh/mcp");

  const env = { PATH: `${binDir}${path.delimiter}${process.env.PATH}`, HOME: home, USERPROFILE: home };

  for (const scope of ["project", "local"]) {
    // Sole registry row belongs to project B, while CLI omits projectPath and runs in cwd project A -> MUST FAIL!
    fs.writeFileSync(
      path.join(home, ".claude", "plugins", "installed_plugins.json"),
      JSON.stringify({
        version: 2,
        plugins: {
          "kabo@kabo-mcp-plugin": [
            { scope, projectPath: projectB, version: "2.0.0-alpha.1", installPath: otherProjBundle },
          ],
        },
      }),
    );
    makeFakeBin(
      binDir,
      "claude",
      `
const args = process.argv.slice(2);
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin" }]));
} else if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify([{ id: "kabo@kabo-mcp-plugin", version: "2.0.0-alpha.1", scope: ${JSON.stringify(scope)}, enabled: true }]));
}
process.exit(0);
`,
    );
    const wrongCwd = runCli(["install", "--host", "claude-code"], env, { cwd: projectA });
    assert.equal(wrongCwd.status, 1, `scope=${scope} must reject sole project B row in cwd project A:\n${wrongCwd.stdout}`);
    assert.doesNotMatch(wrongCwd.stdout, /Verified installed Kabo/);

    // When the sole registry row's projectPath matches normalized cwd (project A) -> MUST PASS!
    fs.writeFileSync(
      path.join(home, ".claude", "plugins", "installed_plugins.json"),
      JSON.stringify({
        version: 2,
        plugins: {
          "kabo@kabo-mcp-plugin": [
            { scope, projectPath: projectA, version: "2.0.0-alpha.1", installPath: activeProjBundle },
          ],
        },
      }),
    );
    const matchingCwd = runCli(["install", "--host", "claude-code"], env, { cwd: projectA });
    assert.equal(matchingCwd.status, 0, `scope=${scope} must accept matching cwd project A:\n${matchingCwd.stdout}`);
    assert.match(matchingCwd.stdout, /Verified installed Kabo 2\.0\.0-alpha\.1 bundle/);
    assert.ok(matchingCwd.stdout.includes(activeProjBundle), matchingCwd.stdout);
  }
});

test("P1-3b: mismatched bundle manifest version is rejected for CLI-supplied, registry-supplied, and Codex installedRoot paths", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const binDir = path.join(work, "bin");
  fs.mkdirSync(path.join(home, ".claude", "plugins"), { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });

  const env = { PATH: `${binDir}${path.delimiter}${process.env.PATH}`, HOME: home, USERPROFILE: home };

  // Case 1: Claude Code CLI supplies installPath pointing to a version-named dir whose manifest version disagrees.
  const cliDir = path.join(home, ".claude", "plugins", "cache", "kabo-mcp-plugin", "kabo", "2.0.0-alpha.1");
  writeBundle(cliDir, "2.0.0-alpha.2", "https://kabo.sh/mcp");
  makeFakeBin(
    binDir,
    "claude",
    `
const args = process.argv.slice(2);
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin" }]));
} else if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify([{ id: "kabo@kabo-mcp-plugin", version: "2.0.0-alpha.1", scope: "user", enabled: true, installPath: ${JSON.stringify(cliDir)} }]));
}
process.exit(0);
`,
  );
  const cliMismatch = runCli(["install", "--host", "claude-code"], env);
  assert.equal(cliMismatch.status, 1, cliMismatch.stdout);
  assert.match(cliMismatch.stdout, /reported Kabo version 2\.0\.0-alpha\.1.*contains version 2\.0\.0-alpha\.2 instead/);
  assert.doesNotMatch(cliMismatch.stdout, /Verified installed Kabo/);

  // Case 2: Claude Code CLI omits installPath; registry supplies installPath whose manifest version disagrees.
  const regDir = path.join(work, "registry-bundle", "2.0.0-alpha.1");
  writeBundle(regDir, "2.0.0-alpha.3", "https://kabo.sh/mcp");
  fs.writeFileSync(
    path.join(home, ".claude", "plugins", "installed_plugins.json"),
    JSON.stringify({
      version: 2,
      plugins: {
        "kabo@kabo-mcp-plugin": [
          { scope: "user", version: "2.0.0-alpha.1", installPath: regDir },
        ],
      },
    }),
  );
  makeFakeBin(
    binDir,
    "claude",
    `
const args = process.argv.slice(2);
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin" }]));
} else if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify([{ id: "kabo@kabo-mcp-plugin", version: "2.0.0-alpha.1", scope: "user", enabled: true }]));
}
process.exit(0);
`,
  );
  const regMismatch = runCli(["install", "--host", "claude-code"], env);
  assert.equal(regMismatch.status, 1, regMismatch.stdout);
  assert.match(regMismatch.stdout, /reported Kabo version 2\.0\.0-alpha\.1.*contains version 2\.0\.0-alpha\.3 instead/);
  assert.doesNotMatch(regMismatch.stdout, /Verified installed Kabo/);

  // Case 3: Codex CLI prints Installed plugin root pointing to a bundle whose manifest version disagrees with plugin list.
  const codexHome = path.join(home, ".codex");
  const codexMarketplace = path.join(codexHome, ".tmp", "marketplaces", "kabo-plugin-openai");
  const codexInstalledRoot = path.join(codexHome, "plugins", "cache", "kabo-plugin-openai", "kabo", "2.0.0-alpha.1");
  writeBundle(codexMarketplace, "2.0.0-alpha.1", "https://kabo.sh/mcp");
  writeBundle(codexInstalledRoot, "2.0.0-alpha.7", "https://kabo.sh/mcp");
  makeFakeBin(
    binDir,
    "codex",
    `
const args = process.argv.slice(2);
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify({
    marketplaces: [{
      name: "kabo-plugin-openai",
      root: ${JSON.stringify(codexMarketplace)},
      marketplaceSource: { sourceType: "git", source: "https://github.com/kabo-sh/kabo-mcp-plugin.git" }
    }]
  }));
} else if (args.join(" ") === "plugin add kabo@kabo-plugin-openai") {
  console.log("Installed plugin root: " + ${JSON.stringify(codexInstalledRoot)});
} else if (args[0] === "plugin" && args[1] === "list" && args.includes("--json")) {
  console.log(JSON.stringify({
    installed: [{
      pluginId: "kabo@kabo-plugin-openai",
      name: "kabo",
      marketplaceName: "kabo-plugin-openai",
      version: "2.0.0-alpha.1",
      installed: true,
      enabled: true
    }]
  }));
}
process.exit(0);
`,
  );
  const codexRootMismatch = runCli(["install", "--host", "codex"], { ...env, CODEX_HOME: codexHome });
  assert.equal(codexRootMismatch.status, 1, codexRootMismatch.stdout);
  assert.match(codexRootMismatch.stdout, /reported Kabo version 2\.0\.0-alpha\.1.*contains version 2\.0\.0-alpha\.7 instead/);
  assert.doesNotMatch(codexRootMismatch.stdout, /Verified installed Kabo/);
});

test("P2-2: when CLI omits both projectPath and enabled, consults matched registry entry projectPath .claude/settings(.local).json", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const binDir = path.join(work, "bin");
  fs.mkdirSync(path.join(home, ".claude", "plugins"), { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });

  const projectA = path.join(work, "project-a");
  fs.mkdirSync(path.join(projectA, ".claude"), { recursive: true });
  const activeProjBundle = path.join(work, "active-proj-bundle");
  writeBundle(activeProjBundle, "2.0.0-alpha.1", "https://kabo.sh/mcp");
  const logFile = path.join(work, "claude-proj-settings.log");

  // User-level settings enable the plugin, so only consulting project-level settings can detect disabled=false.
  fs.writeFileSync(
    path.join(home, ".claude", "settings.json"),
    JSON.stringify({ enabledPlugins: { "kabo@kabo-mcp-plugin": true } }),
  );
  fs.writeFileSync(
    path.join(home, ".claude", "plugins", "installed_plugins.json"),
    JSON.stringify({
      version: 2,
      plugins: {
        "kabo@kabo-mcp-plugin": [
          { scope: "project", projectPath: projectA, version: "2.0.0-alpha.1", installPath: activeProjBundle },
        ],
      },
    }),
  );
  makeFakeBin(
    binDir,
    "claude",
    `
const fs = require("fs");
const args = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(logFile)}, args.join(" ") + "\\n");
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin" }]));
} else if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify([{ id: "kabo@kabo-mcp-plugin", version: "2.0.0-alpha.1", scope: "project" }]));
}
process.exit(0);
`,
  );

  const env = { PATH: `${binDir}${path.delimiter}${process.env.PATH}`, HOME: home, USERPROFILE: home };

  // Case 1: Project-level .claude/settings.json disables the plugin -> must report disabled.
  fs.writeFileSync(
    path.join(projectA, ".claude", "settings.json"),
    JSON.stringify({ enabledPlugins: { "kabo@kabo-mcp-plugin": false } }),
  );
  const fromProjectSettings = runCli(["install", "--host", "claude-code"], env, { cwd: projectA });
  assert.equal(fromProjectSettings.status, 0, fromProjectSettings.stdout);
  assert.match(fromProjectSettings.stdout, /currently disabled in Claude Code/);
  assert.match(fromProjectSettings.stdout, /Enable the Kabo plugin in Claude Code first/);
  const calls = fs.readFileSync(logFile, "utf8").trim().split("\n");
  assert.ok(!calls.some((c) => c.includes("plugin enable")), `must not force-enable disabled plugin:\n${calls.join("\n")}`);

  // Case 2: Project-level .claude/settings.local.json disables the plugin even when .claude/settings.json enables it.
  fs.writeFileSync(
    path.join(projectA, ".claude", "settings.json"),
    JSON.stringify({ enabledPlugins: { "kabo@kabo-mcp-plugin": true } }),
  );
  fs.writeFileSync(
    path.join(projectA, ".claude", "settings.local.json"),
    JSON.stringify({ enabledPlugins: { "kabo@kabo-mcp-plugin": false } }),
  );
  const fromProjectLocal = runCli(["install", "--host", "claude-code"], env, { cwd: projectA });
  assert.equal(fromProjectLocal.status, 0, fromProjectLocal.stdout);
  assert.match(fromProjectLocal.stdout, /currently disabled in Claude Code/);
  assert.match(fromProjectLocal.stdout, /Enable the Kabo plugin in Claude Code first/);

  // Case 3: Project-level .claude/settings.local.json enables the plugin over .claude/settings.json disabled=false.
  fs.writeFileSync(
    path.join(projectA, ".claude", "settings.json"),
    JSON.stringify({ enabledPlugins: { "kabo@kabo-mcp-plugin": false } }),
  );
  fs.writeFileSync(
    path.join(projectA, ".claude", "settings.local.json"),
    JSON.stringify({ enabledPlugins: { "kabo@kabo-mcp-plugin": true } }),
  );
  const localOverridesSettings = runCli(["install", "--host", "claude-code"], env, { cwd: projectA });
  assert.equal(localOverridesSettings.status, 0, localOverridesSettings.stdout);
  assert.doesNotMatch(localOverridesSettings.stdout, /currently disabled in Claude Code/);
});

test("P1-3a: sole project-B registry row is rejected in cwd project A when CLI omits scope/projectPath or falls back to registry alone", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const binDir = path.join(work, "bin");
  fs.mkdirSync(path.join(home, ".claude", "plugins"), { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });

  const projectA = path.join(work, "project-a");
  const projectB = path.join(work, "project-b");
  fs.mkdirSync(projectA, { recursive: true });
  fs.mkdirSync(projectB, { recursive: true });

  const otherProjBundle = path.join(work, "other-proj-bundle");
  writeBundle(otherProjBundle, "2.0.0-alpha.1", "https://kabo.sh/mcp");
  const userBundle = path.join(work, "user-bundle");
  writeBundle(userBundle, "2.0.0-alpha.1", "https://kabo.sh/mcp");

  const env = { PATH: `${binDir}${path.delimiter}${process.env.PATH}`, HOME: home, USERPROFILE: home };

  for (const scope of ["project", "local"]) {
    fs.writeFileSync(
      path.join(home, ".claude", "plugins", "installed_plugins.json"),
      JSON.stringify({
        version: 2,
        plugins: {
          "kabo@kabo-mcp-plugin": [
            { scope, projectPath: projectB, version: "2.0.0-alpha.1", installPath: otherProjBundle },
          ],
        },
      }),
    );

    // Case 1: CLI omits both scope and projectPath (and installPath) while running in project A -> MUST FAIL!
    makeFakeBin(
      binDir,
      "claude",
      `
const args = process.argv.slice(2);
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin" }]));
} else if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify([{ id: "kabo@kabo-mcp-plugin", version: "2.0.0-alpha.1", enabled: true }]));
}
process.exit(0);
`,
    );
    const cliOmittedBoth = runCli(["install", "--host", "claude-code"], env, { cwd: projectA });
    assert.equal(cliOmittedBoth.status, 1, `scope=${scope} must reject project-B row when CLI omits scope & projectPath:\n${cliOmittedBoth.stdout}`);
    assert.doesNotMatch(cliOmittedBoth.stdout, /Verified installed Kabo/);

    // Case 2: Registry-only fallback (both `plugin list --json` and `plugin list` fail) while running in project A -> MUST FAIL!
    makeFakeBin(
      binDir,
      "claude",
      `
const args = process.argv.slice(2);
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin" }]));
} else if (args[0] === "plugin" && args[1] === "list") {
  process.exit(1);
}
process.exit(0);
`,
    );
    const registryOnly = runCli(["install", "--host", "claude-code"], env, { cwd: projectA });
    assert.equal(registryOnly.status, 1, `scope=${scope} must reject project-B row in registry-only fallback:\n${registryOnly.stdout}`);
    assert.doesNotMatch(registryOnly.stdout, /Verified installed Kabo/);
  }

  // User-scope registry row remains eligible everywhere (including in project A under registry-only fallback).
  fs.writeFileSync(
    path.join(home, ".claude", "plugins", "installed_plugins.json"),
    JSON.stringify({
      version: 2,
      plugins: {
        "kabo@kabo-mcp-plugin": [
          { scope: "project", projectPath: projectB, version: "2.0.0-alpha.1", installPath: otherProjBundle },
          { scope: "user", version: "2.0.0-alpha.1", installPath: userBundle },
        ],
      },
    }),
  );
  const userFallback = runCli(["install", "--host", "claude-code"], env, { cwd: projectA });
  assert.equal(userFallback.status, 0, userFallback.stdout);
  assert.match(userFallback.stdout, /Verified installed Kabo 2\.0\.0-alpha\.1 bundle/);
  assert.ok(userFallback.stdout.includes(userBundle), userFallback.stdout);
});

test("P1-3b: CLI installPath without version uses unique same-installPath registry version and rejects manifest mismatch", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const binDir = path.join(work, "bin");
  fs.mkdirSync(path.join(home, ".claude", "plugins"), { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });

  const projectA = path.join(work, "project-a");
  const projectB = path.join(work, "project-b");
  fs.mkdirSync(projectA, { recursive: true });
  fs.mkdirSync(projectB, { recursive: true });

  const cliDir = path.join(work, "cli-install-path");
  writeBundle(cliDir, "2.0.0-alpha.2", "https://kabo.sh/mcp");

  const env = { PATH: `${binDir}${path.delimiter}${process.env.PATH}`, HOME: home, USERPROFILE: home };

  // Case 1: User-scope registry row with same installPath reports 2.0.0-alpha.1 while manifest on disk is 2.0.0-alpha.2 -> MUST FAIL!
  fs.writeFileSync(
    path.join(home, ".claude", "plugins", "installed_plugins.json"),
    JSON.stringify({
      version: 2,
      plugins: {
        "kabo@kabo-mcp-plugin": [
          { scope: "user", version: "2.0.0-alpha.1", installPath: cliDir },
        ],
      },
    }),
  );
  makeFakeBin(
    binDir,
    "claude",
    `
const args = process.argv.slice(2);
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin" }]));
} else if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify([{ id: "kabo@kabo-mcp-plugin", scope: "user", enabled: true, installPath: ${JSON.stringify(cliDir)} }]));
}
process.exit(0);
`,
  );
  const userMismatch = runCli(["install", "--host", "claude-code"], env, { cwd: projectA });
  assert.equal(userMismatch.status, 1, userMismatch.stdout);
  assert.match(userMismatch.stdout, /reported Kabo version 2\.0\.0-alpha\.1.*contains version 2\.0\.0-alpha\.2 instead/);
  assert.doesNotMatch(userMismatch.stdout, /Verified installed Kabo/);

  // Case 2: With CLI omitting version/scope/projectPath, cwd rule excludes project-B row so project-A row is uniquely matched -> MUST FAIL!
  fs.writeFileSync(
    path.join(home, ".claude", "plugins", "installed_plugins.json"),
    JSON.stringify({
      version: 2,
      plugins: {
        "kabo@kabo-mcp-plugin": [
          { scope: "project", projectPath: projectB, version: "2.0.0-alpha.9", installPath: cliDir },
          { scope: "project", projectPath: projectA, version: "2.0.0-alpha.1", installPath: cliDir },
        ],
      },
    }),
  );
  makeFakeBin(
    binDir,
    "claude",
    `
const args = process.argv.slice(2);
if (args.join(" ") === "plugin marketplace list --json") {
  console.log(JSON.stringify([{ name: "kabo-mcp-plugin" }]));
} else if (args.join(" ") === "plugin list --json") {
  console.log(JSON.stringify([{ id: "kabo@kabo-mcp-plugin", enabled: true, installPath: ${JSON.stringify(cliDir + "/")} }]));
}
process.exit(0);
`,
  );
  const projMismatch = runCli(["install", "--host", "claude-code"], env, { cwd: projectA });
  assert.equal(projMismatch.status, 1, projMismatch.stdout);
  assert.match(projMismatch.stdout, /reported Kabo version 2\.0\.0-alpha\.1.*contains version 2\.0\.0-alpha\.2 instead/);
  assert.doesNotMatch(projMismatch.stdout, /Verified installed Kabo/);
});

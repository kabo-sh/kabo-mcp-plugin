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

function runCli(args, env) {
  const res = spawnSync(process.execPath, [KABO_BIN, ...args], {
    env: { ...process.env, ...env },
    encoding: "utf8",
  });
  return { status: res.status, stdout: res.stdout || "", stderr: res.stderr || "" };
}

function writeBundle(dir, version, url) {
  fs.mkdirSync(path.join(dir, ".claude-plugin"), { recursive: true });
  fs.writeFileSync(path.join(dir, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "kabo", version }));
  fs.writeFileSync(path.join(dir, ".mcp.json"), JSON.stringify({ mcpServers: { kabo: { type: "http", url } } }));
}

test("Claude Code refreshes an existing marketplace and enforces the V2 bundle check", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const binDir = path.join(work, "bin");
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });
  const logFile = path.join(work, "claude.log");

  // Fake claude CLI: reports kabo-mcp-plugin already registered, logs invocations, succeeds.
  makeFakeBin(
    binDir,
    "claude",
    `
const fs = require("fs");
const args = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(logFile)}, args.join(" ") + "\\n");
if (args.join(" ") === "plugin marketplace list") {
  console.log("kabo-mcp-plugin  kabo-sh/kabo-mcp-plugin");
}
process.exit(0);
`,
  );

  // Case 1: Installed bundle is 1.0.70 on /mcp-pub -> MUST fail the V2 guard!
  const installedV1 = path.join(home, ".claude", "plugins", "cache", "kabo-mcp-plugin", "kabo", "1.0.70");
  writeBundle(installedV1, "1.0.70", "https://kabo.sh/mcp-pub");
  fs.mkdirSync(path.join(home, ".claude", "plugins"), { recursive: true });
  fs.writeFileSync(
    path.join(home, ".claude", "plugins", "installed_plugins.json"),
    JSON.stringify({ plugins: { "kabo@kabo-mcp-plugin": [{ installPath: installedV1 }] } }),
  );

  const env = { PATH: `${binDir}${path.delimiter}${process.env.PATH}`, HOME: home, USERPROFILE: home };
  const bad = runCli(["install", "--host", "claude-code"], env);
  assert.equal(bad.status, 1, bad.stdout);
  assert.match(bad.stdout, /plugin marketplace update kabo-mcp-plugin/);
  assert.match(bad.stdout, /installed Kabo version 1\.0\.70/);
  const calls = fs.readFileSync(logFile, "utf8").trim().split("\n");
  assert.ok(calls.includes("plugin marketplace update kabo-mcp-plugin"), calls.join("\n"));
  assert.ok(!calls.some((c) => c.startsWith("plugin marketplace add ")), calls.join("\n"));

  // Case 2: Installed bundle is 2.0.0-alpha.1 on https://kabo.sh/mcp -> passes!
  const installedV2 = path.join(home, ".claude", "plugins", "cache", "kabo-mcp-plugin", "kabo", "2.0.0-alpha.1");
  writeBundle(installedV2, "2.0.0-alpha.1", "https://kabo.sh/mcp");
  fs.writeFileSync(
    path.join(home, ".claude", "plugins", "installed_plugins.json"),
    JSON.stringify({ plugins: { "kabo@kabo-mcp-plugin": [{ installPath: installedV2 }] } }),
  );
  const good = runCli(["install", "--host", "claude-code"], env);
  assert.equal(good.status, 0, good.stdout);
  assert.match(good.stdout, /Verified installed Kabo 2\.0\.0-alpha\.1 bundle/);
});

test("Codex upgrades an existing remote marketplace and refuses an outdated local marketplace source", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const binDir = path.join(work, "bin");
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });
  const logFile = path.join(work, "codex.log");

  // Case 1: Remote kabo-plugin-openai already registered -> runs upgrade instead of add.
  makeFakeBin(
    binDir,
    "codex",
    `
const fs = require("fs");
const args = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(logFile)}, args.join(" ") + "\\n");
if (args.join(" ") === "plugin marketplace list") {
  console.log("kabo-plugin-openai  github:kabo-sh/kabo-mcp-plugin");
}
process.exit(0);
`,
  );
  const env = { PATH: `${binDir}${path.delimiter}${process.env.PATH}`, HOME: home, USERPROFILE: home };
  const ok = runCli(["install", "--host", "codex"], env);
  assert.equal(ok.status, 0, ok.stdout);
  const calls = fs.readFileSync(logFile, "utf8").trim().split("\n");
  assert.ok(calls.includes("plugin marketplace upgrade kabo-plugin-openai"), calls.join("\n"));
  assert.ok(!calls.some((c) => c.startsWith("plugin marketplace add ")), calls.join("\n"));

  // Case 2: Local kabo-plugin-openai pointing to a legacy 2.0.0 /mcp-directory bundle -> refused!
  const localClone = path.join(work, "local-kabo");
  writeBundle(localClone, "2.0.0", "https://kabo.sh/mcp-directory");
  makeFakeBin(
    binDir,
    "codex",
    `
const args = process.argv.slice(2);
if (args.join(" ") === "plugin marketplace list") {
  console.log("kabo-plugin-openai  " + ${JSON.stringify(localClone)});
}
process.exit(0);
`,
  );
  const refused = runCli(["install", "--host", "codex"], env);
  assert.equal(refused.status, 1, refused.stdout);
  assert.match(refused.stdout, /already registered from a local source/);
  assert.match(refused.stdout, /failed the Kabo 2\.x check/);
  assert.match(refused.stdout, /mcp-directory/);
});

test("WorkBuddy detects a legacy /mcp-pub connection and never skips V2 verification", (t) => {
  const work = tmpDir(t);
  const home = path.join(work, "home");
  const cliDir = path.join(home, "Applications", "WorkBuddy.app", "Contents", "Resources", "app.asar.unpacked", "cli", "bin");
  fs.mkdirSync(cliDir, { recursive: true });
  fs.writeFileSync(path.join(cliDir, "codebuddy"), "process.exit(0);\n");

  const wbConfig = path.join(home, ".workbuddy");
  fs.mkdirSync(wbConfig, { recursive: true });
  fs.writeFileSync(
    path.join(wbConfig, "settings.json"),
    JSON.stringify({ mcpServers: { kabo: { url: "https://kabo.sh/mcp-pub" } } }),
  );
  // Seed a valid V2 installed bundle so the V2 bundle check passes and we inspect the legacy warning + steps.
  writeBundle(path.join(wbConfig, "plugins", "marketplaces", "kabo-mcp-plugin"), "2.0.0-alpha.1", "https://kabo.sh/mcp");

  const env = { PATH: process.env.PATH, HOME: home, USERPROFILE: home, KABO_DETECT_FOLDERS_ONLY: "1" };
  const res = runCli(["install", "--host", "workbuddy"], env);
  assert.equal(res.status, 0, res.stdout);
  assert.match(res.stdout, /Detected an older Kabo 1\.x connection \(\/mcp-pub\)/);
  assert.match(res.stdout, /confirm its address is https:\/\/kabo\.sh\/mcp/);
  assert.doesNotMatch(res.stdout, /If Kabo already shows as connected there, skip this step/);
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

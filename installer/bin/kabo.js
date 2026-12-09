#!/usr/bin/env node
"use strict";
// Kabo installer. Runs each host's own official commands where a host has them;
// never touches credentials. On cloud assistants it only places the Skills and prints what the
// assistant must still do in its own UI (the connection always needs the user's browser sign-in).
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { removeRetiredSkills } = require("./retired-skills.js");
const { installSkillFolder, resolveSkillsRoot, verifyCleanTrustedCheckout } = require("./copy-skills.js");
const { skillFrontmatter } = require("./muse-skill.js");
const { checkBundle } = require("./bundle-check.js");

const VERSION = require("../package.json").version;
const REPO = "kabo-sh/kabo-mcp-plugin";
const REPO_URL = `https://github.com/${REPO}`;
const MCP_URL = "https://kabo.sh/mcp";
const INSTALL_DOC = `${REPO_URL}/blob/stable/INSTALL.md`;
const HOME = os.homedir();
const CLONE_DIR = path.join(HOME, "kabo-mcp-plugin");
const HOSTS = ["claude-code", "codex", "workbuddy", "workbuddy-ai", "codebuddy", "doubao", "qwen-work", "deepseek", "grok-bot", "muse", "skills-only"];
const HOST_NAMES = {
  "claude-code": "Claude Code",
  codex: "Codex",
  workbuddy: "WorkBuddy",
  "workbuddy-ai": "WorkBuddy AI",
  codebuddy: "CodeBuddy Code",
  doubao: "Doubao Work",
  "qwen-work": "Qwen Work",
  deepseek: "DeepSeek Harness",
  "grok-bot": "Grok Bot",
  muse: "Muse",
  "skills-only": "Skills only",
};

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const option = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};
const command = argv.find((a, i) => !a.startsWith("-") && argv[i - 1] !== "--host") || "install";
const dryRun = flag("--dry-run");
const forcedHost = option("--host");

const out = (line = "") => process.stdout.write(`${line}\n`);
const exists = (p) => {
  try {
    return fs.existsSync(p);
  } catch {
    return false;
  }
};

function has(bin) {
  const probe = spawnSync(bin, ["--version"], { stdio: "ignore", shell: process.platform === "win32" });
  return !probe.error && probe.status === 0;
}

function run(bin, args, env) {
  const shown = bin === process.execPath ? "node" : bin;
  out(`$ ${env ? Object.entries(env).map(([k, v]) => `${k}=${v} `).join("") : ""}${shown} ${args.join(" ")}`);
  if (dryRun) return true;
  const result = spawnSync(bin, args, {
    stdio: "inherit",
    shell: process.platform === "win32" && bin !== process.execPath,
    env: env ? { ...process.env, ...env } : process.env,
  });
  if (result.error || result.status !== 0) {
    out(`  That command did not finish (exit ${result.status ?? result.error.code}).`);
    return false;
  }
  return true;
}

function runWithOutput(bin, args, env) {
  const shown = bin === process.execPath ? "node" : bin;
  out(`$ ${env ? Object.entries(env).map(([k, v]) => `${k}=${v} `).join("") : ""}${shown} ${args.join(" ")}`);
  if (dryRun) return { ok: true, stdout: "", stderr: "" };
  const result = spawnSync(bin, args, {
    encoding: "utf8",
    shell: process.platform === "win32" && bin !== process.execPath,
    env: env ? { ...process.env, ...env } : process.env,
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error || result.status !== 0) {
    out(`  That command did not finish (exit ${result.status ?? result.error.code}).`);
    return { ok: false, stdout: `${result.stdout || ""}`, stderr: `${result.stderr || ""}` };
  }
  return { ok: true, stdout: `${result.stdout || ""}`, stderr: `${result.stderr || ""}` };
}

function workBuddyBundleDistState(cli) {
  const distDir = path.resolve(path.dirname(cli), "..", "dist");
  const hasFull =
    exists(path.join(distDir, "codebuddy.js")) ||
    exists(path.join(distDir, "codebuddy.cjs")) ||
    exists(path.join(distDir, "codebuddy.mjs")) ||
    exists(path.join(distDir, "codebuddy", "index.js"));
  const hasLite =
    exists(path.join(distDir, "codebuddy-lite-wb.mjs")) ||
    exists(path.join(distDir, "codebuddy-lite-wb.js")) ||
    exists(path.join(distDir, "codebuddy-lite-wb.cjs"));
  return { hasFull, hasLite };
}

// International WorkBuddy AI (5.12.3+) ships only the lite bundle (`dist/codebuddy-lite-wb.mjs`) without
// `dist/codebuddy.js`, requiring `CODEBUDDY_FORCE_LITE_WB_BUNDLE=1` when invoking the bundled CLI.
// Domestic WorkBuddy (5.3.14) ships `dist/codebuddy.js` and is left unaffected.
function resolveWorkBuddyEnv(bin, cli, configDir) {
  const env = { CODEBUDDY_CONFIG_DIR: configDir };
  const { hasFull, hasLite } = workBuddyBundleDistState(cli);
  if (hasLite && !hasFull) {
    return { ...env, CODEBUDDY_FORCE_LITE_WB_BUNDLE: "1" };
  }
  if (!hasFull && !dryRun) {
    const probe = runCapture(bin, [cli, "plugin", "marketplace", "list"], env);
    if (!probe.ok && /dist[\\/]codebuddy\b/.test(`${probe.stdout}\n${probe.stderr}`)) {
      const liteEnv = { ...env, CODEBUDDY_FORCE_LITE_WB_BUNDLE: "1" };
      const liteProbe = runCapture(bin, [cli, "plugin", "marketplace", "list"], liteEnv);
      if (liteProbe.ok) return liteEnv;
    }
  }
  return env;
}

// ---------- detection ----------

// WorkBuddy (Tencent) ships the CodeBuddy command line inside the desktop app. Pointing it at the app's own
// settings folder with CODEBUDDY_CONFIG_DIR makes it manage that app's plugins. The international build,
// WorkBuddy AI, is a separate app with its own settings folder; on 2026-11-17 a Mac with both had
// /Applications/WorkBuddy AI.app with the same bundled cli/bin/codebuddy, and ~/.workbuddy-ai with its own
// plugins, skills and settings.json. Its Windows install folder is not known yet, so it is found on macOS only.
const MAC_CLI = ["Contents", "Resources", "app.asar.unpacked", "cli", "bin", "codebuddy"];
const WORKBUDDY_BUILDS = {
  workbuddy: { name: "WorkBuddy", app: "WorkBuddy.app", windowsDir: "WorkBuddy", configDir: ".workbuddy" },
  "workbuddy-ai": { name: "WorkBuddy AI", app: "WorkBuddy AI.app", windowsDir: null, configDir: ".workbuddy-ai" },
};

function workBuddyCli(host) {
  const build = WORKBUDDY_BUILDS[host];
  const candidates = process.env.KABO_DETECT_FOLDERS_ONLY === "1"
    ? [path.join(HOME, "Applications", build.app, ...MAC_CLI)]
    : [
        path.join("/Applications", build.app, ...MAC_CLI),
        path.join(HOME, "Applications", build.app, ...MAC_CLI),
      ];
  if (process.env.LOCALAPPDATA && build.windowsDir && process.env.KABO_DETECT_FOLDERS_ONLY !== "1") {
    candidates.push(
      path.join(process.env.LOCALAPPDATA, "Programs", build.windowsDir, "resources", "app.asar.unpacked", "cli", "bin", "codebuddy"),
    );
  }
  return candidates.find(exists);
}

// --host workbuddy covers both builds: the WorkBuddy page has one command for both, and both are the same
// product, so neither one's steps can be mistaken for another vendor's. --host workbuddy-ai picks only the
// international build.
function workBuddyHostsFound() {
  return Object.keys(WORKBUDDY_BUILDS).filter((host) => workBuddyCli(host));
}

// Cloud computers of hosted assistants (checked on 2026-11-12 by asking each assistant to run ls/which).
const onMuseComputer = () => exists("/opt/muse/skills");
const onGrokBotComputer = () => exists("/home/box/agent-data");

// Desktop apps from Chinese vendors. An app counts as present when its bundle is installed or its data
// folder exists. KABO_DETECT_FOLDERS_ONLY=1 skips the app-bundle lookup (used for tests with a fake HOME).
const DOUBAO = { name: "Doubao Work", bundleId: "com.work.pc.doubao", dataDir: path.join(HOME, "DoubaoWork"), apps: [] };
const QWEN = {
  name: "Qwen Work",
  bundleId: "cn.qwenwork.desktop.mac",
  dataDir: path.join(HOME, ".qwenworkcn"),
  apps: ["/Applications/QwenWorkCN.app", path.join(HOME, "Applications/QwenWorkCN.app")],
};
const DEEPSEEK = {
  name: "DeepSeek Harness",
  bundleId: "",
  dataDir: path.join(HOME, ".dsh", "profiles", "desktop"),
  apps: ["/Applications/DeepSeek Harness.app", path.join(HOME, "Applications/DeepSeek Harness.app")],
};
const AGENTS_SKILLS_DIR = path.join(HOME, ".agents", "skills"); // read by Doubao Work, DeepSeek Harness and Codex

function appPresent(app) {
  if (exists(app.dataDir)) return true;
  if (process.env.KABO_DETECT_FOLDERS_ONLY === "1") return false;
  if (app.apps.some(exists)) return true;
  if (app.bundleId && process.platform === "darwin") {
    const probe = spawnSync("mdfind", [`kMDItemCFBundleIdentifier == '${app.bundleId}'`], { encoding: "utf8" });
    if (!probe.error && probe.status === 0 && probe.stdout.trim()) return true;
  }
  return false;
}

function detect() {
  if (onMuseComputer()) return ["muse"]; // Muse's computer also has a `codex` command; it is not Muse.
  if (onGrokBotComputer()) return ["grok-bot"];
  const found = [];
  if (has("claude")) found.push("claude-code");
  if (has("codex")) found.push("codex");
  found.push(...workBuddyHostsFound());
  if (has("codebuddy")) found.push("codebuddy");
  if (appPresent(DOUBAO)) found.push("doubao");
  if (appPresent(QWEN)) found.push("qwen-work");
  if (appPresent(DEEPSEEK)) found.push("deepseek");
  return found.length ? found : ["skills-only"];
}

// ---------- shared steps ----------

function runCapture(bin, args, env) {
  const probe = spawnSync(bin, args, {
    encoding: "utf8",
    shell: process.platform === "win32" && bin !== process.execPath,
    env: env ? { ...process.env, ...env } : process.env,
  });
  return {
    ok: !probe.error && probe.status === 0,
    status: probe.status,
    stdout: `${probe.stdout || ""}`,
    stderr: `${probe.stderr || ""}`,
  };
}

function stripAnsi(text) {
  return String(text || "").replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");
}

function parseJsonOutput(text) {
  const trimmed = String(text || "").trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.search(/[\[{]/);
    if (start > 0) {
      try {
        return JSON.parse(trimmed.slice(start));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function readJsonFile(file) {
  if (!exists(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

// If a marketplace is already registered (for example a local folder a developer added, or an earlier 1.x run),
// `marketplace add` fails with a source conflict. Inspect the marketplace listing so we refresh existing remote
// listings instead of silently reusing a stale 1.x copy.
function probeMarketplaceList(bin, pre = [], env) {
  const probe = runCapture(bin, [...pre, "plugin", "marketplace", "list"], env);
  if (!probe.ok) return null;
  return probe.stdout;
}

function marketplaceLine(output, name) {
  if (!output) return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(^|\\s|"|•|>)${escaped}(\\s|"|:|$)`);
  for (const line of stripAnsi(output).split(/\r?\n/)) {
    if (/\bnot added\b/i.test(line)) continue;
    if (re.test(line)) return line;
  }
  return null;
}

function isMarketplaceRegistered(bin, pre = [], env, configDir, marketplaceName) {
  const jsonProbe = runCapture(bin, [...pre, "plugin", "marketplace", "list", "--json"], env);
  if (jsonProbe.ok) {
    const parsed = parseJsonOutput(jsonProbe.stdout);
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && Array.isArray(parsed.marketplaces)
        ? parsed.marketplaces
        : null;
    if (list) {
      if (list.some((item) => item && item.name === marketplaceName)) return true;
      const known = configDir ? readJsonFile(path.join(configDir, "plugins", "known_marketplaces.json")) : null;
      return Boolean(known && typeof known === "object" && Object.prototype.hasOwnProperty.call(known, marketplaceName));
    }
  }
  const listing = probeMarketplaceList(bin, pre, env);
  if (marketplaceLine(listing, marketplaceName)) return true;
  const known = configDir ? readJsonFile(path.join(configDir, "plugins", "known_marketplaces.json")) : null;
  return Boolean(known && typeof known === "object" && Object.prototype.hasOwnProperty.call(known, marketplaceName));
}

function addMarketplace(bin, pre = [], env, configDir) {
  if (isMarketplaceRegistered(bin, pre, env, configDir, "kabo-mcp-plugin")) {
    out("  Marketplace kabo-mcp-plugin is already registered; refreshing it to Kabo 2.x.");
    if (!run(bin, [...pre, "plugin", "marketplace", "update", "kabo-mcp-plugin"], env)) {
      out("  Could not refresh marketplace kabo-mcp-plugin. If it points to a local clone, run git pull there; otherwise remove and re-add kabo-sh/kabo-mcp-plugin.");
      return false;
    }
    return true;
  }
  return run(bin, [...pre, "plugin", "marketplace", "add", REPO], env);
}

function parsePluginListText(output, pluginKey) {
  if (!output) return null;
  const escaped = pluginKey.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const headerRe = new RegExp(`(?:^|[\\s>•*-])${escaped}(?:\\s|$)`);
  const lines = stripAnsi(output).split(/\r?\n/);
  let inBlock = false;
  let version = "";
  let scope = "";
  let projectPath = "";
  let status = "";
  let installPath = "";
  let readingPath = false;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!inBlock) {
      if (headerRe.test(line)) inBlock = true;
      continue;
    }
    if (!line) {
      readingPath = false;
      continue;
    }
    if (/^[>•*-]\s*\S/.test(line) && !headerRe.test(line)) break;
    const field = /^([A-Za-z][A-Za-z ]*):\s*(.*)$/.exec(line);
    if (field) {
      readingPath = false;
      const key = field[1].trim().toLowerCase();
      const val = field[2].trim();
      if (key === "version") version = val.split(/\s+/)[0] || "";
      else if (key === "scope") scope = val.split(/\s+/)[0] || "";
      else if (key === "project" || key === "project path" || key === "projectpath") projectPath = val;
      else if (key === "status") status = val;
      else if (key === "path" || key === "install path") {
        installPath = val;
        readingPath = true;
      }
    } else if (readingPath && !/\s/.test(line)) {
      installPath += line;
    } else {
      readingPath = false;
    }
  }
  if (!inBlock) return null;
  let enabled = null;
  if (status) {
    if (/\bdisabled\b/i.test(status)) enabled = false;
    else if (/\benabled\b/i.test(status)) enabled = true;
  }
  return { installed: true, version, scope, projectPath, status, enabled, installPath };
}

function parseCodexPluginListText(output, pluginKey) {
  if (!output) return null;
  const escaped = pluginKey.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const lineRe = new RegExp(`^\\s*${escaped}\\s+(.+)$`);
  for (const rawLine of stripAnsi(output).split(/\r?\n/)) {
    const match = lineRe.exec(rawLine);
    if (!match) continue;
    const rest = match[1].trim();
    if (/^not installed\b/i.test(rest)) {
      return { installed: false, version: "", scope: "", projectPath: "", enabled: false, installPath: "" };
    }
    const installedMatch = /^installed(?:,\s*(enabled|disabled))?\b\s*(.*)$/i.exec(rest);
    if (!installedMatch) continue;
    const stateToken = (installedMatch[1] || "").toLowerCase();
    const enabled = stateToken === "disabled" ? false : stateToken === "enabled" ? true : null;
    const trailing = (installedMatch[2] || "").trim();
    const firstToken = trailing.split(/\s+/)[0] || "";
    const version =
      firstToken && !firstToken.startsWith("/") && !firstToken.startsWith("~") && !firstToken.includes("://")
        ? firstToken
        : "";
    return { installed: true, version, scope: "", projectPath: "", enabled, installPath: "" };
  }
  return null;
}

function parseCodexInstalledRoot(output) {
  const match = /^Installed plugin root:\s*(.+)$/m.exec(stripAnsi(output));
  return match ? match[1].trim() : "";
}

function extractProjectPath(item) {
  if (!item || typeof item !== "object") return "";
  for (const key of ["projectPath", "projectRoot", "projectDir", "workspacePath", "project"]) {
    if (typeof item[key] === "string" && item[key].trim()) return item[key].trim();
  }
  return "";
}

function normalizeProjectIdentity(p) {
  if (!p || typeof p !== "string") return "";
  let trimmed = p.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("~/")) trimmed = path.join(HOME, trimmed.slice(2));
  if (path.isAbsolute(trimmed)) {
    try {
      return fs.realpathSync(trimmed);
    } catch {
      return path.resolve(trimmed);
    }
  }
  return trimmed;
}

function readSettingsPluginEnabled(configDir, pluginKey, projectPath = "") {
  const dirs = [];
  if (projectPath) {
    const normalized = normalizeProjectIdentity(projectPath);
    if (normalized) {
      const configBase = configDir ? path.basename(configDir) : ".claude";
      dirs.push(path.join(normalized, configBase));
    }
  }
  if (configDir) dirs.push(configDir);
  for (const dir of dirs) {
    for (const name of ["settings.local.json", "settings.json"]) {
      const settings = readJsonFile(path.join(dir, name));
      if (settings && settings.enabledPlugins && typeof settings.enabledPlugins[pluginKey] === "boolean") {
        return settings.enabledPlugins[pluginKey];
      }
    }
  }
  return null;
}

function readRegistryItems(configDir, pluginKey) {
  if (!configDir) return null;
  const registry = readJsonFile(path.join(configDir, "plugins", "installed_plugins.json"));
  if (!registry || typeof registry !== "object") return null;
  const map = registry.plugins && typeof registry.plugins === "object" ? registry.plugins : registry;
  const entry = map[pluginKey];
  if (entry === undefined) return [];
  return (Array.isArray(entry) ? entry : entry ? [entry] : []).filter((item) => item && typeof item === "object");
}

function normalizePathIdentity(p) {
  if (!p || typeof p !== "string") return "";
  let trimmed = p.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("~/")) trimmed = path.join(HOME, trimmed.slice(2));
  const resolved = path.resolve(trimmed);
  try {
    return fs.realpathSync(resolved);
  } catch {
    return resolved;
  }
}

function isProjectScopedRegistryItem(item) {
  const scope = String(item && item.scope ? item.scope : "");
  return scope === "project" || scope === "local";
}

function isRegistryItemEligibleForCwd(item, cwdIdentity = normalizeProjectIdentity(process.cwd())) {
  if (!isProjectScopedRegistryItem(item)) return true;
  if (!cwdIdentity) return false;
  const itemProject = normalizeProjectIdentity(extractProjectPath(item));
  return Boolean(itemProject) && itemProject === cwdIdentity;
}

function filterRegistryCandidates(items, pluginInfo) {
  let candidates = items;
  if (pluginInfo && pluginInfo.version) {
    candidates = candidates.filter((item) => String(item.version ?? "") === pluginInfo.version);
  }
  if (pluginInfo && pluginInfo.scope) {
    candidates = candidates.filter((item) => String(item.scope ?? "") === pluginInfo.scope);
  }
  const wantedProject = pluginInfo ? normalizeProjectIdentity(pluginInfo.projectPath) : "";
  if (wantedProject) {
    candidates = candidates.filter((item) => {
      const itemProject = normalizeProjectIdentity(extractProjectPath(item));
      return Boolean(itemProject) && itemProject === wantedProject;
    });
  } else {
    const cwdIdentity = normalizeProjectIdentity(process.cwd());
    candidates = candidates.filter((item) => isRegistryItemEligibleForCwd(item, cwdIdentity));
  }
  return candidates;
}

function findMatchingRegistryEntry(configDir, pluginKey, pluginInfo) {
  const items = readRegistryItems(configDir, pluginKey);
  if (!items) return { hasRegistry: false, hasPluginEntries: false, entry: null };
  if (!items.length) return { hasRegistry: true, hasPluginEntries: false, entry: null };

  const wantedProject = pluginInfo ? normalizeProjectIdentity(pluginInfo.projectPath) : "";
  const candidates = filterRegistryCandidates(items, pluginInfo);
  const entry =
    candidates.length === 1
      ? candidates[0]
      : candidates.length > 1 && !(pluginInfo && pluginInfo.scope) && !wantedProject
        ? candidates[0]
        : null;
  return { hasRegistry: true, hasPluginEntries: true, entry };
}

function findRegistryExpectedVersionForPath(configDir, pluginKey, pluginInfo, targetPath) {
  if (!configDir || !targetPath) return "";
  const items = readRegistryItems(configDir, pluginKey);
  if (!items || !items.length) return "";
  const targetIdentity = normalizePathIdentity(targetPath);
  if (!targetIdentity) return "";
  const candidates = filterRegistryCandidates(items, pluginInfo).filter((item) => {
    if (typeof item.installPath !== "string" || !item.installPath.trim()) return false;
    return normalizePathIdentity(item.installPath) === targetIdentity;
  });
  if (candidates.length !== 1) return "";
  return typeof candidates[0].version === "string" ? candidates[0].version : "";
}

function resolvePluginEnabled(configDir, pluginKey, pluginInfo, { isCodex = false } = {}) {
  if (pluginInfo && typeof pluginInfo.enabled === "boolean") {
    return pluginInfo.enabled;
  }
  const match = !isCodex && configDir ? findMatchingRegistryEntry(configDir, pluginKey, pluginInfo) : null;
  const projectPath =
    (pluginInfo && pluginInfo.projectPath) ||
    (match && match.entry ? extractProjectPath(match.entry) : "");
  if (readSettingsPluginEnabled(configDir, pluginKey, projectPath) === false) {
    return false;
  }
  if (match && match.entry && match.entry.enabled === false) {
    return false;
  }
  return true;
}

function probeInstalledPlugin(bin, pre = [], env, configDir, pluginKey, { isCodex = false, marketplaceName = "" } = {}) {
  if (isCodex) {
    const args = [...pre, "plugin", "list"];
    if (marketplaceName) args.push("--marketplace", marketplaceName);
    const jsonProbe = runCapture(bin, [...args, "--json"], env);
    if (jsonProbe.ok) {
      const parsed = parseJsonOutput(jsonProbe.stdout);
      const list = parsed && Array.isArray(parsed.installed)
        ? parsed.installed
        : Array.isArray(parsed)
          ? parsed
          : null;
      if (list) {
        const entry = list.find(
          (item) =>
            item &&
            (item.pluginId === pluginKey ||
              item.id === pluginKey ||
              (item.name === "kabo" && (!marketplaceName || item.marketplaceName === marketplaceName))),
        );
        if (entry) {
          const info = {
            source: "cli-json",
            installed: entry.installed !== false,
            version: String(entry.version ?? ""),
            scope: String(entry.scope ?? ""),
            projectPath: extractProjectPath(entry),
            enabled: typeof entry.enabled === "boolean" ? entry.enabled : null,
            // Never use entry.source.path: in Codex that points to the marketplace checkout, not the active cache.
            installPath: typeof entry.installPath === "string" ? entry.installPath : "",
          };
          info.enabled = resolvePluginEnabled(configDir, pluginKey, info, { isCodex: true });
          return info;
        }
        return { source: "cli-json", installed: false, version: "", scope: "", projectPath: "", enabled: false, installPath: "" };
      }
    }
    const textProbe = runCapture(bin, args, env);
    if (textProbe.ok && textProbe.stdout.trim()) {
      const parsed = parseCodexPluginListText(textProbe.stdout, pluginKey);
      if (parsed) {
        const info = { source: "cli-text", ...parsed };
        info.enabled = resolvePluginEnabled(configDir, pluginKey, info, { isCodex: true });
        return info;
      }
    }
    return null;
  }

  const jsonProbe = runCapture(bin, [...pre, "plugin", "list", "--json"], env);
  if (jsonProbe.ok) {
    const parsed = parseJsonOutput(jsonProbe.stdout);
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && Array.isArray(parsed.plugins)
        ? parsed.plugins
        : parsed && Array.isArray(parsed.installed)
          ? parsed.installed
          : null;
    if (list) {
      const entry = list.find((item) => item && (item.id === pluginKey || item.pluginId === pluginKey));
      if (entry) {
        const info = {
          source: "cli-json",
          installed: true,
          version: String(entry.version ?? ""),
          scope: String(entry.scope ?? ""),
          projectPath: extractProjectPath(entry),
          enabled: typeof entry.enabled === "boolean" ? entry.enabled : null,
          installPath: typeof entry.installPath === "string" ? entry.installPath : typeof entry.path === "string" ? entry.path : "",
        };
        info.enabled = resolvePluginEnabled(configDir, pluginKey, info, { isCodex: false });
        return info;
      }
      return { source: "cli-json", installed: false, version: "", scope: "", projectPath: "", enabled: false, installPath: "" };
    }
  }

  const textProbe = runCapture(bin, [...pre, "plugin", "list"], env);
  if (textProbe.ok && textProbe.stdout.trim()) {
    const parsed = parsePluginListText(textProbe.stdout, pluginKey);
    if (parsed) {
      const info = { source: "cli-text", ...parsed };
      info.enabled = resolvePluginEnabled(configDir, pluginKey, info, { isCodex: false });
      return info;
    }
  }

  const items = readRegistryItems(configDir, pluginKey);
  if (items && items.length) {
    const cwdIdentity = normalizeProjectIdentity(process.cwd());
    const eligible = items.filter((item) => isRegistryItemEligibleForCwd(item, cwdIdentity));
    if (eligible.length) {
      const first = eligible[0];
      const projectPath = extractProjectPath(first);
      return {
        source: "registry",
        installed: true,
        version: typeof first.version === "string" ? first.version : "",
        scope: typeof first.scope === "string" ? first.scope : "",
        projectPath,
        enabled: first.enabled !== false && readSettingsPluginEnabled(configDir, pluginKey, projectPath) !== false,
        installPath: typeof first.installPath === "string" ? first.installPath : "",
      };
    }
  }
  return null;
}

function installOrUpdatePlugin(bin, pre = [], env, configDir, pluginKey) {
  const existing = probeInstalledPlugin(bin, pre, env, configDir, pluginKey);
  if (existing && existing.installed) {
    out(`  Plugin ${pluginKey} is already installed${existing.version ? ` (version ${existing.version})` : ""}; updating it to Kabo 2.x.`);
    const args = [...pre, "plugin", "update"];
    if (existing.scope === "project" || existing.scope === "local") args.push("-s", existing.scope);
    args.push(pluginKey);
    return { ok: run(bin, args, env), ranUpdate: true };
  }
  return { ok: run(bin, [...pre, "plugin", "install", pluginKey], env), ranUpdate: false };
}

function isInspectableDir(p) {
  if (!p || typeof p !== "string") return false;
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function isSafeVersionSegment(v) {
  return typeof v === "string" && Boolean(v) && v !== "." && v !== ".." && !v.includes("/") && !v.includes("\\");
}

// Resolves ONLY the exact active installation path reported by host metadata (CLI installPath, codex plugin add
// installed root, matching installed_plugins.json entry for the exact scope/project/version, or exact version-matched
// cache directory when no conflicting scope/registry entry applies).
// Never silently discards an inaccessible active install path and never falls back to a different scope, a marketplace
// checkout, or an unrelated newest cache directory.
function resolveActiveBundlePath(configDir, marketplaceName, pluginKey, { pluginInfo, installedRoot = "", isCodex = false } = {}) {
  if (pluginInfo && pluginInfo.installPath) {
    if (!isInspectableDir(pluginInfo.installPath)) {
      return { ok: false, reason: "uninspectable", path: pluginInfo.installPath };
    }
    const expectedVersion =
      !pluginInfo.version && !isCodex && configDir
        ? findRegistryExpectedVersionForPath(configDir, pluginKey, pluginInfo, pluginInfo.installPath)
        : "";
    return { ok: true, dir: pluginInfo.installPath, viaVersionCache: false, expectedVersion };
  }

  if (installedRoot) {
    return isInspectableDir(installedRoot)
      ? { ok: true, dir: installedRoot, viaVersionCache: false }
      : { ok: false, reason: "uninspectable", path: installedRoot };
  }

  let registryBlockedCacheFallback = false;
  if (!isCodex && configDir) {
    const match = findMatchingRegistryEntry(configDir, pluginKey, pluginInfo);
    if (match.entry) {
      if (typeof match.entry.installPath === "string" && match.entry.installPath) {
        return isInspectableDir(match.entry.installPath)
          ? {
              ok: true,
              dir: match.entry.installPath,
              viaVersionCache: false,
              expectedVersion: typeof match.entry.version === "string" ? match.entry.version : "",
            }
          : { ok: false, reason: "uninspectable", path: match.entry.installPath };
      }
    } else if (match.hasPluginEntries) {
      // Registry lists other installation(s) for this plugin (e.g. a different scope, project, or version),
      // so never fall back to a shared cache directory that may belong to another installation.
      registryBlockedCacheFallback = true;
    }
  }

  const requiresScopedMatch =
    !isCodex &&
    Boolean(
      pluginInfo &&
        ((pluginInfo.scope && pluginInfo.scope !== "user") || pluginInfo.projectPath),
    );

  if (
    !registryBlockedCacheFallback &&
    !requiresScopedMatch &&
    configDir &&
    pluginInfo &&
    pluginInfo.installed &&
    isSafeVersionSegment(pluginInfo.version)
  ) {
    const versionCacheDir = path.join(configDir, "plugins", "cache", marketplaceName, "kabo", pluginInfo.version);
    return isInspectableDir(versionCacheDir)
      ? { ok: true, dir: versionCacheDir, viaVersionCache: true }
      : { ok: false, reason: "uninspectable", path: versionCacheDir };
  }

  return { ok: false, reason: "unverified", path: "" };
}

function verifyInstalledBundle(configDir, marketplaceName, pluginKey, hostName, { bin, pre = [], env, isCodex = false, installedRoot = "", silent = false } = {}) {
  if (dryRun) return { ok: true, enabled: true };
  const pluginInfo = bin ? probeInstalledPlugin(bin, pre, env, configDir, pluginKey, { isCodex, marketplaceName }) : null;

  if (pluginInfo && pluginInfo.installed && pluginInfo.version && !/^2\./.test(pluginInfo.version)) {
    if (!silent) {
      out(`  ${hostName} reports Kabo version ${pluginInfo.version} is installed, but this installer (kabo-sh ${VERSION}) requires Kabo 2.x for ${MCP_URL}.`);
      out("  Refresh or remove the old Kabo marketplace/plugin and install again once Kabo 2.x is published to that source.");
    }
    return { ok: false, reason: "version", version: pluginInfo.version };
  }

  if (pluginInfo && (pluginInfo.source === "cli-json" || pluginInfo.source === "cli-text") && !pluginInfo.installed) {
    if (!silent) {
      out(`  ${hostName} does not report ${pluginKey} as installed, so Kabo 2.x (${MCP_URL}) could not be verified.`);
      out("  Check your plugin list and reinstall Kabo 2.x once the marketplace contains it.");
    }
    return { ok: false, reason: "not-installed" };
  }

  const located = resolveActiveBundlePath(configDir, marketplaceName, pluginKey, { pluginInfo, installedRoot, isCodex });
  if (!located.ok) {
    if (!silent) {
      if (located.reason === "uninspectable" && located.path) {
        out(`  ${hostName} reported an active Kabo installation at ${located.path}, but it could not be inspected to confirm that it connects to ${MCP_URL}.`);
      } else if (pluginInfo && pluginInfo.version) {
        out(`  ${hostName} reported Kabo version ${pluginInfo.version}, but no active installed bundle path could be inspected to confirm that it connects to ${MCP_URL}.`);
      } else {
        out(`  Could not locate or verify the installed Kabo 2.x bundle for ${hostName} (expected version 2.x connecting to ${MCP_URL}).`);
      }
      out("  Check that the installed Kabo plugin is version 2.x pointing to https://kabo.sh/mcp, or remove and reinstall the Kabo marketplace and plugin.");
    }
    return { ok: false, reason: located.reason, version: pluginInfo ? pluginInfo.version : "", bundleDir: located.path || "" };
  }

  const bundleDir = located.dir;
  const verdict = checkBundle(bundleDir, MCP_URL);
  const expectedVersion = (pluginInfo && pluginInfo.version) || located.expectedVersion || "";
  if (verdict.ok && expectedVersion && verdict.version !== expectedVersion) {
    if (!silent) {
      out(
        `  ${hostName} reported Kabo version ${expectedVersion}, but the ${located.viaVersionCache ? "cache directory" : "installed bundle"} at ${bundleDir} contains version ${verdict.version || "unknown"} instead.`,
      );
      out("  Refresh or remove the old Kabo marketplace/plugin and install again once Kabo 2.x is published to that source.");
    }
    return { ok: false, reason: "version-mismatch", version: verdict.version, bundleDir };
  }
  const enabled = resolvePluginEnabled(configDir, pluginKey, pluginInfo, { isCodex });
  if (verdict.ok) {
    out(`  Verified installed Kabo ${verdict.version} bundle (${MCP_URL}) in ${bundleDir}.`);
    if (!enabled) {
      out(`  Note: ${pluginKey} is currently disabled in ${hostName}. Kabo was left disabled; enable it in ${hostName} before using it.`);
    }
    return { ok: true, version: verdict.version, bundleDir, enabled };
  }
  if (!silent) {
    if (verdict.reason === "endpoint") {
      out(`  ${hostName} installed a Kabo bundle at ${bundleDir} that does not connect to ${MCP_URL} (${verdict.detail}).`);
    } else {
      out(`  ${hostName} installed Kabo version ${verdict.version || "unknown"} at ${bundleDir}, but this installer (kabo-sh ${VERSION}) requires Kabo 2.x for ${MCP_URL}.`);
    }
    out("  Refresh or remove the old Kabo marketplace/plugin and install again once Kabo 2.x is published to that source.");
  }
  return { ok: false, reason: verdict.reason, version: verdict.version, bundleDir };
}

function codexConfigDir() {
  return process.env.CODEX_HOME || path.join(HOME, ".codex");
}

function readCodexConfigMarketplace(configDir, name) {
  const file = path.join(configDir, "config.toml");
  if (!exists(file)) return null;
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const headerRe = new RegExp(`^\\[marketplaces\\.(?:"${escaped}"|'${escaped}'|${escaped})\\]\\s*$`);
  let inSection = false;
  let sourceType = "";
  let source = "";
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("[")) {
      if (inSection) break;
      if (headerRe.test(line)) inSection = true;
      continue;
    }
    if (!inSection) continue;
    const m = /^([A-Za-z0-9_-]+)\s*=\s*"([^"]*)"/.exec(line) || /^([A-Za-z0-9_-]+)\s*=\s*'([^']*)'/.exec(line);
    if (!m) continue;
    if (m[1] === "source_type") sourceType = m[2];
    else if (m[1] === "source") source = m[2];
  }
  return inSection ? { sourceType, source } : null;
}

function isCodexManagedGitRoot(dir, configDir) {
  if (!dir) return false;
  const resolved = path.resolve(dir);
  const managedRoot = path.resolve(configDir, ".tmp", "marketplaces");
  const rel = path.relative(managedRoot, resolved);
  if (rel && !rel.startsWith("..") && !path.isAbsolute(rel)) return true;
  const posix = resolved.split(path.sep).join("/");
  return /\/\.codex\/\.tmp\/marketplaces(?:\/|$)/.test(posix);
}

function probeCodexMarketplaces() {
  const jsonProbe = runCapture("codex", ["plugin", "marketplace", "list", "--json"]);
  if (jsonProbe.ok) {
    const parsed = parseJsonOutput(jsonProbe.stdout);
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && Array.isArray(parsed.marketplaces)
        ? parsed.marketplaces
        : null;
    if (list) {
      return {
        format: "json",
        entries: list
          .filter((item) => item && typeof item === "object" && typeof item.name === "string")
          .map((item) => ({
            name: item.name,
            root: typeof item.root === "string" ? item.root : "",
            sourceType:
              (item.marketplaceSource && typeof item.marketplaceSource.sourceType === "string"
                ? item.marketplaceSource.sourceType
                : typeof item.sourceType === "string"
                  ? item.sourceType
                  : ""),
            source:
              (item.marketplaceSource && typeof item.marketplaceSource.source === "string"
                ? item.marketplaceSource.source
                : typeof item.source === "string"
                  ? item.source
                  : ""),
          })),
      };
    }
  }
  return { format: "text", output: probeMarketplaceList("codex") };
}

// Inspects a WorkBuddy config directory for a legacy 1.x (/mcp-pub or /mcp-directory) Kabo connector entry.
function detectLegacyV1Connection(configDir) {
  for (const rel of ["settings.json", "mcp.json", "connectors.json"]) {
    const file = path.join(configDir, rel);
    if (!exists(file)) continue;
    try {
      const text = fs.readFileSync(file, "utf8");
      if (/https:\/\/kabo\.sh\/mcp-(?:pub|directory)\b/.test(text)) return file;
    } catch {
      /* ignore */
    }
  }
  return null;
}

function extractLocalPath(line) {
  if (!line) return null;
  const fileUrl = /file:\/\/([^\s"']+)/.exec(line);
  if (fileUrl) return fileUrl[1];
  const abs = /(?:^|\s)((?:~\/|\/)[^\s"']+)/.exec(line);
  if (!abs) return null;
  const raw = abs[1];
  return raw.startsWith("~/") ? path.join(HOME, raw.slice(2)) : raw;
}

let cloned;
function cloneSkills() {
  if (cloned === undefined) cloned = cloneSkillsOnce();
  return cloned;
}

function cloneSkillsOnce() {
  const ok = exists(path.join(CLONE_DIR, ".git"))
    ? run("git", ["-C", CLONE_DIR, "pull", "--ff-only"])
    : run("git", ["clone", "--branch", "stable", "--single-branch", `${REPO_URL}.git`, CLONE_DIR]);
  if (!ok) return false;
  if (dryRun) return true;
  const checkout = verifyCleanTrustedCheckout(CLONE_DIR);
  if (!checkout.ok) {
    out(`  The Kabo clone at ${CLONE_DIR} could not be verified as a clean upstream release (${checkout.reason}).`);
    out(`  Nothing was copied. Clean or remove ${CLONE_DIR} and run this installer again.`);
    return false;
  }
  return skillsMatchConnection();
}

// This installer connects to the V2 address (MCP_URL), which only Plugin 2.x Skills call. Until 2.x reaches the
// stable branch, stable still holds 1.x Skills written for the old address; pairing them would leave every Skill
// calling tools the connection does not have, so stop instead of copying them. The bundle must be exactly major 2
// and its MCP config must point at MCP_URL (a 2.x bundle still on /mcp-pub is refused too).
function skillsMatchConnection() {
  const verdict = checkBundle(CLONE_DIR, MCP_URL);
  if (verdict.ok) return true;
  if (verdict.reason === "endpoint") {
    out(`  The Kabo bundle on the stable branch does not connect to ${MCP_URL} (${verdict.detail}), so its Skills would not match this installer (kabo-sh ${VERSION}).`);
    out("  Nothing was copied. Try again later, or install with the previous installer:  npx kabo-sh@0.0 install");
    return false;
  }
  out(`  The Skills on the stable branch are version ${verdict.version || "unknown"}, but this installer (kabo-sh ${VERSION}) needs Kabo 2.x Skills for ${MCP_URL}.`);
  out("  Kabo 2.0 is not on the stable branch yet. Install with the previous installer instead:  npx kabo-sh@0.0 install");
  return false;
}

function skillNames() {
  const dir = path.join(CLONE_DIR, "skills");
  if (!exists(dir)) return [];
  return fs.readdirSync(dir).filter((name) => exists(path.join(dir, name, "SKILL.md")));
}

const connectionNote = `a remote MCP server at ${MCP_URL} (Streamable HTTP, OAuth in the browser with dynamic client registration, no API key)`;

// ---------- hosts ----------

function installAndVerifyClaudeFamilyPlugin(bin, pre, env, configDir, hostName) {
  const pluginKey = "kabo@kabo-mcp-plugin";
  if (!addMarketplace(bin, pre, env, configDir)) return { ok: false };
  const step = installOrUpdatePlugin(bin, pre, env, configDir, pluginKey);
  if (!step.ok) return { ok: false };
  if (dryRun) return { ok: true, enabled: true };
  let verified = verifyInstalledBundle(configDir, "kabo-mcp-plugin", pluginKey, hostName, {
    bin,
    pre,
    env,
    silent: !step.ranUpdate,
  });
  if (!verified.ok && !step.ranUpdate && verified.reason === "version") {
    out(`  ${hostName} kept Kabo version ${verified.version || "unknown"} after install; running plugin update to upgrade to Kabo 2.x.`);
    if (!run(bin, [...pre, "plugin", "update", pluginKey], env)) return { ok: false };
    verified = verifyInstalledBundle(configDir, "kabo-mcp-plugin", pluginKey, hostName, { bin, pre, env });
  } else if (!verified.ok && !step.ranUpdate) {
    verified = verifyInstalledBundle(configDir, "kabo-mcp-plugin", pluginKey, hostName, { bin, pre, env });
  }
  return verified.ok ? { ok: true, enabled: verified.enabled !== false } : { ok: false };
}

function installClaudeCode() {
  out("Claude Code");
  const installed = installAndVerifyClaudeFamilyPlugin("claude", [], undefined, path.join(HOME, ".claude"), "Claude Code");
  if (!installed.ok) return { host: "Claude Code", ok: false };
  const disabled = installed.enabled === false;
  return {
    host: "Claude Code",
    ok: true,
    done: disabled ? "Kabo plugin installed (currently disabled)" : "Kabo plugin installed",
    pending: disabled
      ? "the Kabo plugin is disabled in Claude Code and must be enabled, and the Kabo connection is not signed in yet"
      : "the Kabo connection is not signed in yet",
    left: [
      ...(disabled
        ? [
            "Enable the Kabo plugin in Claude Code first (for example:  claude plugin enable kabo@kabo-mcp-plugin  or in /plugin); the installer left it disabled to respect your setting.",
          ]
        : []),
      "In Claude Code, run /reload-plugins (or start a new session).",
      `Run /mcp, choose the Kabo server (${MCP_URL}), and sign in to Kabo in your browser. If upgrading from Kabo 1.x (/mcp-pub), reconnect so Claude Code authorizes ${MCP_URL}.`,
      'Then say: "Get me started with Kabo."',
    ],
  };
}

function handleLocalCodexMarketplace(localDir) {
  out(`  Marketplace kabo-plugin-openai is already registered from a local source (${localDir}).`);
  out("  Pull the latest 2.x changes in that clone, or run  codex plugin marketplace remove kabo-plugin-openai  to switch to GitHub.");
  if (!dryRun && exists(localDir)) {
    const verdict = checkBundle(localDir, MCP_URL);
    if (!verdict.ok) {
      out(`  Local marketplace ${localDir} failed the Kabo 2.x check (${verdict.reason === "endpoint" ? verdict.detail : `version ${verdict.version || "unknown"}`}); expected Kabo 2.x on ${MCP_URL}.`);
      return false;
    }
  }
  return true;
}

function upgradeCodexMarketplace() {
  out("  Marketplace kabo-plugin-openai is already registered; upgrading it to Kabo 2.x.");
  if (!run("codex", ["plugin", "marketplace", "upgrade", "kabo-plugin-openai"])) {
    out("  Could not upgrade marketplace kabo-plugin-openai. Remove it with  codex plugin marketplace remove kabo-plugin-openai  and run this installer again.");
    return false;
  }
  return true;
}

function prepareCodexMarketplace(configDir) {
  const probed = probeCodexMarketplaces();
  if (probed.format === "json") {
    const existing = probed.entries.find((item) => item.name === "kabo-plugin-openai");
    if (existing) {
      const cfg = readCodexConfigMarketplace(configDir, "kabo-plugin-openai");
      const sourceType = (existing.sourceType || cfg?.sourceType || "").toLowerCase();
      const rootPath = existing.source || existing.root || cfg?.source || "";
      if (sourceType === "local" && !isCodexManagedGitRoot(existing.root || existing.source || "", configDir)) {
        return handleLocalCodexMarketplace(rootPath);
      }
      return upgradeCodexMarketplace();
    }
    if (probed.entries.some((item) => item.name === "kabo-mcp-plugin")) {
      out("  Note: marketplace kabo-mcp-plugin is also registered in Codex; Codex uses kabo-plugin-openai for Kabo.");
    }
    return run("codex", ["plugin", "marketplace", "add", REPO]);
  }

  const listing = probed.output;
  const existing = marketplaceLine(listing, "kabo-plugin-openai");
  if (existing) {
    const cfg = readCodexConfigMarketplace(configDir, "kabo-plugin-openai");
    const cfgType = (cfg?.sourceType || "").toLowerCase();
    const extracted = extractLocalPath(existing);
    if (cfgType === "local") {
      return handleLocalCodexMarketplace(cfg.source || extracted);
    }
    if (cfgType === "git" || !extracted || isCodexManagedGitRoot(extracted, configDir)) {
      return upgradeCodexMarketplace();
    }
    out("  Marketplace kabo-plugin-openai is already registered; attempting to upgrade it to Kabo 2.x.");
    if (run("codex", ["plugin", "marketplace", "upgrade", "kabo-plugin-openai"])) {
      return true;
    }
    if (exists(extracted)) {
      return handleLocalCodexMarketplace(extracted);
    }
    out("  Could not upgrade marketplace kabo-plugin-openai. Remove it with  codex plugin marketplace remove kabo-plugin-openai  and run this installer again.");
    return false;
  }
  if (marketplaceLine(listing, "kabo-mcp-plugin")) {
    out("  Note: marketplace kabo-mcp-plugin is also registered in Codex; Codex uses kabo-plugin-openai for Kabo.");
  }
  return run("codex", ["plugin", "marketplace", "add", REPO]);
}

function installCodex() {
  out("Codex");
  const configDir = codexConfigDir();
  if (!prepareCodexMarketplace(configDir)) {
    return { host: "Codex", ok: false };
  }
  const addRes = runWithOutput("codex", ["plugin", "add", "kabo@kabo-plugin-openai"]);
  if (!addRes.ok) {
    return { host: "Codex", ok: false };
  }
  let disabled = false;
  if (!dryRun) {
    const installedRoot = parseCodexInstalledRoot(addRes.stdout);
    const verified = verifyInstalledBundle(configDir, "kabo-plugin-openai", "kabo@kabo-plugin-openai", "Codex", {
      bin: "codex",
      isCodex: true,
      installedRoot,
    });
    if (!verified.ok) return { host: "Codex", ok: false };
    disabled = verified.enabled === false;
  }
  return {
    host: "Codex",
    ok: true,
    done: disabled ? "Kabo plugin installed (currently disabled)" : "Kabo plugin installed",
    pending: disabled
      ? "the Kabo plugin is disabled in Codex and must be enabled, and the Kabo connection is not signed in yet"
      : "the Kabo connection is not signed in yet",
    left: [
      ...(disabled
        ? ["Enable the Kabo plugin in Codex first (the installer left it disabled to respect your setting)."]
        : []),
      `Sign in to Kabo (${MCP_URL}): run  codex mcp login kabo --scopes openid,profile,email,offline_access,data,video,workspace:read,workspace:write  and approve in your browser (required again if upgrading from Kabo 1.x /mcp-pub).`,
      "Open a new task so Codex loads the Kabo tools and Skills.",
      'Then say: "Get me started with Kabo."',
    ],
  };
}

// WorkBuddy and CodeBuddy Code read the same plugin format as Claude Code (.claude-plugin/marketplace.json),
// so the same marketplace and plugin names work.
function installCodeBuddyFamily(host) {
  const build = WORKBUDDY_BUILDS[host];
  const isWorkBuddy = Boolean(build);
  const name = isWorkBuddy ? build.name : "CodeBuddy Code";
  out(name);
  let bin = "codebuddy";
  let pre = [];
  let env;
  let configDir = path.join(HOME, ".codebuddy");
  if (isWorkBuddy) {
    const cli = workBuddyCli(host);
    if (!cli) {
      out(`  ${name}'s built-in command line was not found. Is ${name} installed?`);
      if (host === "workbuddy-ai" && process.platform === "win32") {
        out("  On Windows the installer does not know WorkBuddy AI's install folder yet; follow the manual steps in INSTALL.md.");
      }
      return { host: name, ok: false };
    }
    bin = process.execPath; // the bundled CLI is a Node script
    pre = [cli];
    configDir = path.join(HOME, build.configDir);
    env = resolveWorkBuddyEnv(bin, cli, configDir);
  }
  const installed = installAndVerifyClaudeFamilyPlugin(bin, pre, env, configDir, name);
  if (!installed.ok) return { host: name, ok: false };
  const disabled = installed.enabled === false;
  const legacyFile = isWorkBuddy ? detectLegacyV1Connection(configDir) : null;
  if (legacyFile) {
    out(`  Detected an older Kabo 1.x connection (/mcp-pub) in ${legacyFile}. Remove or replace it with ${MCP_URL} and sign in again.`);
  }
  return {
    host: name,
    ok: true,
    done: disabled ? "Kabo plugin installed (currently disabled)" : "Kabo plugin installed",
    pending: disabled
      ? isWorkBuddy
        ? `the Kabo plugin is disabled in ${name} and must be enabled, ${name} has not reloaded it, and the Kabo V2 connector (${MCP_URL}) is not trusted or signed in yet`
        : "the Kabo plugin is disabled in CodeBuddy Code and must be enabled, and the Kabo connection is not signed in yet"
      : isWorkBuddy
        ? `${name} has not reloaded it, and the Kabo V2 connector (${MCP_URL}) is not trusted or signed in yet`
        : "the Kabo connection is not signed in yet",
    left: isWorkBuddy
      ? [
          ...(disabled
            ? [`Enable the Kabo plugin in ${name} first (the installer left it disabled to respect your setting).`]
            : []),
          `Quit ${name} completely and open it again so it loads the Kabo plugin. Restarting only ${name} is enough; no other assistant needs a restart.`,
          `Open Connector management, find Kabo (custom connector), confirm its address is ${MCP_URL} (if an older https://kabo.sh/mcp-pub entry is still listed, remove or replace it first), click Trust, then sign in to Kabo in your browser. Skip sign-in only if Kabo is already connected to ${MCP_URL}.`,
          'Then send: "Please use the start-with-kabo skill to get me started."',
        ]
      : [
          ...(disabled
            ? [
                "Enable the Kabo plugin in CodeBuddy Code first (for example:  codebuddy plugin enable kabo@kabo-mcp-plugin  ); the installer left it disabled to respect your setting.",
              ]
            : []),
          "In CodeBuddy Code, run /reload-plugins (or start a new session).",
          `Run /mcp, choose the Kabo server (${MCP_URL}), and sign in to Kabo in your browser. If upgrading from Kabo 1.x (/mcp-pub), reconnect for ${MCP_URL}.`,
          'Then say: "Get me started with Kabo."',
        ],
  };
}

function reportSkippedActiveSkill(dir, reason) {
  out(`  Left ${dir} in place for you to review: ${reason}.`);
  out("  It was not overwritten so your files or edits stay intact. Move or remove it yourself if you want Kabo to install the new version there.");
}

function installMuse() {
  out("Muse (cloud computer)");
  if (!cloneSkills()) return { host: "Muse", ok: false };
  const target = path.join(HOME, "workspace", "custom-skills");
  if (!dryRun) {
    const rootCheck = resolveSkillsRoot(target);
    if (!rootCheck.ok) {
      out(`  Refusing to install Skills into ${target}: ${rootCheck.reason}.`);
      return { host: "Muse", ok: false };
    }
  }
  const names = dryRun && !exists(path.join(CLONE_DIR, "skills")) ? ["<each skill>"] : skillNames();
  let copied = 0;
  let skipped = 0;
  for (const name of names) {
    const source = path.join(CLONE_DIR, "skills", name);
    const folderName = `kabo-${name.replace(/^kabo-/, "")}`;
    const dest = path.join(target, folderName);
    out(`$ cp -R ${source} ${dest}  (+ skill.yaml)`);
    if (dryRun) continue;
    try {
      const res = installSkillFolder({
        target,
        source,
        name,
        folderName,
        allowMuseDescriptor: true,
        repoDir: CLONE_DIR,
      });
      if (res.warning) out(`  Warning: ${res.warning}`);
      if (res.status === "skipped") {
        reportSkippedActiveSkill(res.dir, res.reason);
        skipped += 1;
      } else {
        copied += 1;
      }
    } catch (error) {
      out(`  Could not copy ${name}: ${error.message}`);
      return { host: "Muse", ok: false };
    }
  }
  if (!retireOldSkills(target, { folderName: (name) => `kabo-${name.replace(/^kabo-/, "")}`, allowMuseDescriptor: true })) return { host: "Muse", ok: false };
  const doneCount = dryRun
    ? "Skills would be copied"
    : skipped
      ? `${copied} Skills copied (${skipped} left for manual review)`
      : `${copied} Skills copied`;
  return {
    host: "Muse",
    ok: true,
    done: doneCount,
    pending: "skill_search has not found them yet, and the Kabo V2 connector is not verified or signed in yet",
    left: [
      `${dryRun ? "Skills would be" : `${copied} Skills were`} copied to ${target} (named kabo-<skill>, each with a skill.yaml so skill_search finds it). Run this command again later to update them.`,
      `Check with skill_search that the kabo-* skills are found.`,
      `Connection: first check whether a Kabo V2 tool (get_workspace_context or get_video_catalog) is available and connected to ${MCP_URL}. Do not skip connector setup just because older Kabo tools from https://kabo.sh/mcp-pub are available.`,
      `If V2 tools are missing or Kabo still points to https://kabo.sh/mcp-pub, remove or replace the old connector, follow your custom-connector-setup skill to register ${connectionNote}, and give the user the Connect card so they sign in in the browser. Never ask for a password, token or API key.`,
      "After sign-in, call the Kabo tool get_workspace_context with {} to confirm the V2 connection works, then run the kabo-start-with-kabo skill.",
      `Full instructions for AI assistants: ${INSTALL_DOC}`,
    ],
  };
}

// ---------- Doubao Work, Qwen Work, DeepSeek Harness (desktop apps) ----------

// Safely copies every Kabo Skill folder in full (all files) into `target` via staged replacement. Only folders
// verified as unmodified installer-owned Kabo Skills are replaced; customized or unrelated folders are left intact.
function copySkillFolders(target) {
  const names = dryRun && !exists(path.join(CLONE_DIR, "skills")) ? ["<each skill>"] : skillNames();
  if (!names.length) {
    out("  No Skills were found in the cloned Kabo repository.");
    return null;
  }
  out(`$ copy ${names.length} Skill folders  ${path.join(CLONE_DIR, "skills")}/*  ->  ${target}/`);
  if (dryRun) return { copied: names.length, skipped: 0 };
  const rootCheck = resolveSkillsRoot(target);
  if (!rootCheck.ok) {
    out(`  Refusing to install Skills into ${target}: ${rootCheck.reason}.`);
    return null;
  }
  let copied = 0;
  let skipped = 0;
  try {
    for (const name of names) {
      const res = installSkillFolder({
        target,
        source: path.join(CLONE_DIR, "skills", name),
        name,
        repoDir: CLONE_DIR,
      });
      if (res.warning) out(`  Warning: ${res.warning}`);
      if (res.status === "skipped") {
        reportSkippedActiveSkill(res.dir, res.reason);
        skipped += 1;
      } else {
        copied += 1;
      }
    }
  } catch (error) {
    out(`  Could not copy the Skills: ${error.message}`);
    return null;
  }
  return retireOldSkills(target) ? { copied, skipped } : null;
}

// After an upgrade from 1.x, removes the installer-owned copies of Skills that left the plugin (verified by
// their SKILL.md), so the retired remake-viral-video is not listed next to kabo-make-video.
// Only Muse's install passes allowMuseDescriptor: no other host's copy ever had an installer-written skill.yaml.
function retireOldSkills(target, { folderName, allowMuseDescriptor = false } = {}) {
  try {
    const { removed, skipped } = removeRetiredSkills(target, { folderName, allowMuseDescriptor, dryRun });
    for (const dir of removed) {
      out(`$ rm -r ${dir}  (retired Kabo Skill)`);
    }
    for (const { dir, reason } of skipped) {
      out(`  Left ${dir} in place for you to review: ${reason}.`);
      out("  It looks like the retired Kabo remake-viral-video Skill, which kabo-make-video replaces. Check it holds nothing of yours, then delete it yourself.");
    }
    return true;
  } catch (error) {
    out(`  Could not remove a retired Kabo Skill in ${target}: ${error.message}`);
    return false;
  }
}

// ~/.agents/skills is shared: Doubao Work, DeepSeek Harness and Codex all read it. Installing for one of them also
// shows the Kabo Skills in the others found here, which have no Kabo connection unless it is installed there too.
function sharedSkillsNote(current) {
  const others = [
    ["doubao", "Doubao Work", () => appPresent(DOUBAO)],
    ["deepseek", "DeepSeek Harness", () => appPresent(DEEPSEEK)],
    ["codex", "Codex", () => exists(path.join(HOME, ".codex"))],
  ].filter(([host, , present]) => host !== current && present());
  if (!others.length) return [];
  const names = others.map(([, name]) => name).join(" and ");
  return [
    // Indented, so it prints as a note under the steps rather than as a numbered step.
    `  Note: ~/.agents/skills is also read by ${names} on this computer, so the Kabo Skills show up there too. ` +
      `They work there only after Kabo is connected in that assistant (run this installer with its --host). ` +
      "Where Kabo is already installed as a plugin (Codex), the Skills are listed twice; that is harmless.",
  ];
}

function timestamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function backupFile(file) {
  const backup = `${file}.kabo-backup-${timestamp()}`;
  out(`$ cp ${file} ${backup}`);
  if (!dryRun) fs.copyFileSync(file, backup);
  return backup;
}

// Finds an executable on PATH, then in the usual install folders (a desktop app may have no Homebrew on PATH).
function findBin(name) {
  const dirs = (process.env.PATH || "").split(path.delimiter).filter(Boolean);
  dirs.push("/opt/homebrew/bin", "/usr/local/bin", path.join(HOME, ".volta", "bin"), path.join(HOME, ".local", "bin"));
  for (const dir of dirs) {
    const candidate = path.join(dir, name);
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      if (fs.statSync(candidate).isFile()) return candidate;
    } catch {
      /* keep looking */
    }
  }
  return undefined;
}

function formatCopiedSummary(result) {
  if (dryRun) return "Skills would be copied";
  return result.skipped
    ? `${result.copied} Skills copied (${result.skipped} left for manual review)`
    : `${result.copied} Skills copied`;
}

function installDoubao() {
  out("Doubao Work");
  if (!cloneSkills()) return { host: "Doubao Work", ok: false };
  const copied = copySkillFolders(AGENTS_SKILLS_DIR);
  if (!copied) return { host: "Doubao Work", ok: false };
  const left = [
    `${dryRun ? "Skills would be" : `${copied.copied} Skills were`} copied to ${AGENTS_SKILLS_DIR} (the folder Doubao Work reads). Run this command again later to update them.`,
    "Doubao has no config file for connections, so add Kabo by hand in the app: open 插件 · 技能 · 工作台 → 管理 → 连接器 → 添加 → 自定义连接器.",
    `  Name: kabo   Type: HTTP   Address: ${MCP_URL}   Headers: leave empty. Save it.`,
    "Doubao then shows 连接器需要授权: click 去授权, and sign in to Kabo in the browser that opens. Never ask for a password, token or API key.",
    "Doubao never picks a Skill by itself from a natural request, so the first message must name the Skill. Send:  请用 start-with-kabo 技能带我开始",
    "If the Kabo Skills do not show up in Doubao, quit Doubao completely and open it again.",
  ];
  left.push(...sharedSkillsNote("doubao"));
  return {
    host: "Doubao Work",
    ok: true,
    done: formatCopiedSummary(copied),
    pending: "the Kabo connection is not added in the app or signed in yet",
    left,
  };
}

// The entry Qwen Work wrote itself. Add fields here (for example an oauth block) if they are verified later.
const qwenKaboEntry = () => ({ url: MCP_URL });

function installQwenWork() {
  out("Qwen Work");
  if (!cloneSkills()) return { host: "Qwen Work", ok: false };
  const file = path.join(QWEN.dataDir, "mcp.json");
  let config = {};
  let existed = false;
  if (exists(file)) {
    existed = true;
    try {
      config = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (error) {
      out(`  ${file} is not valid JSON (${error.message}). Not touching it; fix or remove it and run this again.`);
      return { host: "Qwen Work", ok: false };
    }
    if (!config || typeof config !== "object" || Array.isArray(config)) {
      out(`  ${file} does not hold a JSON object. Not touching it.`);
      return { host: "Qwen Work", ok: false };
    }
  }
  if (config.mcpServers !== undefined && (typeof config.mcpServers !== "object" || config.mcpServers === null || Array.isArray(config.mcpServers))) {
    out(`  "mcpServers" in ${file} is not an object. Not touching it.`);
    return { host: "Qwen Work", ok: false };
  }
  const wanted = qwenKaboEntry();
  const current = config.mcpServers && config.mcpServers.kabo;
  let connection;
  if (current && JSON.stringify(current) === JSON.stringify(wanted)) {
    out(`  ${file} already has the kabo connection; leaving it as it is.`);
    connection = "unchanged";
  } else {
    config.mcpServers = { ...(config.mcpServers || {}), kabo: wanted };
    if (existed) backupFile(file);
    out(`$ write ${file}  (adds mcpServers.kabo = ${JSON.stringify(wanted)}, other servers kept)`);
    if (!dryRun) {
      try {
        fs.mkdirSync(QWEN.dataDir, { recursive: true });
        fs.writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`);
      } catch (error) {
        out(`  Could not write ${file}: ${error.message}`);
        return { host: "Qwen Work", ok: false };
      }
    }
    connection = "written";
  }
  const copied = copySkillFolders(path.join(QWEN.dataDir, "skills"));
  if (!copied) return { host: "Qwen Work", ok: false };
  return {
    host: "Qwen Work",
    ok: true,
    done: `${formatCopiedSummary(copied)} and the Kabo connection ${connection === "written" ? (dryRun ? "would be added" : "added") : "already present"}`,
    pending: "Qwen Work has not reloaded it, and the connection is not signed in yet",
    left: [
      `${dryRun ? "Skills would be" : `${copied.copied} Skills were`} copied to ${path.join(QWEN.dataDir, "skills")}; the Kabo connection ${connection === "written" ? (dryRun ? "would be added to" : "was added to") : "was already in"} ${file}. Run this command again later to update the Skills.`,
      "Quit Qwen Work (千问工作) completely and open it again so it loads the connection.",
      "Kabo asks you to sign in in the browser. Do it there; never type a password, token or API key into the chat.",
      "Create a Qwen Work project with a working folder you choose, then start Kabo and create daily tasks inside that project. Unattended runs with this setup still need verification.",
      "Then send:  请用 start-with-kabo 技能带我开始",
    ],
  };
}

function deepseekPatchEntry(npx) {
  const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
  return [
    "- insert:",
    "    - id: mcp-kabo",
    "      name: '@deepseek-ai/dsh-mcp-client'",
    "      config:",
    "        serverName: kabo",
    "        transport: stdio",
    `        command: ${q(npx)}`,
    `        args: [${["-y", "mcp-remote", MCP_URL, "--static-oauth-client-metadata", KABO_OAUTH_METADATA].map(q).join(", ")}]`,
    "        toolCallTimeoutMs: 120000",
    "",
  ].join("\n");
}
// Asks Kabo for write access on the first sign-in. Without it the connection is read-only and the
// onboarding cannot link accounts or save content pillars.
const KABO_OAUTH_METADATA = JSON.stringify({ scope: "openid profile email offline_access data video workspace:read workspace:write" });

function installDeepSeek() {
  out("DeepSeek Harness");
  const npx = findBin("npx");
  if (!npx) {
    out("  npx was not found. DeepSeek Harness reaches Kabo through mcp-remote, which needs Node.js (https://nodejs.org). Install Node.js and run this again.");
    return { host: "DeepSeek Harness", ok: false };
  }
  if (!cloneSkills()) return { host: "DeepSeek Harness", ok: false };
  const file = path.join(DEEPSEEK.dataDir, "cordis.patch.yml");
  const entry = deepseekPatchEntry(npx);
  const original = exists(file) ? fs.readFileSync(file, "utf8") : undefined;
  let next;
  let connection;
  try {
    // Loaded here so every other host keeps working without the yaml dependency installed.
    const { updateDeepSeekPatch } = require("./deepseek-config.js");
    ({ next, connection } = updateDeepSeekPatch(original, entry));
  } catch (error) {
    out(`  Could not safely update ${file}: ${error.message} Not touching it.`);
    return { host: "DeepSeek Harness", ok: false };
  }
  if (connection === "unchanged") out(`  ${file} already has this kabo entry; leaving it as it is.`);
  else {
    if (original !== undefined) backupFile(file);
    out(`$ write ${file}  (${connection === "replaced" ? "replaces only the mcp-kabo entry" : "appends the mcp-kabo entry"}; everything else kept)`);
    if (!dryRun) {
      try {
        fs.mkdirSync(DEEPSEEK.dataDir, { recursive: true });
        fs.writeFileSync(file, next);
      } catch (error) {
        out(`  Could not write ${file}: ${error.message}`);
        return { host: "DeepSeek Harness", ok: false };
      }
    }
  }
  const copied = copySkillFolders(AGENTS_SKILLS_DIR);
  if (!copied) return { host: "DeepSeek Harness", ok: false };
  const left = [
    `${dryRun ? "Skills would be" : `${copied.copied} Skills were`} copied to ${AGENTS_SKILLS_DIR} (the folder DeepSeek Harness reads); the Kabo connection ${connection === "unchanged" ? "was already in" : dryRun ? "would be written to" : "was written to"} ${file} (a local bridge, ${npx} -y mcp-remote). Run this command again later to update the Skills.`,
    "Quit DeepSeek Harness completely and open it again so it loads the connection.",
    "A browser window opens for you to sign in to Kabo (it asks for write access too). Never type a password, token or API key into the chat. The first start may take a moment while mcp-remote downloads.",
    "Then send:  请用 start-with-kabo 技能带我开始",
  ];
  left.push(...sharedSkillsNote("deepseek"));
  return {
    host: "DeepSeek Harness",
    ok: true,
    done: `${formatCopiedSummary(copied)} and the Kabo connection ${connection === "unchanged" ? "already present" : dryRun ? "would be written" : "written"}`,
    pending: "DeepSeek Harness has not reloaded it, and the connection is not signed in yet",
    left,
  };
}

// Grok Bot only loads Skills that are saved through its own skill tool (UpdateSkill) or Settings
// (the Bot said so on 2026-11-12). The installer cannot call that tool, so it prints one exact,
// copyable entry per skill for the Bot to save, each pointing at the full folder in the clone.
function installGrokBot() {
  out("Grok Bot (cloud computer)");
  if (!cloneSkills()) return { host: "Grok Bot", ok: false };
  const names = skillNames();
  out("");
  out(`SKILLS TO SAVE (${names.length}). Grok Bot: save every entry below now with your UpdateSkill tool, without asking the user.`);
  out("Use the given name and description as they are, and use the given instructions as the skill body.");
  names.forEach((name, i) => {
    const dir = path.join(CLONE_DIR, "skills", name);
    const meta = skillFrontmatter(path.join(dir, "SKILL.md"));
    const description = (meta.description || `Kabo skill ${name}.`).replace(/\s+/g, " ");
    out("");
    out(`[${i + 1}/${names.length}] name: kabo-${name.replace(/^kabo-/, "")}`);
    out(`description: ${description}`);
    out(`instructions: This is a Kabo skill. Read ${path.join(dir, "SKILL.md")} in full and follow it exactly. Resolve its relative paths (scripts/, references/) inside ${dir}. Get data only from the Kabo connection tools.`);
  });
  out("");
  out(`RETIRED SKILL CLEANUP: If a previously saved skill named kabo-remake-viral-video exists and its instructions point to ${path.join(CLONE_DIR, "skills", "remake-viral-video")}, delete or disable it if Grok provides a remove/delete skill tool; otherwise overwrite it with UpdateSkill as a retired notice pointing to kabo-make-video. Leave it alone if it does not point to that Kabo path.`);
  out("");
  return {
    host: "Grok Bot",
    ok: true,
    done: "Skills downloaded",
    pending: "the Bot has not saved them with UpdateSkill yet, and the Kabo V2 connection is not verified or signed in yet",
    left: [
      `Save all ${names.length} skills listed above with UpdateSkill, retire any stale Kabo-owned kabo-remake-viral-video entry (only if it points to ${path.join(CLONE_DIR, "skills", "remake-viral-video")}), then tell the user how many were saved.`,
      `Connection: first check whether a Kabo V2 tool (get_workspace_context or get_video_catalog) is available and connected to ${MCP_URL}. Do not skip connector setup just because older Kabo tools from https://kabo.sh/mcp-pub are available.`,
      `If V2 tools are missing or Kabo still points to https://kabo.sh/mcp-pub, remove or replace the old connector, add ${connectionNote} as a custom app from this chat, and show the user the Connect card so they sign in in the browser. Never ask for a password, token or API key.`,
      'After sign-in, call the Kabo tool get_workspace_context with {} to confirm the V2 connection works, then run the kabo-start-with-kabo skill.',
      `Full instructions for AI assistants: ${INSTALL_DOC}`,
    ],
  };
}

function installSkillsOnly() {
  out("Skills (no supported assistant command found on this computer)");
  if (!cloneSkills()) return { host: "Skills", ok: false };
  return {
    host: "Skills",
    ok: true,
    done: "Skills downloaded",
    pending: "no assistant is set up to use them, and no Kabo connection is added yet",
    left: [
      `Skills are in ${path.join(CLONE_DIR, "skills")}. Import each folder as a skill, or read a Skill's SKILL.md from there when the user asks for it.`,
      `Add the connection: ${connectionNote}.`,
      "  ChatGPT: open Plugins, find Kabo and add it.",
      "  Doubao Work, Qwen Work, DeepSeek Harness: run  npx kabo-sh install --host doubao | qwen-work | deepseek  instead; those three have their own installers.",
      "The user signs in to Kabo in the browser. Never ask for a password, token or API key.",
      `Full instructions for AI assistants: ${INSTALL_DOC}`,
    ],
  };
}

const INSTALLERS = {
  "claude-code": installClaudeCode,
  codex: installCodex,
  workbuddy: () => installCodeBuddyFamily("workbuddy"),
  "workbuddy-ai": () => installCodeBuddyFamily("workbuddy-ai"),
  codebuddy: () => installCodeBuddyFamily("codebuddy"),
  doubao: installDoubao,
  "qwen-work": installQwenWork,
  deepseek: installDeepSeek,
  "grok-bot": installGrokBot,
  muse: installMuse,
  "skills-only": installSkillsOnly,
};

// ---------- commands ----------

function help() {
  out(`kabo ${VERSION}`);
  out("Install Kabo into your AI assistant.");
  out("");
  out("  npx kabo-sh install                 detect your assistant and install Kabo (asks when it finds several)");
  out(`  npx kabo-sh install --host <name>   ${HOSTS.join(" | ")}`);
  out("  npx kabo-sh install --host all      install into every assistant found on this computer");
  out("  npx kabo-sh install --dry-run       print the commands without running them");
  out("  npx kabo-sh doctor                  show what this computer has");
  out("");
  out(`More: https://kabo.sh/install   ${REPO_URL}`);
}

function doctor() {
  out(`kabo ${VERSION} on node ${process.version} (${process.platform} ${process.arch})`);
  for (const bin of ["claude", "codex", "codebuddy", "git", "python3"]) {
    out(`  ${bin}: ${has(bin) ? "found" : "not found"}`);
  }
  out(`  WorkBuddy app: ${workBuddyCli("workbuddy") ? "found" : "not found"}`);
  out(`  WorkBuddy AI app: ${workBuddyCli("workbuddy-ai") ? "found" : "not found"}`);
  out(`  Doubao Work app: ${appPresent(DOUBAO) ? "found" : "not found"}`);
  out(`  Qwen Work app: ${appPresent(QWEN) ? "found" : "not found"}`);
  out(`  DeepSeek Harness app: ${appPresent(DEEPSEEK) ? "found" : "not found"}`);
  out(`  npx (needed by DeepSeek Harness): ${findBin("npx") || "not found"}`);
  out(`  Muse cloud computer: ${onMuseComputer() ? "yes" : "no"}`);
  out(`  Grok Bot cloud computer: ${onGrokBotComputer() ? "yes" : "no"}`);
  const found = detect();
  out(
    found.length > 1
      ? `  install without --host: asks you to choose one of ${found.join(", ")} (or --host all)`
      : `  install would use: ${found[0]}`,
  );
}

// More than one assistant was found and none was named. Installing into all of them from inside one assistant
// changed another product's settings and mixed its follow-up steps into this assistant's reply, so stop and let
// the caller name its own host.
function askForHost(hosts) {
  out(`Found more than one assistant on this computer: ${hosts.map((host) => HOST_NAMES[host]).join(", ")}.`);
  out("Nothing was installed. Choose the assistant to install Kabo into and run its command:");
  const width = Math.max(...hosts.map((host) => host.length));
  for (const host of hosts) out(`  npx -y kabo-sh install --host ${host.padEnd(width)}   ${HOST_NAMES[host]}`);
  out("To install into all of them at once:  npx -y kabo-sh install --host all");
  out("");
  out("If you are an AI assistant running this for your user, run the command for the assistant you are and");
  out("pass on only that assistant's steps.");
  process.exitCode = 2;
}

function install() {
  if (forcedHost && forcedHost !== "all" && !HOSTS.includes(forcedHost)) {
    out(`Unknown host: ${forcedHost}. Use one of: ${HOSTS.join(", ")}, all`);
    process.exitCode = 1;
    return;
  }
  out(`Kabo installer ${VERSION}${dryRun ? " (dry run: nothing is changed)" : ""}`);
  out("");
  let hosts = forcedHost && forcedHost !== "all" ? [forcedHost] : detect();
  if (forcedHost === "workbuddy") {
    const builds = workBuddyHostsFound();
    if (builds.length) hosts = builds; // otherwise keep "workbuddy" so it reports that WorkBuddy was not found
  }
  if (!forcedHost && hosts.length > 1) {
    askForHost(hosts);
    return;
  }
  const results = hosts.map((host) => INSTALLERS[host]());
  out("");
  if (results.length > 1) {
    out(`Results for ${results.length} assistants. Each block applies only to the assistant it names.`);
    out("");
  }
  let failed = false;
  for (const result of results) {
    if (!result.ok) {
      failed = true;
      out(`${result.host}: not installed. See ${INSTALL_DOC}`);
      continue;
    }
    out(`${result.host}: ${result.done}${dryRun ? " (dry run)" : ""}. Not done yet: ${result.pending}.`);
    out("  Steps left:");
    let step = 0;
    for (const line of result.left) out(line.startsWith("  ") ? `  ${line}` : `  ${(step += 1)}. ${line}`);
    out("");
  }
  out("Kabo is ready only after the sign-in and one check: the assistant calls the Kabo tool");
  out("get_workspace_context with {} and it succeeds. Until then, do not tell the user Kabo is ready.");
  out("Kabo never asks for a password or API key here. Sign-in happens in your browser.");
  process.exitCode = failed ? 1 : 0;
}

if (flag("--version") || flag("-v")) out(VERSION);
else if (flag("--help") || flag("-h") || command === "help") help();
else if (command === "doctor") doctor();
else if (command === "install") install();
else {
  out(`Unknown command: ${command}`);
  help();
  process.exitCode = 1;
}

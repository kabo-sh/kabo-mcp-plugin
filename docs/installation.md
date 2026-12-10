# Installing, updating and removing Kabo

This is the full installation reference. For the short version, see the [README](../README.md#install).
An AI assistant installing Kabo for its user should follow [INSTALL.md](../INSTALL.md) instead.

## Current release

This branch prepares **Plugin V2 (`2.0.0-alpha.1`)** for the V2 MCP endpoint (`https://kabo.sh/mcp`). Until
2.0 is promoted to `stable`, the `stable` branch continues to serve the 1.x line on `/mcp-pub` (see
[GitHub Releases](https://github.com/kabo-sh/kabo-mcp-plugin/releases) for published tags and ZIPs).
Version 1.0.0 reset the public release numbering while retaining the latest implementation. Earlier version
history and source Skill versions remain separate. OpenAI marketplace review and production acceptance
remain separate from GitHub releases.

<a id="skills-only-skills-cli"></a>

## Skills only

The MCP connection provides data tools. Skills add the research workflows your AI host runs with
those tools. Connecting MCP does not install Skills automatically. If the full Kabo plugin is
already installed, it includes all bundled Skills; installing them again can produce duplicate entries.

Official repository: **https://github.com/kabo-sh/kabo-mcp-plugin**.

Kabo Skills can be used by compatible agents on your computer, in a remote workspace or in the
cloud. The agent environment must load `SKILL.md` and its bundled files, run the required scripts
with Python 3, and use your authorized Kabo MCP connection. Compatibility depends on these
capabilities, not on whether the interface is a desktop app or a web page. Codex, Claude Code and
Cursor are examples, not an exclusive support list. See the host's Skills loading and execution
instructions and the [workflow requirements](#requirements-and-connection).

Choose Git, ZIP or the optional skills CLI according to your environment and preference.

<a id="check-2x"></a>

**Check the Skills are 2.x before connecting `https://kabo.sh/mcp`.** Only Plugin 2.x Skills call the
V2 tools; 1.x Skills call retired video tools that `/mcp` does not serve, and `stable` holds 1.x until the
2.0 release reaches it. For every manual method below, verify **both** fields in the checkout, ZIP or ref
you install from:

1. `version` in `.claude-plugin/plugin.json` starts with `2.`; and
2. `mcpServers.kabo.url` in `.mcp.json` is `https://kabo.sh/mcp` (rejecting both 1.x bundles on `/mcp-pub`
   and legacy pre-renumbering `2.0.0` bundles on `/mcp-directory`).

Continue only when both checks pass; otherwise install an explicit `v2.*` release tag instead, or stay on
1.x with that release's own instructions and connection (the previous installer,
`npx kabo-sh@0.0 install --host doubao` or another host, does this for the hosts it supports). The
`kabo-sh` 0.1 installer applies the same two-part check and refuses 1.x or wrong-endpoint bundles.

When moving a manual copy from 1.x to 2.x, inspect the retired `remake-viral-video` folder (Muse:
`kabo-remake-viral-video`) before deleting it: remove only that folder, only when its `SKILL.md` has
`name: remake-viral-video` and names the Kabo MCP server, and only after confirming it holds nothing but
Kabo's own files (`SKILL.md`, `references/`, `scripts/`) and no symlinks. If it contains your own notes
or custom files, leave it in place for manual review; `kabo-make-video` replaces it. Leave every other
folder alone, and do not overwrite an active Skill folder that holds local edits without checking it first.

### Option 1: Clone the GitHub repository

In the workspace where your agent can access Skill files:

```sh
git clone --branch stable --single-branch https://github.com/kabo-sh/kabo-mcp-plugin.git
```

Run the [2.x check](#check-2x) on the clone (use `--branch v2.<x>.<y>` instead while `stable` is 1.x).
Configure your agent to load the complete Skill folders under `kabo-mcp-plugin/skills/`, or copy or
import those folders into its supported Skills location. Keep all scripts, references and assets.
Cloning alone does not register Skills with the agent. If your Kabo MCP connection already uses
`https://kabo.sh/mcp`, keep it and its sign-in. If you are upgrading from 1.x, your connection still points
to `https://kabo.sh/mcp-pub`, which the 2.x Skills cannot use: change the Kabo MCP server address to
`https://kabo.sh/mcp`, then disconnect and reconnect so the host runs a fresh V2 OAuth sign-in.

For a clone on `stable`, update from its parent directory with:

```sh
git -C kabo-mcp-plugin pull --ff-only
```

and run the 2.x check again.

If you copied or imported the Skill folders elsewhere, replace those copies as well. Git and ZIP
installations are not tracked by the skills CLI updater.

### Option 2: Use the skills CLI (npx)

The [skills CLI](https://github.com/vercel-labs/skills) is an optional installer. You can also clone
the GitHub repository or download a ZIP. Choose whichever method fits your environment and preference.

Pick a 2.x ref first: a `v2.*` release tag, or `stable` only after the [2.x check](#check-2x) passes
on it. After connecting `https://kabo.sh/mcp` and signing in, run this in your project directory:

```sh
npx skills add 'kabo-sh/kabo-mcp-plugin#<2.x ref>' --skill '*'
```

Select your agent in the installer. Examples of explicit CLI targets are listed below; this is not
a complete list of agents that can use Kabo Skills. Use Git or ZIP for compatible environments that
the CLI does not target.

| Agent | Option |
| --- | --- |
| Codex | `--agent codex` |
| Claude Code | `--agent claude-code` |
| Cursor | `--agent cursor` |

The command installs all bundled Skills with their scripts and resources. It does not add an MCP
connection or change your Kabo sign-in. **Upgrading from 1.x: do not keep your existing `/mcp-pub`
connection.** Change the Kabo MCP server address to `https://kabo.sh/mcp` and reconnect, so the host runs a
fresh V2 OAuth sign-in; the 2.x Skills call tools only that address has. A connection that already uses
`https://kabo.sh/mcp` can stay as it is. If you have not connected yet, follow the
[MCP setup guide](https://kabo.sh/docs/mcp#connect). For Codex, the command is
`codex mcp add kabo --url https://kabo.sh/mcp`; to sign in again later, use
`codex mcp login kabo`.

Installation defaults to the current project. Add `-g` to install for all projects. For Codex, these
locations are `.agents/skills/` and `~/.agents/skills/`, respectively; other hosts use their own
supported locations. Run `npx skills list` (or `npx skills list -g`) to see the installation, then
start a new host session to load it.

### CLI versions and updates

The CLI records the source ref and a content hash in `skills-lock.json`, or in its global lock file
for `-g`. The repository's `skills.lock.json` is a separate record of the original Skill sources.

- `#stable` follows published releases (pair it with `/mcp` only once it is 2.x). It advances only after a release; installed files stay as
  they are until you run an installation or update command.
- `#v2.<x>.<y>` (a 2.x tag) pins one release. Updating does not switch to a newer tag; install the new tag explicitly.
- Without a ref, the CLI follows `main`, which includes unreleased changes.

See [GitHub Releases](https://github.com/kabo-sh/kabo-mcp-plugin/releases) for new versions and release
notes. To update installed Skills, choose the scope explicitly:

```sh
npx skills update -p
```

Use `npx skills update -g` for global installations. These commands update all tracked Skills in that
scope, including other sources. To refresh only Kabo, rerun the `skills add` command above with the
same agent and project/global scope.

**`skills check` is not a read-only check in CLI 1.7.4.** It runs the same update logic as `update` and
can replace installed files. Use the release page to read about updates without changing your
installation. See the [CLI 1.7.4 implementation](https://github.com/vercel-labs/skills/blob/v1.7.4/src/cli.ts#L420).

### Option 3: Download a ZIP

The [latest release](https://github.com/kabo-sh/kabo-mcp-plugin/releases/latest) includes a ZIP and its
SHA-256 file. This is the full plugin package; use a 2.x ZIP (`kabo-2.*.zip`) with `https://kabo.sh/mcp`. For manual Skills-only installation, extract it and
copy or import each complete directory under `skills/` into your agent's supported Skills location, including
all scripts, references and assets. Copying only `SKILL.md` is insufficient. Manual copies are not
tracked by the skills CLI updater.

The CLI collects anonymous usage data; set `DISABLE_TELEMETRY=1` to turn it off.

Installing the ten Skills of release 1.0.2 and their discovery by Codex 0.164 were checked on October 27, 2026. Kabo
sign-in and a complete Skill run through this method still need testing, as do other agents. See
[requirements and connection](#requirements-and-connection) for evidence downloads and local video
requirements.

## Installation and authentication

This repository also serves as a Claude Code and Codex marketplace. Each listing points to the same
`kabo` plugin at the repository root.

Hosts fetch the repository through local, noninteractive `git`.

| Host | Marketplace | Plugin ID |
| --- | --- | --- |
| Claude Code | `kabo-mcp-plugin` | `kabo@kabo-mcp-plugin` |
| Codex | `kabo-plugin-openai` | `kabo@kabo-plugin-openai` |

The marketplace names differ because existing Codex installations already reference
`kabo-plugin-openai`. Renaming it would break those references.

### Claude Code

In Claude Code 2.1.275 or later:

```text
/plugin install kabo --marketplace kabo-sh/kabo-mcp-plugin
```

Or add the marketplace first:

```text
/plugin marketplace add kabo-sh/kabo-mcp-plugin
/plugin install kabo@kabo-mcp-plugin
```

The terminal equivalents are `claude plugin marketplace add kabo-sh/kabo-mcp-plugin` and
`claude plugin install kabo@kabo-mcp-plugin`. If `kabo-mcp-plugin` was already added earlier, refresh it
first (`/plugin marketplace update kabo-mcp-plugin` or `claude plugin marketplace update kabo-mcp-plugin`),
confirm the installed bundle passes the [2.x check](#check-2x), and reconnect through `/mcp` if upgrading
from Kabo 1.x (`/mcp-pub`). If you do not have a GitHub SSH key, set
`CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1` to clone over HTTPS.
For development, use `claude --plugin-dir <plugin-root>` to load the working directory directly.

Claude Code has no install-time event, so the plugin registers one `SessionStart` hook
(`hooks/hooks.json`). In the first session after installing, it asks Claude to offer
`/kabo:find-what-works` when you send your first message; it never starts anything on its own, and
it is shown only once (a marker in the plugin's data folder records that it was offered). Run
`/kabo:find-what-works` at any time to start it yourself, or `/kabo:start-with-kabo` to set up your own
account. The hook is read only from this
repository's Claude Code install; the release ZIP and other hosts do not contain it.

### Codex

Codex 0.163 supports GitHub marketplace sources (`owner/repo[@ref]`, HTTPS or SSH):

```sh
codex plugin marketplace add kabo-sh/kabo-mcp-plugin
codex plugin add kabo@kabo-plugin-openai
```

If `kabo-plugin-openai` is already listed in `codex plugin marketplace list`, refresh it instead of running
`marketplace add` again: run `codex plugin marketplace upgrade kabo-plugin-openai` for a GitHub source, or
`git pull` in a local clone, confirm the bundle passes the [2.x check](#check-2x), then run
`codex plugin add kabo@kabo-plugin-openai` again. Codex caches plugins by version. Only one marketplace
can have this name; to switch from a local source to GitHub, remove the old listing with
`codex plugin marketplace remove kabo-plugin-openai`, then add the new source.

### ChatGPT Plugins directory

When installing Kabo from the ChatGPT Plugins directory, there is no local checkout to inspect. After
adding Kabo and signing in, verify independently that you are on Plugin V2: confirm Kabo is connected to
`https://kabo.sh/mcp` and exposes V2 tools and workflows (`get_workspace_context`, `get_video_catalog`, and
`kabo-make-video`). Cloud-only workflows (`kabo-make-video` and MCP Prompts) work directly in ChatGPT without
a local shell; script-based research Skills require a host with Python 3 and workspace file access.

Starting with 2.0, Kabo declares `find-what-works` as its native Codex onboarding Skill; it needs no
account linking, local files or scripts. After installation, run Setup in the plugin interface to begin. Codex opens it in a new
conversation, or in the existing conversation when you installed the plugin there. A terminal
`codex plugin add` installs the plugin; to begin the conversation yourself, ask Codex to
"Use Kabo to get me started."

Kabo data tools use your Kabo data allowance. Codex asks for approval on each call by default. If you
want to approve these calls in advance, add this to `~/.codex/config.toml`:

```toml
[plugins."kabo@kabo-plugin-openai".mcp_servers.kabo]
default_tools_approval_mode = "approve"
```

This configuration has been tested. The equivalent command-line `-c` override did not work for the
plugin ID containing `@`.

### Doubao Work, Qwen Work, DeepSeek Harness and WorkBuddy

`npx -y kabo-sh install --host doubao | qwen-work | deepseek | workbuddy` installs into that one assistant
(kabo-sh 0.0.5 or later; without `--host` it asks when it finds several assistants). WorkBuddy is handled
through its bundled CodeBuddy command line; afterwards quit WorkBuddy completely and open it again, then
click Trust on Kabo in WorkBuddy's connector management and sign in. `--host workbuddy` also covers the
international build, WorkBuddy AI (a separate app with settings in `~/.workbuddy-ai`; macOS only for now). The manual steps are the same as in
[INSTALL.md](../INSTALL.md#doubao-work-qwen-work-deepseek-harness-and-workbuddy):

| Host | Skills folder | Connection |
| --- | --- | --- |
| Doubao Work | `~/.agents/skills` (every Skill folder in full, from a checkout that passed the [2.x check](#check-2x)) | Added by hand: Plugins, Skills and Workbench, then Manage, Connectors, Add, Custom connector; type HTTP, address `https://kabo.sh/mcp`, no headers. Doubao Work then asks to authorize in the browser. |
| Qwen Work | `~/.qwenworkcn/skills` (2.x Skills only) | `~/.qwenworkcn/mcp.json` with `{"mcpServers":{"kabo":{"url":"https://kabo.sh/mcp"}}}`, then restart and sign in in the browser. |
| DeepSeek Harness | `~/.agents/skills` (2.x Skills only) | A local `mcp-remote` bridge entry in `~/.dsh/profiles/desktop/cordis.patch.yml` (never `cordis.yml`); see INSTALL.md for the entry. It requests `workspace:write`, and Kabo granted it on first sign-in. |
| WorkBuddy | Its Skills folder, filled by the install command | Confirm Kabo points to `https://kabo.sh/mcp` (replace any older `/mcp-pub` entry), click Trust in connector management, then sign in. |

Start with a message that names the Skill, for example "Please use the find-what-works skill to get me
started"; Doubao Work runs a Skill only when it is named, and Qwen Work picks it from a natural request only some of the time. `~/.agents/skills` is also read by Codex, so a
user with Kabo installed in Codex sees the Skills twice. A fresh V2 authorization to `https://kabo.sh/mcp`
requests read and write access (`workspace:read` and `workspace:write`). A V1 connection on `/mcp-pub`
cannot power 2.x Skills and needs a fresh V2 authorization to `https://kabo.sh/mcp`; a `/mcp` connection
that is merely missing `workspace:write` stays read-only until you reconnect (Start With Kabo checks
`granted_scopes` and offers one reconnection; see [write-access.md](../skills/start-with-kabo/references/write-access.md)).
Not yet confirmed on each real host. These hosts create a new working folder for every conversation,
so the Skills keep their library in `~/kabo-workspace` (see [workspace.md](workspace.md)); Qwen Work is the exception and needs a project with a working folder.

### Cursor

Place the extracted package in a supported local plugin directory and reload it. The package uses the
portable format; installation in Cursor still needs to be tested.

### Validation status

Use `claude plugin validate <plugin-root>` to check the Claude Code manifest and marketplace. Codex
metadata is covered by portable-schema and package tests. Under the old version numbering, 3.1.0
passed an end-to-end YouTube video-analysis run in Codex 0.163. That historical result does not replace
acceptance testing for the current release; record results against the exact candidate commit and ZIP.

### Requirements and connection

The script-based research workflows need Python 3 and workspace file access; cloud-only Skills such as
`kabo-make-video` run on Kabo's servers and need no local Python or file access. Local video analysis also needs ffmpeg and
ffprobe. Full evidence normally arrives through download links valid for 10 minutes on
`storage.googleapis.com`. The scripts download it and check its size and SHA-256. If downloads are
unavailable, the host must be able to export complete tool results for the `stage` fallback.
Sandbox network behavior still needs testing in each host. ChatGPT and Claude.ai web environments
require separate validation of these capabilities; a local installation does not establish web support.
A successful build also does not establish source-distribution rights or marketplace approval.

The only connection is `https://kabo.sh/mcp`. Follow the host's OAuth flow on first use
(or during installation in Codex). The host manages login, refresh and revocation. Plugin 2.0 and later
connect to the V2 resource `https://kabo.sh/mcp`; the 1.x releases stay on `/mcp-pub`, which Kabo keeps serving
for them. The former `/mcp-directory` endpoint was removed and has returned 404 since October 22, 2026.
If `https://kabo.sh/mcp` is unavailable, report the failure rather than switching endpoints or reusing a token
issued for another audience.

**Repeated `invalid_token` errors after connecting:** the host may have omitted
`resource=https://kabo.sh/mcp` (RFC 8707) and obtained a token for another Kabo endpoint.
Disconnect and reconnect Kabo through the host so it uses
`https://kabo.sh/.well-known/oauth-protected-resource/mcp`. Do not paste a token manually or alter
requests to bypass authentication. Tokens issued for `/mcp-pub` or the removed `/mcp-directory` endpoint
do not work here. The 401 response's `authorization_hint` and `WWW-Authenticate` error description provide
the same guidance.

Each research run uses a separate local directory and saves complete MCP results. Do not reconstruct
truncated evidence or read the host's credentials or session logs. Follow the steps in each Skill.

**Claude Code is authorized interactively, but `claude -p` says authentication is needed:** an old
`plugin:kabo:kabo` entry in `~/.claude/mcp-needs-auth-cache.json` may still mark it as `needs-auth` with
zero tools, even when `claude mcp list` says Connected. Remove only that entry, or wait for it to expire,
then retry. This host behavior was observed in Claude Code 2.1.308 on October 22, 2026.

**Frame images:** frame reads also request `delivery: "download"`. The script saves images in the run
directory, and the host opens those local files. Claude Code may store inline images in its own
session directory, outside the exportable result. If an entire result has no ready download, export
the full inline result and use `stage`. If only some artifacts are unavailable or the script cannot
access the network, read those artifacts again without `delivery`, then export and stage them.
Skills do not read the host's session or `tool-results` directories.

## Updating, uninstalling and rollback

Moving from a development version to 1.0.0 resets the version numbering while keeping the latest
implementation; see [CHANGELOG](../CHANGELOG.md). SemVer ranks both `1.0.0` and `2.0.0` below the former
pre-1.0.0 `3.x` versions, so do not rely on automatic upgrade detection from a legacy `3.x` install.
Refresh the marketplace, update the installation, and confirm that the host loads `2.x` on
`https://kabo.sh/mcp` (or `1.0.0`+ if staying on 1.x). If it retains the old version, uninstall the
plugin through the host and reinstall it. Keep research files and credentials intact. Host behavior
when moving to a lower version number still needs testing.

Normal update commands:

- Claude Code: `/plugin marketplace update kabo-mcp-plugin`, or
  `claude plugin update kabo@kabo-mcp-plugin` in the terminal.
- Codex: `codex plugin marketplace upgrade kabo-plugin-openai` for a GitHub source, or `git pull` for a
  local clone; then run `codex plugin add kabo@kabo-plugin-openai` again.

Moving from 1.x to 2.0 changes the connection and OAuth resource from `/mcp-pub` to `https://kabo.sh/mcp`:
reconnect Kabo once after updating so the host signs in for the new resource (data, video, workspace:read and
workspace:write). The video Skill changed too: `kabo-make-video` replaces `remake-viral-video`. Older
installations using `/mcp-directory` must update and reauthorize. The current package has twenty-three fixed Skills, downloads full evidence, and
stores raw tool results in each run's `host-results/` directory. The old dynamic menu, channel switch,
download cache and Node runner are no longer included. Validate in a separate workspace before
updating the existing `kabo` entry. Old research directories are not migrated or deleted automatically.

Do not roll back to any package from the **pre-1.0.0 numbering scheme** (its 3.x, 2.x and earlier
ZIPs, such as the old `2.0.0` built before the reset to 1.0.0). That legacy `2.0.0` is unrelated to
Plugin V2 `2.0.0` on `https://kabo.sh/mcp`; the legacy packages use the removed `/mcp-directory`
connection, which no longer works. Always verify both `.claude-plugin/plugin.json` (`2.x`) and `.mcp.json`
(`https://kabo.sh/mcp`); a legacy ZIP is recognizable by `/mcp-directory` in its `.mcp.json` or `mcp.json`. Fix current problems in a new release instead
of replacing signed content with an old package. Uninstall through the host to remove the plugin and
connection. Delete local research files only when the user asks.

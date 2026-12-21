# Installing, updating and removing Kabo

This is the full installation reference. For the short version, see the [README](../README.md#install).
An AI assistant installing Kabo for its user should follow [INSTALL.md](../INSTALL.md) instead.

## Current release

The current GitHub package release is [**1.0.54**](https://github.com/kabo-sh/kabo-mcp-plugin/releases/tag/v1.0.54),
packaged as `kabo-1.0.54.zip`. Version 1.0.0 reset the public release numbering while retaining the latest
implementation. Earlier version history and source Skill versions remain separate. OpenAI marketplace
review and production acceptance remain separate from this GitHub release.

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

### Option 1: Clone the GitHub repository

In the workspace where your agent can access Skill files:

```sh
git clone --branch stable --single-branch https://github.com/kabo-sh/kabo-mcp-plugin.git
```

Configure your agent to load the complete Skill folders under `kabo-mcp-plugin/skills/`, or copy or
import those folders into its supported Skills location. Keep all scripts, references and assets.
Cloning alone does not register Skills with the agent. Keep your existing Kabo MCP connection and
sign-in.

For a clone on `stable`, update from its parent directory with:

```sh
git -C kabo-mcp-plugin pull --ff-only
```

If you copied or imported the Skill folders elsewhere, replace those copies as well. Git and ZIP
installations are not tracked by the skills CLI updater.

### Option 2: Use the skills CLI (npx)

The [skills CLI](https://github.com/vercel-labs/skills) is an optional installer. You can also clone
the GitHub repository or download a ZIP. Choose whichever method fits your environment and preference.

After connecting `https://kabo.sh/mcp-pub` and signing in, run this in your project directory:

```sh
npx skills add 'kabo-sh/kabo-mcp-plugin#stable' --skill '*'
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
connection or change your Kabo sign-in. **Keep your existing Kabo connection.** If you have not
connected yet, follow the [MCP setup guide](https://kabo.sh/docs/mcp#connect). For Codex, the command is
`codex mcp add kabo --url https://kabo.sh/mcp-pub`; to sign in again later, use
`codex mcp login kabo --scopes openid,profile,email,offline_access,data,video,workspace:read,workspace:write`.

Installation defaults to the current project. Add `-g` to install for all projects. For Codex, these
locations are `.agents/skills/` and `~/.agents/skills/`, respectively; other hosts use their own
supported locations. Run `npx skills list` (or `npx skills list -g`) to see the installation, then
start a new host session to load it.

### CLI versions and updates

The CLI records the source ref and a content hash in `skills-lock.json`, or in its global lock file
for `-g`. The repository's `skills.lock.json` is a separate record of the original Skill sources.

- `#stable` follows published releases. It advances only after a release; installed files stay as
  they are until you run an installation or update command.
- `#v1.0.54` pins one release. Updating does not switch to a newer tag; install the new tag explicitly.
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
SHA-256 file. This is the full plugin package. For manual Skills-only installation, extract it and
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
`claude plugin install kabo@kabo-mcp-plugin`. If you do not have a GitHub SSH key, set
`CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1` to clone over HTTPS.
For development, use `claude --plugin-dir <plugin-root>` to load the working directory directly.

Claude Code has no install-time event, so the plugin registers one `SessionStart` hook
(`hooks/hooks.json`). In the first session after installing, it asks Claude to offer
`/kabo:kabo-get-started` when you send your first message; it never starts the setup on its own, and
it is shown only once (a marker in the plugin's data folder records that it was offered). Run
`/kabo:kabo-get-started` at any time to start the setup yourself. The hook is read only from this
repository's Claude Code install; the release ZIP and other hosts do not contain it.

### Codex

Codex 0.163 supports GitHub marketplace sources (`owner/repo[@ref]`, HTTPS or SSH):

```sh
codex plugin marketplace add kabo-sh/kabo-mcp-plugin
codex plugin add kabo@kabo-plugin-openai
```

If you already added `kabo-plugin-openai` from a local clone, run `git pull` there, then run
`codex plugin add kabo@kabo-plugin-openai` again. Codex caches plugins by version. Only one marketplace
can have this name; to switch to a GitHub source, remove the old listing with
`codex plugin marketplace remove kabo-plugin-openai`, then add the new source.

Starting with 1.0.46, Kabo declares `kabo-get-started` as its native Codex onboarding Skill. After
installation, run Setup in the plugin interface to begin the guided setup. Codex opens it in a new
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

Choose one command for your assistant. Without `--host`, kabo-sh 0.0.5 or later asks when it finds several assistants.

```sh
npx -y kabo-sh install --host doubao      # Doubao Work
npx -y kabo-sh install --host qwen-work   # Qwen Work
npx -y kabo-sh install --host deepseek    # DeepSeek Harness
npx -y kabo-sh install --host workbuddy   # WorkBuddy and WorkBuddy AI
```

For Doubao, Qwen and DeepSeek, the installer skips unmarked or locally edited Skill folders and lists their paths.
Review and move those folders aside before retrying if you want the bundled copies.

WorkBuddy is handled
through its bundled CodeBuddy command line; afterwards quit WorkBuddy completely and open it again, then
click Trust on Kabo in WorkBuddy's connector management and sign in. `--host workbuddy` also covers the
international build, WorkBuddy AI (a separate app with settings in `~/.workbuddy-ai`; macOS only for now). The manual steps are the same as in
[INSTALL.md](../INSTALL.md#doubao-work-qwen-work-deepseek-harness-and-workbuddy):

| Host | Skills folder | Connection |
| --- | --- | --- |
| Doubao Work | `~/.agents/skills` (every Skill folder in full, from branch `stable`) | Added by hand: Plugins, Skills and Workbench, then Manage, Connectors, Add, Custom connector; type HTTP, address `https://kabo.sh/mcp-pub`, no headers. Doubao Work then asks to authorize in the browser. |
| Qwen Work | `~/.qwenworkcn/skills` | `~/.qwenworkcn/mcp.json` with `{"mcpServers":{"kabo":{"url":"https://kabo.sh/mcp-pub"}}}`, then restart and sign in in the browser. |
| DeepSeek Harness | `~/.agents/skills` | A local `mcp-remote` bridge entry in `~/.dsh/profiles/desktop/cordis.patch.yml` (never `cordis.yml`); see INSTALL.md for the entry. It requests `workspace:write`, and Kabo granted it on first sign-in. |
| WorkBuddy | Its Skills folder, filled by the install command | Trust Kabo in connector management, then sign in. |

Start with a message that names the Skill, for example "Please use the kabo-get-started skill to get me
started"; Doubao Work runs a Skill only when it is named, and Qwen Work picks it from a natural request only some of the time. `~/.agents/skills` is also read by Codex, so a
user with Kabo installed in Codex sees the Skills twice. Since 2026-11-16 Kabo's
first sign-in challenge asks for read and write access, so a new connection in these hosts can link an account
and save pillars. A connection authorized earlier can still be read-only; Start With Kabo checks
`granted_scopes` and offers one reconnection ([write-access.md](../skills/kabo-get-started/references/write-access.md)).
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

The workflows need Python 3 and workspace file access. Local video analysis also needs ffmpeg and
ffprobe. Full evidence normally arrives through download links valid for 10 minutes on
`storage.googleapis.com`. The scripts download it and check its size and SHA-256. If downloads are
unavailable, the host must be able to export complete tool results for the `stage` fallback.
Sandbox network behavior still needs testing in each host. ChatGPT and Claude.ai web environments
require separate validation of these capabilities; a local installation does not establish web support.
A successful build also does not establish source-distribution rights or marketplace approval.

The only connection is `https://kabo.sh/mcp-pub`. Follow the host's OAuth flow on first use
(or during installation in Codex). The host manages login, refresh and revocation. Versions 1.0.0 and later keep
the `/mcp-pub` address introduced in the old 3.0.1 release. The former `/mcp-directory` endpoint was
removed and has returned 404 since October 22, 2026. Installations still using that address must update and reconnect. If `/mcp-pub` is unavailable,
report the failure rather than switching endpoints or reusing a token issued for another audience.

**Repeated `invalid_token` errors after connecting:** the host may have omitted
`resource=https://kabo.sh/mcp-pub` (RFC 8707) and obtained a token for another Kabo endpoint.
Disconnect and reconnect Kabo through the host so it uses
`https://kabo.sh/.well-known/oauth-protected-resource/mcp-pub`. Do not paste a token manually or alter
requests to bypass authentication. Tokens for `/mcp` or the removed `/mcp-directory` endpoint do not
work here. Once the corresponding server change is deployed, the 401 response's `authorization_hint`
and `WWW-Authenticate` error description provide the same guidance.

Each research run uses a separate local directory and saves complete MCP results. Do not reconstruct
truncated evidence or read the host's credentials or session logs. Follow the steps in each Skill.

**Claude Code is authorized interactively, but `claude -p` says authentication is needed:** an old
`plugin:kabo:kabo` entry in `~/.claude/mcp-needs-auth-cache.json` may still mark it as `needs-auth` with
zero tools, even when `claude mcp list` says Connected. Remove only that entry, or wait for it to expire,
then retry. This host behavior was observed in Claude Code 2.1.308 on October 22, 2026.

**Claude Code has both the `claude.ai` cloud connector and local `plugin:kabo:kabo`:** both point to
`https://kabo.sh/mcp-pub`, can shadow each other depending on session mode, and may be signed in to
different Kabo accounts. Run `/mcp` in Claude Code to check the active source and account, and keep only
one enabled.

**Codex is connected but a tool is missing.** Identify the missing tool, check enabled plugins that share the tool limit, and open a new task. Signing in again will not increase the limit.

**Codex disconnected or authorization expired:** reconnect once from the same host and the same
`CODEX_HOME`/config directory by running
`codex mcp login kabo --scopes openid,profile,email,offline_access,data,video,workspace:read,workspace:write`,
approve in the browser, and then open a new task (existing tasks continue without the Kabo tools).

**Slow responses behind a local HTTPS proxy:** if `HTTPS_PROXY` is set locally, append `kabo.sh` to
`NO_PROXY` and export it before starting the client (for example,
`export NO_PROXY="${NO_PROXY:+$NO_PROXY,}kabo.sh"`), then restart the client for it to take effect;
existing bypass entries are preserved and Kabo MCP requests connect directly (as a local reference
example, ~1 s direct vs ~5.5 s through a local proxy).

**Frame images:** frame reads also request `delivery: "download"`. The script saves images in the run
directory, and the host opens those local files. Claude Code may store inline images in its own
session directory, outside the exportable result. If an entire result has no ready download, export
the full inline result and use `stage`. If only some artifacts are unavailable or the script cannot
access the network, read those artifacts again without `delivery`, then export and stage them.
Skills do not read the host's session or `tool-results` directories.

## Updating, uninstalling and rollback

Moving from a development version to 1.0.0 resets the version numbering while keeping the latest
implementation; see [CHANGELOG](../CHANGELOG.md). SemVer ranks `1.0.0` below the former `3.x`
versions, so do not rely on automatic upgrade detection. Refresh the marketplace, update the
installation, and confirm that the host loads `1.0.0` or later. If it retains the old version, uninstall the
plugin through the host and reinstall it. Keep research files and credentials intact. Host behavior
when moving to a lower version number still needs testing.

Normal update commands:

- Claude Code: `/plugin marketplace update kabo-mcp-plugin`, or
  `claude plugin update kabo@kabo-mcp-plugin` in the terminal.
- Codex: `codex plugin marketplace upgrade kabo-plugin-openai` for a GitHub/Git source only (for a local
  clone, run `git pull` instead—`marketplace upgrade` errors on local clones); then run
  `codex plugin add kabo@kabo-plugin-openai` again.

The connection and OAuth resource stay at `/mcp-pub` when moving from the old 3.0.1 or 3.1.x versions.
Renumbering alone does not change authorization. Older installations using `/mcp-directory` must
reauthorize for `/mcp-pub`. The current package has twenty-two fixed Skills, downloads full evidence, and
stores raw tool results in each run's `host-results/` directory. The old dynamic menu, channel switch,
download cache and Node runner are no longer included. Validate in a separate workspace before
updating the existing `kabo` entry. Old research directories are not migrated or deleted automatically.

Do not roll back to 3.0.0 or earlier under the **old numbering scheme**, including the former 2.0.0
ZIP: their `/mcp-directory` connection no longer works. Fix current problems in a new release instead
of replacing signed content with an old package. Uninstall through the host to remove the plugin and
connection. Delete local research files only when the user asks.

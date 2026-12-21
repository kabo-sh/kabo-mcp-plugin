# Install Kabo (instructions for an AI assistant)

Your user asked you to install Kabo. Follow the section for the product you are running in, then go to
"After installing". This file is the whole procedure; you do not need anything else from this repository
to install.

Rules for every host:

- Kabo sign-in happens in the user's browser through OAuth. Never ask for, read, print or store a Kabo
  password, token or API key, and never paste a token into a request yourself.
- Stop and ask the user whenever a step needs their sign-in, their approval, or a permission prompt.
- Install only from `https://github.com/kabo-sh/kabo-mcp-plugin` and connect only to
  `https://kabo.sh/mcp-pub`. If either is unavailable, report the failure; do not switch to another
  address.
- Do not claim Kabo is installed until the check under "After installing" has passed.

What gets installed:

1. A connection to Kabo's remote MCP server, `https://kabo.sh/mcp-pub` (Streamable HTTP, OAuth with
   dynamic client registration, no API key). Ask for these permissions: `openid profile email
   offline_access data video workspace:read workspace:write`, with `resource=https://kabo.sh/mcp-pub`.
2. The Skill folders under `skills/` in this repository (branch `stable`). Each Skill is a folder with a
   `SKILL.md` and Python 3 scripts. Keep every file; `SKILL.md` alone is not enough.

## Updating existing installs

The plugin now exposes 13 task names. Use the [old-to-new mapping](docs/skill-routing.json) to update saved prompts and scheduled jobs. Old names have no aliases. The installer removes a previous managed folder after installing its replacement. Check any unmarked or locally edited folders it reports before retiring them manually. On hosts that store their own Skill entries, replace the old entries with the new names.

## Claude Code

```sh
claude plugin marketplace add kabo-sh/kabo-mcp-plugin
claude plugin install kabo@kabo-mcp-plugin
```

Then ask the user to run `/reload-plugins` (or start a new session), run `/mcp`, choose the Kabo server and
sign in (there is no `claude mcp` login subcommand). The plugin contains both the connection and the Skills. In the first new session, the plugin asks
Claude to offer the Kabo setup once; the user can also type `/kabo:kabo-get-started` at any time. If both the `claude.ai` cloud connector and the local `plugin:kabo:kabo` plugin are enabled (both connect to `https://kabo.sh/mcp-pub`, can shadow each other depending on session mode, and may use different Kabo accounts), run `/mcp` to check the active source and account and keep only one enabled.

## Codex and ChatGPT

Kabo is in the plugin directory that ChatGPT and Codex share. Ask the user to open Plugins, find Kabo and
add it. From a terminal:

```sh
codex plugin marketplace add kabo-sh/kabo-mcp-plugin
codex plugin add kabo@kabo-plugin-openai
```

The user signs in to Kabo when prompted, then opens a new task so the tools and Skills load. Codex's Setup entry point runs `kabo-get-started`. After a terminal install, the user can
also ask Codex to "Use Kabo to get me started." If an existing Codex connection expired, lost tools, or was connected before write access, reconnect once from the same host and the same `CODEX_HOME`/config directory with all permissions, finish browser authorization, and then open a new task (older tasks continue without the Kabo tools):

```sh
codex mcp login kabo --scopes openid,profile,email,offline_access,data,video,workspace:read,workspace:write
```

## Grok Bot

1. Connection. If Kabo appears under Connect apps, add it there. Otherwise add `https://kabo.sh/mcp-pub`
   as a custom app from this chat and show the user the Connect card; they sign in to Kabo in the browser.
2. Skills. On the Bot's computer:

   ```sh
   git clone --branch stable --single-branch https://github.com/kabo-sh/kabo-mcp-plugin.git ~/kabo-mcp-plugin
   ```

   Then import each folder under `~/kabo-mcp-plugin/skills/` as a private skill. If import is not
   available, keep the clone and read the Skill's `SKILL.md` from that folder whenever the user asks for
   it. To update later: `git -C ~/kabo-mcp-plugin pull --ff-only`.
3. Confirm that `python3 --version` works on the Bot's computer.

A Bot added from a template does not bring the connection or the scripts with it. Repeat steps 1 and 2
in the new Bot.

## Muse

Muse has no field for an MCP address. Use its custom connector flow:

1. Register Kabo as a custom connector that signs in with OAuth (authorization code with PKCE and dynamic
   client registration) against `https://kabo.sh/mcp-pub`, with the permissions listed above. Give the
   user the Connect card and wait for them to sign in and approve.
2. After sign-in, call Kabo over MCP from the connector (JSON-RPC over Streamable HTTP: `tools/list` and
   `tools/call`). Save each complete tool result to a file when a Skill asks for one.
3. Clone the repository on Muse's computer as in the Grok Bot section, and read a Skill's `SKILL.md` from
   the clone whenever the user asks for it.

Muse Code (the command-line agent): add a `streamable_http` server named `kabo` with the URL above to
`mcp_servers`, run `muse mcp login kabo`, and install the Skills with
`npx skills add 'kabo-sh/kabo-mcp-plugin#stable' --skill '*'`.

## Doubao Work, Qwen Work, DeepSeek Harness and WorkBuddy

On the user's computer, one command installs the Skills and the connection where the host allows it.
Always name the assistant you are running in with `--host`, so that Kabo is installed only there and the
installer prints only that assistant's remaining steps (kabo-sh 0.0.5 or later; without `--host` it
installs nothing when it finds several assistants on the computer and asks which one):

```sh
npx -y kabo-sh install --host doubao      # Doubao Work
npx -y kabo-sh install --host qwen-work   # Qwen Work
npx -y kabo-sh install --host deepseek    # DeepSeek Harness
npx -y kabo-sh install --host workbuddy   # WorkBuddy and WorkBuddy AI, each one found
```

The installer reports, for each assistant, what it did and what is not done yet. Pass on only the steps
for the assistant you are running in, and do not tell the user Kabo is ready until the check under
"After installing" has passed.

If it cannot run, do the steps below by hand. In every one of these hosts, the first message to the
assistant should name the Skill, for example "Please use the kabo-get-started skill to get me started":
Doubao Work runs a Skill only when it is named, and Qwen Work chose it from a natural request only some
of the time.

**Read-only connection.** A new Kabo authorization requests read and write access. An older grant
can still be read-only after a plugin update or token refresh. The Skills check `granted_scopes`
from `get_kabo_info`, offer one new browser authorization when writing is needed, and recheck the
permission afterward. The creator can keep reading without granting write access. Never call a
write tool to test it: Doubao Work can treat the refusal as a lost sign-in and drop the connection.
See [write-access recovery](skills/kabo-get-started/references/write-access.md) for host controls.

### Doubao Work

1. Skills: copy every Skill folder in full from branch `stable` of the repository into
   `~/.agents/skills`.
2. Connection, added by hand in the app: Plugins, Skills and Workbench, then Manage, then Connectors,
   then Add, then Custom connector. Choose type HTTP, address `https://kabo.sh/mcp-pub`, no headers.
   Doubao Work then asks to authorize and opens the browser; the user signs in there.

### Qwen Work

1. Skills: copy every Skill folder in full from branch `stable` into `~/.qwenworkcn/skills`.
2. Connection: put this entry in `~/.qwenworkcn/mcp.json` (merge it into any existing servers):

   ```json
   {"mcpServers":{"kabo":{"url":"https://kabo.sh/mcp-pub"}}}
   ```

3. Restart Qwen Work and sign in to Kabo in the browser when asked.
4. Create a Qwen Work project with a working folder the user chooses, and run the first session and the
   daily tasks inside it: Qwen Work lets a session write only inside its own working folder.

### DeepSeek Harness

1. Skills: copy every Skill folder in full from branch `stable` into `~/.agents/skills`.
2. Connection: DeepSeek Harness has no browser sign-in for remote servers, so use a local bridge.
   Add this entry to `~/.dsh/profiles/desktop/cordis.patch.yml` (never edit `cordis.yml`), with the
   absolute path of `npx` on this computer:

   ```yaml
   - insert:
       - id: mcp-kabo
         name: '@deepseek-ai/dsh-mcp-client'
         config:
           serverName: kabo
           transport: stdio
           command: /absolute/path/to/npx
           args: ['-y', 'mcp-remote', 'https://kabo.sh/mcp-pub', '--static-oauth-client-metadata', '{"scope":"openid profile email offline_access data video workspace:read workspace:write"}']
           toolCallTimeoutMs: 120000
   ```

3. Restart DeepSeek Harness and sign in to Kabo in the browser. With that scope argument Kabo grants
   write permission on first sign-in.

`~/.agents/skills` is shared by Doubao Work, DeepSeek Harness and Codex: installing for one of them also shows the
Kabo Skills in the others, which can use them only once Kabo is connected there. A user with Kabo installed in Codex
sees the Skills twice. The installer names the other assistants it finds.

### WorkBuddy

Run `npx -y kabo-sh install --host workbuddy`. It installs the Kabo plugin through the CodeBuddy command line
that ships inside WorkBuddy, into the app's own settings folder. The international build, WorkBuddy AI, is a
separate app (`WorkBuddy AI.app`, settings in `~/.workbuddy-ai`); the same command installs into every build it
finds, and `--host workbuddy-ai` installs into WorkBuddy AI only. WorkBuddy AI is found on macOS only for now.
Then ask the user, in the build they use, to:

1. Quit WorkBuddy completely and open it again, so it loads the plugin. No other assistant needs a restart.
2. Open WorkBuddy's connector management, click Trust on Kabo and sign in to Kabo in the browser. If Kabo
   already shows as connected, skip this step.
3. Send "Please use the kabo-get-started skill to get me started" after the check under "After installing"
   has passed.

By hand, add the Skills to WorkBuddy's Skills folder and the connection `https://kabo.sh/mcp-pub` as a
remote server, then do the same three steps.

## Any other assistant

You need three things: a remote MCP connection with OAuth, a workspace with files that you can read and
write, and Python 3. Add `https://kabo.sh/mcp-pub` as a remote MCP server, clone the repository as in the
Grok Bot section, and load the Skill folders from the clone.

## After installing

1. Check the connection: call the Kabo tool `get_research_capabilities` with an empty object. It uses no
   allowance. If it fails with an authentication error, ask the user to disconnect and reconnect Kabo; do
   not retry with a different address.
2. Tell the user in one sentence that Kabo is installed and which Skills are available.
3. Start the first session: follow the `kabo-get-started` Skill.

## Troubleshooting

- **Slow responses behind a local proxy:** if `HTTPS_PROXY` is set locally, append `kabo.sh` to `NO_PROXY` and export it before launching the client (for example, `export NO_PROXY="${NO_PROXY:+$NO_PROXY,}kabo.sh"`), then restart the client for it to take effect so existing bypasses stay intact and Kabo MCP calls connect directly (as a local reference example, ~1 s direct vs ~5.5 s through a local proxy).
- **Codex is connected but a tool is missing.** Identify the missing tool, check enabled plugins that share the tool limit, and open a new task. Signing in again will not increase the limit.
- **Codex disconnected or authorization expired:** from the same host and the same `CODEX_HOME`/config directory, run `codex mcp login kabo --scopes openid,profile,email,offline_access,data,video,workspace:read,workspace:write`, complete browser authorization, and open a new task (older tasks keep missing the Kabo tools).
- **Claude Code duplicate connectors:** if both the `claude.ai` cloud connector and local `plugin:kabo:kabo` are connected (both use `https://kabo.sh/mcp-pub`, can shadow each other depending on mode, and may use different accounts), open `/mcp` to check the active source and account and keep only one enabled.

# Install Kabo (instructions for an AI assistant)

Your user asked you to install Kabo. Follow the section for the product you are running in, then go to
"After installing". This file is the whole procedure; you do not need anything else from this repository
to install.

Rules for every host:

- Kabo sign-in happens in the user's browser through OAuth. Never ask for, read, print or store a Kabo
  password, token or API key, and never paste a token into a request yourself.
- Stop and ask the user whenever a step needs their sign-in, their approval, or a permission prompt.
- Install only from `https://github.com/kabo-sh/kabo-mcp-plugin` and connect only to
  `https://kabo.sh/mcp`. If either is unavailable, report the failure; do not switch to another
  address.
- Do not claim Kabo is installed until the check under "After installing" has passed.
- Never pair `https://kabo.sh/mcp` with Skills you have not verified as 2.x (see "Check the Skills are
  2.x" below). Skills from 1.x call retired tools that this address does not have.

What gets installed:

1. A connection to Kabo's remote MCP server, `https://kabo.sh/mcp` (Streamable HTTP, OAuth with
   dynamic client registration, no API key). Ask for these permissions: `openid profile email
   offline_access data video workspace:read workspace:write`, with `resource=https://kabo.sh/mcp`.
2. The Skill folders under `skills/` in this repository, version 2.x: a `v2.*` release tag, or branch
   `stable` once it holds 2.x. Each Skill is a folder with a `SKILL.md`, and most also have Python 3
   scripts; cloud-only Skills such as `kabo-make-video` have no scripts and need no local Python. Keep
   every file; `SKILL.md` alone is not enough.

### Check the Skills are 2.x (every manual install)

The `kabo-sh` 0.1 installer enforces this check automatically (for clones and locally inspectable plugin installs).
Whenever you clone, copy, update or import the Skills by hand — or verify a marketplace install — check **both** fields
before configuring `https://kabo.sh/mcp`:

1. Read `version` in `.claude-plugin/plugin.json` of the checkout the Skills came from: it must start with `2.`.
2. Read `mcpServers.kabo.url` in `.mcp.json`: it must be `https://kabo.sh/mcp` (this rejects both 1.x bundles on
   `/mcp-pub` and legacy pre-renumbering `2.0.0` bundles on `/mcp-directory`).
3. If either check fails (for example `1.0.70` while `stable` still holds 1.x), stop: do not copy those Skills and do
   not configure `https://kabo.sh/mcp`. Either fetch an explicit 2.x tag instead
   (`git clone --branch v2.<x>.<y> --single-branch …`, a tag listed under Releases), or follow the
   `INSTALL.md` inside that 1.x checkout, which installs 1.x with its own connection (or run the
   previous installer for your host, for example `npx kabo-sh@0.0 install --host doubao`). Tell the user which one you did.

When upgrading a copied install from 1.x, the retired `remake-viral-video` folder (Muse: `kabo-remake-viral-video`)
in the host's Skills folder is replaced by `kabo-make-video`. Inspect it before removing it: remove only that folder,
only when its `SKILL.md` has `name: remake-viral-video` and names the Kabo MCP server, and only after confirming it
holds nothing but Kabo's own files (`SKILL.md`, `references/`, `scripts/`) and no symlinks. If it contains anything
else, such as the user's notes or custom files, leave it in place and ask the user to review it. The `kabo-sh` 0.1
installer applies the same rule and prints a manual-review notice instead of deleting such a folder.

## Claude Code

```sh
claude plugin marketplace add kabo-sh/kabo-mcp-plugin
claude plugin install kabo@kabo-mcp-plugin
```

Then ask the user to run `/reload-plugins` (or start a new session), run `/mcp`, choose the Kabo server
(`https://kabo.sh/mcp`) and sign in. If the `kabo-mcp-plugin` marketplace was already added earlier, refresh it
first (`/plugin marketplace update kabo-mcp-plugin`) and confirm the installed bundle passes "Check the Skills are 2.x";
when upgrading from Kabo 1.x (`/mcp-pub`), reconnect through `/mcp` so Claude Code authorizes `https://kabo.sh/mcp`.
The plugin contains both the connection and the Skills. In the first new session, the plugin asks
Claude to offer once to show what is working in the user's niche or for their product; the user can also
type `/kabo:find-what-works` at any time.

## Codex and ChatGPT

Kabo is in the plugin directory that ChatGPT and Codex share. Ask the user to open Plugins, find Kabo and
add it. In ChatGPT (where local files are not inspectable), verify independently after signing in that Kabo
exposes V2 tools and workflows (`get_workspace_context`, `get_video_catalog`, and `kabo-make-video`) on
`https://kabo.sh/mcp`. From a terminal in Codex:

```sh
codex plugin marketplace add kabo-sh/kabo-mcp-plugin
codex plugin add kabo@kabo-plugin-openai
```

If `kabo-plugin-openai` is already listed in `codex plugin marketplace list`, upgrade it first
(`codex plugin marketplace upgrade kabo-plugin-openai` for a GitHub source, or `git pull` in a local clone — or
remove the old listing with `codex plugin marketplace remove kabo-plugin-openai` to switch to GitHub) and confirm
the bundle passes "Check the Skills are 2.x" before running `codex plugin add kabo@kabo-plugin-openai`.
The user signs in to Kabo when prompted, then opens a new task so the tools and Skills load. Starting
with 2.0, Codex's Setup entry point runs `find-what-works`, which needs no account linking. After a terminal install, the user can
also ask Codex to "Use Kabo to get me started." If Kabo was connected before (including on Kabo 1.x `/mcp-pub`
or with read-only permissions), sign in again with all permissions for `https://kabo.sh/mcp`:

```sh
codex mcp login kabo --scopes openid,profile,email,offline_access,data,video,workspace:read,workspace:write
```

## Grok Bot

Do step 2 (clone and check) first; add the connection in step 1 only once the Skills pass "Check the Skills are 2.x".

1. Connection. First check whether a Kabo V2 tool (`get_workspace_context` or `get_video_catalog`) is available
   and connected to `https://kabo.sh/mcp`; do not skip connector setup just because older Kabo tools from
   `https://kabo.sh/mcp-pub` are present. If V2 tools are missing or Kabo still points to `/mcp-pub`, remove or
   replace the old connector, add `https://kabo.sh/mcp` (via Connect apps if listed, or as a custom app from this
   chat) and show the user the Connect card; they sign in to Kabo in the browser.
2. Skills. On the Bot's computer:

   ```sh
   git clone --branch stable --single-branch https://github.com/kabo-sh/kabo-mcp-plugin.git ~/kabo-mcp-plugin
   ```

   Run "Check the Skills are 2.x" on `~/kabo-mcp-plugin` (if `stable` still holds 1.x, clone a `v2.*` release tag
   instead). Then import each folder under `~/kabo-mcp-plugin/skills/` as a private skill. When upgrading from 1.x,
   also retire any stale Kabo-owned `kabo-remake-viral-video` entry (delete or disable it if Grok supports removal,
   or overwrite it with a short notice pointing to `kabo-make-video`, only when its instructions point to
   `~/kabo-mcp-plugin/skills/remake-viral-video`). If import is not available, keep the clone and read
   the Skill's `SKILL.md` from that folder whenever the user asks for it. To update later:
   `git -C ~/kabo-mcp-plugin pull --ff-only`, then run "Check the Skills are 2.x" again.
3. Confirm that `python3 --version` works on the Bot's computer (needed for script-based research Skills;
   `kabo-make-video` runs in Kabo's cloud without Python).

A Bot added from a template does not bring the connection or the scripts with it. Repeat steps 1 and 2
in the new Bot.

## Muse

Muse has no field for an MCP address. Clone and check the Skills as in step 3 first, then use its custom
connector flow:

1. Connection. First check whether a Kabo V2 tool (`get_workspace_context` or `get_video_catalog`) is available
   and connected to `https://kabo.sh/mcp`; do not skip connector setup just because older Kabo tools from
   `https://kabo.sh/mcp-pub` are present. If V2 tools are missing or Kabo still points to `/mcp-pub`, remove or
   replace the old connector, register Kabo as a custom connector that signs in with OAuth (authorization code
   with PKCE and dynamic client registration) against `https://kabo.sh/mcp` with the permissions listed above,
   give the user the Connect card, and wait for them to sign in and approve.
2. After sign-in, call Kabo over MCP from the connector (JSON-RPC over Streamable HTTP: `tools/list` and
   `tools/call`). Save each complete tool result to a file when a Skill asks for one.
3. Clone the repository on Muse's computer as in the Grok Bot section, check the Skills are 2.x, and read a Skill's `SKILL.md` from
   the clone whenever the user asks for it.

Muse Code (the command-line agent): add a `streamable_http` server named `kabo` with the URL above to
`mcp_servers`, run `muse mcp login kabo`, and install the Skills with
`npx skills add 'kabo-sh/kabo-mcp-plugin#<ref>' --skill '*'`, where `<ref>` is a `v2.*` tag, or
`stable` only after "Check the Skills are 2.x" passed on a `stable` checkout.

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
assistant should name the Skill, for example "Please use the find-what-works skill to get me started":
Doubao Work runs a Skill only when it is named, and Qwen Work chose it from a natural request only some
of the time.

**Read-only connection.** A new Kabo authorization requests read and write access. An older grant
can still be read-only after a plugin update or token refresh. The Skills check `granted_scopes`
from `get_kabo_info`, offer one new browser authorization when writing is needed, and recheck the
permission afterward. The creator can keep reading without granting write access. Never call a
write tool to test it: Doubao Work can treat the refusal as a lost sign-in and drop the connection.
See [write-access recovery](skills/start-with-kabo/references/write-access.md) for host controls.

### Doubao Work

1. Skills: after "Check the Skills are 2.x" passes, copy every Skill folder in full from that checkout
   into `~/.agents/skills`.
2. Connection, added by hand in the app: Plugins, Skills and Workbench, then Manage, then Connectors,
   then Add, then Custom connector. Choose type HTTP, address `https://kabo.sh/mcp`, no headers.
   Doubao Work then asks to authorize and opens the browser; the user signs in there.

### Qwen Work

1. Skills: after "Check the Skills are 2.x" passes, copy every Skill folder in full from that checkout
   into `~/.qwenworkcn/skills`.
2. Connection: put this entry in `~/.qwenworkcn/mcp.json` (merge it into any existing servers):

   ```json
   {"mcpServers":{"kabo":{"url":"https://kabo.sh/mcp"}}}
   ```

3. Restart Qwen Work and sign in to Kabo in the browser when asked.
4. Create a Qwen Work project with a working folder the user chooses, and run the first session and the
   daily tasks inside it: Qwen Work lets a session write only inside its own working folder.

### DeepSeek Harness

1. Skills: after "Check the Skills are 2.x" passes, copy every Skill folder in full from that checkout
   into `~/.agents/skills`.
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
           args: ['-y', 'mcp-remote', 'https://kabo.sh/mcp', '--static-oauth-client-metadata', '{"scope":"openid profile email offline_access data video workspace:read workspace:write"}']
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
2. Open WorkBuddy's connector management, confirm Kabo points to `https://kabo.sh/mcp` (if an older
   `https://kabo.sh/mcp-pub` connection is still listed, remove or replace it first), click Trust on Kabo and
   sign in to Kabo in the browser. Skip sign-in only if Kabo is already connected to `https://kabo.sh/mcp`.
3. Send "Please use the find-what-works skill to get me started" after the check under "After installing"
   has passed.

By hand, check the Skills are 2.x, add them to WorkBuddy's Skills folder and the connection `https://kabo.sh/mcp` as a
remote server, then do the same three steps.

## Any other assistant

You need three things: a remote MCP connection with OAuth, a workspace with files that you can read and
write, and Python 3. Clone the repository as in the Grok Bot section, run "Check the Skills are 2.x",
then add `https://kabo.sh/mcp` as a remote MCP server and load the Skill folders from the clone.

## After installing

1. Check the connection: call the Kabo tool `get_workspace_context` with an empty object. It uses no
   allowance and exists only on `https://kabo.sh/mcp` (V2), so success also proves the connection is not the
   1.x `https://kabo.sh/mcp-pub` address. If the tool is missing, the connection points at the old address:
   change it to `https://kabo.sh/mcp` and reconnect. If it fails with an authentication error, ask the user
   to disconnect and reconnect Kabo; do not retry with a different address.
2. Tell the user in one sentence that Kabo is installed and which Skills are available.
3. Start the first session: follow the `find-what-works` Skill. It gives a first result without linking an
   account; use `start-with-kabo` when the user wants Kabo to remember their account.

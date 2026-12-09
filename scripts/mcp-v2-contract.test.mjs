// Plugin V2 connects to https://kabo.sh/mcp. These checks hold the plugin to the provider's V2 golden
// (contracts/mcp-v2, pinned from kabo feat/mcp-v2): the connection and OAuth scopes, the runtime contract, the
// retired /mcp-pub tools, and the kabo-make-video Skill, which may only name tools, fields and values that the
// pinned schemas define.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (file) => readFileSync(path.join(root, file), "utf8");
const json = (file) => JSON.parse(read(file));
const sha256 = (file) => createHash("sha256").update(readFileSync(path.join(root, file))).digest("hex");
const tools = json("contracts/mcp-v2/tools-list.json").tools;
const pinned = new Map(tools.map((tool) => [tool.name, tool]));
const bindings = json("contracts/mcp-v2/data-tool-bindings.json");

const V2_ENDPOINT = "https://kabo.sh/mcp";
// MCP_V2_RESOURCE_SCOPES in kabo packages/auth (resource-policy), split as host-auth.json declares them.
const V2_BASE_SCOPES = ["openid", "profile", "email", "offline_access"];
const V2_DEFAULT_SCOPES = ["data", "video", "workspace:read", "workspace:write"];
// MCP_V2_RETIRED_DIRECTORY_TOOLS in kabo apps/api/src/contract/mcp-v2.ts, without upload_file (V2 serves a new
// tool of that name), plus get_new_post_reviews, which the provider removed from every surface.
const RETIRED = [
  "start_video_project", "check_video_plan", "make_video", "reply_to_video", "get_remake_video",
  "tiktok_discovery_get_industry_hashtags", "tiktok_discovery_get_trending_hashtag_detail",
  "public_video_extract_keyframes_hosted_media", "public_video_extract_keyframes_hosted_stream",
  "get_credit_balances", "get_credit_tasks", "get_new_post_reviews",
];
const VIDEO_TOOLS = [
  "get_video_catalog", "save_video_project", "quote_video_plan", "prepare_video_storyboard", "render_reviewed_video",
  "revise_video_frame", "retake_video_shot", "get_video_job", "cancel_video_job", "list_video_projects", "upload_file",
];

test("the pinned V2 artifacts match pin.json and come from the V2 audit export", () => {
  const pin = json("contracts/mcp-v2/pin.json");
  assert.match(pin.sourceCommit, /^[0-9a-f]{40}$/);
  // skills.lock.json records the same kabo commit as the contract pin.
  assert.equal(json("skills.lock.json").mcp.sourceCommit, pin.sourceCommit);
  assert.match(pin.sourceCommand, /--surface mcp-v2/);
  assert.deepEqual(Object.keys(pin.files).sort(), ["annotations.md", "data-tool-bindings.json", "prompts-list.json", "tools-list.json"]);
  for (const [name, { sha256: expected }] of Object.entries(pin.files)) assert.equal(sha256(`contracts/mcp-v2/${name}`), expected, name);
  assert.equal(existsSync(path.join(root, "contracts/directory-mcp")), false, "the /mcp-pub snapshot is retired");
});

test("data-tool bindings partition the V2 tools/list exactly", () => {
  const bound = Object.values(bindings.connectorTools);
  assert.deepEqual([...bindings.requiredTools, ...bound].sort(), [...pinned.keys()].sort());
  assert.equal(new Set([...bindings.requiredTools, ...bound]).size, pinned.size);
});

test("every connection points at the V2 endpoint with the V2 scope set", () => {
  assert.equal(json("mcp.json").mcpServers.kabo.url, V2_ENDPOINT);
  assert.deepEqual(json(".mcp.json"), { mcpServers: { kabo: { type: "http", url: V2_ENDPOINT } } });
  const auth = json("host-auth.json");
  assert.equal(auth.resource, V2_ENDPOINT);
  assert.deepEqual(auth.baseScopes, V2_BASE_SCOPES);
  assert.deepEqual(auth.defaultScopes, V2_DEFAULT_SCOPES);
  for (const scope of ["registry", "telemetry", "account:read"]) assert.ok(![...auth.baseScopes, ...auth.defaultScopes].includes(scope), scope);
  // Every scope a V2 tool asks for is one the plugin requests on first authorization.
  const requested = new Set([...auth.baseScopes, ...auth.defaultScopes]);
  for (const tool of tools)
    for (const scheme of tool._meta.securitySchemes) for (const scope of scheme.scopes ?? []) assert.ok(requested.has(scope), `${tool.name}: ${scope}`);
  assert.match(read("installer/bin/kabo.js"), /const MCP_URL = "https:\/\/kabo\.sh\/mcp";/);
  const runtime = json("runtime-contract.json");
  assert.equal(runtime.resource, V2_ENDPOINT);
});

test("the runtime contract lists the V2 tools only: the retired tools are gone, the video tools and get_workspace_context are in", () => {
  const runtime = json("runtime-contract.json");
  const listed = [...runtime.requiredTools, ...runtime.optionalTools];
  for (const name of RETIRED) {
    assert.equal(pinned.has(name), false, `${name} is still on the pinned V2 surface`);
    assert.equal(listed.includes(name), false, `${name} is still in runtime-contract.json`);
  }
  for (const name of [...VIDEO_TOOLS, "get_workspace_context"]) assert.ok(runtime.requiredTools.includes(name), name);
  for (const name of listed) assert.ok(pinned.has(name), `${name} is not on the V2 surface`);
  assert.ok(runtime.skills.includes("kabo-make-video"));
  assert.equal(runtime.skills.includes("remake-viral-video"), false);
});

// The two hosted keyframe names are not tools on V2, but collect_video_media still names a composite call after the
// operation that answered, so the two Skills that read frames accept them as response names (INBOUND_ONLY_TOOLS).
const HOSTED_KEYFRAMES = ["public_video_extract_keyframes_hosted_media", "public_video_extract_keyframes_hosted_stream"];
const INBOUND_READERS = ["skills/analyze-content-video/scripts/static_host.py", "skills/review-creator-account-deep/scripts/static_host.py"];

test("no shipped file, doc or script calls a retired tool by name; the hosted keyframe names appear only as inbound aliases", () => {
  const files = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean)
    .filter((file) => !/\.(png|jpe?g|gif|webp|ico|zip)$/i.test(file) && existsSync(path.join(root, file)))
    // CHANGELOG.md records history; tests name the retired tools to assert they are gone or accepted only inbound.
    .filter((file) => file !== "CHANGELOG.md" && !/^scripts\/.*\.test\.mjs$/.test(file));
  const outbound = new RegExp(`\\b(?:${RETIRED.filter((name) => !HOSTED_KEYFRAMES.includes(name)).join("|")})\\b`);
  assert.deepEqual(files.filter((file) => outbound.test(read(file))), []);
  const hosted = new RegExp(`\\b(?:${HOSTED_KEYFRAMES.join("|")})\\b`);
  assert.deepEqual(files.filter((file) => hosted.test(read(file))), INBOUND_READERS);
  const probe = String.raw`
import json, runpy, sys
module = runpy.run_path(sys.argv[1])
print(json.dumps({"inbound": sorted(module["INBOUND_ONLY_TOOLS"]), "outbound": module["OUTBOUND_NAMES"]}))
`;
  for (const file of INBOUND_READERS) {
    const names = JSON.parse(execFileSync("python3", ["-I", "-B", "-c", probe, path.join(root, file)], { encoding: "utf8" }));
    assert.deepEqual(names.inbound, HOSTED_KEYFRAMES, file);
    for (const name of HOSTED_KEYFRAMES) assert.equal(names.outbound[name], "public_video_extract_keyframes", file);
    // The Skill never declares a hosted name as a tool it may call.
    const skill = read(path.join(path.dirname(path.dirname(file)), "SKILL.md"));
    assert.doesNotMatch(skill, hosted, file);
  }
});

test("the V2 prompts golden names thirteen entry points, including kabo-make-video", () => {
  const prompts = json("contracts/mcp-v2/prompts-list.json").prompts;
  assert.equal(prompts.length, 13);
  assert.ok(prompts.every((prompt) => /^kabo-[a-z0-9-]+$/.test(prompt.name)));
  assert.ok(prompts.some((prompt) => prompt.name === "kabo-make-video"));
  assert.ok(existsSync(path.join(root, "skills/kabo-make-video/SKILL.md")));
});

// kabo-make-video: the Make Similar director SOP.
const skillText = read("skills/kabo-make-video/SKILL.md");
const front = /^---\n([\s\S]*?)\n---\n/.exec(skillText);
const meta = parse(front[1]);
const body = skillText.slice(front[0].length);

test("kabo-make-video follows the Claude Code and Codex Skill limits and needs nothing local", () => {
  assert.equal(meta.name, "kabo-make-video");
  assert.ok(meta.name.length <= 64);
  assert.ok(meta.description.length <= 1024 && meta.description.length > 0);
  assert.ok(skillText.split("\n").length < 500);
  assert.equal(meta.license, "MIT");
  assert.match(meta.compatibility, /https:\/\/kabo\.sh\/mcp /);
  assert.match(meta.compatibility, /no local Python, ffmpeg or file access is needed/);
  assert.equal(existsSync(path.join(root, "skills/kabo-make-video/scripts")), false, "no local scripts");
  // Relative links only, and each must resolve inside the Skill.
  for (const [, target] of body.matchAll(/\]\(([^)\s]+)\)/g)) {
    assert.ok(target.startsWith("./"), target);
    assert.ok(existsSync(path.join(root, "skills/kabo-make-video", target.split("#")[0])), target);
  }
});

test("kabo-make-video declares every V2 video tool and get_workspace_context, and nothing off the V2 surface", () => {
  const allowed = meta["allowed-tools"].split(" ");
  assert.deepEqual([...allowed].sort(), [...VIDEO_TOOLS, "get_workspace_context"].sort());
  for (const name of allowed) assert.ok(pinned.has(name), name);
});

test("kabo-make-video keeps the plan → pictures → voice → shots → mix order and names no internal route", () => {
  assert.ok(body.includes("`plan → pictures → voice → shots → mix`"));
  // The numbered steps, from "## 1." on (the overview above them names the two stage tools first).
  const steps = body.slice(body.indexOf("## 1. "));
  const order = ["get_video_catalog", "save_video_project", "quote_video_plan", "prepare_video_storyboard", "render_reviewed_video"]
    .map((name) => steps.indexOf(`\`${name}\``));
  assert.ok(order.every((index) => index >= 0), "each step tool is named");
  assert.deepEqual([...order].sort((a, b) => a - b), order, "catalog, save, quote, storyboard, render in that order");
  assert.doesNotMatch(skillText, /c1pp|b2\.0|MS_[A-Z_]+|--rerun|narrated_shots/i);
  // Three starting points: sample, reference, no sample.
  for (const field of ["sample_id", "reference_media"]) assert.ok(body.includes(`\`${field}\``), field);
  assert.match(body, /\*\*No sample\*\*/);
  assert.match(body, /`mode: "page"`/);
});

// Field names and enum values a schema declares, at any depth.
const schemaWords = (...schemas) => {
  const names = new Set();
  const values = new Set();
  const walk = (schema) => {
    if (!schema || typeof schema !== "object") return;
    if (Array.isArray(schema)) return schema.forEach(walk);
    for (const key of Object.keys(schema.properties ?? {})) names.add(key);
    for (const value of schema.enum ?? []) values.add(String(value));
    if (schema.const !== undefined) values.add(String(schema.const));
    for (const child of Object.values(schema)) walk(child);
  };
  schemas.forEach(walk);
  return { names, values };
};
const toolWords = (name) => schemaWords(pinned.get(name).inputSchema, pinned.get(name).outputSchema);
// Words in code spans that are neither tools, fields nor values: the stage order and the file reference form.
const PROSE = new Set(["plan → pictures → voice → shots → mix", "kabo-file:<id>", "S3"]);
const isWord = ({ names, values }, span) => {
  const assignment = /^([a-z_]+): "([^"]+)"$/.exec(span);
  if (assignment) return names.has(assignment[1]) && values.has(assignment[2]);
  return names.has(span) || values.has(span) || span.split(".").every((part) => names.has(part));
};

// Each "`tool` with …" (and "quote with …", which is quote_video_plan) clause up to the end of its sentence or
// list lead-in, so the fields it names can be checked against that one tool rather than all of them together.
const callClauses = () => {
  const clauses = [];
  const opener = /`([a-z_]+)` with |\b[Qq]uote with /g;
  for (const match of body.matchAll(opener)) {
    const tool = match[1] ?? "quote_video_plan";
    if (!pinned.has(tool)) continue;
    // Mask code spans so a dot inside one (`storyboard.shots`) does not end the clause.
    const rest = body.slice(match.index + match[0].length).replace(/`[^`]*`/g, (span) => span.replace(/[.:;]/g, "_"));
    const end = rest.search(/[.:;](?:\s|$)|`[a-z_]+` with /);
    const text = body.slice(match.index + match[0].length, match.index + match[0].length + (end < 0 ? rest.length : end));
    clauses.push({ tool, text, spans: [...text.matchAll(/`([^`]+)`/g)].map((span) => span[1]) });
  }
  return clauses;
};

test("every field and value kabo-make-video names in code spans exists in the pinned V2 schemas", () => {
  const all = schemaWords(...[...VIDEO_TOOLS, "get_workspace_context"].flatMap((name) => [pinned.get(name).inputSchema, pinned.get(name).outputSchema]));
  for (const [, span] of body.matchAll(/`([^`]+)`/g)) {
    if (pinned.has(span) || PROSE.has(span)) continue;
    assert.ok(isWord(all, span), `${span} is not a field or value of the V2 video tools`);
  }
  // The enums the SOP walks through are exactly the pinned ones.
  const input = (tool, field) => pinned.get(tool).inputSchema.properties[field];
  assert.deepEqual(input("prepare_video_storyboard", "stop_at").enum, ["plan", "pictures"]);
  assert.deepEqual(input("revise_video_frame", "mode").enum, ["edit", "erase_text", "redraw"]);
  assert.deepEqual(input("save_video_project", "engine").enum, ["auto", "video", "code", "fast"]);
  assert.deepEqual(input("upload_file", "mode").enum, ["direct", "page"]);
  for (const stage of input("quote_video_plan", "target_stage").enum) assert.ok(body.includes(`\`${stage}\``) || body.includes(`"${stage}"`), stage);
});

test("each kabo-make-video call names only that tool's fields and, for a charged step, every required one", () => {
  const clauses = callClauses();
  for (const { tool, text, spans } of clauses) {
    const words = toolWords(tool);
    for (const span of spans) {
      if (pinned.has(span) || PROSE.has(span)) continue;
      assert.ok(isWord(words, span), `${tool} with ${JSON.stringify(text)}: ${span} is not a field or value of ${tool}`);
    }
  }
  // Every quote, stage, revision and render call lists all of its schema-required fields.
  const CHARGED = ["quote_video_plan", "prepare_video_storyboard", "revise_video_frame", "retake_video_shot", "render_reviewed_video", "cancel_video_job"];
  for (const tool of CHARGED) {
    const calls = clauses.filter((clause) => clause.tool === tool);
    assert.ok(calls.length > 0, `${tool} has a call with its fields`);
    for (const { text, spans } of calls) {
      const named = new Set(spans.map((span) => span.split(":")[0]));
      for (const field of pinned.get(tool).inputSchema.required ?? []) {
        assert.ok(named.has(field), `${tool} with ${JSON.stringify(text)} leaves out required ${field}`);
      }
    }
  }
  // The quotes for each target stage, including revise_frame and retake_shot, are among them.
  const quotes = clauses.filter((clause) => clause.tool === "quote_video_plan").map((clause) => clause.text);
  for (const stage of ["revise_frame", "retake_shot", "render"]) {
    assert.ok(quotes.some((text) => text.includes(`target_stage: "${stage}"`)), `a ${stage} quote lists its fields`);
  }
  for (const tool of ["revise_video_frame", "retake_video_shot"]) {
    assert.ok(clauses.some((clause) => clause.tool === tool), tool);
  }
});

test("kabo-make-video gives no render duration and never treats storyboard.est_seconds as one", () => {
  const quoteFields = [...schemaWords(pinned.get("quote_video_plan").outputSchema).names];
  assert.deepEqual(quoteFields.filter((name) => /seconds|minutes|eta|estimate|time/i.test(name) && name !== "expires_at"), [],
    "the pinned quote has no time field");
  assert.doesNotMatch(body, /quote estimates|few minutes|takes (?:about|around|roughly)/i);
  // est_seconds is the planned film runtime (the sum of shot durations), not how long the render takes.
  assert.doesNotMatch(body, /(?:time|estimate|ETA)[^.]*from\s+`storyboard\.est_seconds`/i);
  assert.doesNotMatch(body, /`storyboard\.est_seconds`[^.]*call it an estimate/i);
  assert.match(body, /Do not invent or give\s+a render duration/);
  if (body.includes("est_seconds")) assert.match(body, /`storyboard\.est_seconds` is the planned length of the film, not how long the\s+render takes/);
});

test("kabo-make-video retries every charged step with the same idempotency_key and quote_token", () => {
  const section = body.slice(body.indexOf("### Retries reuse the same key"), body.indexOf("## 4. Storyboard checkpoint"));
  assert.ok(section.length > 0, "the retry rule has its own section");
  assert.match(section, /fresh `idempotency_key` for each new step/);
  assert.match(section, /retry\s+that\s+same\s+confirmed\s+step\s+with\s+the\s+same\s+`idempotency_key`\s+and\s+the\s+same\s+`quote_token`/);
  assert.match(section, /never\s+mint\s+a\s+new\s+key\s+for\s+a\s+retry/);
  assert.match(section, /quote_stale/);
  for (const tool of ["prepare_video_storyboard", "revise_video_frame", "retake_video_shot", "render_reviewed_video"]) {
    assert.ok(section.includes(`\`${tool}\``), `${tool} is covered by the retry rule`);
  }
  assert.doesNotMatch(body, /new `idempotency_key` (?:for|on) (?:a|each|every) retry/i);
});

test("kabo-make-video separates transport retries, re-quotes that need fresh consent, and terminal errors", () => {
  const section = body.slice(body.indexOf("### Retries reuse the same key"), body.indexOf("## 4. Storyboard checkpoint"));
  const flat = section.replace(/\s+/g, " ");
  const transport = flat.slice(flat.indexOf("1. **"), flat.indexOf("2. **"));
  const requote = flat.slice(flat.indexOf("2. **"), flat.indexOf("3. **"));
  const terminal = flat.slice(flat.indexOf("3. **"), flat.indexOf("This holds for"));
  for (const part of [transport, requote, terminal]) assert.ok(part.length > 40, "each retry case has its own item");

  // 1. Ambiguous transport/timeout: same key, same quote_token, no re-quote.
  assert.match(transport, /transport error or timeout/i);
  assert.match(transport, /same `idempotency_key` and the same `quote_token`/);
  assert.doesNotMatch(transport, /quote again|new `quote_token`/);

  // 2. The quote reasons kabo's video service returns (service.ts: quote_stale when the charge would exceed the
  // quote, quote_${verifyQuoteToken reason} for expired, repriced or mismatched tokens): re-quote, and a higher
  // price needs a fresh explicit yes before retrying.
  assert.match(requote, /quote_stale, quote_expired, quote_price_changed or quote_mismatch/);
  assert.match(requote, /quote again first/);
  assert.match(requote, /same or lower, retry with the new `quote_token` and the same `idempotency_key`/);
  assert.match(requote, /changed upward[^.]*free revisions ran out/);
  assert.match(requote, /show the creator the new quote and wait for a fresh explicit yes before retrying/);
  assert.match(requote, /never charge more than the creator agreed to/);

  // 3. Terminal validation/input errors are not retried blindly.
  assert.match(terminal, /validation or input error/i);
  assert.match(terminal, /do not retry blindly/);

  assert.doesNotMatch(flat, /On any error or timeout, retry/);
});

test("kabo-make-video storyboard_unavailable recovery re-prepares first, then offers a script or no-sample route", () => {
  const flat = body.replace(/\s+/g, " ");
  assert.match(flat, /`storyboard_unavailable`, prepare the storyboard again \(this handles a parent checkpoint that expired\); if it repeats on a reference route \(`sample_mode: "reference"`\), offer to switch to a narrated script or a no-sample setup/);
});

test("kabo-make-video says when a saved shot_patch visual note takes effect", () => {
  const flat = body.replace(/\s+/g, " ");
  assert.match(flat, /continue from a ready `plan` checkpoint into `pictures`/);
  assert.match(flat, /run `revise_video_frame` on that shot/);
  assert.match(flat, /A fresh `pictures` run with no `plan` parent does not apply it/);
  assert.doesNotMatch(flat, /The note applies the next time that shot's picture is made/);
});

test("kabo-make-video promises no Kabo Studio review or hand-off while the server returns no Studio link", () => {
  assert.doesNotMatch(body, /studio_url|studio_review_url|Kabo Studio|start in Studio/i);
  assert.match(body, /Review and revision happen here in the chat/);
  assert.match(body, /`revise_video_frame` takes a ready `pictures` or `revise_frame`\s+checkpoint, never a `render` one/);
  assert.match(body, /`storyboard_unavailable`/);
  assert.doesNotMatch(body, /keep the rest/);
});

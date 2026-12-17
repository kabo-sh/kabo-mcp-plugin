import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

// remake-viral-video 2.0 makes videos on the web Studio's video production through four /mcp-pub tools:
// write_video_script -> (save_script / update_script) -> quote_video_production -> explicit consent ->
// start_video_production with accepted_credits -> get_video_production. The old atom-project tools and SOP are gone.
const root = fileURLToPath(new URL("..", import.meta.url));
const skillDir = path.join(root, "skills/remake-viral-video");
const pinned = new Map(JSON.parse(await readFile(path.join(root, "contracts/directory-mcp/tools-list.json"), "utf8")).tools.map((t) => [t.name, t]));
const doc = async (p) => readFile(path.join(skillDir, p), "utf8");
const RETIRED = ["start_video_project", "check_video_plan", "make_video", "reply_to_video", "get_remake_video"];
const PRODUCTION = ["write_video_script", "quote_video_production", "start_video_production", "get_video_production"];

test("the four production tools are pinned with the video permission; quote is read-only and start requires accepted_credits and a key", () => {
  for (const name of PRODUCTION) {
    const tool = pinned.get(name);
    assert.ok(tool, name);
    assert.deepEqual(tool._meta.securitySchemes, [{ scopes: ["video"], type: "oauth2" }], name);
  }
  assert.equal(pinned.get("quote_video_production").annotations.readOnlyHint, true);
  const start = pinned.get("start_video_production").inputSchema;
  for (const field of ["accepted_credits", "idempotency_key", "script_id", "script_version", "type"]) assert.ok(start.required.includes(field), field);
  for (const field of ["presenter_videos", "portrait", "voice_sample", "images", "reference_video", "model_id"]) assert.ok(start.properties[field], field);
  assert.deepEqual(pinned.get("get_video_production").inputSchema.properties.action.enum, ["cancel", "retry"]);
  for (const name of RETIRED) assert.equal(pinned.has(name), false, name);
});

test("allowed-tools names only pinned tools: the production tools, the script tools, upload and the public transcript", async () => {
  const skill = await doc("SKILL.md");
  const allowed = /^allowed-tools: (.*)$/m.exec(skill)[1].split(/\s+/);
  for (const name of allowed) assert.ok(pinned.has(name), name);
  assert.deepEqual([...allowed].sort(), [...PRODUCTION, "save_script", "update_script", "get_script", "upload_file", "public_video_fetch_transcript"].sort());
  assert.match(skill, /^ {2}version: "2\.0\.0"$/m);
});

test("no file of the Skill names a retired tool, a Web-only tool or a deleted reference", async () => {
  const files = [];
  const walk = async (dir) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (/\.(md|py)$/.test(entry.name)) files.push(full);
    }
  };
  await walk(skillDir);
  const references = (await readdir(path.join(skillDir, "references"))).sort();
  assert.deepEqual(references, ["creator-photos.md", "local-files.md", "rewrite-and-sources.md", "when-it-does-not-finish.md"]);
  for (const file of files) {
    const text = await readFile(file, "utf8");
    for (const name of [...RETIRED, "remake_video", "voice_preset", "host-plugin.md", "host-web.md", "steps/", "script-gate.md"])
      assert.equal(text.includes(name), false, `${path.relative(root, file)} names ${name}`);
  }
});

test("the flow keeps its order: show the script, quote, show every model and credit as returned, explicit yes, start with accepted_credits, poll at most every 30 s", async () => {
  const skill = (await doc("SKILL.md")).replace(/\s+/g, " ");
  const order = ["## 2. The script", "## 3. Quote and consent", "## 4. Start", "## 5. Poll and deliver"].map((heading) => skill.indexOf(heading));
  assert.ok(order.every((at, i) => at > 0 && (i === 0 || at > order[i - 1])), String(order));
  assert.match(skill, /Always show the user the whole script/);
  assert.match(skill, /every entry in `models`, in the returned order, each with its `name`, `note` and `credits` exactly as returned: no recommendation of your own/);
  assert.match(skill, /Only after that yes, call `start_video_production`/);
  assert.match(skill, /`accepted_credits` = exactly the credits the user agreed to/);
  assert.match(skill, /no more often than every 30 seconds/);
  assert.match(skill, /`download\.url`/);
  assert.match(skill, /`studio_url`/);
  // Capabilities the web production cannot do are refused in plain words, not rebuilt from other tools.
  assert.match(skill, /Not supported here -- say so plainly/);
  for (const thing of ["already delivered", "B-roll", "AI presenter", "dubbing", "overlays", "character dramas"]) assert.ok(skill.includes(thing), thing);
});

test("reference links are limited to what the server accepts: one public TikTok, Instagram or YouTube video", async () => {
  const skill = (await doc("SKILL.md")).replace(/\s+/g, " ");
  assert.match(skill, /\*\*Reference links: only a public video on TikTok, Instagram or YouTube\*\*/);
  assert.match(skill, /Any other link -- a profile, a playlist, another site, a private or deleted video -- is refused/);
  assert.doesNotMatch(skill, /References of any kind/);
  assert.match((await doc("references/local-files.md")).replace(/\s+/g, " "), /`write_video_script` takes only a public TikTok, Instagram or YouTube video link/);
});

test("a photo video takes exactly one photo and the creator's own voice; no preset voice", async () => {
  const photos = (await doc("references/creator-photos.md")).replace(/\s+/g, " ");
  assert.match(photos, /\*\*Exactly one photo\*\*/);
  assert.match(photos, /A recording of their own voice is required/);
  assert.match(photos, /A preset or AI voice is not available for a photo video/);
});

test("refusals: daily_limit with its reset time, video_credits_required with the buy link, free_duration_limit, and price or script changes re-quote and re-ask", async () => {
  const failures = (await doc("references/when-it-does-not-finish.md")).replace(/\s+/g, " ");
  for (const code of ["daily_limit", "video_credits_required", "free_duration_limit", "price_changed", "script_changed"]) assert.ok(failures.includes(`\`${code}\``), code);
  assert.match(failures, /`resets_at`/);
  assert.match(failures, /give the buy link from the message as returned/);
  assert.match(failures, /Quote again with `quote_video_production`, show the new price and models exactly as returned, and wait for a new explicit yes/);
});

test("local files map to the start fields by role", async () => {
  const local = await doc("references/local-files.md");
  for (const field of ["presenter_videos", "portrait", "voice_sample", "images", "reference_video"]) assert.match(local, new RegExp("`" + field + "`"), field);
  assert.match(local, /`start_video_production`/);
});

test("create-script-and-packaging leaves a reference video to be remade as a video to the video Skill", async () => {
  const description = /^description: "(.*)"$/m.exec(await readFile(path.join(root, "skills/create-script-and-packaging/SKILL.md"), "utf8"))[1];
  assert.ok(description.length <= 500, String(description.length));
  assert.match(description, /Not for a reference video to be remade with changes as a video/);
  const own = /^description: "(.*)"$/m.exec(await doc("SKILL.md"))[1];
  assert.ok(own.length <= 500, String(own.length));
  assert.match(own, /Not when only a written script is wanted, or for breaking down a video or reviewing an account/);
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const routing = JSON.parse(await readFile(path.join(root, "docs/trend-routing.json"), "utf8"));
const skill = (platform) => readFile(path.join(root, "skills/research-" + platform + "-trends/SKILL.md"), "utf8");

test("the trend routing contract keeps platform selection explicit", () => {
  assert.deepEqual(routing.platforms, ["instagram", "tiktok", "youtube"]);
  assert.equal(routing.selection.omittedPlatform, "ask the user to choose one or more platforms before any data call");
  assert.equal(routing.reportModes.multiPlatformDefault, "separate");
  assert.equal(routing.reportModes.combinedRequiresExplicitChoice, true);
});

test("the replay set covers explicit, omitted, separate and combined platform requests", () => {
  const ids = routing.replay.map((item) => item.id);
  assert.deepEqual(ids, [
    "explicit-instagram", "explicit-tiktok", "explicit-youtube",
    "omitted-platform", "all-platforms-separate", "multi-platform-combined",
  ]);
  assert.deepEqual(routing.replay.find((item) => item.id === "omitted-platform").platforms, []);
  assert.equal(routing.replay.find((item) => item.id === "omitted-platform").reportMode, null);
  assert.equal(routing.replay.find((item) => item.id === "multi-platform-combined").reportMode, "combined");
});

for (const platform of routing.platforms) {
  test(platform + " Skill follows the shared platform-selection contract", async () => {
    const text = await skill(platform);
    assert.match(text, /Apply the shared routing contract in docs\/trend-routing\.json before any data call\./);
    assert.match(text, /If the user names no platform, ask them to choose one or more of Instagram, TikTok and YouTube, then wait\./);
    assert.match(text, /Never infer a platform and never fetch all platforms by default\./);
    assert.match(text, /use separate reports by default/);
    assert.match(text, /explicit choice of combined/);
  });
}

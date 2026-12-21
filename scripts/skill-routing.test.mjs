import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { parse } from "yaml";

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const routes = JSON.parse(read("docs/skill-routing.json"));
const baseline = JSON.parse(read("scripts/fixtures/skill-descriptions-89b7274.json"));
const descriptions = {};
for (const id of Object.keys(routes)) {
  const front = read("skills/" + id + "/SKILL.md").split("---")[1];
  descriptions[id] = parse(front).description;
}

test("all original intents have one entry and the installed descriptions match the routing contract", () => {
  assert.deepEqual(Object.keys(routes).sort(), readdirSync(new URL("../skills/", import.meta.url)).sort());
  assert.deepEqual(Object.values(routes).flatMap(route => route.from).sort(), Object.keys(baseline).sort());
  const installer = JSON.parse(read("installer/bin/kabo.js").match(/const PREVIOUS_NAMES = (\{[^;]+\});/)[1]);
  for (const [id, route] of Object.entries(routes)) {
    assert.equal(descriptions[id], route.description, id);
    if (id.startsWith("kabo-")) assert.deepEqual(installer[id], route.from, id);
  }
});

// Replay distinctive phrases against the actual discovery surface. This measures lexical
// coverage and collisions independently of host-specific model selection.
const requests = [
  ["Link a public Instagram account", "link a public", "start-with-kabo"],
  ["Show today's three viral videos", "three viral videos", "pick-daily-viral-videos"],
  ["Suggest content ideas for my garden", "content ideas", "develop-content-ideas"],
  ["Diagnose one post for me", "diagnose one post", "analyze-content-video"],
  ["Review posts after 24 hours", "after 24 hours", "review-new-posts"],
  ["Write a shot plan for my Reel", "shot plan", "create-script-and-packaging"],
  ["Make a finished MP4 from this script", "finished mp4", "remake-viral-video"],
  ["Compare my uploaded thumbnails", "uploaded thumbnails", "review-thumbnail"],
  ["Find hot Instagram Reels", "instagram reels", "research-instagram-trends"],
  ["Find TikTok trends for pottery", "tiktok trends", "research-tiktok-trends"],
  ["Research YouTube hits in my niche", "youtube hits", "research-youtube-trends"],
  ["Find YouTube competitors in cycling", "youtube competitors", "analyze-creator-competitors"],
  ["Compare TikTok competitors", "tiktok competitors", "analyze-tiktok-competitors"],
  ["Explain my follower losses", "follower losses", "review-creator-account"],
  ["Deep-review my channel with frames and transcripts", "frames and transcripts", "review-creator-account-deep"],
  ["Diagnose reach drops on my channel", "reach drops", "diagnose-reach-drop"],
  ["Only tell me my best publishing days and times", "publishing days and times", "recommend-publish-timing"],
  ["Export CSV/ICS for my selected posts", "export csv/ics", "plan-content-calendar"],
  ["Help me with media kits", "media kits", "optimize-creator-brand"],
  ["Which earnings programs am I eligible for?", "earnings programs", "plan-platform-monetization"],
  ["Verify platform rules for giveaways", "platform rules", "verify-platform-rule"],
  ["Price a sponsorship with exclusivity", "price a sponsorship", "price-creator-brand-deals"],
];

for (const [request, phrase, original] of requests) {
  test(request, () => {
    const matches = catalog => Object.keys(catalog).filter(id => catalog[id].toLowerCase().includes(phrase));
    assert.ok(request.toLowerCase().includes(phrase));
    assert.deepEqual(matches(baseline), [original]);
    assert.deepEqual(matches(descriptions), Object.keys(routes).filter(id => routes[id].from.includes(original)));
  });
}

test("merged procedures keep their original run declarations and resolve bundled resources", () => {
  for (const [id, route] of Object.entries(routes)) {
    const entry = read("skills/" + id + "/SKILL.md");
    if (route.from.length > 1) assert.ok(entry.length <= 21000, id);
    for (const mode of route.from) {
      const file = "references/" + mode + ".md";
      if (route.from.length > 1) assert.ok(entry.includes(file), mode);
      const procedure = route.from.length === 1 ? entry : read("skills/" + id + "/" + file);
      if (procedure.includes("`start_skill_run`")) assert.ok(procedure.includes("`skill_id` `" + mode + "`"), mode);
      for (const [, resource] of procedure.matchAll(/\b((?:references|scripts)\/[\w./-]+\.(?:py|md|json))\b/g)) {
        assert.ok(read("skills/" + id + "/" + resource).length, resource);
      }
    }
  }
});

test("Publish this post now: explain the limit before offering planning", () => {
  const entry = read("skills/kabo-publishing/SKILL.md");
  assert.match(entry, /cannot post or send it/);
  assert.match(entry, /wait for agreement/);
  assert.match(entry, /timing-only question ends with timing advice/);
});

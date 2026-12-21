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

// Use the whole request as a second check. Rare terms carry more weight than words
// common to many descriptions. Ties expose ambiguous vocabulary in the catalog.
function closest(request, catalog) {
  const words = text => new Set(text.toLowerCase().match(/[a-z]{3,}/g));
  const query = words(request);
  const entries = Object.entries(catalog).map(([id, text]) => [id, words(text)]);
  const scores = new Map(entries.map(([id]) => [id, 0]));
  for (const word of query) {
    const hits = entries.filter(([, terms]) => terms.has(word));
    const weight = Math.log1p(entries.length / (1 + hits.length));
    for (const [id] of hits) scores.set(id, scores.get(id) + weight);
  }
  const best = Math.max(...scores.values());
  return [...scores.keys()].filter(id => scores.get(id) === best);
}

for (const [request, phrase, original] of requests) {
  test(request, () => {
    const matches = catalog => Object.keys(catalog).filter(id => catalog[id].toLowerCase().includes(phrase));
    assert.ok(request.toLowerCase().includes(phrase));
    const expected = Object.keys(routes).filter(id => routes[id].from.includes(original));
    assert.deepEqual(closest(request, baseline), [original]);
    assert.deepEqual(closest(request, descriptions), expected);
    assert.deepEqual(matches(baseline), [original]);
    assert.deepEqual(matches(descriptions), expected);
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

for (const { request } of JSON.parse(read("docs/trend-routing.json")).replay) {
  test(request, () => assert.deepEqual(closest(request, descriptions), ["kabo-research-trends"]));
}

for (const request of ["What time should I publish my post?", "Publish my post now"]) {
  test(request, () => assert.deepEqual(closest(request, descriptions), ["kabo-publishing"]));
}

for (const request of [
  "Help me create a media kit with a bio",
  "Do I qualify for TikTok earnings programs?",
  "Find official rules on YouTube",
  "I need a rate card for a UGC deal",
]) {
  test(request, () => assert.deepEqual(closest(request, descriptions), ["kabo-business"]));
}

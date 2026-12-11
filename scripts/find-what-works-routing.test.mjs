import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (file) => readFile(path.join(root, file), "utf8");
const description = (text) => /^description: "(.*)"$/m.exec(text)[1];

// find-what-works is the first-session Skill and needs no Python. These Skills cover the same first
// questions (what is working in a niche, one pasted video link) but need Python, so each must hand a
// first question, or a host without Python, to find-what-works instead of competing with it.
const YIELDING = ["research-instagram-trends", "research-tiktok-trends", "research-youtube-trends", "analyze-content-video"];

test("Skills that overlap the first session yield to find-what-works and stay within the description budget", async () => {
  for (const id of YIELDING) {
    const text = description(await read(`skills/${id}/SKILL.md`));
    assert.match(text, /use find-what-works/, id);
    assert.match(text, /no Python/, id);
    // KS1.2: over 500 characters eats into Codex's shared skill-list budget.
    assert.ok(text.length <= 500, `${id} description is ${text.length} characters`);
  }
});

test("listing prompts match what find-what-works does and work without a follow-up question", async () => {
  const plugin = JSON.parse(await read("plugin.json"));
  const prompts = plugin.extensions["com.openai"].interface.defaultPrompt;
  for (const prompt of prompts) {
    // Step 1 searches the last 30 days, so a prompt must not promise this week's videos.
    assert.doesNotMatch(prompt, /this week/i, prompt);
    // A prompt that refers to a link it does not carry can only get "which link?" back.
    assert.doesNotMatch(prompt, /this (video )?link/i, prompt);
  }
});

test("find-what-works schedules state their cost, stop on used-up credits and admit their limits", async () => {
  const text = await read("skills/find-what-works/SKILL.md");
  const schedule = text.slice(text.indexOf("## After they have seen results"), text.indexOf("## Their own account"));
  assert.match(schedule, /each run uses some of their Kabo\s+allowance/);
  const instruction = schedule
    .split("\n")
    .filter((line) => line.startsWith("> "))
    .join(" ");
  assert.match(instruction, /used up, reply with only what Kabo says, in one line, and do not retry/);
  // A scheduled run usually has no memory of earlier runs and the host does not delete a task by itself.
  assert.doesNotMatch(instruction, /never one you already sent|Stop after/);
  assert.match(instruction, /can be deleted/);
  assert.match(schedule, /keeps running the\s+task after the end date until they delete it/);
  assert.match(schedule, /same video can come up again/);

  const failure = text.slice(text.indexOf("## When something fails"), text.indexOf("## Never"));
  assert.match(failure, /If they named the platform, stay on it/);
});

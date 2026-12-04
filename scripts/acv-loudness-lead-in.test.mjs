// The silent lead-in is read from the momentary-loudness series. ffmpeg's ebur128 meter prints its silence sentinel
// (-120.7) for the samples before its first full 400 ms window (0.1, 0.2 and 0.3 s) whatever the track holds, so
// those samples are the meter warming up, not silence: every video with sound from its first frame used to read as
// "0.3 s silent lead-in". The series below are the opening samples ffmpeg printed for real files.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scripts = fileURLToPath(new URL("../skills/analyze-content-video/scripts", import.meta.url));

function summary(series, interval = 0.1) {
  const code = "import json, sys\nsys.path.insert(0, sys.argv[1])\nimport build_content_evidence as b\n"
    + "print(json.dumps(b.loudness_summary(json.loads(sys.argv[2]))))";
  const loudness = { interval_s: interval, series: series.map(([t_seconds, momentary_lufs]) => ({ t_seconds, momentary_lufs })) };
  const result = spawnSync("python3", ["-B", "-c", code, scripts, JSON.stringify(loudness)], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}
const WARM_UP = [[0.1, -120.7], [0.2, -120.7], [0.3, -120.7]];
const steady = (from, to, lufs) => Array.from({ length: Math.round((to - from) * 10) + 1 },
  (_, i) => [+(from + i / 10).toFixed(1), lufs]);

test("sound from the first frame: the meter's warm-up is not a lead-in", () => {
  // An Instagram reel whose music starts on frame 0 (per-second RMS shows sound from 0.0 s).
  const series = [...WARM_UP, [0.4, -8.9], [0.5, -8.9], [0.6, -9.0], ...steady(0.7, 25, -8.8)];
  const out = summary(series);
  assert.equal(out.lead_in_silence_s, 0);
  assert.equal(out.first_audible_s, 0);
  assert.equal(out.first_audible_lufs, -8.9);
  // The warm-up sentinel is not the quietest moment of the track either.
  assert.equal(out.min_lufs, -9);
  assert.equal(out.samples, series.length - WARM_UP.length);
});

test("a measured silence before the sound is still a lead-in", () => {
  // 0.6 s and 1.5 s of digital silence before a tone: the full windows before the sound read -163.5.
  const late = (start) => summary([...WARM_UP, ...steady(0.4, start, -163.5), [+(start + 0.1).toFixed(1), -27.8],
    ...steady(start + 0.2, start + 4, -21.8)]);
  for (const start of [0.6, 1.5]) {
    const out = late(start);
    assert.equal(out.lead_in_silence_s, start);
    assert.equal(out.first_audible_s, +(start + 0.1).toFixed(1));
    assert.equal(out.min_lufs, -163.5);
  }
});

test("a silent file has no first sound, and the warm-up is not its loudest moment", () => {
  const out = summary([...WARM_UP, ...steady(0.4, 20.5, -163.2)]);
  assert.equal(out.lead_in_silence_s, null);
  assert.equal(out.first_audible_s, null);
  assert.equal(out.max_lufs, -163.2);
});

test("a series without the warm-up reads the same", () => {
  const out = summary(steady(0.4, 10, -14));
  assert.equal(out.lead_in_silence_s, 0);
  assert.equal(out.first_audible_s, 0);
});

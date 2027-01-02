import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { guessSceneSeconds } from '../src/schema.js';

// The shipped sample: its real length is known, so the estimate is checked against it.
test('the length estimate for the sample is within 10% of the finished video', () => {
  const raw = JSON.parse(fs.readFileSync(new URL('../../samples/the-one-rule.json', import.meta.url)));
  const story = raw.story ?? raw;
  const s = story.scenes.map((x) => ({ min_duration: 2, ...x, lines: (x.lines ?? []).map((l) => ({ pause_after: 0.2, ...l })) })).reduce((n, x) => n + guessSceneSeconds(x, story), 0);
  assert.ok(Math.abs(s / 26.875 - 1) < 0.1, `estimated ${s.toFixed(1)} s, real 26.9 s`);
});

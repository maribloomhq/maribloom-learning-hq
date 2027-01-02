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

test('the fast sample is estimated within 10%, and its cast, cuts and ready-made characters are valid', async () => {
  const { characterSchema, sceneSchema, styleSchema, checkStoryboard } = await import('../src/schema.js');
  const { PRESETS } = await import('../src/presets.js'), { config } = await import('../src/config.js');
  const raw = JSON.parse(fs.readFileSync(new URL('../../samples/one-door.json', import.meta.url)));
  const story = { cast: raw.cast.map((c) => characterSchema.parse(c)), scenes: raw.scenes.map((s) => sceneSchema.parse(s)), style: styleSchema.parse(raw.style) };
  assert.deepEqual(checkStoryboard(story, config), []);
  const s = story.scenes.reduce((n, x) => n + guessSceneSeconds(x, story), 0);
  assert.ok(Math.abs(s / 21.250000 - 1) < 0.1, `estimated ${s.toFixed(1)} s, real 21.25 s`);
  assert.deepEqual(checkStoryboard({ cast: PRESETS.slice(0, 24).map((p) => characterSchema.parse(p)), scenes: [], style: story.style }, config), []);
  story.scenes[1].cuts[0].focus = 'nan';
  assert.match(checkStoryboard(story, config).join(), /cut to "nan"/);
});

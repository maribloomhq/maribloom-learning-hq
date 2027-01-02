// Filipino places, the toy look, forehead words, the mirror shot, running and music that changes between scenes.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
const { characterSchema, sceneSchema, styleSchema, checkStoryboard } = await import('../src/schema.js');
const { config } = await import('../src/config.js');
const { previewScene, closePreview } = await import('../src/render/pipeline.js');
const { mix } = await import('../src/render/audio.js'); after(closePreview);
const cast = [characterSchema.parse({ id: 'a', name: 'A', build: 'kid', hair: 'spiky', outfit: 'hoodie', pattern: 'trim', emblem: 'question' }), characterSchema.parse({ id: 'b', name: 'B', hair: 'slick', outfit: 'jersey', accessories: ['sunglasses', 'watch'] })], style = styleSchema.parse({ look: 'toy', caption_position: 'bottom' });
const one = (o) => sceneSchema.parse({ id: 's1', min_duration: 2, ...o }), check = (s) => checkStoryboard({ cast, scenes: [s], style }, config);

test('every new place draws with its actions', async () => {
  const scenes = [
    one({ set: 'sari_sari_store', on_screen_text: 'ANG UTANG MO', camera: { shot: 'wide', move: 'push_in' } }),
    one({ set: 'barangay_street', characters: [{ id: 'a', action: 'run_right' }, { id: 'b', position: 'back_right', action: 'hide_forehead', holding: 'phone', forehead: { text: 'P48,000' } }], camera: { shot: 'full', focus: 'a' } }),
    one({ set: 'palengke', characters: [{ id: 'a', action: 'hide_run_left' }, { id: 'b', position: 'left', action: 'run_left', holding: 'list' }] }),
    one({ set: 'filipino_kitchen', characters: [{ id: 'b', position: 'left', action: 'cook' }, { id: 'a', position: 'right', action: 'look_away', emotion: 'embarrassed' }], props: [{ name: 'stove', position: 'left' }] }),
    one({ set: 'bathroom', characters: [{ id: 'a', facing: 'away', forehead: { text: 'P50', at: 0.3 } }], camera: { shot: 'mirror', focus: 'a' } }),
    one({ set: 'barangay_house', characters: [{ id: 'a', position: 'hug_left', facing: 'right', action: 'hug', emotion: 'touched' }, { id: 'b', position: 'hug_right', facing: 'left', action: 'hug' }], camera: { shot: 'close_up', move: 'reveal', focus: 'a' }, on_screen_text: 'MAGKANO? 👇', text_at: 1 }),
    one({ set: 'filipino_kitchen', lighting: 'golden_hour', characters: [{ id: 'a', position: 'hug_left', facing: 'right', action: 'hug_then_point', emotion: 'playful' }, { id: 'b', position: 'hug_right', facing: 'left', action: 'hug' }], camera: { shot: 'close_up', move: 'push_in', focus: 'a' }, lines: [{ text: 'A… wala.', say: 'Ey… wala.' }, { text: 'B… oo.' }], bubbles: [{ text: 'A) WALA 😇', at_line: 0 }, { text: 'B) MERON 😅', side: 'right', at_line: 1 }], on_screen_text: 'IKAW? A o B? 👇' }),
  ];
  for (const s of scenes) { assert.deepEqual(check(s), [], s.set); const jpg = await previewScene({ story: { cast, scenes: [s], style }, sceneId: 's1', at: 0.6, seed: 't', dir: '/nonexistent' }); assert.ok(jpg.length > 12000, `${s.set} ${jpg.length}`); }
});
test('the mirror shot is refused where there is no mirror', () => assert.match(check(one({ set: 'kitchen', characters: [{ id: 'a' }], camera: { shot: 'mirror', focus: 'a' } })).join(), /needs set bathroom/));
test('a respelled line keeps its captions and must match word for word', async () => {
  const { timeline, lineRequest } = await import('../src/render/pipeline.js'), s = one({ set: 'stage', lines: [{ text: 'A… wala.', say: 'Ey… wala.' }] });
  assert.equal(lineRequest(s.lines[0], { cast, style }).text, 'Ey… wala.');
  const tl = timeline(s, [{ pcm: new Float32Array(24000), words: [{ text: 'Ey…', start: 0, end: 0.4 }, { text: 'wala.', start: 0.5, end: 0.9 }] }], { lead: 0, tail: 0 }); assert.deepEqual(tl.words.map((w) => w.text), ['A…', 'wala.']);
  assert.match(check(one({ set: 'stage', lines: [{ text: 'A… wala.', say: 'Ey' }] })).join(), /same number of words/);
  assert.match(check(one({ set: 'stage', bubbles: [{ text: 'A', at_line: 2 }] })).join(), /does not exist/);
});
test('music can change part way', () => {
  const at = (b, t) => b.subarray(44 + Math.round(t * 48000) * 4, 44 + Math.round((t + 0.5) * 48000) * 4), o = { length: 6, voices: [], fx: [], musicVolume: 0.5, seed: 'x' };
  const both = mix({ ...o, moods: [{ mood: 'playful', at: 0 }, { mood: 'none', at: 3 }] }); assert.ok(at(both, 1).some((v) => v)); assert.ok(at(both, 5).every((v) => !v));
});

test('acted moments, timed cuts and a music stop draw and time correctly', async () => {
  const { timeline } = await import('../src/render/pipeline.js');
  const two = (action, extra = {}) => one({ set: 'barangay_street', lighting: 'midday', characters: [{ id: 'a', position: 'left', facing: 'right', action, forehead: { text: 'P50', at: 0.5, style: 'blink' } }, { id: 'b', position: 'right', facing: 'left' }], camera: { shot: 'two_shot', move: 'dolly_to', focus: 'a' }, cuts: [{ at: 0.6, shot: 'medium', move: 'whip_pan', focus: 'b' }], effects: ['speed_lines'], lines: [], min_duration: 1.5, ...extra });
  for (const a of ['yawn_shock', 'show_off', 'wave_then_shy', 'sprint_right', 'tearful_hug', 'hug_pat']) assert.deepEqual(check(two(a)), [], a);
  const s = one({ set: 'stage', start_delay: 1, lines: [{ text: 'Hi there.' }] }), clip = [{ pcm: new Float32Array(24000), words: [{ text: 'Hi', start: 0, end: 0.4 }, { text: 'there.', start: 0.5, end: 0.9 }] }];
  assert.ok(Math.abs(timeline(s, clip, { lead: 0, tail: 0 }).words[0].start - 1) < 0.01);
  const { music } = await import('../src/render/audio.js'), [l] = music('soft_piano', 2, 1, true); assert.ok(l.some((v) => Math.abs(v) > 0.001)); assert.ok(l.every(Number.isFinite));
});

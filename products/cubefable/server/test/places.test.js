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
  ];
  for (const s of scenes) { assert.deepEqual(check(s), [], s.set); const jpg = await previewScene({ story: { cast, scenes: [s], style }, sceneId: 's1', at: 0.6, seed: 't', dir: '/nonexistent' }); assert.ok(jpg.length > 12000, `${s.set} ${jpg.length}`); }
});
test('the mirror shot is refused where there is no mirror', () => assert.match(check(one({ set: 'kitchen', characters: [{ id: 'a' }], camera: { shot: 'mirror', focus: 'a' } })).join(), /needs set bathroom/));
test('music can change part way', () => {
  const at = (b, t) => b.subarray(44 + Math.round(t * 48000) * 4, 44 + Math.round((t + 0.5) * 48000) * 4), o = { length: 6, voices: [], fx: [], musicVolume: 0.5, seed: 'x' };
  const both = mix({ ...o, moods: [{ mood: 'playful', at: 0 }, { mood: 'none', at: 3 }] }); assert.ok(at(both, 1).some((v) => v)); assert.ok(at(both, 5).every((v) => !v));
});

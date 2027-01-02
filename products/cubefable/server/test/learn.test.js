// The studio must learn from each account's own videos, keep that private, and forget on request.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { signIn, connect, mcp, project, fake, useFakeRenderer, until, stop, Lc } from './helpers.js';
after(stop); before(useFakeRenderer);
const buyer = async (email) => { const { account, b } = await signIn(email), { tokens } = await connect(b); Lc.claimLicense(account.id, Lc.issueLicense('admin', { plan: 'starter', months: 1 }).key); return { account, b, m: await mcp(tokens.access_token) }; };
const draw = async (u, id) => { const r = await u.m.call('start_render', { project_id: id, max_credits: 100 }); assert.equal(r.error, null); await until(async () => (await u.m.call('get_render_status', { render_id: r.data.render_id })).data.status === 'done'); };
const mem = async (u) => (await u.m.call('get_studio_memory')).data;

test('every finished video teaches: usual choices, real length and what gets changed', async () => {
  const u = await buyer('learn@example.com'); let d = await mem(u); assert.equal(d.videos_learned_from, 0); assert.deepEqual(d.usual_choices, {}); assert.ok(d.studio_tips.length > 3);
  const a = await project(u.m, 'One'), guess = (await u.m.call('get_project', { project_id: a })).data.approx_seconds; fake.seconds = guess * 1.3;
  await draw(u, a); assert.equal((await mem(u)).length_habit, undefined, 'one video is not a habit');
  await draw(u, await project(u.m, 'Two')); d = await mem(u); assert.equal(d.videos_learned_from, 2); assert.match(d.length_habit, /longer/);
  const now = (await u.m.call('get_project', { project_id: a })).data.approx_seconds; assert.ok(now > guess, `${now} should allow for the longer videos than ${guess}`);
  await draw(u, await project(u.m, 'Three')); d = await mem(u); assert.deepEqual(d.usual_choices.aspect_ratio, { value: '9:16', videos: 3, of: 3 });
  await u.m.call('update_scene', { project_id: a, scene_id: 's1', changes: { lighting: 'sunset' } }); await draw(u, a); d = await mem(u);
  assert.equal(d.videos_learned_from, 3, 'a new version is not a new video'); assert.deepEqual(d.often_changed_after_first_version, [{ part: 'place and light', videos: 1 }]);
  await u.m.call('delete_project', { project_id: a, confirm_title: 'One' }); assert.equal((await mem(u)).videos_learned_from, 2, 'a deleted video is no longer used'); fake.seconds = null;
});
test('notes are saved once, stay in their own account and can be forgotten', async () => {
  const u = await buyer('notes@example.com'), v = await buyer('other@example.com'), p = await project(u.m, 'Bakery');
  const s = await u.m.call('save_lesson', { note: 'Keep endings  short', topic: 'length', project_id: p }); assert.equal(s.data.saved, true); assert.equal((await u.m.call('save_lesson', { note: 'keep endings short' })).data.already_known, true);
  const n = (await mem(u)).notes; assert.equal(n.length, 1); assert.equal(n[0].from_video, 'Bakery'); assert.deepEqual((await mem(v)).notes, []);
  assert.match((await v.m.call('save_lesson', { note: 'Peek at it', project_id: p })).error, /not found/); assert.match((await v.m.call('forget_lesson', { note_id: n[0].note_id })).error, /not found/);
  assert.equal((await u.m.call('forget_lesson', { note_id: n[0].note_id })).data.forgotten, n[0].note_id); assert.deepEqual((await mem(u)).notes, []);
});
test('the Learning page shows, switches off and clears; notes are shown as plain text', async () => {
  const u = await buyer('page@example.com'), csrf = await u.b.csrf(); await u.m.call('save_lesson', { note: '<script>alert(1)</script> warm light' });
  const page = (await u.b.go('/learning')).text; assert.match(page, /&#60;script&#62;/); assert.ok(!page.includes('<script>alert'));
  assert.equal((await u.b.go('/learning/switch', { on: '' })).status, 403, 'needs the form token'); await u.b.go('/learning/switch', { csrf, on: '' });
  const off = await mem(u); assert.equal(off.learning, 'off'); assert.equal(off.notes, undefined); assert.match((await u.m.call('save_lesson', { note: 'Use rain' })).error, /switched off/);
  await u.b.go('/learning/switch', { csrf, on: '1' }); assert.equal((await mem(u)).notes.length, 1);
  await u.b.go('/learning/clear', { csrf }); assert.equal((await mem(u)).notes.length, 1, 'needs the tick'); await u.b.go('/learning/clear', { csrf, sure: '1' }); assert.deepEqual((await mem(u)).notes, []);
});

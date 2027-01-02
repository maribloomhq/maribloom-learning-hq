import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
process.env.RENDER_KEY = 'test-secret-key'; process.env.ELEVENLABS_API_KEY = 'unused';
const { base, stop, db } = await import('./helpers.js');
const { useStudioRenderer, recoverStudio, stopStudio } = await import('../src/studio-api.js');
const { readBrief } = await import('../src/brief.js'); const { config } = await import('../src/config.js'); const { slot } = await import('../src/slot.js');
const sample = JSON.parse(fs.readFileSync(new URL('../../samples/studio-request.json', import.meta.url)));
const call = (url, { method = 'GET', body, key = 'test-secret-key' } = {}) => fetch(base + url, { method, headers: { ...(key ? { 'x-render-key': key } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, body: typeof body === 'string' ? body : body && JSON.stringify(body) });
const settle = async (id, want) => { for (let i = 0; i < 200; i++) { const j = await (await call(`/jobs/${id}`)).json(); if (j.status === want) return j; await new Promise((r) => setTimeout(r, 15)); } assert.fail(`job never became ${want}`); };
let gate, mode = 'ok', now = 0, most = 0, calls = 0;
useStudioRenderer(async ({ outDir, signal }) => { calls++; now++; most = Math.max(most, now); try { if (gate) await Promise.race([gate, new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason)))]); if (mode === 'fail') throw new Error(`Premium voice service returned HTTP 401. ${'x'.repeat(3000)}\nstack`); fs.mkdirSync(outDir, { recursive: true }); fs.writeFileSync(path.join(outDir, 'video.mp4'), 'fake mp4 bytes'); } finally { now--; } });
test.after(async () => { stopStudio(); await stop(); });

test('health is open; everything else needs the key', async () => {
  const h = await call('/health', { key: null }); assert.equal(h.status, 200); assert.deepEqual(await h.json(), { ok: true });
  for (const key of [null, 'wrong']) for (const [u, o] of [['/studio', { method: 'POST', body: sample }], ['/jobs/x', {}], ['/jobs/x/file', {}]]) { const r = await call(u, { ...o, key }); assert.equal(r.status, 401); assert.match((await r.json()).error, /X-Render-Key/); }
  const k = config.renderKey; config.renderKey = ''; try { assert.equal((await call('/jobs/x', { key: '' })).status, 503); } finally { config.renderKey = k; }
});
test('start, poll, download: exactly the agreed shapes', async () => {
  let open; gate = new Promise((r) => (open = r));
  const r = await call('/studio', { method: 'POST', body: sample }); assert.equal(r.status, 202); const j = await r.json(); assert.deepEqual(Object.keys(j), ['job', 'status']); assert.equal(j.status, 'running');
  assert.deepEqual(await (await call(`/jobs/${j.job}`)).json(), { job: j.job, status: 'running', error: null }); assert.equal((await call(`/jobs/${j.job}/file`)).status, 409);
  assert.equal((await (await call('/studio', { method: 'POST', body: sample })).json()).job, j.job, 'a repeated request joins the running job');
  const two = await (await call('/studio', { method: 'POST', body: { ...sample, file_name: 'Ano ang / nasa "noo"?' } })).json(); assert.notEqual(two.job, j.job); assert.equal((await (await call(`/jobs/${two.job}`)).json()).status, 'running', 'a waiting job also says running');
  open(); gate = null; assert.deepEqual(await settle(j.job, 'done'), { job: j.job, status: 'done', error: null }); await settle(two.job, 'done'); assert.equal(most, 1, 'one video at a time');
  const f = await call(`/jobs/${j.job}/file`); assert.equal(f.status, 200); assert.equal(f.headers.get('content-type'), 'video/mp4'); assert.match(f.headers.get('content-disposition'), /Mag-brownout.*\.mp4/); assert.equal(await f.text(), 'fake mp4 bytes');
  assert.equal((await call(`/jobs/${two.job}/file`)).status, 200);
});
test('failures give a short reason; bad requests say what to fix', async () => {
  mode = 'fail'; const j = await (await call('/studio', { method: 'POST', body: sample })).json(), e = await settle(j.job, 'error'); mode = 'ok'; assert.match(e.error, /HTTP 401/); assert.ok(e.error.length <= 400);
  assert.equal((await call(`/jobs/${j.job}/file`)).status, 409); assert.equal((await call('/jobs/nope')).status, 404); assert.equal((await call('/jobs/..%2F..%2Fx/file')).status, 404);
  const bad = async (b, re) => { const r = await call('/studio', { method: 'POST', body: b }); assert.equal(r.status, 400); assert.match((await r.json()).error, re); };
  await bad('{oops', /not valid JSON/); await bad({}, /file_name.*scenes/s); await bad({ ...sample, voice_id: 'no such' }, /voice_id/); await bad({ ...sample, scenes: [{ say: 'Hi', characters: ['wala'] }] }, /scenes\.0\.characters/); await bad({ ...sample, scenes: [{ sya: 'typo' }] }, /scenes\.0/); await bad({ ...sample, characters: [{ name: 'X', hair: 'mohawk' }] }, /characters\.0: hair/);
});
test('jobs cut off by a restart run again, but not forever', async () => {
  const row = (id, n) => db.run("INSERT INTO studio_jobs(id,status,file_name,body_hash,story_json,attempts,created_at) VALUES(?,'running','x','h',?,?,?)", id, JSON.stringify(readBrief(sample).story), n, Date.now());
  row('again', 1); row('stuck', 3); recoverStudio(); await settle('again', 'done'); assert.match((await settle('stuck', 'error')).error, /restarted repeatedly/);
});
test('a cancelled wait leaves the drawing line free', async () => {
  const a = await slot(), ac = new AbortController(), b = slot(ac.signal); ac.abort(new Error('stop')); await assert.rejects(b, /stop/); const c = slot(); a(); a(); (await c)(); (await slot())();
});
test('plain words become the right picture', () => {
  const s = readBrief(sample).story.scenes; assert.deepEqual(s.map((x) => x.set), ['sari_sari_store', 'barangay_street', 'palengke', 'filipino_kitchen', 'filipino_kitchen']); assert.equal(s[1].characters[0].forehead.text, '1%'); assert.equal(s[3].characters.find((c) => c.id === 'lola').action, 'cook'); assert.equal(s[3].cuts[0].focus, 'pako', 'the cook and the other person are both seen'); assert.equal(s.at(-1).bubbles.length, 2);
  const exact = readBrief({ ...sample, characters: [{ id: 'nene', name: 'Nene', hair: 'ponytail', top_color: '#ff0000' }], ending: null, scenes: [{ say: 'Hala!', shot: 'rooftop, low_angle', light: 'neon', camera: 'orbit_left', animation: 'Nene look_up', text: '' }] }).story.scenes[0]; assert.deepEqual([exact.set, exact.lighting, exact.camera.shot, exact.camera.move, exact.characters[0].action], ['rooftop', 'neon', 'low_angle', 'orbit_left', 'look_up']);
});
test('every style is named and pictured on the website, and the stickman sample is valid', async () => {
  const { LOOKS } = await import('../src/catalog.js'); for (const k of Object.keys(LOOKS)) assert.ok(fs.existsSync(new URL(`../assets/looks/${k}.jpg`, import.meta.url)), k); assert.ok(!(await (await fetch(base + '/')).text()).includes('undefined'));
  const { story } = readBrief(JSON.parse(fs.readFileSync(new URL('../../samples/studio-request-stickman.json', import.meta.url)))); assert.equal(story.style.look, 'stickman'); assert.equal(story.scenes[0].characters[0].id, 'pako', 'the sign scene has a stickman too'); assert.equal(story.scenes[0].characters[0].holding, undefined);
});

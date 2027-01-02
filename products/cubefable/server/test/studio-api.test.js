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

const { voiceProblem } = await import('../src/render/tts.js');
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
  open(); gate = null; const d = await settle(j.job, 'done'); assert.deepEqual([d.job, d.status, d.error, d.file_name], [j.job, 'done', null, 'Brownout - Isang Linggo.mp4']); assert.match(d.script, /^Unang araw.*KAYA MO BA/s); assert.match(d.caption, /^Brownout - Isang Linggo\nIKAW/); assert.deepEqual(d.notes, []); await settle(two.job, 'done'); assert.equal(most, 1, 'one video at a time');
  const f = await call(`/jobs/${j.job}/file`); assert.equal(f.status, 200); assert.equal(f.headers.get('content-type'), 'video/mp4'); assert.match(f.headers.get('content-disposition'), /Brownout.*\.mp4/); assert.equal(await f.text(), 'fake mp4 bytes');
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
test('every style is named and pictured on the website, and the explainer sample is valid', async () => {
  const { LOOKS } = await import('../src/catalog.js'); for (const k of Object.keys(LOOKS)) assert.ok(fs.existsSync(new URL(`../assets/looks/${k}.jpg`, import.meta.url)), k); assert.ok(!(await (await fetch(base + '/')).text()).includes('undefined'));
  const { story } = readBrief(JSON.parse(fs.readFileSync(new URL('../../samples/studio-request-explainer.json', import.meta.url)))); assert.equal(story.style.look, 'stickman'); assert.equal(story.scenes[0].characters[0].id, 'mia', 'the title card has a stickman too');
});
const bare = (x = {}) => ({ file_name: 'x', voice_id: 'LEW662w1WBkoV4zn5iJJ', scenes: [{ say: 'The shop opens.', shot: 'cafe, medium' }], ...x }), brief = (x) => readBrief(bare(x)).story;
test('the studio is general: no preset means no brand, no rules and no forced ending', () => {
  const s = brief(); assert.equal(s.scenes.length, 1); assert.equal(s.cast[0].id, 'host'); assert.equal(s.style.look, 'stickman'); assert.equal(s.style.language, 'en'); assert.doesNotMatch(JSON.stringify(s), /pako|paano|maribloom/i);
  assert.ok(brief({ scenes: [{ say: 'What if the lights go out?' }] })); assert.throws(() => brief({ preset: 'nope' }), /paanokung, maribloom, justchay/); assert.throws(() => brief({ preset: '__proto__' }), /not saved/);
});
test('a preset fills the gaps and the request always wins', () => {
  const p = brief({ preset: 'paanokung' }); assert.equal(p.cast[0].id, 'pako'); assert.equal(p.style.language, 'fil'); assert.equal(p.scenes.at(-1).bubbles.length, 2);
  for (const x of [{ scenes: [{ say: 'Paano kung wala.' }] }, { title_card: 'READY KA NA?' }]) assert.throws(() => brief({ preset: 'paanokung', ...x }), /show, don't ask/);
  assert.ok(brief({ preset: 'paanokung', avoid_questions: false, scenes: [{ say: 'Paano kung wala?' }] }));
  const o = brief({ preset: 'paanokung', language: 'en', characters: ['lola'], ending: null, music: 'epic' }); assert.deepEqual([o.style.language, o.cast[0].id, o.scenes.length, o.style.music], ['en', 'lola', 1, 'epic']);
  assert.equal(brief({ preset: 'maribloom' }).scenes.at(-1).bubbles[0].side, 'center'); assert.equal(brief({ preset: 'justchay' }).scenes.at(-1).on_screen_text, 'Padayon lang.');
});
test('title card, captions, length, shots and endings come from the request', () => {
  const s = brief({ title_card: 'SALE: DAY 1', captions: false, length_seconds: 10, shots: 7, ending: { type: 'call_to_action', text: 'Order now', button: 'Message us' } });
  assert.equal(s.scenes[0].on_screen_text, 'SALE: DAY 1'); assert.equal(s.style.captions, false); assert.equal(s.style.fit_seconds, 10); assert.equal(s.scenes.reduce((n, x) => n + x.shot_count, 0), 7);
  assert.equal(brief({ ending: 'none' }).scenes.length, 1); assert.throws(() => brief({ ending: { type: 'question' } }), /needs "question"/); assert.throws(() => brief({ length_seconds: 5, scenes: Array(6).fill({ say: 'This is quite a long sentence that takes a while to read aloud.' }) }), /Cut about \d+ words/);
  assert.equal(brief({ title_card: { text: 'HELLO', place: 'plain card' } }).scenes[0].set, 'title_card');
});
test('quality rules fit every video', () => {
  const s = brief({ scenes: [{ say: "Ice is ₱50 now. Rice is P'1,200 now.", text: 'ICE: ₱ 80' }] }), a = s.scenes[0]; assert.equal(a.lines[0].text, 'Ice is P50 now. Rice is P1,200 now.'); assert.match(a.lines[0].say, /50-pesos now.*1,200-pesos now/); assert.equal(a.on_screen_text, 'ICE: P80');
  assert.equal(a.camera.move, 'rush_in'); assert.ok(a.sfx[0].at < 1); assert.ok(s.style.max_shot_seconds < 3); assert.equal(brief({ scenes: [{ say: 'Hi.', camera: 'static' }] }).scenes[0].camera.move, 'static', 'a camera the request chose is kept');
});
test('a job can be cancelled while it runs, and deleted after', async () => {
  let open; gate = new Promise((r) => (open = r)); const post = async (x) => (await (await call('/studio', { method: 'POST', body: bare(x) })).json()).job, del = (id, o) => call(`/jobs/${id}`, { method: 'DELETE', ...o });
  const a = await post({ file_name: 'a' }), b = await post({ file_name: 'b', caption: 'Paano kung… ₱5?' }); assert.equal((await del(a, { key: 'wrong' })).status, 401); assert.deepEqual(await (await del(a)).json(), { job: a, status: 'deleted' }); assert.equal((await call(`/jobs/${a}`)).status, 404);
  open(); gate = null; const d = await settle(b, 'done'); assert.equal(d.caption, 'Paano kung… ₱5?', 'a caption that was sent comes back unchanged'); const dir = path.join(config.dataDir, 'studio', b); assert.ok(fs.existsSync(dir)); assert.equal((await del(b)).status, 200); assert.ok(!fs.existsSync(dir)); assert.ok(!fs.existsSync(path.join(config.dataDir, 'studio', a))); assert.equal((await del(b)).status, 404);
});
test('style names, character voices and ElevenLabs problems', () => {
  assert.equal(brief({ style: 'blocky' }).style.look, 'toy'); assert.equal(brief({ style: 'stickman' }).style.look, 'stickman'); assert.throws(() => brief({ style: 'oil paint' }), /look/);
  const s = brief({ characters: [{ id: 'lola', voice_id: 'AAAAAAAAAAAAAAAAAAAA' }, 'pako'], scenes: [{ say: 'Hay naku.', speaker: 'lola' }] }); assert.equal(s.cast[0].voice, 'id_AAAAAAAAAAAAAAAAAAAA'); assert.equal(s.cast[1].voice, s.style.narrator_voice); assert.equal(s.scenes[0].lines[0].speaker, 'lola'); assert.throws(() => brief({ characters: [{ id: 'lola', voice_id: 'x' }] }), /characters\.0\.voice_id/);
  assert.match(voiceProblem(401, '{"detail":{"status":"quota_exceeded"}}'), /^Not enough ElevenLabs credits/); assert.match(voiceProblem(401, '{"detail":{"status":"invalid_api_key"}}'), /refused the key/); assert.match(voiceProblem(404, ''), /voice_id/);
});

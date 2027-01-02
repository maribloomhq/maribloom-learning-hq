// The buyer's choices: genre, style, language, length, shape, characters, and their own pictures.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const H = await import('./helpers.js'); after(H.stop);
const { GENRES, LOOKS, ASPECTS, LANGUAGES, VOICES, voiceIn } = await import('../src/catalog.js');
const { guessSceneSeconds } = await import('../src/schema.js');
const person = async (mail) => { const s = await H.signIn(mail), c = await H.connect(s.b); return { ...s, m: await H.mcp(c.tokens.access_token) }; };
const a = await person('maker@test.dev'), other = await person('other@test.dev');
const png = (w, h) => execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `color=c=red:s=${w}x${h}`, '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', '-'], { maxBuffer: 1e8 });
const send = async (url, body, name = 'shot.png') => { const f = new FormData(); f.append('file', new Blob([body]), name); const r = await fetch(url, { method: 'POST', body: f }); return { status: r.status, text: await r.text() }; };
let id, link, pic;

test('every genre has a complete, usable preset and horror is never a default', async () => {
  assert.ok(Object.keys(GENRES).length >= 8); for (const k of ['commercial', 'cinematic', 'educational', 'comedy', 'romance', 'horror']) assert.ok(GENRES[k], k);
  for (const [k, g] of Object.entries(GENRES)) { assert.ok(LOOKS[g.defaults.look], k); assert.ok(VOICES[g.defaults.narrator_voice], k); assert.ok(g.structure.length >= 5 && g.guidance.length > 60, k); }
  const t = (await a.m.client.listTools()).tools.find((x) => x.name === 'create_project').inputSchema; assert.ok(t.required.includes('genre')); assert.equal(t.properties.genre.default, undefined);
});
test('a project keeps every choice the buyer makes', async () => {
  const r = await a.m.call('create_project', { title: 'Anuncio', genre: 'commercial', idea: 'Una panadería', visual_style: 'comic', aspect_ratio: '16:9', language: 'es', duration_seconds: 20 }); assert.equal(r.error, null); id = r.data.project_id;
  assert.deepEqual([r.data.genre, r.data.visual_style, r.data.aspect_ratio, r.data.frame, r.data.language, r.data.target_seconds], ['commercial', 'comic', '16:9', '1920x1080', 'Spanish', 20]);
});
test('length is checked against the plan and against the request', async () => {
  assert.match((await a.m.call('create_project', { title: 'x', genre: 'story', idea: 'abc', duration_seconds: 300 })).error, /up to 40 seconds/);
  const r = await a.m.call('save_storyboard', { project_id: id, scenes: [{ id: 's1', set: 'shop', lines: [{ text: 'Hola.' }] }] }); assert.match(r.data.length_note, /20 were asked for/);
});
test('a language without included voices is refused clearly when premium voices are off', async () => {
  assert.match((await a.m.call('create_project', { title: 'x', genre: 'story', idea: 'abc', language: 'de' })).error, /German narration needs premium voices/);
  assert.match((await a.m.call('save_storyboard', { project_id: id, style: { language: 'de' } })).error, /premium voice/);
});
test('every included voice works in every included language', () => { for (const [l, L] of Object.entries(LANGUAGES)) if (!L.premium && l !== 'en') for (const [n, v] of Object.entries(VOICES)) { const q = voiceIn(n, v, l); assert.ok([L.f, L.m].includes(q.id)); assert.equal(q.id[1] === 'm' || !!(L.lower && v.id[1] === 'm'), v.id[1] === 'm', `${n} in ${l}`); assert.ok(guessSceneSeconds({ min_duration: 1, lines: [{ speaker: 'narrator', text: 'Hola mundo', pause_after: 0 }] }, { cast: [], style: { narrator_voice: n, language: l } }) > 0); } });
test('pictures upload through the private link, are cleaned, and can be used', async () => {
  link = (await a.m.call('get_upload_link', { project_id: id })).data.upload_url; assert.match((await (await fetch(link)).text()), /Add pictures to Anuncio/);
  const r = await send(link, png(3000, 1500)); assert.equal(r.status, 200, r.text); pic = JSON.parse(r.text).added[0]; assert.deepEqual([pic.width, pic.height], [2160, 1080]);
  assert.equal((await a.m.call('get_project', { project_id: id })).data.pictures[0].asset_id, pic.asset_id);
  const ok = await a.m.call('save_storyboard', { project_id: id, scenes: [{ id: 's1', set: 'picture', picture: { asset: pic.asset_id, layout: 'product' }, card: { headline: 'Pan de masa madre' }, lines: [{ text: 'Pan recién hecho.' }] }, { id: 's2', set: 'title_card', card: { headline: 'Visítanos hoy', button: 'Reserva' } }], style: { brand: { name: 'Horno', color: '#7a3b1e', logo: pic.asset_id } } }); assert.equal(ok.error, null);
});
test('bad uploads are refused', async () => {
  for (const [b, n] of [[Buffer.from('<svg onload=alert(1)>'), 'x.svg'], [Buffer.from('%PDF-1.4'), 'x.png'], [Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(40)]), 'broken.png'], [png(20, 20), 'tiny.png'], [Buffer.alloc(11e6), 'big.png']]) assert.equal((await send(link, b, n)).status, 400, n);
  const bomb = Buffer.from(png(100, 100)); bomb.writeUInt32BE(60000, 16); bomb.writeUInt32BE(60000, 20); assert.match((await send(link, bomb)).text, /too large/);
  assert.equal((await send(link.replace(/s=./, 's=x'), png(100, 100))).status, 404); assert.equal((await fetch(link.replace(/e=\d+/, 'e=1'))).status, 404);
  const x = (await other.m.call('create_project', { title: 'Mine', genre: 'story', idea: 'abc' })).data.project_id; assert.equal((await send(link.replace(id, x), png(100, 100))).status, 404, 'a link opens only its own project');
});
test('one buyer cannot see or use another buyer\'s picture', async () => {
  const x = (await other.m.call('list_projects')).data.projects[0].project_id; assert.match((await other.m.call('save_storyboard', { project_id: x, scenes: [{ id: 's1', set: 'picture', picture: { asset: pic.asset_id } }] })).error, /not uploaded to this project/);
  assert.equal((await other.b.go(`/pictures/${pic.asset_id}`)).status, 404); assert.equal((await a.b.go(`/pictures/${pic.asset_id}`)).headers.get('content-type'), 'image/webp'); assert.match((await other.m.call('get_upload_link', { project_id: id })).error, /not found/);
});
test('a picture in use cannot be removed; deleting the project removes its files', async () => {
  const csrf = await a.b.csrf(`/projects/${id}`), r = await a.b.go(`/pictures/${pic.asset_id}/delete`, { csrf }); assert.equal(r.status, 400); assert.match(r.text, /used in the video/);
  const files = () => fs.readdirSync(process.env.DATA_DIR, { recursive: true }).filter((f) => f.endsWith('.webp')); assert.equal(files().length, 1);
  await a.m.call('delete_project', { project_id: id, confirm_title: 'Anuncio' }); assert.equal(files().length, 0);
});
test('card and picture mistakes are explained', async () => {
  const p = (await a.m.call('create_project', { title: 'c', genre: 'story', idea: 'abc' })).data.project_id, bad = async (s) => (await a.m.call('save_storyboard', { project_id: p, cast: H.cast, scenes: [{ id: 's1', ...s }] })).error;
  assert.match(await bad({ set: 'title_card' }), /needs card/); assert.match(await bad({ set: 'picture' }), /needs picture/); assert.match(await bad({ set: 'park', card: { headline: 'x' } }), /title_card/); assert.match(await bad({ set: 'title_card', card: { headline: 'x' }, characters: [{ id: 'pip' }] }), /cannot hold characters/);
  assert.deepEqual(Object.values(ASPECTS).every(([w, h]) => w % 2 === 0 && h % 2 === 0), true);
});
test('held things, insert shots and a line in another language', async () => {
  const p = (await a.m.call('create_project', { title: 'h', genre: 'drama', idea: 'abc' })).data.project_id, save = async (who, line) => (await a.m.call('save_storyboard', { project_id: p, cast: H.cast, scenes: [{ id: 's1', set: 'park', camera: { shot: 'insert', focus: who.id }, characters: [who], lines: [line] }] })).error;
  const who = H.cast[0].id, line = { text: 'May pangalan ba sa order?', language: 'fil' };
  assert.equal(await save({ id: who, holding: 'envelope' }, line), null); assert.match(await save({ id: who }, line), /holding something/); assert.match(await save({ id: who, holding: 'envelope' }, { text: 'Hallo', language: 'de' }), /language/);
  const { tagalog } = await import('../src/render/tts.js'); assert.equal(tagalog('May pangalan ba sa order'), 'maj paˈŋalan ba sa ˈoɾdeɾ'); assert.equal(voiceIn('elder_warm', VOICES.elder_warm, 'fil').id, VOICES.elder_warm.id);
});

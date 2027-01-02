// Draws the cast portraits and records the voice samples used on the public page: node scripts/make-site-media.js
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { openRenderer } from '../src/render/browser.js';
import { speak, RATE } from '../src/render/tts.js';
import { characterSchema, sceneSchema, styleSchema } from '../src/schema.js';
import { PRESETS } from '../src/presets.js';
import { VOICES, LOOKS } from '../src/catalog.js';
import { config } from '../src/config.js';
const at = (d) => new URL(`../assets/${d}/`, import.meta.url), cast = at('cast'), voices = at('voices'), tmp = `${config.dataDir}/site-media`;
for (const d of [cast, voices]) fs.mkdirSync(d, { recursive: true });
const ff = (args, input) => { const r = spawnSync(config.ffmpeg, ['-v', 'error', '-y', ...args], { input }); if (r.status) throw new Error(String(r.stderr)); };
const r = await openRenderer();
for (const p of PRESETS) {
  const c = characterSchema.parse(p), dark = c.kind === 'shade', scene = sceneSchema.parse({ id: 's1', set: 'stage', lighting: dark ? 'dusk' : ['studio', 'day', 'sunset', 'dusk'][PRESETS.indexOf(p) % 4], camera: { shot: 'full' }, characters: [{ id: c.id, emotion: dark ? 'neutral' : 'happy' }] });
  await r.load({ scene, cast: [c], style: styleSchema.parse({}), seed: 'site', width: 360, height: 640, fps: 24, duration: 3, words: [], mouths: {}, sfx: [] });
  ff(['-i', '-', '-vf', dark ? 'crop=360:480:0:0,scale=300:-2' : 'crop=360:480:0:36,scale=300:-2', '-q:v', '4', new URL(`${c.id}.jpg`, cast).pathname], Buffer.from(await r.frame(30)));
}
const looks = at('looks'); fs.mkdirSync(looks, { recursive: true });
for (const look of Object.keys(LOOKS)) { // one scene in every style
  const ids = ['nia', 'kenji'], cast = PRESETS.filter((p) => ids.includes(p.id)).map((p) => characterSchema.parse(p)), scene = sceneSchema.parse({ id: 's1', set: 'cafe', lighting: 'day', camera: { shot: 'medium', focus: 'nia' }, characters: [{ id: 'nia', emotion: 'happy' }] });
  await r.load({ scene, cast, style: styleSchema.parse({ look }), seed: 'site', width: 480, height: 480, fps: 24, duration: 3, words: [], mouths: {}, sfx: [] }); ff(['-i', '-', '-q:v', '3', new URL(`${look}.jpg`, looks).pathname], Buffer.from(await r.frame(30)));
}
await r.close();
for (const v of Object.keys(VOICES)) { const s = await speak({ text: 'On our street, every kid gets one door. And it only opens once.', voice: v, speed: 1.1 }, tmp); ff(['-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-af', 'loudnorm=I=-16:TP=-1.5', '-b:a', '64k', new URL(`${v}.mp3`, voices).pathname], Buffer.from(s.pcm.buffer, s.pcm.byteOffset, s.pcm.byteLength)); }
console.log('Site media ready'); process.exit(0);

// Storyboard in, MP4 out. Each scene is its own cached clip, so a revision only redraws what changed.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { config } from '../config.js';
import { voices, ASPECTS } from '../catalog.js';
import { guessSceneSeconds } from '../schema.js';
import { speak, isSpoken, RATE } from './tts.js';
import { mix, envelope } from './audio.js';
import { openRenderer } from './browser.js';
import { cards } from './page/cards.js';

const ENGINE = 'e15'; // bump when drawing code changes so old clips are not reused
const gaps = (story) => (story.style.pace === 'fast' ? { lead: 0.06, tail: 0.1 } : { lead: 0.25, tail: 0.35 });
const sha = (x) => crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 40);

export const lineRequest = (line, story) => { const c = story.cast.find((k) => k.id === line.speaker); const language = line.language ?? story.style.language; const text = line.say ?? line.text; return c ? { text, voice: c.voice, speed: c.voice_speed, language } : { text, voice: story.style.narrator_voice, speed: story.style.narrator_speed, language }; };
export const frameSize = (story) => ASPECTS[story.style.aspect] ?? ASPECTS['9:16'];
/** Uploaded pictures a scene needs, as data the drawing page can read. Files never change once uploaded. */
export const assetFile = (dir, id) => path.join(dir, 'assets', `${path.basename(id)}.webp`);
const wants = (scene, story) => [...new Set([scene.picture?.asset, story.style.brand?.logo && (story.style.brand.watermark || scene.card?.show_logo) ? story.style.brand.logo : null].filter(Boolean))];
function images(scene, story, dir) { return Object.fromEntries(wants(scene, story).map((id) => { const f = assetFile(dir, id); if (!fs.existsSync(f)) throw Object.assign(new Error(`Picture "${id}" is missing. Upload it again or remove it from scene ${scene.id}.`), { userFacing: true }); return [id, `data:image/webp;base64,${fs.readFileSync(f).toString('base64')}`]; })); }

/** Everything that affects the pixels of a scene, minus timing. Used to tell whether a scene changed. */
export function sceneLook(scene, story, seed) {
  const ids = new Set([...scene.characters.map((c) => c.id), ...scene.lines.map((l) => l.speaker)]);
  const { purpose, music, music_stop, ...s } = scene;
  return sha([ENGINE, ...frameSize(story), config.fps, seed, scene.card || scene.picture || story.style.brand?.watermark ? story.style.brand : null, { ...s, sfx: s.sfx.map(({ volume, ...x }) => x) }, story.cast.filter((c) => ids.has(c.id)).map(({ role, name, ...c }) => c), story.style.caption_style, story.style.caption_position, story.style.caption_accent, story.style.look, story.style.pace, ...(story.style.max_shot_seconds ? [story.style.max_shot_seconds] : []), ...(story.style.captions === false ? ['no captions'] : []), scene.lines.map((l) => lineRequest(l, story))]);
}
const clipPath = (dir, look) => path.join(dir, 'clips', `${look}.mp4`);

/** Price a render before doing it: seconds to draw, premium characters, credits, and the operator's cost. */
export function estimate(story, seed, dir, force = []) {
  const tts = path.join(dir, 'voice'), all = voices(config), f = new Set(force);
  const rows = story.scenes.map((s) => {
    const look = sceneLook(s, story, seed), meta = `${clipPath(dir, look)}.json`, cached = !f.has(s.id) && fs.existsSync(clipPath(dir, look)) && fs.existsSync(meta);
    const seconds = fs.existsSync(meta) ? JSON.parse(fs.readFileSync(meta)).duration : guessSceneSeconds(s, story);
    const premium = s.lines.reduce((n, l) => { const q = lineRequest(l, story); return n + (all[q.voice]?.provider === 'elevenlabs' && !isSpoken(q, tts) ? q.text.length : 0); }, 0);
    return { scene_id: s.id, seconds: +seconds.toFixed(1), already_rendered: cached, premium_characters: premium };
  });
  const draw = rows.filter((r) => !r.already_rendered).reduce((n, r) => n + r.seconds, 0), total = rows.reduce((n, r) => n + r.seconds, 0), chars = rows.reduce((n, r) => n + r.premium_characters, 0);
  return { rows, total_seconds: +total.toFixed(1), new_seconds: +draw.toFixed(1), premium_characters: chars, ...price(draw, chars) };
}
export function price(seconds, chars) {
  const video = Math.ceil(seconds * config.creditsPerSecond - 1e-6) || 0, voice = Math.ceil((chars / 100) * config.creditsPer100PremiumChars - 1e-6) || 0;
  return { credits_video: video, credits_voice: voice, credits: video + voice };
}

export function timeline(scene, spoken, { lead, tail }) {
  let t = scene.lines.length ? lead + (scene.start_delay ?? 0) : 0; const words = [], clips = [], starts = [];
  scene.lines.forEach((l, i) => { const s = spoken[i]; starts.push(t); clips.push({ pcm: s.pcm, at: t, speaker: l.speaker }); const shown = l.say && l.text.trim().split(/\s+/); s.words.forEach((w, n) => words.push({ text: shown?.length === s.words.length ? shown[n] : w.text, start: +(t + w.start).toFixed(3), end: +(t + w.end).toFixed(3), speaker: l.speaker })); t += s.pcm.length / RATE + l.pause_after; });
  const frames = Math.ceil(Math.max(scene.min_duration, t + (scene.lines.length ? tail : 0)) * config.fps);
  const sfx = scene.sfx.map((x) => ({ name: x.name, volume: x.volume, time: +((x.at_line !== undefined ? starts[x.at_line] : 0) + x.at).toFixed(3) }));
  const mouths = {}; for (const c of clips) { const m = (mouths[c.speaker] ??= Array(frames).fill(0)), off = Math.round(c.at * config.fps); envelope(c.pcm, config.fps).forEach((v, i) => { if (off + i < frames) m[off + i] = v; }); }
  return { frames, duration: frames / config.fps, words, clips, sfx, mouths, starts };
}

function ff(args, signal) {
  const p = spawn(config.ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['pipe', 'ignore', 'pipe'], signal }); let err = ''; p.stderr.on('data', (d) => (err = (err + d).slice(-2000))); p.stdin.on('error', () => {});
  p.done = new Promise((ok, no) => { p.on('error', no); p.on('close', (c) => (c === 0 ? ok() : no(new Error(`ffmpeg failed: ${err.trim()}`)))); }); p.done.catch(() => {}); return p;
}
const jobFor = (scene, story, tl, seed, [w, h], dir) => ({ images: images(scene, story, dir), scene, cast: story.cast, style: story.style, seed, width: w, height: h, fps: config.fps, duration: tl.duration, words: tl.words, mouths: tl.mouths, sfx: tl.sfx, starts: tl.starts });

const CHUNK = 60; // frames; scenes are split so every processor core stays busy until the end
async function drawChunk(renderer, { p, from, to, tmp }, story, seed, dir, onFrame, signal) {
  if (renderer.scene !== p) { await renderer.load(jobFor(p.scene, story, p.tl, seed, frameSize(story), dir)); renderer.scene = p; }
  const enc = ff(['-f', 'image2pipe', '-c:v', 'mjpeg', '-r', config.fps, '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-maxrate', '8M', '-bufsize', '16M', '-bf', '0', '-threads', '2', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-video_track_timescale', '12288', tmp].map(String), signal);
  try { for (let i = from; i < to; i++) { signal?.throwIfAborted(); const buf = await renderer.frame(i); if (!enc.stdin.write(buf)) await Promise.race([once(enc.stdin, 'drain'), enc.done]); onFrame(); } enc.stdin.end(); await enc.done; } catch (e) { enc.kill('SIGKILL'); throw e; }
}
const listFile = (file, parts) => fs.writeFileSync(file, parts.map((f) => `file '${f.replaceAll("'", "'\\''")}'`).join('\n'));
async function joinChunks(p, signal) { const list = `${p.file}.txt`, tmp = `${p.file}.part.mp4`; listFile(list, p.chunks.map((c) => c.tmp)); await ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', tmp], signal).done; fs.writeFileSync(`${p.file}.json`, JSON.stringify({ duration: p.tl.duration })); fs.renameSync(tmp, p.file); fs.rmSync(list); for (const c of p.chunks) fs.rmSync(c.tmp); }

const stamp = (t) => { const ms = Math.round(t * 1000), p = (n, l = 2) => String(n).padStart(l, '0'); return `${p(Math.floor(ms / 3.6e6))}:${p(Math.floor(ms / 6e4) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };

/** dir: private project folder. outDir: where this version's finished files go. */
export async function render({ story, seed, dir, outDir, force = [], onProgress = () => {}, signal, maxSeconds = config.maxVideoSeconds }) {
  const t0 = performance.now(), forced = new Set(force);
  for (const d of ['clips', 'voice']) fs.mkdirSync(path.join(dir, d), { recursive: true }); fs.mkdirSync(outDir, { recursive: true });
  onProgress(0.01, 'Recording narration');
  let chars = 0; const plan = [];
  for (const scene of story.scenes) {
    const spoken = []; for (const l of scene.lines) { signal?.throwIfAborted(); const s = await speak(lineRequest(l, story), path.join(dir, 'voice')); if (!s.cached && s.provider === 'elevenlabs') chars += (l.say ?? l.text).length; spoken.push(s); }
    plan.push({ scene, spoken, tl: timeline(scene, spoken, gaps(story)) });
  }
  const spokenFor = plan.reduce((n, p) => n + p.tl.duration, 0), stretch = (story.style.fit_seconds ?? 0) / spokenFor; if (stretch > 1) for (const p of plan) { p.scene = { ...p.scene, min_duration: +(p.tl.duration * stretch).toFixed(3) }; p.tl = timeline(p.scene, p.spoken, gaps(story)); }
  for (const p of plan) { p.file = clipPath(dir, sceneLook(p.scene, story, seed)); p.draw = forced.has(p.scene.id) || !fs.existsSync(p.file) || !fs.existsSync(`${p.file}.json`); }
  for (const p of plan) if (!p.draw) fs.utimesSync(p.file, new Date(), new Date()); // keeps clips in use from being tidied away
  const total = plan.reduce((n, p) => n + p.tl.duration, 0);
  if (total > maxSeconds + 0.5) throw Object.assign(new Error(`The narrated video is ${total.toFixed(0)}s, over this plan's ${maxSeconds}s limit. Shorten the script.`), { userFacing: true });
  const todo = plan.filter((p) => p.draw), frames = todo.reduce((n, p) => n + p.tl.frames, 0); let done = 0;
  const tick = () => { done++; if (done % 12 === 0) onProgress(0.05 + 0.87 * (done / frames), `Drawing frames ${done} of ${frames}`); };
  // Workers share one queue; if any fails, the rest stop instead of finishing work nobody will use.
  const stop = new AbortController(), sig = signal ? AbortSignal.any([signal, stop.signal]) : stop.signal;
  for (const p of todo) { p.chunks = []; const n = Math.max(1, Math.round(p.tl.frames / CHUNK)); for (let i = 0; i < n; i++) p.chunks.push({ p, from: Math.round((i * p.tl.frames) / n), to: Math.round(((i + 1) * p.tl.frames) / n), tmp: `${p.file}.${i}.chunk.mp4` }); p.left = n; }
  const queue = todo.flatMap((p) => p.chunks);
  const results = await Promise.allSettled(Array.from({ length: Math.min(config.renderPages, queue.length) }, async () => {
    const r = await openRenderer();
    try { for (let c; (c = queue.shift()); ) { await drawChunk(r, c, story, seed, dir, tick, sig); if (--c.p.left === 0) await joinChunks(c.p, sig); } } catch (e) { stop.abort(e); throw e; } finally { await r.close().catch(() => {}); }
  }));
  if (stop.signal.aborted || signal?.aborted) for (const p of todo) for (const c of p.chunks) fs.rmSync(c.tmp, { force: true });
  signal?.throwIfAborted(); const bad = results.find((x) => x.status === 'rejected'); if (bad) throw stop.signal.reason ?? bad.reason;
  onProgress(0.93, 'Mixing sound');
  let at = 0; const vo = [], fx = [], srt = [], chapters = [], moods = [{ mood: story.style.music, at: 0 }];
  for (const p of plan) { const m = p.scene.music; if (m && m !== moods.at(-1).mood) { if (at) moods.push({ mood: m, at }); else moods[0].mood = m; } if (p.scene.music_stop !== undefined) moods.push({ mood: 'none', at: at + p.scene.music_stop }); chapters.push({ scene_id: p.scene.id, start: +at.toFixed(2), duration: +p.tl.duration.toFixed(2) }); for (const c of p.tl.clips) vo.push({ pcm: c.pcm, at: at + c.at }); for (const s of p.tl.sfx) fx.push({ name: s.name, at: at + s.time, volume: s.volume }); srt.push(...p.tl.words.map((w) => ({ ...w, start: w.start + at, end: w.end + at }))); at += p.tl.duration; }
  const wav = path.join(outDir, 'mix.wav'), list = path.join(outDir, 'list.txt'), mp4 = path.join(outDir, 'video.mp4');
  fs.writeFileSync(wav, mix({ length: total, voices: vo, fx, moods, musicVolume: story.style.music_volume, seed }));
  listFile(list, plan.map((p) => p.file));
  await ff(['-f', 'concat', '-safe', '0', '-i', list, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'aformat=channel_layouts=stereo,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,aformat=channel_layouts=stereo', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', mp4], signal).done;
  await ff(['-ss', String(Math.min(1, total / 2)), '-i', mp4, '-frames:v', '1', '-vf', 'scale=540:-2', '-q:v', '3', path.join(outDir, 'poster.jpg')], signal).done;
  fs.writeFileSync(path.join(outDir, 'captions.srt'), cards(srt).map((c, i) => `${i + 1}\n${stamp(c[0].start)} --> ${stamp(c.at(-1).end)}\n${c.map((w) => w.text).join(' ')}\n`).join('\n'));
  fs.rmSync(wav); fs.rmSync(list);
  const drawn = todo.reduce((n, p) => n + p.tl.duration, 0); onProgress(1, 'Done');
  return { duration: +total.toFixed(2), drawn_seconds: +drawn.toFixed(2), scenes_drawn: todo.map((p) => p.scene.id), premium_characters: chars, compute_seconds: +((performance.now() - t0) / 1000).toFixed(1), chapters };
}

let still, stillTimer, chain = Promise.resolve();
/** One low-resolution frame for checking composition. Kept warm briefly, one at a time. */
export function previewScene({ story, sceneId, at = 0.5, seed, dir }) {
  const run = chain.then(async () => {
    const scene = story.scenes.find((s) => s.id === sceneId); clearTimeout(stillTimer); still ??= await openRenderer();
    try {
      const dur = guessSceneSeconds(scene, story), frames = Math.ceil(dur * config.fps), words = [], starts = []; let t = scene.lines.length ? gaps(story).lead + (scene.start_delay ?? 0) : 0;
      for (const l of scene.lines) { starts.push(t); for (const w of l.text.trim().split(/\s+/)) { words.push({ text: w, start: t, end: t + 0.36, speaker: l.speaker }); t += 0.385; } t += l.pause_after; }
      const mouths = Object.fromEntries(scene.characters.map((c) => [c.id, Array.from({ length: frames }, (_, i) => (words.some((w) => w.speaker === c.id && i / config.fps >= w.start && i / config.fps <= w.end) ? 0.55 : 0))]));
      await still.load(jobFor(scene, story, { duration: frames / config.fps, words, mouths, starts, sfx: scene.sfx.map((x) => ({ name: x.name, time: x.at })) }, seed, frameSize(story).map((v) => Math.round(v * 0.2) * 2), dir));
      return await still.frame(Math.min(frames - 1, Math.floor(at * frames)), 'image/jpeg', 0.85);
    } catch (e) { await still.close().catch(() => {}); still = null; throw e; }
    finally { stillTimer = setTimeout(() => { still?.close().catch(() => {}); still = null; }, 60000); stillTimer.unref(); }
  });
  chain = run.catch(() => {}); return run;
}
export async function closePreview() { clearTimeout(stillTimer); await chain; await still?.close().catch(() => {}); still = null; }

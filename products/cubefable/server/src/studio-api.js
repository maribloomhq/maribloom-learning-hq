// Small private HTTP API for the owner's own automation (n8n): start a video, ask how it is going, fetch the MP4.
// Protected by one shared secret in the X-Render-Key header. Off until RENDER_KEY is set.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import { config } from './config.js';
import { one, all, run, now, UserError } from './db.js';
import { limit } from './limits.js';
import { readBrief } from './brief.js';
import { directVoice } from './catalog.js';
import { render } from './render/pipeline.js';
import { slot } from './slot.js';

const KEEP = 7 * 864e5, MAX_WAITING = 20, live = new Map(); let stopping = false, draw = render;
export const useStudioRenderer = (f) => { draw = f; }; // tests substitute a fast renderer
const digest = (s) => crypto.createHash('sha256').update(s).digest();
const dirOf = (id) => path.join(config.dataDir, 'studio', id), fileOf = (id) => path.join(dirOf(id), 'out', 'video.mp4');
const view = (j) => ({ job: j.id, status: j.status === 'queued' ? 'running' : j.status, error: j.error, ...(j.status === 'done' ? { file_name: nameOf(j), ...JSON.parse(j.info_json || '{}') } : {}) });
const nameOf = (j) => `${j.file_name.replace(/\.mp4$/i, '').replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').trim() || 'video'}.mp4`;

function start(j) { if (live.has(j.id)) return; const ac = new AbortController(); live.set(j.id, ac); work(j, ac).finally(() => live.delete(j.id)); }
async function work(j, ac) {
  let free; const dir = dirOf(j.id);
  try {
    free = await slot(ac.signal); run("UPDATE studio_jobs SET status='running', attempts=attempts+1 WHERE id=?", j.id);
    const story = JSON.parse(j.story_json); for (const v of new Set([story.style.narrator_voice, ...story.cast.map((c) => c.voice)])) if (v.startsWith('id_')) directVoice(v.slice(3)); // known again after a restart
    const made = await draw({ story, seed: j.id, dir, outDir: path.join(dir, 'out'), signal: ac.signal });
    ac.signal.throwIfAborted(); const info = { ...JSON.parse(j.info_json || '{}'), seconds: made?.duration ?? null, elevenlabs_characters: made?.premium_characters ?? 0 };
    run("UPDATE studio_jobs SET status='done', info_json=?, finished_at=? WHERE id=?", JSON.stringify(info), now(), j.id); for (const d of ['clips', 'voice']) fs.rmSync(path.join(dir, d), { recursive: true, force: true });
  } catch (e) {
    if (stopping) return; if (!one('SELECT 1 FROM studio_jobs WHERE id=?', j.id)) return fs.rmSync(dir, { recursive: true, force: true }); // deleted while it was being made
    console.error('studio job failed', j.id, e); run("UPDATE studio_jobs SET status='error', error=?, finished_at=? WHERE id=?", String(e?.message || 'The video could not be made.').split('\n')[0].slice(0, 400), now(), j.id); // short: it is written into a Notion card
  } finally { free?.(); tidy(); }
}
function tidy() { for (const j of all("SELECT id FROM studio_jobs WHERE status IN ('done','error') AND finished_at<?", now() - KEEP)) { fs.rmSync(dirOf(j.id), { recursive: true, force: true }); run('DELETE FROM studio_jobs WHERE id=?', j.id); } }
/** After a restart, unfinished jobs start again. Narration already recorded is reused, so it is not paid for twice. */
export function recoverStudio() { stopping = false; tidy(); for (const j of all("SELECT * FROM studio_jobs WHERE status IN ('queued','running') ORDER BY created_at, rowid")) { if (j.attempts >= 3) run("UPDATE studio_jobs SET status='error', error='The server restarted repeatedly while making this video. It may need more memory.', finished_at=? WHERE id=?", now(), j.id); else start(j); } }
export function stopStudio() { stopping = true; for (const a of live.values()) a.abort(new Error('server stopping')); }

export const studioApi = express.Router();
studioApi.get('/health', (_, res) => { one('SELECT 1'); res.json({ ok: true }); });
const guard = (req, res, next) => {
  res.set('cache-control', 'no-store'); if (!config.renderKey) return res.status(503).json({ error: 'RENDER_KEY is not set on the server.' });
  if (crypto.timingSafeEqual(digest(String(req.get('x-render-key') ?? '')), digest(config.renderKey))) return next();
  try { limit(`render-key:${req.ip}`, 30, 600e3); } catch (e) { return res.status(429).json({ error: e.message }); } res.status(401).json({ error: 'Missing or wrong X-Render-Key.' });
};
const body = express.json({ limit: '200kb' });
studioApi.post('/studio', guard, body, (req, res) => {
  const b = readBrief(req.body), text = JSON.stringify(req.body), hash = digest(text).toString('hex'), same = one("SELECT * FROM studio_jobs WHERE body_hash=? AND status IN ('queued','running')", hash); // a repeated call joins the running job instead of paying twice
  if (same) return res.status(202).json({ job: same.id, status: 'running' });
  if (one("SELECT COUNT(*) AS n FROM studio_jobs WHERE status IN ('queued','running')").n >= MAX_WAITING) throw Object.assign(new UserError(`${MAX_WAITING} videos are already waiting. Try again later.`), { status: 429 });
  const id = crypto.randomUUID(); run("INSERT INTO studio_jobs(id,status,file_name,body_hash,story_json,info_json,created_at) VALUES(?,'queued',?,?,?,?,?)", id, b.file_name, hash, JSON.stringify(b.story), JSON.stringify({ script: b.script, caption: b.caption, notes: b.notes }), now());
  start(one('SELECT * FROM studio_jobs WHERE id=?', id)); res.status(202).json({ job: id, status: 'running' });
});
/** Free dry run: shows how a request was understood, without making a video. */
studioApi.post('/studio/check', guard, body, (req, res) => { const b = readBrief(req.body); res.json({ ok: true, about_seconds: b.seconds, notes: b.notes, script: b.script, caption: b.caption, scenes: b.story.scenes }); });
const find = (req, res) => { const j = one('SELECT * FROM studio_jobs WHERE id=?', String(req.params.id)); if (!j) res.status(404).json({ job: req.params.id, status: 'error', error: 'Job not found. Finished videos are kept for 7 days.' }); return j; };
studioApi.get('/jobs/:id', guard, (req, res) => { const j = find(req, res); if (j) res.json(view(j)); });
/** Cancels a video that is still being made, or deletes a finished one. */
studioApi.delete('/jobs/:id', guard, (req, res) => { const j = find(req, res); if (!j) return; run('DELETE FROM studio_jobs WHERE id=?', j.id); const a = live.get(j.id); if (a) a.abort(new Error('cancelled')); else fs.rmSync(dirOf(j.id), { recursive: true, force: true }); res.json({ job: j.id, status: 'deleted' }); });
studioApi.get('/jobs/:id/file', guard, (req, res, next) => {
  const j = find(req, res); if (!j) return; if (j.status !== 'done') return res.status(409).json({ ...view(j), error: j.error ?? 'The video is not ready yet.' }); if (!fs.existsSync(fileOf(j.id))) return res.status(410).json({ job: j.id, status: 'error', error: 'The video file is gone. Add a disk (volume) to the server so files survive a redeploy.' });
  res.type('video/mp4'); res.download(path.basename(fileOf(j.id)), nameOf(j), { root: path.dirname(fileOf(j.id)), dotfiles: 'allow' }, (e) => { if (e && !res.headersSent) next(e); });
});
studioApi.use((e, req, res, next) => { if (!/^\/(studio|jobs)(\/|$)/.test(req.path)) return next(e); const code = e.status >= 400 && e.status < 600 ? e.status : e.userFacing ? 400 : 500; if (code === 500) console.error(req.method, req.path, e); res.status(code).json({ error: e.userFacing ? e.message : e.type === 'entity.parse.failed' ? 'The body is not valid JSON.' : e.type === 'entity.too.large' ? 'The body is too large.' : 'Server error.' }); });

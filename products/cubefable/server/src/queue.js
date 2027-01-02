// Durable render queue: jobs survive a restart, and credits are always either charged or returned.
import fs from 'node:fs';
import path from 'node:path';
import { one, all, run, tx, now, newId, UserError } from './db.js';
import { config } from './config.js';
import { hold, settle } from './credits.js';
import { entitlement } from './licenses.js';
import { getProject, storyOf, projectDir, outDir } from './projects.js';
import { estimate, price, render } from './render/pipeline.js';
import { slot } from './slot.js';

const running = new Map(); let stopping = false, renderFn = render;
export const useRenderer = (f) => { renderFn = f; }; // tests substitute a fast renderer
export const usd = (computeSeconds, chars) => +((computeSeconds / 3600) * config.usdPerComputeHour + (chars / 1000) * config.usdPer1000PremiumChars).toFixed(4);

export function quote(accountId, projectId, force = []) {
  const p = getProject(accountId, projectId), story = storyOf(p); if (!story.scenes.length) throw new UserError('This project has no scenes yet. Save a storyboard first.');
  for (const f of force) if (!story.scenes.some((s) => s.id === f)) throw new UserError(`Scene "${f}" is not in this project.`);
  const e = estimate(story, p.id, projectDir(p), force); return { project: p, story, ...e, operator_cost_usd: usd(e.new_seconds * config.computeSecondsPerVideoSecond, e.premium_characters) };
}
export function startRender(accountId, projectId, { maxCredits, force = [] }) {
  if (one("SELECT 1 FROM licenses WHERE account_id=? AND status='suspended'", accountId)) throw new UserError('The license on this account is suspended. Contact support.', 'license_suspended');
  const q = quote(accountId, projectId, force), e = entitlement(accountId);
  // Narration length is only known once recorded, so a small margin is held and the unused part returned.
  const margin = Math.ceil(q.credits_video * 0.15), holdAmount = Math.min(q.credits + margin, Math.max(q.credits, maxCredits));
  if (maxCredits < q.credits) throw new UserError(`The estimate is ${q.credits} credits, above the approved maximum of ${maxCredits}. Nothing was started.`, 'over_budget');
  return tx(() => {
    const used = one("SELECT COUNT(*) AS n FROM renders WHERE account_id=? AND created_at>? AND status!='failed'", accountId, now() - 864e5).n; if (used >= e.rendersPerDay) throw new UserError(`This plan allows ${e.rendersPerDay} renders in 24 hours and they are used. Try again later.`, 'limit_reached');
    if (one("SELECT 1 FROM renders WHERE project_id=? AND status IN ('queued','running')", projectId)) throw new UserError('This project is already rendering.', 'conflict');
    const id = newId('ren'), parts = hold(accountId, holdAmount, id); const { project, story, ...est } = q;
    run('INSERT INTO renders(id,project_id,account_id,status,story_json,force_json,estimate_json,hold_json,held,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)', id, projectId, accountId, 'queued', JSON.stringify(story), JSON.stringify(force), JSON.stringify({ ...est, max_seconds: e.maxSeconds }), JSON.stringify(parts), holdAmount, now());
    queueMicrotask(pump); return getRender(accountId, id);
  });
}
export function getRender(accountId, id) { const r = one('SELECT * FROM renders WHERE id=? AND account_id=?', String(id), accountId); if (!r) throw new UserError('Render not found in this account.', 'not_found'); return r; }
export const latestRender = (accountId, projectId) => one('SELECT * FROM renders WHERE project_id=? AND account_id=? ORDER BY created_at DESC LIMIT 1', projectId, accountId);
export const queuePosition = (r) => (r.status === 'queued' ? one("SELECT COUNT(*) AS n FROM renders WHERE status IN ('queued','running') AND created_at<?", r.created_at).n : 0);

function finish(r, status, { used, message, error = null, result = null, cost = 0 }) {
  tx(() => { const c = run("UPDATE renders SET status=?,charged=?,message=?,error=?,result_json=?,cost_usd=?,progress=?,finished_at=? WHERE id=? AND status IN ('queued','running')", status, used, message, error, result && JSON.stringify(result), cost, status === 'done' ? 1 : 0, now(), r.id); if (c.changes) settle(r.account_id, JSON.parse(r.hold_json), used, r.id, status === 'done' ? 'Unused part of the reservation' : `Render ${status}; credits returned`); });
}
export function cancelRender(accountId, id) { const r = getRender(accountId, id); if (!['queued', 'running'].includes(r.status)) throw new UserError('That render has already finished.'); finish(r, 'cancelled', { used: 0, message: 'Cancelled; all reserved credits were returned' }); running.get(id)?.abort(new Error('cancelled')); return getRender(accountId, id); }

export function pump() { while (!stopping && running.size < config.renderJobs) { const r = one("SELECT * FROM renders WHERE status='queued' ORDER BY created_at LIMIT 1"); if (!r) return; if (!run("UPDATE renders SET status='running', attempts=attempts+1, message='Starting' WHERE id=? AND status='queued'", r.id).changes) continue; work(r); } }
async function work(r) {
  const ac = new AbortController(); running.set(r.id, ac); const proj = { id: r.project_id, account_id: r.account_id }, out = outDir(proj, r.id), t0 = Date.now(); let free;
  try {
    free = await slot(ac.signal);
    const res = await renderFn({ story: JSON.parse(r.story_json), seed: r.project_id, dir: projectDir(proj), outDir: out, force: JSON.parse(r.force_json), signal: ac.signal, maxSeconds: JSON.parse(r.estimate_json).max_seconds, onProgress: (p, m) => run("UPDATE renders SET progress=?, message=? WHERE id=? AND status='running'", p, m, r.id) });
    const due = price(res.drawn_seconds, res.premium_characters).credits, used = Math.min(due, r.held); // never charge above what was approved
    finish(r, 'done', { used, message: 'Video ready', result: res, cost: usd(res.compute_seconds, res.premium_characters) }); prune(proj);
  } catch (e) {
    if (stopping) return; // left as "running"; recovered on next start
    fs.rmSync(out, { recursive: true, force: true }); if (!ac.signal.aborted) console.error('render failed', r.id, e);
    finish(r, 'failed', { used: 0, message: 'Render failed; all reserved credits were returned', error: e.userFacing ? e.message : 'The renderer hit a problem. Try again; if it repeats, contact support.', cost: usd((Date.now() - t0) / 1000, 0) });
  } finally { free?.(); running.delete(r.id); queueMicrotask(pump); }
}
/** Keep the three newest finished versions of each project, and drop clips nobody has used for 30 days. */
function prune(proj) { for (const r of all("SELECT id FROM renders WHERE project_id=? AND status='done' ORDER BY created_at DESC LIMIT 100 OFFSET 3", proj.id)) fs.rmSync(outDir(proj, r.id), { recursive: true, force: true }); const clips = path.join(projectDir(proj), 'clips'); if (fs.existsSync(clips)) for (const f of fs.readdirSync(clips)) { const q = path.join(clips, f); if (Date.now() - fs.statSync(q).mtimeMs > 30 * 864e5) fs.rmSync(q, { force: true }); } }
export function recover() { for (const r of all("SELECT * FROM renders WHERE status='running'")) { if (r.attempts >= 3) finish(r, 'failed', { used: 0, message: 'Render failed; all reserved credits were returned', error: 'The renderer stopped repeatedly on this video. Contact support.' }); else run("UPDATE renders SET status='queued', progress=0, message='Resuming after a restart' WHERE id=?", r.id); } pump(); }
export function stopQueue() { stopping = true; for (const a of running.values()) a.abort(new Error('server stopping')); }
export const resumeQueue = () => { stopping = false; };
export const videoFile = (r, name) => path.join(outDir({ id: r.project_id, account_id: r.account_id }, r.id), name);

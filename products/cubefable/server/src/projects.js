import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { one, all, run, tx, now, newId, UserError } from './db.js';
import { config } from './config.js';
import { GENRES, LANGUAGES, voices } from './catalog.js';
import { characterSchema, sceneSchema, styleSchema, checkStoryboard, guessSceneSeconds } from './schema.js';
import { entitlement } from './licenses.js';

export const projectDir = (p) => path.join(config.dataDir, 'projects', p.account_id, p.id);
export const outDir = (p, renderId) => path.join(projectDir(p), 'renders', renderId);
/** Every read goes through the owner check, so one buyer can never see another's work. */
export function getProject(accountId, id) { const p = one('SELECT * FROM projects WHERE id=? AND account_id=?', String(id), accountId); if (!p) throw new UserError('Project not found in this account.', 'not_found'); return p; }
export const storyOf = (p) => ({ cast: JSON.parse(p.cast_json), scenes: JSON.parse(p.scenes_json), style: JSON.parse(p.style_json) });
export const listProjects = (accountId, limit = 50) => all("SELECT p.*, (SELECT status FROM renders r WHERE r.project_id=p.id ORDER BY created_at DESC LIMIT 1) AS last_render FROM projects p WHERE account_id=? ORDER BY updated_at DESC LIMIT ?", accountId, limit);

/** The buyer's choices win; anything they leave open comes from the genre. */
export function createProject(accountId, { title, genre, idea, look, aspect_ratio, language = 'en', duration_seconds = 30 }) {
  const t = GENRES[genre], e = entitlement(accountId); if (!t) throw new UserError('Unknown genre.');
  if (duration_seconds > e.maxSeconds) throw new UserError(`This plan makes videos up to ${e.maxSeconds} seconds. Choose a shorter length.`, 'limit_reached');
  const d = t.defaults, L = LANGUAGES[language]; let voice = d.narrator_voice;
  if (L?.premium) { voice = Object.entries(voices(config)).find(([, v]) => v.provider !== 'local')?.[0]; if (!e.premiumVoices || !voice) throw new UserError(`${L.name} narration needs premium voices, which are not available on this account. Languages with included voices: ${Object.values(LANGUAGES).filter((x) => !x.premium).map((x) => x.name).join(', ')}.`, 'not_in_plan'); }
  return tx(() => {
    const n = one('SELECT COUNT(*) AS n FROM projects WHERE account_id=?', accountId).n; if (n >= e.maxProjects) throw new UserError(`This plan keeps up to ${e.maxProjects} projects. Delete one first.`, 'limit_reached');
    const style = styleSchema.parse({ narrator_voice: voice, music: d.music, caption_style: d.caption_style, pace: d.pace, look: look ?? d.look, aspect: aspect_ratio, language, target_seconds: duration_seconds }), id = newId('prj');
    run('INSERT INTO projects(id,account_id,title,template,idea,style_json,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)', id, accountId, title, genre, idea, JSON.stringify(style), now(), now()); return getProject(accountId, id);
  });
}
function parse(schema, value, what) { const r = schema.safeParse(value); if (!r.success) throw new UserError(`${what} needs changes:\n${r.error.issues.slice(0, 12).map((i) => `- ${i.path.join('.') || what}: ${i.message}`).join('\n')}`); return r.data; }
function validate(accountId, id, story) {
  const e = entitlement(accountId), bad = checkStoryboard(story, config, all('SELECT id FROM assets WHERE project_id=?', id).map((a) => a.id)); if (bad.length) throw new UserError(`The storyboard needs changes:\n${bad.slice(0, 12).map((b) => `- ${b}`).join('\n')}`);
  const known = voices(config), used = [story.style.narrator_voice, ...story.cast.map((c) => c.voice)].filter((v) => known[v].provider !== 'local'); if (used.length && !e.premiumVoices) throw new UserError(`Premium voices are not part of this plan (${[...new Set(used)].join(', ')}). Choose an included voice.`, 'not_in_plan');
  const s = story.scenes.reduce((n, x) => n + guessSceneSeconds(x, story), 0); if (s > e.maxSeconds * 1.1) throw new UserError(`This storyboard runs about ${Math.round(s)} seconds and the plan allows ${e.maxSeconds}. Trim the script or remove scenes.`, 'limit_reached');
}
function save(accountId, id, expected, fn) { // expected revision stops two chats from overwriting each other
  return tx(() => { const p = getProject(accountId, id); if (expected !== undefined && expected !== p.revision) throw new UserError(`The project changed since it was opened (now revision ${p.revision}). Reopen it and apply the edit again.`, 'conflict'); const c = fn(p); run('UPDATE projects SET title=?,script=?,cast_json=?,scenes_json=?,style_json=?,revision=revision+1,updated_at=? WHERE id=?', c.title ?? p.title, c.script ?? p.script, c.cast ? JSON.stringify(c.cast) : p.cast_json, c.scenes ? JSON.stringify(c.scenes) : p.scenes_json, c.style ? JSON.stringify(c.style) : p.style_json, now(), p.id); return getProject(accountId, id); });
}
export const saveScript = (accountId, id, script, title, rev) => save(accountId, id, rev, () => ({ script, title }));
export function saveStoryboard(accountId, id, { cast, scenes, style }, rev) {
  return save(accountId, id, rev, (p) => { const cur = storyOf(p), story = { cast: cast ? parse(z.array(characterSchema).max(8), cast, 'cast') : cur.cast, scenes: scenes ? parse(z.array(sceneSchema).min(1).max(40), scenes, 'scenes') : cur.scenes, style: style ? parse(styleSchema, { ...cur.style, ...style }, 'style') : cur.style }; validate(accountId, id, story); return story; });
}
export function updateScene(accountId, id, sceneId, changes, rev) {
  return save(accountId, id, rev, (p) => { const s = storyOf(p), i = s.scenes.findIndex((x) => x.id === sceneId); if (i < 0) throw new UserError(`Scene "${sceneId}" is not in this project. Scenes: ${s.scenes.map((x) => x.id).join(', ')}`); const old = s.scenes[i], merged = { ...old, ...changes, id: sceneId }; if (changes.camera) merged.camera = { ...old.camera, ...changes.camera }; for (const k of Object.keys(merged)) if (merged[k] === null) delete merged[k]; s.scenes[i] = parse(sceneSchema, merged, `scene ${sceneId}`); validate(accountId, id, s); return { scenes: s.scenes }; });
}
export function deleteProject(accountId, id) {
  const p = getProject(accountId, id); tx(() => { if (one("SELECT 1 FROM renders WHERE project_id=? AND status IN ('queued','running')", p.id)) throw new UserError('A render is in progress. Cancel it before deleting the project.'); run('DELETE FROM projects WHERE id=?', p.id); run('DELETE FROM assets WHERE project_id=?', p.id); run("UPDATE renders SET story_json='{}', result_json=NULL WHERE project_id=?", p.id); }); fs.rmSync(projectDir(p), { recursive: true, force: true });
}

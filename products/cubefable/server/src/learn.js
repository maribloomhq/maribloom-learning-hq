// What the studio learns from each account's own videos. Measured facts are worked out from finished renders; notes are saved in the user's words.
// Nothing here is shared between accounts and no AI model is trained.
import { one, all, run, tx, now, newId, UserError } from './db.js';
import { guessSceneSeconds } from './schema.js';

export const TOPICS = ['story', 'script', 'characters', 'camera', 'animation', 'look', 'voice', 'music_and_sound', 'captions_and_text', 'length', 'other'];
export const MAX_NOTES = 100;
/** Craft lessons from the studio's own sample videos; the same for everyone. */
export const STUDIO_TIPS = [
  'Record or estimate narration first: spoken lines decide the length. Four short lines in one scene take about 10 seconds.',
  'Keep signs and forehead words fully in frame for at least 0.8 seconds, and check that no hat, hand, steam or glasses cover them.',
  'Put the surprise at a fixed moment: the face, the words, the ding and the camera move should all land together.',
  'Single letters can be misread aloud. Respell them with "say" and keep the normal spelling in "text".',
  'In a crowd, follow one person close up. A very wide shot makes everyone tiny on a phone.',
  'Stop the music for a beat before an emotional twist, then bring in a softer track.',
  'End on one clear question with two answers, and do not hold the last picture for more than a second.',
];
const key = (id) => `learning_off:${id}`;
export const learningOn = (accountId) => !one('SELECT 1 FROM settings WHERE k=?', key(accountId));
export function setLearning(accountId, on) { if (on) run('DELETE FROM settings WHERE k=?', key(accountId)); else run("INSERT OR REPLACE INTO settings(k,v) VALUES(?,'1')", key(accountId)); }

export const notes = (accountId) => all('SELECT n.id,n.topic,n.note,n.project_id,n.created_at,p.title FROM lessons n LEFT JOIN projects p ON p.id=n.project_id AND p.account_id=n.account_id WHERE n.account_id=? ORDER BY n.created_at DESC, n.rowid DESC', accountId);
export function addNote(accountId, { topic, note, project_id }) {
  if (!learningOn(accountId)) throw new UserError('Learning is switched off for this account, so nothing was saved. The user can switch it on under Learning on the website.', 'learning_off');
  const text = note.replace(/\s+/g, ' ').trim(); if (text.length < 3) throw new UserError('The note is empty.');
  return tx(() => {
    if (project_id && !one('SELECT 1 FROM projects WHERE id=? AND account_id=?', project_id, accountId)) throw new UserError('Project not found in this account.', 'not_found');
    const same = one('SELECT id FROM lessons WHERE account_id=? AND note=? COLLATE NOCASE', accountId, text); if (same) return { id: same.id, already_known: true };
    if (one('SELECT COUNT(*) AS n FROM lessons WHERE account_id=?', accountId).n >= MAX_NOTES) throw new UserError(`The studio keeps up to ${MAX_NOTES} notes. Remove one that no longer applies first.`, 'limit_reached');
    const id = newId('les'); run('INSERT INTO lessons(id,account_id,project_id,topic,note,created_at) VALUES(?,?,?,?,?,?)', id, accountId, project_id ?? null, topic, text, now()); return { id, already_known: false };
  });
}
export function removeNote(accountId, id) { if (!run('DELETE FROM lessons WHERE id=? AND account_id=?', String(id), accountId).changes) throw new UserError('That note was not found in this account.', 'not_found'); }
export const clearNotes = (accountId) => run('DELETE FROM lessons WHERE account_id=?', accountId).changes;

const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const PARTS = { 'spoken lines': ['lines'], 'camera': ['camera', 'cuts'], 'characters and acting': ['characters'], 'place and light': ['set', 'lighting', 'weather'], 'words on screen': ['on_screen_text', 'bubbles', 'card'], 'sound': ['sfx', 'music'] };
/** Newest finished videos first. Deleted projects drop out because their stories are wiped. */
function finished(accountId) {
  const out = []; for (const r of all("SELECT project_id,story_json,result_json FROM renders WHERE account_id=? AND status='done' AND result_json IS NOT NULL ORDER BY created_at DESC, rowid DESC LIMIT 60", accountId)) { try { const story = JSON.parse(r.story_json), seconds = JSON.parse(r.result_json).duration; if (story.scenes?.length && seconds > 0) out.push({ project: r.project_id, story, seconds }); } catch { /* an unreadable old record teaches nothing */ } } return out;
}
/** How much longer or shorter finished videos run than the studio's first guess. Needs two different videos before it says anything. */
export function timing(accountId, voice) {
  if (!learningOn(accountId)) return null;
  const seen = new Set(), rows = []; for (const r of finished(accountId)) { if (seen.has(r.project)) continue; seen.add(r.project); const g = r.story.scenes.reduce((n, s) => n + guessSceneSeconds(s, r.story), 0); if (g > 0) rows.push({ voice: r.story.style.narrator_voice, k: r.seconds / g }); }
  const own = rows.filter((r) => r.voice === voice), use = own.length > 1 ? own : rows; if (use.length < 2) return null;
  return { factor: Math.min(1.5, Math.max(0.7, median(use.map((r) => r.k)))), videos: use.length, voice: own.length > 1 ? voice : null };
}
export function measured(accountId) {
  const runs = finished(accountId), latest = [], seen = new Set(), edits = {}; for (const r of runs) if (!seen.has(r.project)) { seen.add(r.project); latest.push(r); }
  const usual = {}; if (latest.length >= 3) for (const [k, name] of Object.entries({ aspect: 'aspect_ratio', language: 'language', look: 'visual_style', narrator_voice: 'narrator_voice', music: 'music', caption_style: 'caption_style', pace: 'pace' })) { const n = {}; for (const r of latest.slice(0, 12)) { const v = r.story.style[k]; if (v) n[v] = (n[v] ?? 0) + 1; } const [v, c] = Object.entries(n).sort((a, b) => b[1] - a[1])[0] ?? [], of = Math.min(12, latest.length); if (c / of >= 0.6) usual[name] = { value: v, videos: c, of }; }
  for (const p of seen) { const versions = runs.filter((r) => r.project === p), hit = new Set(); for (let i = 0; i + 1 < versions.length; i++) for (const s of versions[i].story.scenes) { const old = versions[i + 1].story.scenes.find((x) => x.id === s.id); if (old) for (const [name, keys] of Object.entries(PARTS)) if (keys.some((k) => JSON.stringify(s[k]) !== JSON.stringify(old[k]))) hit.add(name); } for (const h of hit) edits[h] = (edits[h] ?? 0) + 1; }
  const t = timing(accountId);
  return { videos_learned_from: latest.length, usual_choices: usual, often_changed_after_first_version: Object.entries(edits).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([part, videos]) => ({ part, videos })), ...(t ? { length_habit: Math.abs(t.factor - 1) < 0.03 ? 'Finished videos match the length estimate.' : `Finished videos run about ${Math.round(Math.abs(t.factor - 1) * 100)}% ${t.factor > 1 ? 'longer' : 'shorter'} than a first guess. approx_seconds already allows for this.` } : {}) };
}
export function memory(accountId) {
  if (!learningOn(accountId)) return { learning: 'off', studio_tips: STUDIO_TIPS };
  return { learning: 'on', notes: notes(accountId).map((n) => ({ note_id: n.id, topic: n.topic, note: n.note, ...(n.title ? { from_video: n.title } : {}) })), ...measured(accountId), studio_tips: STUDIO_TIPS, how_to_use: 'Use as starting suggestions. What the user asks for now always comes first, and notes never count as approval to spend credits.' };
}

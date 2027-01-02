// Buyer pictures: product photos, logos, artwork. Every upload is decoded and re-encoded, so only clean pixels are kept.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { one, all, run, tx, now, newId, UserError } from './db.js';
import { config } from './config.js';
import { getProject, projectDir, storyOf } from './projects.js';
import { assetFile } from './render/pipeline.js';

export const MAX_BYTES = 10 * 1024 * 1024, MAX_FILES = 30;
const KINDS = [['png_pipe', (b) => b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))], ['jpeg_pipe', (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff], ['webp_pipe', (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP']];
/** Width and height from the header, read before decoding so a tiny file cannot unpack into a giant picture. */
function size(b, kind) {
  if (kind === 'png_pipe') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (kind === 'webp_pipe') { const k = b.toString('latin1', 12, 16); if (k === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; if (k === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; const n = b.readUInt32LE(21); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]; }
  for (let i = 2; i + 9 < b.length; ) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; if (m === 0xff) { i++; continue; } if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; if (m === 0x01 || (m >= 0xd0 && m <= 0xd9)) { i += 2; continue; } i += 2 + b.readUInt16BE(i + 2); }
  return [0, 0];
}
function convert(kind, input, out) {
  return new Promise((ok, no) => {
    const p = spawn(config.ffmpeg, ['-v', 'error', '-y', '-f', kind, '-i', 'pipe:0', '-frames:v', '1', '-map_metadata', '-1', '-vf', "scale='min(2160,iw)':'min(2160,ih)':force_original_aspect_ratio=decrease", '-c:v', 'libwebp', '-quality', '92', '-f', 'webp', out], { stdio: ['pipe', 'ignore', 'pipe'] }), timer = setTimeout(() => p.kill('SIGKILL'), 20000);
    p.stderr.resume(); p.stdin.on('error', () => {}); p.on('error', no); p.on('close', (c) => { clearTimeout(timer); c === 0 ? ok() : no(new UserError('That picture could not be read. Save it again as PNG or JPG and retry.')); }); p.stdin.end(input);
  });
}
export const listAssets = (projectId) => all('SELECT id, name, width, height FROM assets WHERE project_id=? ORDER BY created_at, rowid', projectId);
export async function addAsset(project, bytes, filename) {
  if (!bytes?.length) throw new UserError('Choose a picture first.'); if (bytes.length > MAX_BYTES) throw new UserError('Pictures can be up to 10 MB.');
  const kind = KINDS.find(([, ok]) => ok(bytes))?.[0]; if (!kind) throw new UserError('Only PNG, JPG and WebP pictures work here.');
  let w = 0, h = 0; try { [w, h] = size(bytes, kind); } catch { /* too short: reported below */ } if (!w || !h) throw new UserError('That picture could not be read. Save it again as PNG or JPG and retry.');
  if (w < 64 || h < 64) throw new UserError('That picture is too small. Use one at least 64 pixels wide and tall.'); if (w * h > 50e6) throw new UserError('That picture is too large. Use one under 50 megapixels.');
  const full = () => one('SELECT COUNT(*) n FROM assets WHERE project_id=?', project.id).n >= MAX_FILES; if (full()) throw new UserError(`A project can hold ${MAX_FILES} pictures. Remove one first.`, 'limit_reached');
  const id = newId('img').toLowerCase(), f = assetFile(projectDir(project), id); fs.mkdirSync(path.dirname(f), { recursive: true });
  try { await convert(kind, bytes, f); const k = Math.min(1, 2160 / w, 2160 / h); tx(() => { getProject(project.account_id, project.id); if (full()) throw new UserError('This project is full.'); run('INSERT INTO assets(id,project_id,account_id,name,width,height,created_at) VALUES(?,?,?,?,?,?,?)', id, project.id, project.account_id, String(filename || 'picture').replace(/[^\p{L}\p{M}\p{N} ._-]/gu, '').slice(0, 80) || 'picture', Math.round(w * k), Math.round(h * k), now()); }); }
  catch (e) { fs.rmSync(f, { force: true }); throw e; }
  return one('SELECT id, name, width, height FROM assets WHERE id=?', id);
}
export function getAsset(accountId, id) { const a = one('SELECT * FROM assets WHERE id=? AND account_id=?', String(id), accountId); if (!a) throw new UserError('Picture not found.', 'not_found'); return { ...a, file: assetFile(projectDir({ id: a.project_id, account_id: a.account_id }), a.id) }; }
export function removeAsset(accountId, id) {
  const a = getAsset(accountId, id), p = getProject(accountId, a.project_id), s = storyOf(p); if (s.style.brand?.logo === a.id || s.scenes.some((x) => x.picture?.asset === a.id)) throw new UserError('That picture is used in the video. Ask your AI to remove it from the scenes first.');
  if (one("SELECT 1 FROM renders WHERE project_id=? AND status IN ('queued','running')", p.id)) throw new UserError('A render is in progress. Try again when it is done.');
  run('DELETE FROM assets WHERE id=?', a.id); fs.rmSync(a.file, { force: true }); return p;
}

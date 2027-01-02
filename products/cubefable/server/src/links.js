// Signed, expiring file links so an AI chat can hand over a video without exposing the account.
import crypto from 'node:crypto';
import { one, run, secret, now } from './db.js';
import { config } from './config.js';
run('INSERT OR IGNORE INTO settings VALUES(?,?)', 'link_key', secret());
const key = one("SELECT v FROM settings WHERE k='link_key'").v, FILES = { video: 'video.mp4', captions: 'captions.srt', poster: 'poster.jpg' };
/** A link that lets the buyer add pictures to one project without signing in again. */
export function uploadLink(projectId) { const e = now() + 3600e3; return `${config.publicUrl}/upload/${projectId}?e=${e}&s=${sign(projectId, 'upload', e)}`; }
export const checkUpload = (id, e, s) => same(sign(id, 'upload', e), e, s);
const same = (want, e, s) => { if (!(Number(e) > now()) || typeof s !== 'string') return false; const a = Buffer.from(want), b = Buffer.from(s); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const sign = (id, f, e) => crypto.createHmac('sha256', key).update(`${id}|${f}|${e}`).digest('base64url');
export function fileLink(renderId, kind, hours = 24) { const e = now() + hours * 3600e3; return `${config.publicUrl}/files/${renderId}/${FILES[kind]}?e=${e}&s=${sign(renderId, FILES[kind], e)}`; }
export const checkLink = (id, file, e, s) => Object.values(FILES).includes(file) && same(sign(id, file, e), e, s);

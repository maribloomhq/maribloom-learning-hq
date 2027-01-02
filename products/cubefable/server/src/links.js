// Signed, expiring file links so an AI chat can hand over a video without exposing the account.
import crypto from 'node:crypto';
import { one, run, secret, now } from './db.js';
import { config } from './config.js';
run('INSERT OR IGNORE INTO settings VALUES(?,?)', 'link_key', secret());
const key = one("SELECT v FROM settings WHERE k='link_key'").v, FILES = { video: 'video.mp4', captions: 'captions.srt', poster: 'poster.jpg' };
const sign = (id, f, e) => crypto.createHmac('sha256', key).update(`${id}|${f}|${e}`).digest('base64url');
export function fileLink(renderId, kind, hours = 24) { const e = now() + hours * 3600e3; return `${config.publicUrl}/files/${renderId}/${FILES[kind]}?e=${e}&s=${sign(renderId, FILES[kind], e)}`; }
export function checkLink(id, file, e, s) { if (!Object.values(FILES).includes(file) || !(Number(e) > now()) || typeof s !== 'string') return false; const a = Buffer.from(sign(id, file, e)), b = Buffer.from(s); return a.length === b.length && crypto.timingSafeEqual(a, b); }

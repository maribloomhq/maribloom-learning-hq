import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from './config.js';

fs.mkdirSync(config.dataDir, { recursive: true, mode: 0o700 });
export const db = new DatabaseSync(path.join(config.dataDir, 'studio.db'));
db.exec(`
PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL COLLATE NOCASE, name TEXT NOT NULL, pass TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'buyer', status TEXT NOT NULL DEFAULT 'active', stripe_customer TEXT UNIQUE, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, csrf TEXT NOT NULL, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS resets(hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS licenses(id TEXT PRIMARY KEY, key_hash TEXT UNIQUE NOT NULL, hint TEXT NOT NULL, plan TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'unclaimed', account_id TEXT REFERENCES accounts(id), source TEXT NOT NULL, stripe_subscription TEXT UNIQUE, note TEXT NOT NULL DEFAULT '', renews INTEGER NOT NULL DEFAULT 1, next_grant_at INTEGER, expires_at INTEGER, created_at INTEGER NOT NULL, claimed_at INTEGER);
CREATE INDEX IF NOT EXISTS lic_acct ON licenses(account_id);
CREATE TABLE IF NOT EXISTS grants(id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id), reason TEXT NOT NULL, ref TEXT UNIQUE, amount INTEGER NOT NULL CHECK(amount>0), remaining INTEGER NOT NULL CHECK(remaining>=0), expires_at INTEGER, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS gr_acct ON grants(account_id);
CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY AUTOINCREMENT, account_id TEXT NOT NULL, delta INTEGER NOT NULL, kind TEXT NOT NULL, ref TEXT, detail TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS led_acct ON ledger(account_id, at);
CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id), title TEXT NOT NULL, template TEXT NOT NULL, idea TEXT NOT NULL, script TEXT NOT NULL DEFAULT '', cast_json TEXT NOT NULL DEFAULT '[]', scenes_json TEXT NOT NULL DEFAULT '[]', style_json TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS assets(id TEXT PRIMARY KEY, project_id TEXT NOT NULL, account_id TEXT NOT NULL REFERENCES accounts(id), name TEXT NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS as_proj ON assets(project_id);
CREATE INDEX IF NOT EXISTS pr_acct ON projects(account_id, updated_at);
CREATE TABLE IF NOT EXISTS renders(id TEXT PRIMARY KEY, project_id TEXT NOT NULL, account_id TEXT NOT NULL REFERENCES accounts(id), status TEXT NOT NULL, story_json TEXT NOT NULL, force_json TEXT NOT NULL DEFAULT '[]', estimate_json TEXT NOT NULL, hold_json TEXT NOT NULL, held INTEGER NOT NULL, charged INTEGER, progress REAL NOT NULL DEFAULT 0, message TEXT NOT NULL DEFAULT 'Waiting to start', result_json TEXT, error TEXT, cost_usd REAL, attempts INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, finished_at INTEGER);
CREATE INDEX IF NOT EXISTS re_acct ON renders(account_id, created_at); CREATE INDEX IF NOT EXISTS re_stat ON renders(status, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS re_one ON renders(project_id) WHERE status IN ('queued','running');
CREATE TABLE IF NOT EXISTS oauth_clients(id TEXT PRIMARY KEY, name TEXT NOT NULL, redirects TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS oauth_codes(hash TEXT PRIMARY KEY, grant_id TEXT NOT NULL, client_id TEXT NOT NULL, account_id TEXT NOT NULL, redirect_uri TEXT NOT NULL, challenge TEXT NOT NULL, resource TEXT NOT NULL, scope TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS oauth_grants(id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, client_id TEXT NOT NULL, client_name TEXT NOT NULL, scope TEXT NOT NULL, resource TEXT NOT NULL, revoked INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, last_used_at INTEGER);
CREATE TABLE IF NOT EXISTS oauth_tokens(hash TEXT PRIMARY KEY, grant_id TEXT NOT NULL REFERENCES oauth_grants(id) ON DELETE CASCADE, kind TEXT NOT NULL, used_at INTEGER, expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS tok_grant ON oauth_tokens(grant_id);
CREATE TABLE IF NOT EXISTS stripe_events(id TEXT PRIMARY KEY, type TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS lessons(id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, project_id TEXT, topic TEXT NOT NULL, note TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS les_acct ON lessons(account_id, created_at);
CREATE TABLE IF NOT EXISTS studio_jobs(id TEXT PRIMARY KEY, status TEXT NOT NULL, file_name TEXT NOT NULL, body_hash TEXT NOT NULL, story_json TEXT NOT NULL, error TEXT, attempts INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, finished_at INTEGER);
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
`);
if (!db.prepare("SELECT 1 FROM pragma_table_info('studio_jobs') WHERE name='info_json'").get()) db.exec('ALTER TABLE studio_jobs ADD COLUMN info_json TEXT');
const stmts = new Map();
const st = (q) => { if (!stmts.has(q)) stmts.set(q, db.prepare(q)); return stmts.get(q); };
export const one = (q, ...a) => st(q).get(...a);
export const all = (q, ...a) => st(q).all(...a);
export const run = (q, ...a) => st(q).run(...a);
let depth = 0;
/** All money-like changes go through here so they fully happen or fully do not. Callback must be synchronous. */
export function tx(fn) {
  if (depth) return fn();
  db.exec('BEGIN IMMEDIATE'); depth++;
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } finally { depth--; }
}
export const now = () => Date.now();
export const newId = (p) => `${p}_${crypto.randomBytes(12).toString('base64url').replace(/[-_]/g, 'x')}`;
export const secret = (n = 32) => crypto.randomBytes(n).toString('base64url');
export const hash = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
export const audit = (actor, action, target, detail = '') => run('INSERT INTO audit(actor,action,target,detail,at) VALUES(?,?,?,?,?)', actor, action, target, detail, now());
/** An error whose message is safe and useful to show to a buyer or their AI assistant. */
export class UserError extends Error { constructor(message, code = 'invalid_request') { super(message); this.code = code; this.userFacing = true; } }

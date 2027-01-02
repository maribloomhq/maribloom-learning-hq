import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { one, run, tx, now, newId, secret, hash, audit, UserError } from './db.js';
import { addCredits } from './credits.js';
import { PLANS } from './config.js';

const scrypt = promisify(crypto.scrypt), OPT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
async function hashPass(p) { const salt = crypto.randomBytes(16); return `${salt.toString('hex')}:${(await scrypt(p, salt, 32, OPT)).toString('hex')}`; }
async function checkPass(p, stored) { const [s, h] = stored.split(':'); return crypto.timingSafeEqual(await scrypt(p, Buffer.from(s, 'hex'), 32, OPT), Buffer.from(h, 'hex')); }
const dummy = hashPass('unused-password-for-timing');

function validPassword(p) { if (typeof p !== 'string' || p.length < 10 || p.length > 200) throw new UserError('Use a password of 10 to 200 characters.'); }
export async function createAccount({ email, name, password, role = 'buyer' }) {
  email = String(email ?? '').trim().toLowerCase(); name = String(name ?? '').trim().slice(0, 80);
  if (!/^[^\s@<>"']{1,64}@[^\s@<>"']+\.[^\s@<>"']{2,}$/.test(email) || email.length > 200) throw new UserError('Enter a valid email address.');
  if (!name) throw new UserError('Enter your name.');
  validPassword(password);
  const pass = await hashPass(password), id = newId('acct');
  tx(() => {
    if (one('SELECT 1 FROM accounts WHERE email=?', email)) throw new UserError('That email cannot be used to create an account. Try signing in instead.');
    run('INSERT INTO accounts(id,email,name,pass,role,created_at) VALUES(?,?,?,?,?,?)', id, email, name, pass, role, now());
    if (role === 'buyer' && PLANS.trial.oneTimeCredits) addCredits(id, PLANS.trial.oneTimeCredits, 'Trial credits', `trial:${id}`);
  });
  return one('SELECT * FROM accounts WHERE id=?', id);
}
export async function login(email, password) {
  const a = one('SELECT * FROM accounts WHERE email=?', String(email ?? '').trim()); const ok = await checkPass(String(password ?? '').slice(0, 200), a?.pass ?? (await dummy));
  if (!a || !ok) throw new UserError('Email or password is incorrect.'); if (a.status !== 'active') throw new UserError('This account is suspended. Contact support.'); return a;
}
const DAY = 864e5;
export function startSession(accountId) { const t = secret(); run('DELETE FROM sessions WHERE expires_at<?', now()); run('INSERT INTO sessions VALUES(?,?,?,?)', hash(t), accountId, secret(18), now() + 14 * DAY); return t; }
export function readSession(t) { if (!t) return null; const s = one("SELECT s.csrf, s.hash AS session, a.* FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.hash=? AND s.expires_at>? AND a.status='active'", hash(t), now()); return s ?? null; }
export const endSession = (t) => run('DELETE FROM sessions WHERE hash=?', hash(t ?? ''));
/** Cuts off a suspended or compromised account everywhere: browser sessions and AI connections. */
export function revokeAccess(accountId) { tx(() => { run('DELETE FROM sessions WHERE account_id=?', accountId); run('UPDATE oauth_grants SET revoked=1 WHERE account_id=?', accountId); }); }
export function setStatus(actor, accountId, status) {
  const a = one('SELECT * FROM accounts WHERE id=?', accountId); if (!a) throw new UserError('Account not found.'); if (a.role === 'admin') throw new UserError('Admin accounts cannot be suspended here.');
  tx(() => { run('UPDATE accounts SET status=? WHERE id=?', status, accountId); if (status !== 'active') revokeAccess(accountId); audit(actor, `account.${status}`, accountId); });
}
export function createReset(actor, accountId) { const t = secret(); run('DELETE FROM resets WHERE account_id=?', accountId); run('INSERT INTO resets VALUES(?,?,?)', hash(t), accountId, now() + DAY); audit(actor, 'account.reset_link', accountId); return t; }
export async function useReset(token, password) {
  validPassword(password); const pass = await hashPass(password);
  return tx(() => { const r = one('SELECT * FROM resets WHERE hash=? AND expires_at>?', hash(token), now()); if (!r) throw new UserError('This reset link has expired or was already used.'); run('UPDATE accounts SET pass=? WHERE id=?', pass, r.account_id); run('DELETE FROM resets WHERE account_id=?', r.account_id); revokeAccess(r.account_id); return r.account_id; });
}

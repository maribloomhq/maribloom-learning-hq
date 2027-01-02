import crypto from 'node:crypto';
import { one, all, run, tx, now, newId, hash, audit, UserError } from './db.js';
import { PLANS } from './config.js';
import { addCredits } from './credits.js';

const ALPHA = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'; // no look-alike characters
const makeKey = () => `CF-${Array.from({ length: 4 }, () => Array.from({ length: 5 }, () => ALPHA[crypto.randomInt(ALPHA.length)]).join('')).join('-')}`;
const norm = (k) => String(k ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export function addMonth(t) { const d = new Date(t), day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return d.getTime(); }

/** The full key is returned once and never stored; only its hash and last five characters are kept. */
export function issueLicense(actor, { plan, months = 0, note = '' }) {
  if (!PLANS[plan] || plan === 'trial') throw new UserError('Choose a paid plan.'); if (!Number.isInteger(months) || months < 0 || months > 60) throw new UserError('Months must be between 0 and 60.');
  const key = makeKey(), id = newId('lic'); run('INSERT INTO licenses(id,key_hash,hint,plan,source,note,expires_at,created_at) VALUES(?,?,?,?,?,?,?,?)', id, hash(norm(key)), key.slice(-5), plan, 'manual', String(note).slice(0, 200), months || null, now());
  audit(actor, 'license.issue', id, `${plan}, ${months ? `${months} months` : 'no end date'}`); return { id, key };
}
export function claimLicense(accountId, key) {
  return tx(() => {
    const l = one('SELECT * FROM licenses WHERE key_hash=?', hash(norm(key))); if (!l || l.status === 'revoked') throw new UserError('That license key is not valid.');
    if (l.account_id) throw new UserError(l.account_id === accountId ? 'This key is already active on your account.' : 'That license key has already been used.');
    const cur = activeLicense(accountId); if (cur) throw new UserError(`Your account already has an active ${PLANS[cur.plan].name} license. Contact support to change plans.`);
    let end = null; if (l.expires_at) { end = now(); for (let i = 0; i < l.expires_at; i++) end = addMonth(end); } // unclaimed keys store a length in months; the clock starts now
    run("UPDATE licenses SET status='active', account_id=?, claimed_at=?, expires_at=?, next_grant_at=? WHERE id=?", accountId, now(), end, now(), l.id); audit(accountId, 'license.claim', l.id); refill(accountId); return one('SELECT * FROM licenses WHERE id=?', l.id);
  });
}
export function activeLicense(accountId) { return one("SELECT * FROM licenses WHERE account_id=? AND status='active' AND (expires_at IS NULL OR expires_at>?) ORDER BY created_at DESC LIMIT 1", accountId, now()) ?? null; }
/** Manual licenses refill monthly here; Stripe licenses refill only when an invoice is paid. */
export function refill(accountId) {
  tx(() => { const l = activeLicense(accountId); if (!l || l.source !== 'manual' || !l.next_grant_at || l.next_grant_at > now()) return; let due = l.next_grant_at, next = addMonth(due); while (next <= now()) { due = next; next = addMonth(next); } addCredits(accountId, PLANS[l.plan].monthlyCredits, `${PLANS[l.plan].name} monthly credits`, `lic:${l.id}:${due}`, next); run('UPDATE licenses SET next_grant_at=? WHERE id=?', next, l.id); });
}
export function setLicense(actor, id, status) {
  const l = one('SELECT * FROM licenses WHERE id=?', id); if (!l) throw new UserError('License not found.'); if (l.status === 'revoked') throw new UserError('A revoked license cannot be changed. Issue a new one.');
  if (status === 'active' && !l.account_id) status = 'unclaimed';
  tx(() => { run('UPDATE licenses SET status=? WHERE id=?', status, id); if (status === 'revoked' && l.account_id) run('UPDATE grants SET remaining=0 WHERE account_id=? AND ref LIKE ?', l.account_id, `lic:${id}:%`); audit(actor, `license.${status}`, id); });
}
/** What this buyer may do right now. Trial rules apply when there is no active license. */
export function entitlement(accountId) { refill(accountId); const l = activeLicense(accountId), plan = l?.plan ?? 'trial'; return { plan, license: l, ...PLANS[plan] }; }
export const listLicenses = () => all('SELECT l.*, a.email FROM licenses l LEFT JOIN accounts a ON a.id=l.account_id ORDER BY l.created_at DESC LIMIT 500');

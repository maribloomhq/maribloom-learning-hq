// Credits live in dated grants. Work reserves credits first, then is charged what it actually used.
import { one, all, run, tx, now, newId, UserError } from './db.js';

const log = (acct, delta, kind, ref, detail) => run('INSERT INTO ledger(account_id,delta,kind,ref,detail,at) VALUES(?,?,?,?,?,?)', acct, delta, kind, ref, detail, now());

/** `ref` makes a grant happen once: repeating the same ref (e.g. a replayed webhook) does nothing. */
export function addCredits(accountId, amount, reason, ref, expiresAt = null) {
  if (!Number.isInteger(amount) || amount <= 0) throw new UserError('Credits must be a positive whole number.');
  return tx(() => { const r = run('INSERT OR IGNORE INTO grants(id,account_id,reason,ref,amount,remaining,expires_at,created_at) VALUES(?,?,?,?,?,?,?,?)', newId('gr'), accountId, reason, ref, amount, amount, expiresAt, now()); if (r.changes) log(accountId, amount, 'grant', ref, reason); return r.changes > 0; });
}
export const balance = (accountId) => one('SELECT COALESCE(SUM(remaining),0) AS n FROM grants WHERE account_id=? AND (expires_at IS NULL OR expires_at>?)', accountId, now()).n;
export const held = (accountId) => one("SELECT COALESCE(SUM(held),0) AS n FROM renders WHERE account_id=? AND status IN ('queued','running')", accountId).n;

/** Takes credits that expire soonest first. Returns which grants were used so they can be given back. */
export function hold(accountId, amount, ref) {
  return tx(() => {
    const have = balance(accountId); if (have < amount) throw new UserError(`This needs ${amount} credits and the account has ${have} available.`, 'insufficient_credits');
    let need = amount; const parts = [];
    for (const g of all('SELECT * FROM grants WHERE account_id=? AND remaining>0 AND (expires_at IS NULL OR expires_at>?) ORDER BY expires_at IS NULL, expires_at, created_at', accountId, now())) { if (!need) break; const n = Math.min(need, g.remaining); run('UPDATE grants SET remaining=remaining-? WHERE id=?', n, g.id); parts.push([g.id, n]); need -= n; }
    if (amount) log(accountId, -amount, 'hold', ref, 'Reserved for a render'); return parts;
  });
}
/** Keep `used` credits and return the rest to the grants they came from. */
export function settle(accountId, parts, used, ref, detail) {
  tx(() => { const total = parts.reduce((n, p) => n + p[1], 0); let back = total - Math.min(used, total); const returned = back; for (const [id, n] of [...parts].reverse()) { const k = Math.min(n, back); if (k) run('UPDATE grants SET remaining=remaining+? WHERE id=?', k, id); back -= k; } if (returned) log(accountId, returned, 'release', ref, detail); });
}

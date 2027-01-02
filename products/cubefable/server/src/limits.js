import { UserError } from './db.js';
const buckets = new Map();
/** At most `max` calls per `ms` for a key. Held in memory: fine for one server process. */
export function limit(key, max, ms) { const t = Date.now(), b = buckets.get(key); if (!b || b.until < t) { if (buckets.size > 20000) for (const [k, v] of buckets) if (v.until < t) buckets.delete(k); buckets.set(key, { n: 1, until: t + ms }); return; } if (++b.n > max) throw Object.assign(new UserError('Too many requests. Wait a few minutes and try again.', 'rate_limited'), { status: 429 }); }
export const resetLimits = () => buckets.clear();

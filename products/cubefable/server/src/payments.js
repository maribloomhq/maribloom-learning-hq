// Stripe. Test keys only, unless ALLOW_LIVE_PAYMENTS=true (enforced in config.js).
import Stripe from 'stripe';
import { one, run, tx, now, newId, hash, secret, audit, UserError } from './db.js';
import { config, PLANS, PACKS } from './config.js';
import { addCredits } from './credits.js';
import { activeLicense } from './licenses.js';

export const stripe = config.stripeKey ? new Stripe(config.stripeKey, { httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 2, appInfo: { name: 'story-video-studio' } }) : null;
export const paymentsOn = () => !!(stripe && config.stripeWebhookSecret);
export const testMode = !/^(sk|rk)_live_/.test(config.stripeKey);
const need = () => { if (!paymentsOn()) throw new UserError('Online payment is not switched on yet. You can still use a license key.'); };
const DAY = 864e5, GRACE = 3 * DAY;
export const lookup = (id) => `svs_${id}_v1`;

/** Creates products and prices once; safe to run again. */
export async function setupCatalog() {
  const found = new Map((await stripe.prices.list({ lookup_keys: [...Object.keys(PLANS), ...Object.keys(PACKS)].filter((k) => k !== 'trial').map(lookup), active: true })).data.map((p) => [p.lookup_key, p])), out = {};
  for (const [id, x] of [...Object.entries(PLANS), ...Object.entries(PACKS)]) {
    if (id === 'trial') continue; let p = found.get(lookup(id)); if (p && p.unit_amount !== x.priceUsd * 100) throw new Error(`Price for ${id} changed. Raise the version in lookup() so existing subscribers keep their old price.`);
    p ??= await stripe.prices.create({ currency: 'usd', unit_amount: x.priceUsd * 100, lookup_key: lookup(id), ...(x.credits ? {} : { recurring: { interval: 'month' } }), metadata: { item: id }, product_data: { name: `${config.brand} ${x.name}`, metadata: { item: id } } }); out[id] = p.id;
  }
  return out;
}
/** Portal lets buyers cancel, see invoices and change cards. Plan switching is off so credits stay simple. */
export async function setupPortal() { const c = await stripe.billingPortal.configurations.create({ business_profile: { headline: `${config.brand} billing` }, features: { customer_update: { enabled: true, allowed_updates: ['address', 'tax_id'] }, invoice_history: { enabled: true }, payment_method_update: { enabled: true }, subscription_cancel: { enabled: true, mode: 'at_period_end' }, subscription_update: { enabled: false } } }); run('INSERT INTO settings VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', 'portal', c.id); return c.id; }

async function customer(a) { if (a.stripe_customer) return a.stripe_customer; const c = await stripe.customers.create({ email: a.email, name: a.name, metadata: { account_id: a.id } }, { idempotencyKey: `cust-${a.id}` }); run('UPDATE accounts SET stripe_customer=? WHERE id=?', c.id, a.id); return c.id; }
export async function checkout(a, item) {
  need(); const plan = PLANS[item], pack = PACKS[item]; if ((!plan && !pack) || item === 'trial') throw new UserError('Unknown item.');
  if (plan && activeLicense(a.id)) throw new UserError('Your account already has an active plan. Cancel it first to change plans.');
  const price = (await stripe.prices.list({ lookup_keys: [lookup(item)], active: true })).data[0]; if (!price) throw new UserError('This item is not set up for payment yet.');
  const meta = { account_id: a.id, item }, s = await stripe.checkout.sessions.create({ mode: plan ? 'subscription' : 'payment', customer: await customer(a), line_items: [{ price: price.id, quantity: 1 }], metadata: meta, ...(plan ? { subscription_data: { metadata: meta } } : { payment_intent_data: { metadata: meta } }), success_url: `${config.publicUrl}/account?paid=1`, cancel_url: `${config.publicUrl}/account#plans` }); return s.url;
}
export async function portal(a) { need(); if (!a.stripe_customer) throw new UserError('There is no billing history on this account yet.'); const c = one("SELECT v FROM settings WHERE k='portal'")?.v; return (await stripe.billingPortal.sessions.create({ customer: a.stripe_customer, return_url: `${config.publicUrl}/account`, ...(c ? { configuration: c } : {}) })).url; }

export const parseEvent = (raw, sig) => stripe.webhooks.constructEvent(raw, sig, config.stripeWebhookSecret);
const subOf = (inv) => { const s = inv.parent?.subscription_details?.subscription ?? inv.subscription; return typeof s === 'string' ? s : s?.id; };
/** Each event is applied once. Lookups happen first; then the change and the "seen" mark commit together. */
export async function handleEvent(ev) {
  if (ev.livemode && !config.allowLivePayments) return 'ignored: live event'; if (one('SELECT 1 FROM stripe_events WHERE id=?', ev.id)) return 'duplicate';
  const o = ev.data.object; let apply = () => 'ignored';
  if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(ev.type) && o.mode === 'payment' && o.payment_status === 'paid') {
    const pack = PACKS[o.metadata?.item], acct = o.metadata?.account_id; if (pack && one('SELECT 1 FROM accounts WHERE id=?', acct ?? '')) apply = () => (addCredits(acct, pack.credits, pack.name, `pay:${o.payment_intent}`), 'credits added');
  } else if (ev.type === 'invoice.paid') {
    const sid = subOf(o); if (sid && ['subscription_create', 'subscription_cycle'].includes(o.billing_reason)) { const sub = await stripe.subscriptions.retrieve(sid), plan = sub.metadata.item, acct = sub.metadata.account_id, line = o.lines.data.reduce((a, b) => (b.period.end > a.period.end ? b : a)), end = line.period.end * 1000; if (PLANS[plan] && one('SELECT 1 FROM accounts WHERE id=?', acct ?? '')) apply = () => { upsertLicense(sid, acct, plan, end + GRACE); addCredits(acct, PLANS[plan].monthlyCredits, `${PLANS[plan].name} monthly credits`, `inv:${o.id}`, end + GRACE); return 'license paid'; }; }
  } else if (ev.type === 'customer.subscription.deleted') apply = () => { run("UPDATE licenses SET status='ended', expires_at=? WHERE stripe_subscription=?", now(), o.id); return 'license ended'; };
  else if (ev.type === 'customer.subscription.updated') apply = () => { run('UPDATE licenses SET renews=? WHERE stripe_subscription=?', o.cancel_at_period_end || o.cancel_at ? 0 : 1, o.id); return 'license updated'; };
  else if (ev.type === 'charge.refunded' && o.refunded) apply = () => { const r = run('UPDATE grants SET remaining=0 WHERE ref=?', `pay:${o.payment_intent}`); return r.changes ? 'pack credits removed' : 'ignored'; };
  return tx(() => { if (!run('INSERT OR IGNORE INTO stripe_events VALUES(?,?,?)', ev.id, ev.type, now()).changes) return 'duplicate'; const r = apply(); if (r !== 'ignored') audit('stripe', ev.type, o.id ?? '', r); return r; });
}
function upsertLicense(sid, acct, plan, end) { const l = one('SELECT * FROM licenses WHERE stripe_subscription=?', sid); if (l) run("UPDATE licenses SET expires_at=MAX(COALESCE(expires_at,0),?), status=CASE WHEN status='ended' THEN 'active' ELSE status END WHERE id=?", end, l.id); else run("INSERT INTO licenses(id,key_hash,hint,plan,status,account_id,source,stripe_subscription,expires_at,created_at,claimed_at) VALUES(?,?,?,?,'active',?,'stripe',?,?,?,?)", newId('lic'), hash(secret()), 'auto', plan, acct, sid, end, now(), now()); }

// End-to-end check against the real Stripe TEST API: real prices, checkout pages, a paid subscription and a refund,
// with Stripe's own event objects fed through the webhook handler. Uses a throwaway database; removes its customer.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
process.env.NODE_ENV = 'test'; process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'svs-stripe-')); process.env.STRIPE_WEBHOOK_SECRET ||= 'whsec_local';
if (!/^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? '')) { console.error('Set STRIPE_SECRET_KEY to a test key (sk_test_...).'); process.exit(1); }
const Pay = await import('../src/payments.js'), { createAccount } = await import('../src/accounts.js'), Cr = await import('../src/credits.js'), Lc = await import('../src/licenses.js'), { one } = await import('../src/db.js'), s = Pay.stripe;
assert.equal((await s.balance.retrieve()).livemode, false, 'This key is not in test mode'); let cus;
const since = Math.floor(Date.now() / 1000) - 5, seen = new Set(), types = ['checkout.session.completed', 'invoice.paid', 'customer.subscription.updated', 'customer.subscription.deleted', 'charge.refunded'];
async function deliver(want, tries = 20) { for (let i = 0; i < tries; i++) { const ev = (await s.events.list({ created: { gte: since }, types, limit: 100 })).data.filter((e) => e.data.object.customer === cus && !seen.has(e.id)).reverse(); for (const e of ev) { seen.add(e.id); console.log('  ', e.type, '->', await Pay.handleEvent(e)); } if (ev.some((e) => e.type === want)) return; await new Promise((r) => setTimeout(r, 1500)); } throw new Error(`Stripe did not send ${want}`); }
try {
  const prices = await Pay.setupCatalog(); console.log('prices ready:', Object.keys(prices).join(', ')); assert.deepEqual(await Pay.setupCatalog(), prices, 'setup can run twice');
  let a = await createAccount({ email: `check-${Date.now()}@example.com`, name: 'Automated check', password: 'not-a-real-login-1' });
  const u1 = await Pay.checkout(a, 'creator'); a = one('SELECT * FROM accounts WHERE id=?', a.id); cus = a.stripe_customer; const u2 = await Pay.checkout(a, 'pack_300'); assert.ok([u1, u2].every((u) => u.startsWith('https://checkout.stripe.com/'))); console.log('checkout pages created for a plan and a pack');
  await s.paymentMethods.attach('pm_card_visa', { customer: cus }).then((pm) => s.customers.update(cus, { invoice_settings: { default_payment_method: pm.id } }));
  const sub = await s.subscriptions.create({ customer: cus, items: [{ price: prices.creator }], metadata: { account_id: a.id, item: 'creator' } }); await deliver('invoice.paid');
  assert.equal(Lc.entitlement(a.id).plan, 'creator'); assert.equal(Cr.balance(a.id), 1840); console.log('paid subscription activated the Creator license, ends', new Date(Lc.activeLicense(a.id).expires_at).toISOString().slice(0, 10));
  await s.subscriptions.update(sub.id, { cancel_at_period_end: true }); await deliver('customer.subscription.updated'); assert.equal(Lc.activeLicense(a.id).renews, 0); await s.subscriptions.cancel(sub.id); await deliver('customer.subscription.deleted'); assert.equal(Lc.entitlement(a.id).plan, 'trial'); console.log('cancelling ended the license');
  const pi = await s.paymentIntents.create({ amount: 900, currency: 'usd', customer: cus, payment_method: 'pm_card_visa', confirm: true, automatic_payment_methods: { enabled: true, allow_redirects: 'never' } }); Cr.addCredits(a.id, 300, 'pack', `pay:${pi.id}`); const b = Cr.balance(a.id); await s.refunds.create({ payment_intent: pi.id }); await deliver('charge.refunded'); assert.equal(Cr.balance(a.id), b - 300); console.log('refund removed the pack credits\nALL STRIPE CHECKS PASSED (test mode)');
} finally { if (cus) await s.customers.del(cus).catch(() => {}); fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true }); }

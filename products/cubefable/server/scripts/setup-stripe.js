// Creates products, prices and the billing portal in the Stripe account of STRIPE_SECRET_KEY. Safe to run twice.
import { stripe, setupCatalog, setupPortal, testMode } from '../src/payments.js';
import { one } from '../src/db.js';
if (!stripe) { console.error('Set STRIPE_SECRET_KEY first.'); process.exit(1); }
console.log(testMode ? 'Stripe TEST mode' : 'Stripe LIVE mode', await setupCatalog());
if (!one("SELECT 1 FROM settings WHERE k='portal'")) console.log('Billing portal', await setupPortal());

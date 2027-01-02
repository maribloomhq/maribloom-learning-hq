import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = path.join(root, '.env');
if (fs.existsSync(envFile) && process.env.NODE_ENV !== 'test') process.loadEnvFile(envFile);
const env = process.env;
const num = (k, d) => { const v = env[k] === undefined || env[k] === '' ? d : Number(env[k]); if (!Number.isFinite(v)) throw new Error(`${k} must be a number`); return v; };
const json = (k, d) => { try { return env[k] ? JSON.parse(env[k]) : d; } catch { throw new Error(`${k} must be valid JSON`); } };

const publicUrl = (env.PUBLIC_URL || (env.RAILWAY_PUBLIC_DOMAIN ? `https://${env.RAILWAY_PUBLIC_DOMAIN}` : 'http://localhost:8787')).replace(/\/+$/, '');
export const config = {
  brand: env.BRAND_NAME || 'Cubefable',
  supportEmail: env.SUPPORT_EMAIL || 'support@example.com',
  port: num('PORT', 8787),
  publicUrl,
  mcpUrl: `${publicUrl}/mcp`,
  secure: publicUrl.startsWith('https://'),
  trustProxy: num('TRUST_PROXY', 1),
  dataDir: path.resolve(root, env.DATA_DIR || 'data'),
  modelDir: path.resolve(root, env.MODEL_DIR || 'models'),
  ffmpeg: env.FFMPEG_PATH || 'ffmpeg',
  // rendering
  fps: num('RENDER_FPS', 24),
  renderPages: num('RENDER_PAGES', Math.min(8, os.availableParallelism())), // browser pages drawing at the same time; about one per processor core
  renderJobs: num('RENDER_JOBS', 1), // videos drawn at the same time
  maxVideoSeconds: num('MAX_VIDEO_SECONDS', 120),
  // prices: what a buyer spends (credits) and what it costs the operator (USD)
  creditsPerSecond: num('CREDITS_PER_SECOND', 1),
  creditsPer100PremiumChars: num('CREDITS_PER_100_PREMIUM_CHARS', 4),
  usdPerComputeHour: num('USD_PER_COMPUTE_HOUR', 0.2),
  computeSecondsPerVideoSecond: num('COMPUTE_SECONDS_PER_VIDEO_SECOND', 5),
  usdPer1000PremiumChars: num('USD_PER_1000_PREMIUM_CHARS', 0.1),
  // premium narration (optional)
  elevenLabsKey: env.ELEVENLABS_API_KEY || '',
  elevenLabsModel: env.ELEVENLABS_MODEL || 'eleven_multilingual_v2',
  premiumVoices: env.ELEVENLABS_API_KEY ? json('ELEVENLABS_VOICES', {}) : {},
  // private automation API (POST /studio). renderKey is a secret: set it on the host, never in code
  renderKey: env.RENDER_KEY || '',
  studioVoiceId: env.STUDIO_VOICE_ID || '',
  apiOnly: env.API_ONLY === 'true', // serve only the automation API: no website, sign-up or AI connector
  // payments
  stripeKey: env.STRIPE_SECRET_KEY || '',
  stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET || '',
  allowLivePayments: env.ALLOW_LIVE_PAYMENTS === 'true',
  openaiChallenge: env.OPENAI_APPS_CHALLENGE || '',
};
if (/^(sk|rk)_live_/.test(config.stripeKey) && !config.allowLivePayments)
  throw new Error('A live Stripe key was supplied but ALLOW_LIVE_PAYMENTS is not "true". Use a test key (sk_test_...) until you are ready to charge real cards.');

// Plans are the single source of truth for limits, the pricing page and Stripe setup.
export const PLANS = {
  trial: { name: 'Trial', monthlyCredits: 0, oneTimeCredits: 40, priceUsd: 0, maxProjects: 3, rendersPerDay: 3, maxSeconds: 40, premiumVoices: false },
  starter: { name: 'Starter', monthlyCredits: 600, priceUsd: 15, maxProjects: 25, rendersPerDay: 15, maxSeconds: 60, premiumVoices: false },
  creator: { name: 'Creator', monthlyCredits: 1800, priceUsd: 35, maxProjects: 100, rendersPerDay: 40, maxSeconds: 120, premiumVoices: true },
  studio: { name: 'Studio', monthlyCredits: 5000, priceUsd: 85, maxProjects: 500, rendersPerDay: 120, maxSeconds: 120, premiumVoices: true },
};
export const PACKS = { pack_300: { name: '300 credit pack', credits: 300, priceUsd: 9 }, pack_1200: { name: '1,200 credit pack', credits: 1200, priceUsd: 29 } };

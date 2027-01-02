import express from 'express';
import { config } from './config.js';
import * as O from './oauth.js';
import { handleMcp } from './mcp.js';
import { limit } from './limits.js';
import { web } from './web/routes.js';
import { page, html } from './web/html.js';
import { paymentsOn, parseEvent, handleEvent } from './payments.js';
import { one } from './db.js';
import { studioApi } from './studio-api.js';

export function createApp() {
  const app = express(); app.disable('x-powered-by'); app.set('trust proxy', config.trustProxy);
  app.use((_, res, next) => { res.set({ 'content-security-policy': "default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; media-src 'self'; form-action 'self' https://checkout.stripe.com https://billing.stripe.com; frame-ancestors 'none'; base-uri 'none'", 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'strict-origin-when-cross-origin', ...(config.secure ? { 'strict-transport-security': 'max-age=31536000' } : {}) }); next(); });
  app.get('/healthz', (_, res) => { one('SELECT 1'); res.json({ ok: true }); });
  app.use(studioApi);
  if (config.apiOnly) { app.use((_, res) => res.status(404).json({ error: 'Not found' })); app.use((e, req, res, _next) => { console.error(req.method, req.path, e); if (!res.headersSent) res.status(500).json({ error: 'Server error.' }); }); return app; }
  const cors = (req, res, next) => { res.set({ 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-expose-headers': 'www-authenticate' }); req.method === 'OPTIONS' ? res.sendStatus(204) : next(); }; // bearer tokens only; no cookies are read on these paths
  app.use(['/.well-known', '/oauth/token', '/oauth/register', '/oauth/revoke', '/mcp'], cors);
  app.get(['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp'], (_, res) => res.json(O.resourceMetadata()));
  app.get('/.well-known/oauth-authorization-server', (_, res) => res.json(O.serverMetadata()));
  app.get('/.well-known/openai-apps-challenge', (_, res) => (config.openaiChallenge ? res.type('text/plain').send(config.openaiChallenge) : res.sendStatus(404)));
  const oauth = (fn) => (req, res) => { res.set({ 'cache-control': 'no-store', pragma: 'no-cache' }); try { fn(req, res); } catch (e) { if (e instanceof O.OAuthError) return res.status(e.status).json({ error: e.code, error_description: e.message }); if (e.userFacing) return res.status(e.status ?? 400).json({ error: 'temporarily_unavailable', error_description: e.message }); throw e; } };
  const form = express.urlencoded({ extended: false, limit: '20kb' });
  app.post('/oauth/register', express.json({ limit: '20kb' }), oauth((req, res) => { limit(`reg:${req.ip}`, 60, 3600e3); res.status(201).json(O.register(req.body)); }));
  app.post('/oauth/token', form, oauth((req, res) => { limit(`tok:${req.ip}`, 600, 600e3); res.json(O.token(req.body ?? {})); }));
  app.post('/oauth/revoke', form, oauth((req, res) => { O.revoke(req.body?.token); res.sendStatus(200); }));
  app.post('/stripe/webhook', express.raw({ type: '*/*', limit: '1mb' }), async (req, res) => { if (!paymentsOn()) return res.sendStatus(404); let ev; try { ev = parseEvent(req.body, req.headers['stripe-signature']); } catch { return res.status(400).send('Bad signature'); } try { res.json({ result: await handleEvent(ev) }); } catch (e) { console.error('webhook failed', ev.id, ev.type, e); res.sendStatus(500); } }); // a 500 makes Stripe retry
  app.all('/mcp', (req, res, next) => { const a = O.verify(req.headers.authorization); if (!a) return res.status(401).set('www-authenticate', O.challenge(...(req.headers.authorization ? ['invalid_token', 'The access token is missing, expired or revoked'] : []))).json({ error: 'unauthorized' }); req.mcp = a; if (req.method !== 'POST') return res.status(405).set('allow', 'POST').json({ jsonrpc: '2.0', error: { code: -32000, message: 'Use POST.' }, id: null }); try { limit(`mcp:${a.accountId}`, 240, 60e3); } catch (e) { return res.status(429).set('retry-after', '60').json({ jsonrpc: '2.0', error: { code: -32000, message: e.message }, id: null }); } next(); }, express.json({ limit: '1mb' }), (req, res) => handleMcp(req.mcp, req, res));
  app.use(web);
  app.use((req, res) => res.status(404).send(page({ title: 'Not found', user: req.user, body: html`<h1>Page not found</h1><p><a href="/">Go to the start page</a></p>` })));
  app.use((e, req, res, _next) => { const code = e.userFacing ? (e.code === 'not_found' ? 404 : e.status ?? 400) : e.status >= 400 && e.status < 500 ? e.status : 500; if (code === 500) console.error(req.method, req.path, e); if (res.headersSent) return res.end(); if (/^\/(mcp|oauth\/(token|register|revoke))/.test(req.path)) return res.status(code).json({ error: 'invalid_request', error_description: code === 500 ? 'Server error' : 'The request could not be read.' }); res.status(code).send(page({ title: 'Problem', user: req.user, body: html`<h1>${code === 500 ? 'Something went wrong' : 'That did not work'}</h1><p>${e.userFacing ? e.message : 'Please try again.'}</p><p><a href="/">Back to start</a></p>` })); });
  return app;
}

// OAuth 2.1 authorization server for the MCP endpoint: code + PKCE (S256), DCR and CIMD clients,
// audience-bound opaque tokens, rotating refresh tokens, RFC 9207 issuer on every redirect.
import crypto from 'node:crypto';
import { one, all, run, tx, now, newId, secret, hash } from './db.js';
import { config } from './config.js';

export const SCOPES = { 'studio.read': 'See your projects, credits and render status', 'studio.write': 'Create, edit and delete your projects', 'studio.render': 'Render videos using your credits' };
const ACCESS = 3600e3, REFRESH = 60 * 864e5, CODE = 5 * 60e3, GRACE = 60e3;

export const resourceMetadata = () => ({ resource: config.mcpUrl, resource_name: config.brand, authorization_servers: [config.publicUrl], scopes_supported: Object.keys(SCOPES), bearer_methods_supported: ['header'], resource_documentation: `${config.publicUrl}/install` });
export const serverMetadata = () => ({ issuer: config.publicUrl, authorization_endpoint: `${config.publicUrl}/oauth/authorize`, token_endpoint: `${config.publicUrl}/oauth/token`, registration_endpoint: `${config.publicUrl}/oauth/register`, revocation_endpoint: `${config.publicUrl}/oauth/revoke`, response_types_supported: ['code'], response_modes_supported: ['query'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'], revocation_endpoint_auth_methods_supported: ['none'], scopes_supported: Object.keys(SCOPES), client_id_metadata_document_supported: true, authorization_response_iss_parameter_supported: true, service_documentation: `${config.publicUrl}/install` });
export const challenge = (error, desc, scope) => `Bearer resource_metadata="${config.publicUrl}/.well-known/oauth-protected-resource/mcp"${error ? `, error="${error}", error_description="${desc}"` : ''}, scope="${scope ?? Object.keys(SCOPES).join(' ')}"`;

export class OAuthError extends Error { constructor(code, msg, status = 400) { super(msg); this.code = code; this.status = status; } }

// Codes may only ever be sent to known AI apps or to the buyer's own machine.
const CALLBACKS = [/^https:\/\/claude\.(ai|com)\/api\/mcp\/auth_callback$/, /^https:\/\/chatgpt\.com\/connector_platform_oauth_redirect$/, /^https:\/\/chatgpt\.com\/connector\/oauth\/[A-Za-z0-9_-]+$/];
const extra = (process.env.EXTRA_REDIRECT_URIS || '').split(',').map((s) => s.trim()).filter(Boolean);
const loop = (u) => { try { const x = new URL(u); return x.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(x.hostname) && !x.username && !x.hash ? x : null; } catch { return null; } };
export const allowedRedirect = (u) => typeof u === 'string' && u.length < 500 && (CALLBACKS.some((r) => r.test(u)) || extra.includes(u) || !!loop(u));
function matches(registered, asked) { return registered.some((r) => { if (r === asked) return true; const a = loop(r), b = loop(asked); return a && b && a.hostname === b.hostname && a.pathname === b.pathname && a.search === b.search; }); } // loopback ports vary (RFC 8252)

export function register(body) {
  const uris = body?.redirect_uris; if (!Array.isArray(uris) || !uris.length || uris.length > 10 || !uris.every(allowedRedirect)) throw new OAuthError('invalid_redirect_uri', 'redirect_uris must be known AI app callbacks or loopback addresses.');
  if (body.token_endpoint_auth_method && body.token_endpoint_auth_method !== 'none') throw new OAuthError('invalid_client_metadata', 'Only public clients (token_endpoint_auth_method "none") are supported.');
  const name = String(body.client_name ?? 'AI app').replace(/[^\p{L}\p{N} .()_-]/gu, '').slice(0, 60) || 'AI app', id = newId('client');
  run('DELETE FROM oauth_clients WHERE created_at<? AND id NOT IN (SELECT client_id FROM oauth_grants WHERE revoked=0)', now() - 30 * 864e5);
  run('INSERT INTO oauth_clients VALUES(?,?,?,?)', id, name, JSON.stringify(uris), now());
  return { client_id: id, client_id_issued_at: Math.floor(now() / 1000), client_name: name, redirect_uris: uris, grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' };
}

// Client ID Metadata Documents are fetched only from the AI vendors' own hosts, which also rules out SSRF.
const CIMD_HOSTS = new Set(['claude.ai', 'claude.com', 'chatgpt.com', 'openai.com']), cimd = new Map();
let fetcher = (u) => fetch(u, { redirect: 'error', signal: AbortSignal.timeout(5000), headers: { accept: 'application/json' } });
export const setFetcher = (f) => { fetcher = f; cimd.clear(); };
async function client(id) {
  if (typeof id !== 'string' || id.length > 500) throw new OAuthError('invalid_client', 'Unknown client.');
  if (!id.startsWith('https://')) { const c = one('SELECT * FROM oauth_clients WHERE id=?', id); if (!c) throw new OAuthError('invalid_client', 'Unknown client. Remove the connection in your AI app and add it again.', 401); return { id, name: c.name, redirects: JSON.parse(c.redirects) }; }
  const hit = cimd.get(id); if (hit && hit.until > now()) return hit.c;
  let u; try { u = new URL(id); } catch { throw new OAuthError('invalid_client', 'Bad client_id.'); }
  if (!CIMD_HOSTS.has(u.hostname) || u.port || u.username || u.hash) throw new OAuthError('invalid_client', 'This client metadata host is not accepted.');
  let d; try { const r = await fetcher(u.href); if (!r.ok) throw 0; const t = await r.text(); if (t.length > 65536) throw 0; d = JSON.parse(t); } catch { throw new OAuthError('invalid_client', 'The AI app’s client details could not be read. Try again.'); }
  if (d.client_id !== id || !Array.isArray(d.redirect_uris)) throw new OAuthError('invalid_client', 'The client metadata does not match its address.');
  const c = { id, name: String(d.client_name ?? u.hostname).slice(0, 60), redirects: d.redirect_uris.filter(allowedRedirect), verified: u.hostname }; cimd.set(id, { c, until: now() + 3600e3 }); return c;
}

/** Validates an authorization request. Errors thrown before the redirect is trusted must be shown, never redirected. */
export async function checkRequest(q) {
  const c = await client(q.client_id); if (!allowedRedirect(q.redirect_uri) || !matches(c.redirects, q.redirect_uri)) throw new OAuthError('invalid_request', 'The redirect address is not registered for this app.');
  const back = (code, msg) => Object.assign(new OAuthError(code, msg), { redirect: redirect(q, { error: code, error_description: msg }) });
  if (q.response_type !== 'code') throw back('unsupported_response_type', 'Only the code flow is supported.');
  if (q.code_challenge_method !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(q.code_challenge ?? '')) throw back('invalid_request', 'PKCE with S256 is required.');
  if (q.resource && q.resource !== config.mcpUrl) throw back('invalid_target', 'Unknown resource.');
  const asked = String(q.scope ?? '').split(/\s+/).filter((s) => SCOPES[s]), scope = (asked.length ? [...new Set(asked)] : Object.keys(SCOPES)).join(' ');
  return { client: c, scope, resource: config.mcpUrl, redirect_uri: q.redirect_uri, challenge: q.code_challenge };
}
export function redirect(q, params) { const u = new URL(q.redirect_uri); for (const [k, v] of Object.entries({ ...params, state: q.state, iss: config.publicUrl })) if (v !== undefined && v !== '') u.searchParams.set(k, v); return u.href; }

export function approve(accountId, req) {
  const code = secret(), grant = newId('og');
  tx(() => { run('INSERT INTO oauth_grants(id,account_id,client_id,client_name,scope,resource,created_at) VALUES(?,?,?,?,?,?,?)', grant, accountId, req.client.id, req.client.name, req.scope, req.resource, now()); run('INSERT INTO oauth_codes(hash,grant_id,client_id,account_id,redirect_uri,challenge,resource,scope,expires_at) VALUES(?,?,?,?,?,?,?,?,?)', hash(code), grant, req.client.id, accountId, req.redirect_uri, req.challenge, req.resource, req.scope, now() + CODE); });
  return code;
}
function issue(g) { const a = `cfa_${secret()}`, r = `cfr_${secret()}`; run('INSERT INTO oauth_tokens VALUES(?,?,?,NULL,?)', hash(a), g.id, 'access', now() + ACCESS); run('INSERT INTO oauth_tokens VALUES(?,?,?,NULL,?)', hash(r), g.id, 'refresh', now() + REFRESH); run('DELETE FROM oauth_tokens WHERE expires_at<?', now()); run('DELETE FROM oauth_codes WHERE expires_at<?', now() - 864e5); return { access_token: a, token_type: 'Bearer', expires_in: ACCESS / 1000, refresh_token: r, scope: g.scope }; }

export function token(b) {
  if (b.resource && b.resource !== config.mcpUrl) throw new OAuthError('invalid_target', 'Unknown resource.');
  // Revocations must survive, so they are committed and the error is raised afterwards.
  const r = tx(() => {
    if (b.grant_type === 'authorization_code') {
      const c = one('SELECT * FROM oauth_codes WHERE hash=?', hash(b.code)); if (!c) return 'Unknown or expired code.';
      if (c.used) { run('UPDATE oauth_grants SET revoked=1 WHERE id=?', c.grant_id); return 'This code was already used.'; }
      const ok = c.expires_at > now() && c.client_id === b.client_id && c.redirect_uri === b.redirect_uri && /^[A-Za-z0-9._~-]{43,128}$/.test(b.code_verifier ?? '') && crypto.timingSafeEqual(Buffer.from(crypto.createHash('sha256').update(b.code_verifier).digest('base64url')), Buffer.from(c.challenge));
      run('UPDATE oauth_codes SET used=1 WHERE hash=?', c.hash); if (!ok) return 'The code, client, redirect or PKCE verifier does not match.';
      return liveGrant(c.grant_id) ?? 'Access was revoked.';
    }
    if (b.grant_type === 'refresh_token') {
      const t = one("SELECT * FROM oauth_tokens WHERE hash=? AND kind='refresh'", hash(b.refresh_token)), g = t && liveGrant(t.grant_id); if (!g || t.expires_at < now() || g.client_id !== b.client_id) return 'The refresh token is not valid.';
      if (t.used_at && now() - t.used_at > GRACE) { run('UPDATE oauth_grants SET revoked=1 WHERE id=?', g.id); return 'The refresh token was already used.'; } // replay: assume theft. A short grace covers lost responses.
      if (!t.used_at) run('UPDATE oauth_tokens SET used_at=? WHERE hash=?', now(), t.hash); return g;
    }
    return null;
  });
  if (r === null) throw new OAuthError('unsupported_grant_type', 'Use authorization_code or refresh_token.');
  if (typeof r === 'string') throw new OAuthError('invalid_grant', r); return tx(() => issue(r));
}
const liveGrant = (id) => one("SELECT g.* FROM oauth_grants g JOIN accounts a ON a.id=g.account_id WHERE g.id=? AND g.revoked=0 AND a.status='active'", id);
export function verify(header) {
  const m = /^Bearer ([A-Za-z0-9_-]{20,200})$/i.exec(header ?? ''); if (!m) return null; const t = one("SELECT * FROM oauth_tokens WHERE hash=? AND kind='access' AND expires_at>?", hash(m[1]), now()), g = t && liveGrant(t.grant_id); if (!g || g.resource !== config.mcpUrl) return null;
  if (now() - (g.last_used_at ?? 0) > 60e3) run('UPDATE oauth_grants SET last_used_at=? WHERE id=?', now(), g.id); return { accountId: g.account_id, scopes: new Set(g.scope.split(' ')), grantId: g.id };
}
export function revoke(t) { const x = one('SELECT grant_id FROM oauth_tokens WHERE hash=?', hash(t ?? '')); if (x) run('UPDATE oauth_grants SET revoked=1 WHERE id=?', x.grant_id); }
export const connections = (accountId) => all('SELECT * FROM oauth_grants WHERE account_id=? AND revoked=0 AND id IN (SELECT grant_id FROM oauth_tokens) ORDER BY created_at DESC', accountId);
export const disconnect = (accountId, id) => run('UPDATE oauth_grants SET revoked=1 WHERE id=? AND account_id=?', id, accountId);

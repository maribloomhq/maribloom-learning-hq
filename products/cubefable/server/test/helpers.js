// Starts the real server on a random port with a throwaway data folder.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';

process.env.NODE_ENV = 'test';
const port = await new Promise((ok) => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => ok(p)); }); });
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'svs-test-'));
Object.assign(process.env, { PORT: port, PUBLIC_URL: `http://localhost:${port}`, DATA_DIR: dataDir, TRUST_PROXY: '0' });
export const base = `http://localhost:${port}`;
const { createApp } = await import('../src/app.js');
export const Q = await import('../src/queue.js');
export const db = await import('../src/db.js');
export const { createAccount } = await import('../src/accounts.js');
export const Cr = await import('../src/credits.js');
export const Lc = await import('../src/licenses.js');
export const { resetLimits } = await import('../src/limits.js');
const srv = createApp().listen(port);
export async function stop() { Q.stopQueue(); await new Promise((r) => { srv.close(r); srv.closeAllConnections(); }); const { closePreview } = await import('../src/render/pipeline.js'); await closePreview(); fs.rmSync(dataDir, { recursive: true, force: true }); }

/** Stands in for the slow renderer where a test is about money or access, not pixels. */
export const fake = { mode: 'ok', calls: 0, seconds: null, gate: null };
export function useFakeRenderer() {
  Q.useRenderer(async ({ story, outDir, signal, onProgress }) => {
    fake.calls++; onProgress(0.5, 'Half way'); if (fake.gate) await Promise.race([fake.gate, new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason)))]);
    if (fake.mode === 'fail') throw new Error('secret internal detail');
    fs.mkdirSync(outDir, { recursive: true }); for (const f of ['video.mp4', 'captions.srt', 'poster.jpg']) fs.writeFileSync(path.join(outDir, f), 'x'.repeat(5000));
    const s = fake.seconds ?? 10; return { duration: s, drawn_seconds: s, premium_characters: 0, compute_seconds: 60, scenes_drawn: story.scenes.map((x) => x.id), chapters: [] };
  });
}
/** A tiny browser: keeps cookies, does not follow redirects. */
export function browser() {
  let jar = ''; const go = async (url, form) => { const r = await fetch(url.startsWith('http') ? url : base + url, { redirect: 'manual', method: form ? 'POST' : 'GET', headers: { ...(jar ? { cookie: jar } : {}), ...(form ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) }, body: form && new URLSearchParams(form) }); const c = r.headers.get('set-cookie'); if (c) jar = c.split(';')[0]; return { status: r.status, location: r.headers.get('location'), headers: r.headers, text: await r.text() }; };
  return { go, csrf: async (url = '/account') => (await go(url)).text.match(/name="csrf" value="([^"]+)"/)?.[1], get cookie() { return jar; } };
}
export async function signIn(email, role = 'buyer') { const a = await createAccount({ email, name: 'Test Person', password: 'correct horse battery', role }), b = browser(); await b.go('/login', { email, password: 'correct horse battery' }); return { account: a, b }; }
export const pkce = () => { const v = crypto.randomBytes(32).toString('base64url'); return { verifier: v, challenge: crypto.createHash('sha256').update(v).digest('base64url') }; };
export const CLAUDE_CB = 'https://claude.ai/api/mcp/auth_callback', CHATGPT_CB = 'https://chatgpt.com/connector_platform_oauth_redirect';
export async function registerClient(uri = CLAUDE_CB, name = 'Claude') { const r = await fetch(`${base}/oauth/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ client_name: name, redirect_uris: [uri], token_endpoint_auth_method: 'none' }) }); return { status: r.status, ...(await r.json()) }; }
export const tokenCall = async (form) => { const r = await fetch(`${base}/oauth/token`, { method: 'POST', body: new URLSearchParams(form) }); return { status: r.status, ...(await r.json()) }; };
/** Runs the whole OAuth dance as a buyer would and returns tokens. */
export async function connect(b, { uri = CLAUDE_CB, scope } = {}) {
  const c = await registerClient(uri), p = pkce(), q = { client_id: c.client_id, redirect_uri: uri, response_type: 'code', code_challenge: p.challenge, code_challenge_method: 'S256', resource: `${base}/mcp`, state: 'st&1', ...(scope ? { scope } : {}) };
  const page = await b.go(`/oauth/authorize?${new URLSearchParams(q)}`), csrf = page.text.match(/name="csrf" value="([^"]+)"/)[1], r = await b.go('/oauth/authorize', { ...q, csrf, decision: 'allow' }), u = new URL(r.location);
  const form = { grant_type: 'authorization_code', code: u.searchParams.get('code'), redirect_uri: uri, client_id: c.client_id, code_verifier: p.verifier, resource: `${base}/mcp` }; return { page, url: u, form, client: c, tokens: await tokenCall(form) };
}
const { Client } = await import('@modelcontextprotocol/sdk/client/index.js'), { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
export async function mcp(token) { const c = new Client({ name: 'test', version: '1' }); await c.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${token}` } } })); return { client: c, call: async (name, args = {}) => { const r = await c.callTool({ name, arguments: args }); return { error: r.isError ? r.content[0].text : null, data: r.structuredContent, raw: r }; } }; }
export const cast = [{ id: 'pip', name: 'Pip', kind: 'robot', voice: 'youth_bold' }, { id: 'ana', name: 'Ana', hair: 'bob', voice: 'narrator_bright' }];
export const scenes = [{ id: 's1', set: 'kitchen', characters: [{ id: 'pip', position: 'left' }, { id: 'ana', position: 'right' }], lines: [{ speaker: 'pip', text: 'The toast looked at me.' }] }, { id: 's2', set: 'kitchen', camera: { shot: 'close_up', focus: 'ana' }, characters: [{ id: 'ana' }], lines: [{ speaker: 'narrator', text: 'It had.' }] }];
export async function project(m, title = 'Toast') { const p = (await m.call('create_project', { title, template: 'comedy', idea: 'A robot fears toast' })).data; await m.call('save_storyboard', { project_id: p.project_id, cast, scenes }); return p.project_id; }
export async function until(fn, ms = 8000) { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) throw new Error('timed out'); await new Promise((r) => setTimeout(r, 25)); } }

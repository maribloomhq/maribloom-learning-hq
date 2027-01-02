import { config } from '../config.js';
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const put = (v) => (v === null || v === undefined || v === false || v === true ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(put).join('') : esc(v));
/** Tagged template: every value is escaped unless it is itself html`...`. */
export const html = (s, ...v) => new Safe(s.reduce((o, x, i) => o + x + (i < v.length ? put(v[i]) : ''), ''));
export const date = (t) => (t ? new Date(t).toISOString().slice(0, 10) : '—');
export const when = (t) => (t ? `${new Date(t).toISOString().slice(0, 16).replace('T', ' ')} UTC` : '—');
export const num = (n) => Number(n).toLocaleString('en-US');
export const secs = (s) => (s >= 60 ? `${Math.floor(s / 60)} min${Math.round(s % 60) ? ` ${Math.round(s % 60)} s` : ''}` : `${Math.round(s)} s`);
export const badge = (s) => html`<span class="badge b-${s}">${s}</span>`;
export const csrf = (u) => html`<input type="hidden" name="csrf" value="${u.csrf}">`;

const mark = html`<svg class="mark" viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="9" width="34" height="28" rx="8" fill="#ff8a4c"/><rect x="3" y="3" width="34" height="12" rx="6" fill="#2b2350"/><rect x="11" y="19" width="6" height="8" rx="3" fill="#2b2350"/><rect x="23" y="19" width="6" height="8" rx="3" fill="#2b2350"/><path d="M16 31 q4 3 8 0" stroke="#2b2350" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>`;
export function page({ title, user, active = '', body, wide = false, notice, error, refresh }) {
  const link = (href, t, k) => html`<a href="${href}" ${active === k ? html`aria-current="page"` : ''}>${t}</a>`, admin = user?.role === 'admin';
  const nav = !user ? html`${link('/#plans', 'Plans')}${link('/install', 'Install guide')}${link('/login', 'Sign in')}<a class="btn small" href="/signup">Create account</a>`
    : html`${admin ? html`${link('/admin', 'Licenses', 'licenses')}${link('/admin/accounts', 'Accounts', 'accounts')}${link('/admin/renders', 'Renders', 'renders')}${link('/admin/log', 'Activity log', 'log')}` : html`${link('/account', 'Account', 'account')}${link('/projects', 'Projects', 'projects')}${link('/learning', 'Learning', 'learning')}${link('/connections', 'AI connections', 'connections')}${link('/install', 'Install guide', 'install')}`}<form method="post" action="/logout">${csrf(user)}<button class="linkish">Sign out</button></form>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · ${esc(config.brand)}</title>${refresh ? `<meta http-equiv="refresh" content="${Number(refresh)}">` : ''}<link rel="icon" href="/static/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/static/site.css"></head><body><a class="skip" href="#main">Skip to content</a><header class="top"><a class="brand" href="${user ? (admin ? '/admin' : '/account') : '/'}">${mark}<span>${esc(config.brand)}</span></a><nav aria-label="Main">${nav}</nav></header><main id="main" class="${wide ? 'wide' : ''}">${notice ? `<p class="note good" role="status">${put(notice)}</p>` : ''}${error ? `<p class="note bad" role="alert">${put(error)}</p>` : ''}${put(body)}</main><footer><span>${esc(config.brand)}. Not affiliated with OpenAI or Anthropic.</span><span><a href="/terms">Terms</a> <a href="/privacy">Privacy</a> <a href="/support">Support</a></span></footer></body></html>`;
}

import { cards } from './cards.js';
import { clamp, easeOut, rng, shade } from './util.js';
import { capY, fontOf, onColour, inset, watermark, wrap as wrapText } from './flat.js';
/** Sets that paint on_screen_text on a sign instead. */
export const SIGNS = new Set(['story_sign', 'sari_sari_store']);
export function drawOverlay(g, job, t, flash) {
  const W = job.width, H = job.height, S = Math.min(W, H) / (W > H * 1.2 ? 1200 : 1080), sc = job.scene, dur = job.duration, st = job.style;
  const v = g.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.45, W / 2, H * 0.5, Math.hypot(W, H) * 0.58); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${st.caption_style === 'eerie' ? 0.62 : 0.34})`); if (st.look !== 'stickman' && sc.set !== 'title_card' && sc.picture?.layout !== 'product') { g.fillStyle = v; g.fillRect(0, 0, W, H); }
  if (sc.effects.includes('speed_lines')) { const r = rng(Math.floor(t * 18) + 'sl'); g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const y = r() * H, e = Math.abs(y / H - 0.5) * 2, len = W * (0.12 + r() * 0.3) * (0.4 + e), x = r() > 0.5 ? r() * W * 0.3 * (0.4 + e) - len * 0.3 : W - r() * W * 0.3 * (0.4 + e) - len * 0.7; g.strokeStyle = st.look === 'stickman' ? `rgba(29,26,36,${0.2 + r() * 0.35})` : `rgba(255,255,255,${0.25 + r() * 0.45})`; g.lineWidth = (2 + r() * 7) * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y); g.stroke(); } }
  inset(g, job, t); watermark(g, job);
  if (flash) { g.fillStyle = `rgba(225,235,255,${clamp(flash) * 0.35})`; g.fillRect(0, 0, W, H); }
  const tr = sc.transition, inn = clamp(t / 0.35), ex = clamp((dur - t) / 0.35);
  if (tr === 'flash' && t < 0.22) { g.fillStyle = `rgba(255,255,255,${1 - t / 0.22})`; g.fillRect(0, 0, W, H); }
  if (tr === 'glitch' && t < 0.3) { const r = rng(Math.floor(t * 24)); for (let i = 0; i < 12; i++) { const y = r() * H, h = 10 + r() * 90 * S; g.drawImage(g.canvas, 0, y, W, h, (r() - 0.5) * 160 * S, y, W, h); g.fillStyle = ['rgba(255,0,90,.22)', 'rgba(0,230,255,.2)'][i % 2]; g.fillRect(0, y, W, h * 0.4); } }
  let black = 0; if (tr === 'fade_in' || tr === 'fade_both') black = 1 - inn; if (tr === 'fade_out' || tr === 'fade_both') black = Math.max(black, 1 - ex);
  if (sc.effects.includes('blackout') && dur - t < 0.45) black = 1;
  if (black) { g.fillStyle = `rgba(0,0,0,${black})`; g.fillRect(0, 0, W, H); }
  g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (sc.on_screen_text && !SIGNS.has(sc.set) && t >= (sc.text_at ?? 0)) title(g, sc.on_screen_text, t - (sc.text_at ?? 0), W, H, S, st, !!sc.bubbles?.length);
  for (const b of sc.bubbles ?? []) (b.side === 'center' ? button : bubble)(g, b, t - b.at - (job.starts?.[b.at_line] ?? 0), W, H, S, st);
  caption(g, job, t, W, H, S, st);
}
/** One wide call-to-action button in the brand colours. */
function button(g, { text }, t, W, H, S, st) {
  if (t < 0) return; const k = Math.max(0.01, 1 + Math.exp(-t * 7) * Math.sin(t * 19) * 0.4 - Math.exp(-t * 13)) * (1 + 0.02 * Math.sin(t * 5)), c = st.brand?.color ?? '#2b2350'; let fs = 84 * S; g.font = fontOf(fs, 'Lilita'); while (g.measureText(text).width > W * 0.74 && fs > 24 * S) { fs *= 0.94; g.font = fontOf(fs, 'Lilita'); } const bw = g.measureText(text).width + 110 * S, bh = fs * 1.9;
  g.save(); g.translate(W / 2, H * (H > W * 1.2 ? 0.29 : 0.3)); g.scale(k, k); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 22 * S; g.shadowOffsetY = 9 * S; g.fillStyle = st.brand?.accent ?? st.caption_accent; g.beginPath(); g.roundRect(-bw / 2 - 9 * S, -bh / 2 - 9 * S, bw + 18 * S, bh + 18 * S, bh); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = c; g.beginPath(); g.roundRect(-bw / 2, -bh / 2, bw, bh, bh); g.fill(); g.fillStyle = onColour(c); g.textAlign = 'center'; g.fillText(text, 0, fs * 0.04); g.restore();
}
/** A speech bubble that bounces in beside the character. */
function bubble(g, { text, side }, t, W, H, S) {
  if (t < 0) return; const left = side === 'left', k = 1 + Math.exp(-t * 7) * Math.sin(t * 19) * 0.45 - Math.exp(-t * 13), bw = Math.min(W * 0.478, 560 * S), cx = left ? W * 0.252 : W * 0.748, cy = H * (H > W * 1.2 ? 0.325 : 0.3);
  let fs = 74 * S, L; for (; fs > 24 * S; fs *= 0.95) { g.font = fontOf(fs, 'Lilita'); L = wrapText(g, text, bw - 44 * S); if (L.length <= 3 && L.every((l) => g.measureText(l).width <= bw - 44 * S)) break; }
  const lh = fs * 1.08, bh = L.length * lh + 52 * S, c = left ? '#18a86b' : '#f2643d'; g.save(); g.translate(cx, cy + Math.sin(t * 2.4 + (left ? 0 : 1.5)) * 6 * S); g.scale(Math.max(0.01, k), Math.max(0.01, k)); g.rotate(left ? -0.035 : 0.035);
  const tail = (o) => { g.beginPath(); const s = left ? 1 : -1; g.moveTo(s * 40 * S - o, bh / 2 - 12 * S); g.lineTo(s * 120 * S, bh / 2 + 52 * S + o); g.lineTo(s * 125 * S + o, bh / 2 - 12 * S); g.closePath(); g.fill(); }, body = (o) => { g.beginPath(); g.roundRect(-bw / 2 - o, -bh / 2 - o, bw + o * 2, bh + o * 2, 46 * S + o); g.fill(); };
  g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 24 * S; g.shadowOffsetY = 10 * S; g.fillStyle = c; body(9 * S); g.shadowColor = 'transparent'; tail(9 * S); g.fillStyle = '#ffffff'; tail(0); body(0);
  g.fillStyle = shade(c, -0.25); g.textAlign = 'center'; L.forEach((l, i) => g.fillText(l, 0, (i - (L.length - 1) / 2) * lh + fs * 0.04)); g.restore();
}
function title(g, text, t, W, H, S, st, tight) { // tight: answer bubbles sit underneath, so break after sentences and stay higher
  const k = easeOut(t / 0.4); let fs = (tight ? 88 : 96) * S; const wrap = (c, x, w) => (tight ? x.split(/(?<=[?!.])\s+(?=[\p{L}\p{N}])/u) : [x]).flatMap((q) => wrapText(c, q, w)); g.font = fontOf(fs, 'Lilita'); g.textAlign = 'center'; let L = wrap(g, text, W * 0.82); while (L.some((l) => g.measureText(l).width > W * 0.84) && fs > 40 * S) { fs *= 0.92; g.font = fontOf(fs, 'Lilita'); L = wrap(g, text, W * 0.82); }
  g.globalAlpha = k; L.forEach((l, i) => { const y = H * (tight ? 0.085 : H > W * 1.5 ? 0.145 : 0.13) + i * fs * 1.08 - (1 - k) * 40 * S; g.lineWidth = fs * 0.2; g.strokeStyle = '#14121c'; g.strokeText(l, W / 2, y); g.fillStyle = st.caption_accent; g.fillText(l, W / 2, y); }); g.globalAlpha = 1;
}
function caption(g, job, t, W, H, S, st) {
  if (st.captions === false) return;
  if (st.caption_style === 'word') return oneWord(g, job, t, W, H, S, st);
  const all = (job.cards ??= cards(job.words)), i = all.findIndex((c, n) => t >= c[0].start - 0.04 && t < Math.min((all[n + 1]?.[0].start ?? Infinity) - 0.04, c.at(-1).end + 0.3)); if (i < 0) return;
  const c = all[i], who = job.cast.find((k) => k.id === c[0].speaker), accent = who?.accent_color ?? st.caption_accent, style = st.caption_style;
  const clean = style === 'clean'; let fs = (clean ? 76 : style === 'eerie' ? 88 : 98) * S; const face = style === 'pop' ? 'Lilita' : 'Barlow', word = (w) => (style === 'pop' ? w.text.toUpperCase() : w.text);
  g.font = fontOf(fs, face); g.textAlign = 'left'; const sp = () => fs * (style === 'pop' ? 0.31 : 0.25), max = Math.min(W * 0.84, 1180 * S);
  const layout = () => { const rows = [[]]; let x = 0; for (const w of c) { const ww = g.measureText(word(w)).width; if (x && x + ww > max) { rows.push([]); x = 0; } rows.at(-1).push({ w, x, ww }); x += ww + sp(); } return rows; };
  while (c.some((w) => g.measureText(word(w)).width > max)) { fs *= 0.9; g.font = fontOf(fs, face); }
  const rows = layout(), lh = fs * 1.14, y0 = H * capY(job) - ((rows.length - 1) * lh) / 2, pop = easeOut((t - c[0].start + 0.04) / 0.12), sc = style === 'pop' ? 0.88 + 0.12 * pop : 1;
  g.save(); g.translate(W / 2, y0); g.scale(sc, sc); g.globalAlpha = clamp(0.3 + pop);
  const rw = rows.map((r) => r.at(-1).x + r.at(-1).ww);
  if (clean) { const bw = Math.max(...rw) + 64 * S; g.fillStyle = 'rgba(16,16,24,.72)'; g.beginPath(); g.roundRect(-bw / 2, -lh * 0.62, bw, lh * rows.length + lh * 0.24, 26 * S); g.fill(); }
  for (const pass of [0, 1]) rows.forEach((r, n) => r.forEach(({ w, x, ww }) => { const X = x - rw[n] / 2, Y = n * lh, on = t >= w.start - 0.03 && t < w.end + 0.03;
    if (!pass) { if (!clean) { g.strokeStyle = '#0e0c14'; g.lineWidth = fs * (style === 'pop' ? 0.24 : 0.17); g.strokeText(word(w), X, Y); if (style === 'pop') g.strokeText(word(w), X, Y + fs * 0.06); } }
    else { g.fillStyle = on ? accent : style === 'eerie' ? '#e6ebf2' : '#ffffff'; if (on && style === 'pop') { g.save(); g.translate(X + ww / 2, Y); g.scale(1.06, 1.06); g.fillText(word(w), -ww / 2, 0); g.restore(); } else g.fillText(word(w), X, Y); } }));
  g.restore(); g.globalAlpha = 1;
}
/** One word at a time, in step with the voice. Long or stressed words take the accent colour. */
function oneWord(g, job, t, W, H, S, st) {
  const i = job.words.findLastIndex((w) => t >= w.start - 0.03); if (i < 0) return;
  const w = job.words[i]; if (t > Math.min(w.end + 0.35, job.words[i + 1]?.start ?? Infinity)) return;
  const bare = w.text.replace(/[^\p{L}\p{N}]/gu, ''), loud = bare.length >= 7 || (bare.length > 2 && bare === bare.toUpperCase()) || /!/.test(w.text);
  let fs = 92 * S; g.font = fontOf(fs, 'Lilita'); while (g.measureText(w.text).width > W * 0.86) { fs *= 0.9; g.font = fontOf(fs, 'Lilita'); }
  const k = 0.84 + 0.16 * easeOut((t - w.start + 0.03) / 0.09); g.save(); g.translate(W / 2, H * capY(job)); g.scale(k, k); g.textAlign = 'center';
  g.strokeStyle = '#08070b'; g.lineWidth = fs * 0.24; g.strokeText(w.text, 0, fs * 0.04); g.strokeText(w.text, 0, 0); g.fillStyle = loud ? st.caption_accent : '#ffffff'; g.fillText(w.text, 0, 0); g.restore();
}

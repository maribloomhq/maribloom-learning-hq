import { cards } from './cards.js';
import { clamp, easeOut, rng } from './util.js';
import { capY, fontOf, inset, watermark, wrap } from './flat.js';
/** Sets that paint on_screen_text on a sign instead. */
export const SIGNS = new Set(['story_sign', 'sari_sari_store']);
export function drawOverlay(g, job, t, flash) {
  const W = job.width, H = job.height, S = Math.min(W, H) / (W > H * 1.2 ? 1200 : 1080), sc = job.scene, dur = job.duration, st = job.style;
  const v = g.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.45, W / 2, H * 0.5, Math.hypot(W, H) * 0.58); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${st.caption_style === 'eerie' ? 0.62 : 0.34})`); if (sc.set !== 'title_card' && sc.picture?.layout !== 'product') { g.fillStyle = v; g.fillRect(0, 0, W, H); }
  inset(g, job, t); watermark(g, job);
  if (flash) { g.fillStyle = `rgba(225,235,255,${clamp(flash) * 0.35})`; g.fillRect(0, 0, W, H); }
  const tr = sc.transition, inn = clamp(t / 0.35), ex = clamp((dur - t) / 0.35);
  if (tr === 'flash' && t < 0.22) { g.fillStyle = `rgba(255,255,255,${1 - t / 0.22})`; g.fillRect(0, 0, W, H); }
  if (tr === 'glitch' && t < 0.3) { const r = rng(Math.floor(t * 24)); for (let i = 0; i < 12; i++) { const y = r() * H, h = 10 + r() * 90 * S; g.drawImage(g.canvas, 0, y, W, h, (r() - 0.5) * 160 * S, y, W, h); g.fillStyle = ['rgba(255,0,90,.22)', 'rgba(0,230,255,.2)'][i % 2]; g.fillRect(0, y, W, h * 0.4); } }
  let black = 0; if (tr === 'fade_in' || tr === 'fade_both') black = 1 - inn; if (tr === 'fade_out' || tr === 'fade_both') black = Math.max(black, 1 - ex);
  if (sc.effects.includes('blackout') && dur - t < 0.45) black = 1;
  if (black) { g.fillStyle = `rgba(0,0,0,${black})`; g.fillRect(0, 0, W, H); }
  g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (sc.on_screen_text && !SIGNS.has(sc.set) && t >= (sc.text_at ?? 0)) title(g, sc.on_screen_text, t - (sc.text_at ?? 0), W, H, S, st);
  caption(g, job, t, W, H, S, st);
}
function title(g, text, t, W, H, S, st) {
  const k = easeOut(t / 0.4); let fs = 96 * S; g.font = fontOf(fs, 'Lilita'); g.textAlign = 'center'; let L = wrap(g, text, W * 0.82); while (L.some((l) => g.measureText(l).width > W * 0.84) && fs > 40 * S) { fs *= 0.92; g.font = fontOf(fs, 'Lilita'); L = wrap(g, text, W * 0.82); }
  g.globalAlpha = k; L.forEach((l, i) => { const y = H * (H > W * 1.5 ? 0.145 : 0.13) + i * fs * 1.08 - (1 - k) * 40 * S; g.lineWidth = fs * 0.2; g.strokeStyle = '#14121c'; g.strokeText(l, W / 2, y); g.fillStyle = st.caption_accent; g.fillText(l, W / 2, y); }); g.globalAlpha = 1;
}
function caption(g, job, t, W, H, S, st) {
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

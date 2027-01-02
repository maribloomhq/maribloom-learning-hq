// Scenes without a 3D set: uploaded pictures and text cards. Also the film finish for the cinematic look.
import { clamp, ease, easeOut, lerp, rng, shade } from './util.js';
export const lum = (hex) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** Readable text on any brand colour a buyer picks. */
export const onColour = (bg) => (contrast(bg, '#ffffff') >= contrast(bg, '#14121c') ? '#ffffff' : '#14121c');
export const fontOf = (px, face) => `${px}px ${face}, Baloo`;
export function wrap(g, text, max) { const L = []; for (const w of text.split(/\s+/)) { const l = L.at(-1); if (l && g.measureText(`${l} ${w}`).width <= max) L[L.length - 1] = `${l} ${w}`; else L.push(w); } return L; }
/** Largest size at which the text fits the box. */
function fit(g, text, face, px, w, h) { for (; ; px *= 0.93) { g.font = fontOf(px, face); const L = wrap(g, text, w), ok = L.length * px * 1.1 <= h && L.every((l) => g.measureText(l).width <= w); if (ok || px < 22) return { px, L, h: L.length * px * 1.1 }; } }
const brandOf = (job) => ({ name: '', color: '#2b2350', accent: '#ffd23f', ...(job.style.brand ?? {}) });

function backdrop(g, W, H, b, t, seed) {
  const q = g.createLinearGradient(0, 0, W * 0.5, H), light = lum(b.color) > 0.5; q.addColorStop(0, shade(b.color, light ? 0.25 : 0.14)); q.addColorStop(1, shade(b.color, light ? -0.08 : -0.3)); g.fillStyle = q; g.fillRect(0, 0, W, H);
  const r = rng(seed), S = Math.min(W, H); g.save(); // drifting rounded blocks, the studio's own motif
  for (let i = 0; i < 7; i++) { const s = S * (0.16 + r() * 0.3), x = r() * W, y = ((r() * H - t * S * (0.015 + r() * 0.02)) % (H + s) + H + s) % (H + s) - s / 2; g.save(); g.translate(x, y); g.rotate(r() * 1.2 + t * 0.03); g.globalAlpha = 0.07; g.fillStyle = light ? '#000000' : '#ffffff'; g.beginPath(); g.roundRect(-s / 2, -s / 2, s, s, s * 0.2); g.fill(); g.restore(); }
  g.restore();
}
function move(shot, t) { // the same camera words as 3D scenes, applied to a flat picture
  const { move: m, intensity: k } = shot, e = ease((t - shot.from) / shot.dur), base = { medium: 1.12, close_up: 1.45, extreme_close_up: 1.9 }[shot.shot] ?? 1; let z = base * 1.02, x = 0, y = 0;
  if (m === 'push_in' || m === 'creep_in') z *= 1 + (m === 'push_in' ? 0.16 : 0.09) * k * e; else if (m === 'pull_out') z *= 1 + 0.16 * k * (1 - e); else if (m === 'snap_zoom') z *= 1 + 0.3 * k * easeOut((t - shot.from - Math.min(shot.dur * 0.4, 1.2)) / 0.16);
  else if (/pan|orbit/.test(m)) { z *= 1.14; x = (/left/.test(m) ? 1 : -1) * lerp(-0.055, 0.055, e) * k; } else if (/crane/.test(m)) { z *= 1.14; y = (m === 'crane_up' ? 1 : -1) * lerp(-0.055, 0.055, e) * k; } else if (m === 'handheld') { z *= 1.05; x = Math.sin(t * 1.9) * 0.006 * k; y = Math.sin(t * 2.7) * 0.006 * k; }
  return { z, x, y };
}
function cover(g, im, W, H, { z, x, y }) { const s = Math.max(W / im.width, H / im.height) * z, w = im.width * s, h = im.height * s, mx = (w - W) / 2, my = (h - H) / 2; g.drawImage(im, W / 2 - w / 2 + clamp(x * W, -mx, mx), H / 2 - h / 2 + clamp(y * H, -my, my), w, h); }

function text(g, job, card, box, t, left) { // headline, subline, bullets, button and logo, stacked and centred in the box
  const b = brandOf(job), ink = onColour(b.color), accent = contrast(b.accent, b.color) >= 3 ? b.accent : ink, S = Math.min(job.width, job.height) / 1080, logo = card.show_logo && job.pics[b.logo], name = card.show_logo && !logo && b.name, rows = [], gap = 34 * S;
  if (logo) { const s = Math.min(box.h * 0.2 / logo.height, box.w * 0.5 / logo.width); rows.push({ h: logo.height * s, draw: (y) => g.drawImage(logo, left ? box.x : box.x + (box.w - logo.width * s) / 2, y, logo.width * s, logo.height * s) }); }
  else if (name) { const q = fit(g, name, 'Barlow', 52 * S, box.w, 90 * S); rows.push({ ...q, face: 'Barlow', fill: accent }); }
  const few = !card.bullets.length; rows.push({ ...fit(g, card.headline, 'Lilita', 128 * S, box.w, box.h * (few ? 0.46 : 0.3)), face: 'Lilita', fill: ink });
  if (card.subline) rows.push({ ...fit(g, card.subline, 'Barlow', 58 * S, box.w * 0.94, box.h * 0.2), face: 'Barlow', fill: ink, alpha: 0.86 });
  for (const x of card.bullets) { const q = fit(g, x, 'Barlow', 56 * S, box.w - 70 * S, 130 * S); rows.push({ ...q, face: 'Barlow', fill: ink, tick: true }); }
  if (card.button) { g.font = fontOf(56 * S, 'Lilita'); const q = fit(g, card.button, 'Lilita', 58 * S, box.w - 110 * S, 70 * S); rows.push({ ...q, h: q.px * 2, face: 'Lilita', button: true }); }
  const total = rows.reduce((n, r) => n + r.h, 0) + gap * (rows.length - 1); let y = box.y + (box.h - total) / 2; const k0 = Math.min(1, box.h / total); g.textBaseline = 'middle';
  g.save(); if (k0 < 1) { g.translate(box.x + box.w / 2, box.y + box.h / 2); g.scale(k0, k0); g.translate(-box.x - box.w / 2, -box.y - box.h / 2); }
  const tw = Math.max(0, ...rows.filter((r) => r.tick).map((r) => { g.font = fontOf(r.px, r.face); return Math.max(...r.L.map((l) => g.measureText(l).width)); })) + 70 * S;
  rows.forEach((r, i) => { const k = easeOut((t - 0.08 - i * 0.14) / 0.35); g.save(); g.globalAlpha = k * (r.alpha ?? 1); g.translate(0, (1 - k) * 46 * S);
    if (r.draw) r.draw(y); else { g.font = fontOf(r.px, r.face); g.textAlign = left || r.tick ? 'left' : 'center';
      if (r.button) { const bw = g.measureText(r.L[0]).width + 110 * S, x = left ? box.x : box.x + (box.w - bw) / 2, p = 1 + 0.025 * Math.sin(Math.max(0, t - 0.8) * 4); g.translate(x + bw / 2, y + r.h / 2); g.scale(p, p); g.fillStyle = b.accent; g.beginPath(); g.roundRect(-bw / 2, -r.h / 2, bw, r.h, r.h / 2); g.fill(); g.fillStyle = onColour(b.accent); g.textAlign = 'center'; g.fillText(r.L[0], 0, r.px * 0.04); }
      else { const x = r.tick ? (left ? box.x : box.x + (box.w - tw) / 2) + 70 * S : left ? box.x : box.x + box.w / 2; g.fillStyle = r.fill; r.L.forEach((l, n) => g.fillText(l, x, y + r.px * 0.55 + n * r.px * 1.1)); if (r.tick) { g.fillStyle = accent; g.beginPath(); g.roundRect(x - 66 * S, y + r.px * 0.28, 38 * S, 38 * S, 10 * S); g.fill(); } } }
    g.restore(); y += r.h + gap; });
  g.restore();
}
export function drawFlat(g, job, t, shots) {
  const W = job.width, H = job.height, sc = job.scene, b = brandOf(job), shot = shots.findLast((s) => t >= s.from - 1e-6), tall = H > W, im = sc.picture && job.pics[sc.picture.asset], spoken = job.words.length > 0;
  if (sc.set === 'picture' && sc.picture.layout === 'full') return cover(g, im, W, H, move(shot, t));
  backdrop(g, W, H, b, t, job.seed); const top = H * (tall ? 0.1 : 0.08), bottom = H * (spoken ? capY(job) - (tall || W <= H * 1.2 ? (W / H > 0.7 ? 0.13 : 0.08) : 0.09) : 0.9);
  if (!im) return text(g, job, sc.card, { x: W * 0.09, y: top, w: W * 0.82, h: bottom - top }, t, false);
  const card = sc.card, side = card && W > H * 1.2, B = side ? { x: W * 0.06, y: top, w: W * 0.42, h: bottom - top } : { x: W * 0.1, y: top, w: W * 0.8, h: (bottom - top) * (card ? 0.62 : 1) }; // picture box
  const q = move(shot, t), k = easeOut(t / 0.45), s = Math.min(B.w / im.width, B.h / im.height) * (0.86 + 0.14 * k) * lerp(1, Math.min(q.z, 1.12) / 1.02, 0.6) * 0.95, w = im.width * s, h = im.height * s, cx = B.x + B.w / 2 + q.x * W * 0.3, cy = B.y + B.h / 2 + Math.sin(t * 1.5) * H * 0.006, rad = Math.min(w, h) * 0.05;
  g.save(); g.globalAlpha = k; const glow = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.8); glow.addColorStop(0, 'rgba(255,255,255,.34)'); glow.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
  g.shadowColor = 'rgba(0,0,0,.42)'; g.shadowBlur = Math.min(W, H) * 0.045; g.shadowOffsetY = Math.min(W, H) * 0.022;
  if (im.clear) g.drawImage(im, cx - w / 2, cy - h / 2, w, h); // cut-out: the shadow follows its shape
  else { g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(cx - w / 2, cy - h / 2, w, h, rad); g.fill(); g.shadowColor = 'transparent'; g.clip(); g.drawImage(im, cx - w / 2, cy - h / 2, w, h); }
  g.restore();
  if (card) text(g, job, card, side ? { x: W * 0.53, y: top, w: W * 0.41, h: bottom - top } : { x: W * 0.09, y: B.y + B.h + H * 0.015, w: W * 0.82, h: bottom - B.y - B.h - H * 0.015 }, t, side);
}
/** Caption height for each frame shape, clear of the apps' own buttons in tall video. */
export const capY = (job) => { const a = job.width / job.height; if (job.style.caption_position === 'bottom') return a > 1.2 ? 0.88 : a > 0.7 ? 0.85 : 0.79; return a > 1.2 ? 0.86 : a > 0.9 ? 0.83 : a > 0.7 ? 0.8 : job.scene.picture?.layout === 'inset' ? 0.75 : 0.685; };
export function inset(g, job, t) {
  const p = job.scene.picture, im = p?.layout === 'inset' && job.pics[p.asset]; if (!im) return;
  const W = job.width, H = job.height, land = W > H * 1.2, k = easeOut((t - 0.15) / 0.35), mw = W * (land ? 0.3 : 0.56), mh = H * (land ? 0.5 : 0.25), s = Math.min(mw / im.width, mh / im.height), w = im.width * s, h = im.height * s, pad = Math.min(W, H) * 0.014, x = land ? W * 0.95 - w : (W - w) / 2, y = H * (land ? 0.1 : 0.075) - (1 - k) * H * 0.04;
  g.save(); g.globalAlpha = k; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = pad * 3; g.shadowOffsetY = pad; g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(x - pad, y - pad, w + pad * 2, h + pad * 2, pad * 1.6); g.fill(); g.shadowColor = 'transparent'; g.beginPath(); g.roundRect(x, y, w, h, pad); g.clip(); g.drawImage(im, x, y, w, h); g.restore();
}
export function watermark(g, job) {
  const b = job.style.brand; if (!b?.watermark || ['title_card'].includes(job.scene.set)) return; const W = job.width, H = job.height, S = Math.min(W, H) / 1080, im = job.pics[b.logo], x = 44 * S, y = H > W * 1.5 ? H * 0.055 : 40 * S; g.save(); g.globalAlpha = 0.85;
  if (im) { const s = Math.min(170 * S / im.width, 84 * S / im.height); g.drawImage(im, x, y, im.width * s, im.height * s); } else if (b.name) { g.font = fontOf(40 * S, 'Barlow'); g.textAlign = 'left'; g.textBaseline = 'top'; g.lineWidth = 7 * S; g.strokeStyle = 'rgba(0,0,0,.45)'; g.strokeText(b.name, x, y); g.fillStyle = '#fff'; g.fillText(b.name, x, y); }
  g.restore();
}
let small, grain;
/** Film finish: soft glow, warm highlights with cool shadows, and fine grain. */
export function finish(g, job, i) {
  const W = job.width, H = job.height, w = W >> 3, h = H >> 3, S = Math.min(W, H); if (!small || small.width !== w || small.height !== h) small = new OffscreenCanvas(w, h);
  const q = small.getContext('2d'); q.filter = `blur(${S / 180}px) brightness(.9) contrast(1.35)`; q.drawImage(g.canvas, 0, 0, w, h); g.save(); g.imageSmoothingQuality = 'high'; g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.15; g.drawImage(small, 0, 0, W, H);
  g.globalAlpha = 1; g.globalCompositeOperation = 'soft-light'; const c = g.createLinearGradient(0, 0, 0, H); c.addColorStop(0, 'rgba(255,180,110,.26)'); c.addColorStop(0.55, 'rgba(120,120,130,0)'); c.addColorStop(1, 'rgba(20,70,110,.42)'); g.fillStyle = c; g.fillRect(0, 0, W, H);
  if (!grain) { grain = new OffscreenCanvas(256, 256); const d = grain.getContext('2d'), m = d.createImageData(256, 256), r = rng('grain'); for (let k = 0; k < m.data.length; k += 4) { m.data[k] = m.data[k + 1] = m.data[k + 2] = 128 + (r() - 0.5) * 150; m.data[k + 3] = 255; } d.putImageData(m, 0, 0); }
  g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.11; const z = S / 1080 * 1.6; g.scale(z, z); g.fillStyle = g.createPattern(grain, 'repeat'); const r = rng(i), ox = r() * 256, oy = r() * 256; g.translate(-ox, -oy); g.fillRect(0, 0, W / z + 256, H / z + 256); g.restore();
}

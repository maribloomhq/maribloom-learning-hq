// The stickman look: a hand-drawn 2D version of the same scenes. World units match the 3D sets (a person is about 1.8 tall, ground at y = 0, y goes up).
import { clamp, lerp, ease, easeOut, wob, rng, shade } from './util.js';
import { FACES, acted, travel } from './characters.js';
import { fontOf, wrap } from './flat.js';
const INK = '#1d1a24', PI = Math.PI, HEAD = 0.34, NECK = 1.13, HIP = 0.62;
const BUILD = { kid: 0.84, average: 0.97, tall: 1.1, broad: 1 };

/** Marker pen. Every point is nudged a little, so lines look drawn by hand. */
function pen(g, seed, amp = 0.007) {
  const r = rng(seed); let now = amp; const j = () => (r() - 0.5) * 2 * now;
  const end = (o) => { if (o.fill) { g.fillStyle = o.fill; g.fill(); } if (o.w !== 0) { g.strokeStyle = o.c ?? INK; g.lineWidth = o.w ?? 0.03; g.lineCap = g.lineJoin = 'round'; g.stroke(); } };
  const P = {
    line(pts, o = {}) { g.beginPath(); const all = o.close ? [...pts, pts[0]] : pts; all.forEach(([x, y], i) => { if (!i) return g.moveTo(x + j(), -y + j()); const [a, b] = all[i - 1], n = Math.max(1, Math.round(Math.hypot(x - a, y - b) / 0.3)); for (let k = 1; k <= n; k++) g.lineTo(lerp(a, x, k / n) + j(), -lerp(b, y, k / n) + j()); }); if (o.close) g.closePath(); end(o); },
    curve(pts, o = {}) { const q = pts.map(([x, y]) => [x + j(), -y + j()]), n = q.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; g.beginPath(); if (o.close) { g.moveTo(...mid(q[n - 1], q[0])); q.forEach((p, i) => g.quadraticCurveTo(...p, ...mid(p, q[(i + 1) % n]))); g.closePath(); } else { g.moveTo(...q[0]); for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(...q[i], ...(i === n - 2 ? q[n - 1] : mid(q[i], q[i + 1]))); if (n === 2) g.lineTo(...q[1]); } end(o); },
    oval(x, y, rx, ry = rx, o = {}) { now = Math.min(amp, Math.min(rx, ry) * 0.045); P.curve(Array.from({ length: 14 }, (_, i) => [x + Math.cos((i / 14) * 2 * PI) * rx * 1.025, y + Math.sin((i / 14) * 2 * PI) * ry * 1.025]), { ...o, close: true }); now = amp; },
    rect(x, y, w, h, fill, o = {}) { P.line([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], { fill, close: true, ...o }); }, // x, y = bottom left
    text(s, x, y, px, o = {}) { g.font = fontOf(100, o.face ?? 'Lilita'); g.save(); g.translate(x, -y); g.scale(px / 100, px / 100); if (o.rot) g.rotate(o.rot); g.textAlign = 'center'; g.textBaseline = 'middle'; if (o.edge) { g.lineJoin = 'round'; g.lineWidth = o.ew ?? 22; g.strokeStyle = o.edge; g.strokeText(s, 0, 0); } g.fillStyle = o.fill ?? INK; g.fillText(s, 0, 0); g.restore(); },
  };
  return P;
}

// ---------- places ----------
const LIGHTS = { day: ['#bfe6ff', null], midday: ['#a9dcff', '#fffbe6'], golden_morning: ['#ffe6b8', '#fff0cf'], cool_morning: ['#d8ecf7', '#e6f1fb'], golden_hour: ['#ffd9a0', '#ffeaca'], sunset: ['#ffb998', '#ffdcc8'], dawn: ['#ffd5d0', '#fbe6ea'], dusk: ['#a6a0d8', '#cfc8ec'], night: ['#39457c', '#8d97cf'], moonlit: ['#4a5a98', '#9dabde'], lamplight: ['#6a5578', '#ffd9a6'], storm: ['#7c8aa3', '#b4bfd2'], neon: ['#4a2f78', '#d9a8ec'], red_alert: ['#8a2f38', '#ffb0a8'], studio: ['#f4f1ea', null] };
const DARK = new Set(['night', 'moonlit', 'dusk', 'neon', 'lamplight']);
const INDOOR = { bedroom: ['#dfe6fb', '#c9a888'], living_room: ['#f8e6c9', '#c9a07a'], hallway: ['#e9e2d2', '#b9a58c'], kitchen: ['#e4f4ec', '#d8c3a5'], filipino_kitchen: ['#ffe9c2', '#d79b72'], classroom: ['#e6f2dd', '#cdb08c'], office: ['#e3ebf3', '#a9b3c2'], laboratory: ['#dff1f5', '#b9c8d4'], cafe: ['#f6dfc6', '#b98a66'], shop: ['#fdf0d8', '#cfd6de'], bathroom: ['#d5eef3', '#bcd3da'], stage: ['#fff6e2', '#f1d9a8'] };
const GROUND = { forest: '#a8cf8c', park: '#b9e09a', beach: '#ffe5ae', space: '#c9c2dc', cave: '#9a8f9f', rooftop: '#c3c6d1', city_street: '#c9ccd6', palengke: '#e5dccb', barangay_house: '#cfe3a4' };
function tree(P, x, y, s = 1) { P.rect(x - 0.06 * s, y, 0.12 * s, 0.7 * s, '#b98556'); P.curve([[-0.42, 0.62], [-0.5, 0.95], [-0.25, 1.25], [0.05, 1.38], [0.35, 1.2], [0.5, 0.92], [0.36, 0.62], [0, 0.54]].map(([a, b]) => [x + a * s, y + b * s]), { close: true, fill: '#8fcf78' }); }
function palm(P, x, y, s = 1) { P.curve([[x, y], [x + 0.06 * s, y + 0.8 * s], [x + 0.2 * s, y + 1.6 * s]], { w: 0.09, c: '#a9764a' }); for (const a of [-2.7, -2.1, -0.9, -0.3, 0.5, 2.5]) P.curve([[x + 0.2 * s, y + 1.6 * s], [x + 0.2 * s + Math.cos(a) * 0.35 * s, y + 1.72 * s + Math.sin(a) * 0.12 * s], [x + 0.2 * s + Math.cos(a) * 0.65 * s, y + 1.5 * s + Math.sin(a) * 0.3 * s]], { w: 0.07, c: '#4fa35a' }); }
function house(P, x, w, h, wall, roof) { P.rect(x, 0.25, w, h, wall); P.line([[x - 0.12, 0.25 + h], [x + w / 2, 0.25 + h + 0.42], [x + w + 0.12, 0.25 + h]], { close: true, fill: roof }); P.rect(x + w * 0.14, 0.25, w * 0.26, h * 0.56, '#b07a4e'); P.rect(x + w * 0.54, 0.25 + h * 0.34, w * 0.32, h * 0.32, '#fff6cf'); P.line([[x + w * 0.7, 0.25 + h * 0.34], [x + w * 0.7, 0.25 + h * 0.66]], { w: 0.018 }); }
function flags(P, x0, x1, y) { const n = 9, c = ['#ff7f6e', '#ffd34f', '#69c3f0', '#8fdc8a', '#ff9fce']; P.curve([[x0, y], [(x0 + x1) / 2, y - 0.16], [x1, y]], { w: 0.016 }); for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, x = lerp(x0, x1, k), q = y - 0.16 * 2 * k * (1 - k); P.line([[x - 0.09, q], [x + 0.09, q], [x, q - 0.2]], { close: true, fill: c[i % 5], w: 0.016 }); } }
function awning(P, x, y, w, a, b) { const n = 6; for (let i = 0; i < n; i++) P.line([[x + (i / n) * w, y + 0.28], [x + ((i + 1) / n) * w, y + 0.28], [x + ((i + 1) / n) * w * 1.04 - w * 0.02, y], [x + (i / n) * w * 1.04 - w * 0.02, y]], { close: true, fill: i % 2 ? '#ffffff' : a, w: 0.02, c: b }); }
function stall(P, x, colour, goods, seed) { const r = rng(seed); P.line([[x + 0.06, 0.3], [x + 0.06, 1.95]], { w: 0.045 }); P.line([[x + 1.24, 0.3], [x + 1.24, 1.95]], { w: 0.045 }); awning(P, x - 0.06, 1.9, 1.42, colour); for (let k = 0; k < 2; k++) for (let i = 0; i < 6 - k; i++) P.oval(x + 0.2 + k * 0.09 + i * 0.18, 0.98 + k * 0.13, 0.095, 0.09, { fill: goods[Math.floor(r() * goods.length)], w: 0.018 }); P.rect(x, 0.3, 1.3, 0.6, '#d9a66c'); for (const q of [0.5, 0.7]) P.line([[x, q], [x + 1.3, q]], { w: 0.014 }); P.rect(x + 0.42, 1.28, 0.46, 0.22, '#fffdf2', { w: 0.018 }); P.text(['P50', 'P80', 'P120'][Math.floor(r() * 3)], x + 0.65, 1.385, 0.15); }
function windowPane(P, x, y, w, h, sky) { P.rect(x, y, w, h, sky); P.line([[x + w / 2, y], [x + w / 2, y + h]], { w: 0.02 }); P.line([[x, y + h / 2], [x + w, y + h / 2]], { w: 0.02 }); }
function tower(P, x, w, h, c, lit) { P.rect(x, 0.25, w, h, c); for (let y = 0.5; y < h; y += 0.32) for (let q = 0.1; q < w - 0.12; q += 0.2) P.rect(x + q, y, 0.1, 0.16, lit ? '#ffe58a' : '#eaf6ff', { w: 0.012 }); }
/** One 4-unit-wide piece of each place. It repeats sideways, so running never leaves the picture. */
const TILE = {
  street(P, sky, lit) { house(P, -1.95, 1.05, 1.15, '#ffd9a8', '#e8705c'); house(P, 0.35, 1.15, 1.3, '#bfe3d0', '#c9785a'); palm(P, -0.55, 0.25, 1.1); flags(P, -2, 2, 2.75); P.line([[1.78, 0.2], [1.78, 2.1]], { w: 0.04 }); P.oval(1.78, 2.16, 0.1, 0.1, { fill: lit ? '#ffe98a' : '#fff' }); },
  city_street(P, sky, lit) { tower(P, -2, 0.85, 2.6, '#c4cfe6', lit); tower(P, -1.05, 0.7, 1.9, '#f0cfc0', lit); tower(P, -0.25, 0.9, 2.9, '#cfe0d6', lit); tower(P, 0.75, 0.62, 2.1, '#e9dcb8', lit); tower(P, 1.45, 0.5, 2.6, '#d5cbe8', lit); },
  palengke(P) { flags(P, -2, 2, 2.95); stall(P, -1.9, '#ff8f7a', ['#ffb13d', '#f2584a', '#ffd84d'], 'a'); stall(P, -0.45, '#6fc9a8', ['#7cc95a', '#b6dd62', '#8a5bb0'], 'b'); stall(P, 0.98 + 0.02, '#ffc44f', ['#9fd0e8', '#7fb6d8', '#c6e0ee'], 'c'); },
  beach(P) { P.rect(-2.1, 0.55, 4.2, 0.5, '#8fd3ea', { w: 0 }); P.curve([[-2, 0.98], [-1.4, 1.04], [-0.8, 0.97], [-0.2, 1.04], [0.5, 0.97], [1.2, 1.04], [2, 0.98]], { w: 0.02 }); palm(P, -1.1, 0.3, 1.25); P.line([[0.95, 0.25], [1.05, 1.5]], { w: 0.035 }); P.curve([[0.4, 1.35], [0.7, 1.75], [1.07, 1.82], [1.45, 1.7], [1.7, 1.3]], { close: true, fill: '#ff8f7a' }); },
  forest(P) { for (const [x, s] of [[-1.7, 1.5], [-0.75, 1.25], [0.3, 1.55], [1.25, 1.3]]) tree(P, x, 0.28, s); P.oval(-0.2, 0.3, 0.2, 0.13, { fill: '#c9c9cf' }); },
  park(P) { P.curve([[-2.2, 0.3], [-1.2, 0.95], [0, 0.45], [1, 0.9], [2.2, 0.3]], { fill: '#cdeaa8' }); tree(P, -0.95, 0.3, 1.3); tree(P, 1.35, 0.35, 1.05); P.rect(0.25, 0.55, 0.7, 0.07, '#d9a066'); P.rect(0.25, 0.72, 0.7, 0.07, '#d9a066'); for (const x of [0.33, 0.87]) P.line([[x, 0.55], [x, 0.3]], { w: 0.035 }); },
  space(P) { const r = rng('st'); for (let i = 0; i < 26; i++) P.text('✦', -2 + r() * 4, 0.9 + r() * 3, 0.06 + r() * 0.08, { fill: '#fff6c9' }); P.oval(0.85, 2.5, 0.33, 0.33, { fill: '#ffb98a' }); P.curve([[0.35, 2.36], [0.85, 2.3], [1.38, 2.68]], { w: 0.045, c: '#fff1d6' }); for (const x of [-1.2, 0.3, 1.5]) P.oval(x, 0.2, 0.24, 0.07, { fill: '#aba3c4', w: 0.02 }); },
  rooftop(P, sky, lit) { tower(P, -1.9, 0.7, 1.5, '#b9c3dc', lit); tower(P, -0.9, 0.9, 1.05, '#d9c6c0', lit); tower(P, 0.4, 0.6, 1.6, '#c1d3ca', lit); tower(P, 1.2, 0.75, 1.15, '#cfc8de', lit); P.rect(-2.1, 0.25, 4.2, 0.38, '#dadde6'); },
  cave(P) { P.rect(-2.1, 0.2, 4.2, 5, '#b7acbd', { w: 0 }); for (const [x, l] of [[-1.6, 0.9], [-0.9, 0.55], [-0.2, 0.75], [0.6, 0.5], [1.3, 0.95]]) P.line([[x - 0.18, 3.5], [x, 3.5 - l], [x + 0.18, 3.5]], { close: true, fill: '#8f8397' }); for (const [x, c] of [[-1.1, '#8fe0e6'], [1, '#d6a5f0']]) P.line([[x - 0.14, 0.3], [x - 0.04, 0.95], [x + 0.06, 1], [x + 0.16, 0.3]], { close: true, fill: c }); },
  bedroom(P, sky) { windowPane(P, 0.3, 1.55, 0.7, 0.7, sky); P.rect(-1.45, 0.25, 1.3, 0.45, '#9fb8f0'); P.rect(-1.5, 0.25, 0.1, 0.95, '#b98556'); P.oval(-1.18, 0.78, 0.2, 0.11, { fill: '#fff' }); P.rect(-0.75, 1.75, 0.45, 0.55, '#ffd9e4'); P.text('★', -0.52, 2.02, 0.28, { fill: '#ff9f43' }); },
  living_room(P, sky) { windowPane(P, -0.95, 1.6, 0.75, 0.65, sky); P.rect(0.15, 0.3, 1.35, 0.42, '#ff9f88'); P.rect(0.15, 0.7, 1.35, 0.4, '#ffb29f'); P.rect(0.35, 1.7, 0.6, 0.45, '#fff'); P.curve([[0.38, 1.78], [0.55, 1.98], [0.68, 1.85], [0.8, 2], [0.93, 1.78]], { w: 0.02 }); P.rect(-1.35, 0.25, 0.3, 0.3, '#d9865a'); for (const a of [-0.2, 0, 0.2]) P.curve([[-1.2, 0.55], [-1.2 + a, 0.85], [-1.2 + a * 1.9, 1.05]], { c: '#4fa35a', w: 0.06 }); },
  hallway(P) { for (const x of [-1.5, -0.35, 0.8]) { P.rect(x, 0.25, 0.72, 1.6, '#d9a877'); P.oval(x + 0.6, 1, 0.04, 0.04, { fill: '#ffd84d', w: 0.015 }); } },
  kitchen(P, sky) { windowPane(P, -0.5, 1.7, 0.8, 0.6, sky); P.rect(-1.5, 0.25, 0.75, 1.75, '#f5fbff'); P.line([[-1.5, 1.25], [-0.75, 1.25]], { w: 0.02 }); P.rect(-0.65, 0.25, 2.1, 0.72, '#ffd9a0'); P.rect(-0.7, 0.95, 2.2, 0.08, '#f7f4ee'); P.rect(0.6, 1.75, 0.8, 0.5, '#ffe9c8'); },
  filipino_kitchen(P, sky) { windowPane(P, -1.25, 1.6, 0.75, 0.7, sky); P.rect(-1.6, 0.25, 3.2, 0.68, '#e7a873'); P.rect(-1.65, 0.9, 3.3, 0.08, '#9fd9c0'); P.oval(0.35, 2.3, 0.14, 0.2, { fill: '#c98a55' }); P.line([[0.35, 2.1], [0.35, 1.5]], { w: 0.06, c: '#c98a55' }); for (const q of [-0.1, 0, 0.1]) P.line([[0.85 + q, 2.48], [0.85 + q, 2.15]], { w: 0.045, c: '#c98a55' }); P.line([[0.85, 2.15], [0.85, 1.5]], { w: 0.06, c: '#c98a55' }); P.oval(-0.25, 1.14, 0.2, 0.16, { fill: '#c7cdd6' }); P.oval(1.15, 1.08, 0.09, 0.1, { fill: '#ffd34f' }); },
  classroom(P) { P.rect(-1.05, 1.5, 2.1, 0.95, '#4f8a6a'); P.text('A B C', -0.45, 2.1, 0.26, { fill: '#fff' }); P.text('1 + 1 = 2', 0.3, 1.75, 0.2, { fill: '#fff' }); for (const x of [-1.6, 0.95]) { P.rect(x, 0.72, 0.75, 0.08, '#d9a066'); P.line([[x + 0.08, 0.72], [x + 0.08, 0.25]], {}); P.line([[x + 0.67, 0.72], [x + 0.67, 0.25]], {}); } },
  office(P, sky) { windowPane(P, -1.1, 1.5, 1, 0.8, sky); P.rect(-0.1, 0.78, 1.6, 0.08, '#c98d5a'); P.line([[0, 0.78], [0, 0.25]], {}); P.line([[1.4, 0.78], [1.4, 0.25]], {}); P.rect(0.45, 1, 0.62, 0.42, '#3d4660'); P.line([[0.76, 1], [0.76, 0.86]], { w: 0.05 }); P.oval(0.75, 2.15, 0.2, 0.2, { fill: '#fff' }); P.line([[0.75, 2.27], [0.75, 2.15], [0.85, 2.12]], { w: 0.022 }); },
  laboratory(P) { P.rect(-1.6, 0.25, 3.2, 0.65, '#f4f9fb'); for (const [x, c] of [[-1.1, '#8be38a'], [-0.5, '#ffb35c'], [0.9, '#9aa8ff']]) { P.line([[x - 0.06, 1.4], [x - 0.06, 1.2], [x - 0.2, 0.92], [x + 0.2, 0.92], [x + 0.06, 1.2], [x + 0.06, 1.4]], { close: true, fill: c }); } P.rect(-0.4, 1.7, 1, 0.6, '#27445a'); P.curve([[-0.3, 2], [-0.1, 2.15], [0.1, 1.85], [0.3, 2.15], [0.5, 1.95]], { c: '#7cf0d0', w: 0.03 }); },
  cafe(P) { P.rect(-1.2, 1.5, 0.95, 0.85, '#4a4038'); P.text('KAPE', -0.72, 2.12, 0.22, { fill: '#fff' }); P.text('P90', -0.72, 1.8, 0.2, { fill: '#ffe08a' }); for (const x of [0.3, 1]) { P.line([[x, 3.4], [x, 2.35]], { w: 0.018 }); P.line([[x - 0.18, 2.2], [x, 2.4], [x + 0.18, 2.2]], { close: true, fill: '#ffd34f' }); } P.rect(0.1, 0.25, 1.5, 0.72, '#c58a5e'); P.oval(0.6, 1.08, 0.1, 0.1, { fill: '#fff' }); },
  shop(P) { for (const y of [0.55, 1.15, 1.75]) { const r = rng(`sh${y}`); P.line([[-1.7, y], [1.7, y]], { w: 0.045 }); for (let x = -1.6; x < 1.5; x += 0.3) P.rect(x, y + 0.03, 0.2, 0.22 + r() * 0.16, ['#ff9f88', '#8fd3ea', '#ffd84d', '#a7dd8c', '#d6a5f0'][Math.floor(r() * 5)], { w: 0.018 }); } },
  bathroom(P) { for (let x = -2; x < 2; x += 0.4) P.line([[x, 0.25], [x, 1]], { w: 0.01, c: '#9fc3cc' }); P.line([[-2, 1], [2, 1]], { w: 0.018, c: '#7fa9b4' }); },
  stage(P) { const r = rng('dots'); for (let i = 0; i < 16; i++) P.oval(-1.9 + r() * 3.8, 0.7 + r() * 2.8, 0.03 + r() * 0.03, undefined, { fill: ['#ffcf6e', '#ffb3a0', '#a8dcf0'][i % 3], w: 0 }); },
};
TILE.neighborhood = TILE.barangay_street = TILE.street; TILE.barangay_house = (P, sky, lit) => { house(P, -0.95, 1.9, 1.55, '#ffe0ae', '#e8705c'); palm(P, -1.55, 0.25, 1.15); tree(P, 1.5, 0.25, 0.9); flags(P, -2, 2, 2.95); };
const SIGN = new Set(['sari_sari_store', 'story_sign']);
function board(g, job, P, t) { // the wooden sign; words appear as they are read
  const store = job.scene.set === 'sari_sari_store', y0 = 1.98, h = 1.32, w = 2; if (store) { P.rect(-1.05, 0.25, 2.1, 1.75, '#bfe3d0'); P.rect(0.02, 0.85, 0.94, 0.85, '#fff4cf'); for (let i = 0; i < 4; i++) P.rect(0.08 + i * 0.22, 1.3, 0.15, 0.24, ['#ff9f88', '#8fd3ea', '#ffd84d', '#a7dd8c'][i], { w: 0.016 }); for (let i = 1; i < 6; i++) P.line([[0.02 + i * 0.157, 0.85], [0.02 + i * 0.157, 1.7]], { w: 0.012 }); P.rect(-0.02, 0.76, 1.02, 0.1, '#c98d5a'); awning(P, -1.12, 1.74, 2.24, '#ff8f7a'); } else for (const x of [-0.7, 0.7]) P.rect(x - 0.06, 0.25, 0.12, 1.8, '#b98556');
  P.rect(-w / 2, y0, w, h, '#e0a566', { w: 0.045 }); for (const q of [0.33, 0.66]) P.line([[-w / 2, y0 + h * q], [w / 2, y0 + h * q]], { w: 0.012, c: '#a8703e' }); const text = job.scene.on_screen_text; if (!text) return;
  let fs = 0.36, L; for (; fs > 0.08; fs *= 0.95) { g.font = fontOf(100, 'Lilita'); L = wrap(g, text, (w - 0.22) * 100 / fs); if (L.length * fs * 1.08 < h - 0.14 && L.every((l) => g.measureText(l).width * fs / 100 <= w - 0.2)) break; }
  const total = text.split(/\s+/).length, show = (t / (job.style.max_shot_seconds ? 0.6 : Math.max(0.5, job.duration * 0.45))) * total; let n = 0; L.forEach((l, i) => { g.font = fontOf(100, 'Lilita'); const k = fs / 100; let x = -g.measureText(l).width * k / 2; for (const word of l.split(' ')) { const ww = g.measureText(word).width * k, q = clamp((show - n) * 1.6 + 0.6); if (q > 0) P.text(word, x + ww / 2, y0 + h / 2 + ((L.length - 1) / 2 - i) * fs * 1.08, fs * (0.7 + 0.3 * easeOut(q)), { fill: '#fffdf0', edge: '#5a3418', ew: 20 }); g.font = fontOf(100, 'Lilita'); x += ww + g.measureText(' ').width * k; n++; } });
}
function place(g, job, t, view) {
  const { set, lighting } = job.scene, [sky, tint] = LIGHTS[lighting], lit = DARK.has(lighting), inside = INDOOR[set], P = pen(g, set, 0.01), { l, r, b, top } = view, span = r - l, full = (c, y0, y1) => { g.fillStyle = c; g.fillRect(l - 1, -y1, span + 2, y1 - y0); };
  full(inside ? inside[0] : set === 'space' ? '#2c2850' : sky, b - 1, top + 1);
  if (!inside && !['space', 'cave'].includes(set)) { const S = pen(g, 'sky', 0.012), low = Math.min(top - 0.5, 3.55); if (lit) { S.oval(0.72, low, 0.22, 0.22, { fill: '#fff3c4' }); const q = rng('stars'); for (let i = 0; i < 14; i++) S.text('✦', -2 + q() * 4, 2.7 + q() * 2, 0.08, { fill: '#fff' }); } else if (lighting !== 'storm') { S.oval(0.75, low, 0.2, 0.2, { fill: '#ffd84d' }); for (let i = 0; i < 9; i++) { const a = (i / 9) * 2 * PI + t * 0.25; S.line([[0.75 + Math.cos(a) * 0.27, low + Math.sin(a) * 0.27], [0.75 + Math.cos(a) * 0.36, low + Math.sin(a) * 0.36]], { c: '#f2a72e', w: 0.03 }); } }
    for (let i = -2; i < 3; i++) { const x = i * 1.9 - 0.7 + t * 0.03, y = 3.3 + (i % 2) * 0.35; S.curve([[x - 0.3, y], [x - 0.24, y + 0.17], [x - 0.02, y + 0.25], [x + 0.2, y + 0.17], [x + 0.32, y], [x, y - 0.05]], { close: true, fill: lighting === 'storm' ? '#9aa5b8' : '#ffffff', w: 0.022 }); } }
  full(inside ? inside[1] : GROUND[set] ?? '#d8d2c4', b - 1, 0.25); P.line([[Math.floor(l) - 1, 0.25], [Math.ceil(r) + 1, 0.25]], { w: 0.03 });
  if (SIGN.has(set)) board(g, job, P, t); else for (let k = Math.floor((l + 2) / 4); k <= Math.floor((r + 2) / 4); k++) { g.save(); g.translate(k * 4, 0); TILE[set]?.(pen(g, `${set}${k}`, 0.01), sky, lit); g.restore(); }
  if (tint) { g.save(); g.globalCompositeOperation = 'multiply'; full(tint, b - 1, top + 1); g.restore(); }
}

// ---------- people ----------
/** Limb angles: 0 hangs straight down, positive goes outwards (or forwards when `side` is set). [upper, bend]. */
function pose(action, t, T, dur, at, f) {
  const p = { L: [0.3, 0.12], R: [0.3, 0.12], l: [0.16, -0.04], r: [0.16, -0.04], side: 0, rot: 0, dy: Math.sin(T * 2.4) * 0.008, head: wob(T * 0.6, 2) * 0.05, over: false }, sw = Math.sin(t * 9), stride = (speed, amp, dir) => { const q = t * speed; Object.assign(p, { side: dir, l: [Math.sin(q) * amp, -Math.max(0, Math.cos(q)) * amp * 1.5], r: [-Math.sin(q) * amp, -Math.max(0, -Math.cos(q)) * amp * 1.5], L: [-Math.sin(q) * amp, amp * 1.3], R: [Math.sin(q) * amp, amp * 1.3], dy: Math.abs(Math.sin(q)) * amp * 0.09 }); };
  const both = (a) => { p.L = [...a]; p.R = [...a]; }, up = (k) => lerp(0.3, k, easeOut(t / 0.35)), m = /(hide_)?(run|sprint)_(left|right)$/.exec(action);
  if (m || action === 'run') { const d = m ? (m[3] === 'left' ? -1 : 1) : f || 1; stride(m?.[2] === 'sprint' ? 19 : 14, 1, d); p.rot = d * 0.14; if (m?.[1]) { both([2.1, 1.71]); p.long = 1.35; p.both = true; p.over = true; } return p; }
  switch (action) {
    case 'walk_in_left': case 'walk_in_right': if (t < 1.1) stride(10, 0.5, action.endsWith('left') ? 1 : -1); break;
    case 'walk_away': case 'walk_forward': case 'creep': stride(action === 'creep' ? 5 : 8, 0.34, f || 1); break;
    case 'show_off': if (t < at - 0.6 || t > at + 1.4) stride(t < at ? 9 : 17, t < at ? 0.5 : 1, 1); else if (t > at) { both([2.1, 1.71]); p.long = 1.35; p.both = true; p.over = true; } break;
    case 'wave': case 'wave_then_shy': if (action === 'wave' || t < at + 0.1) p.R = [up(1.7), 0.85 + sw * 0.35]; else { p.L = [0.5, -1]; p.head = -0.14; } break;
    case 'point': case 'hug_then_point': case 'reach': case 'offer': p.R = [up(action === 'point' ? 1.9 : 1.35), 0.1 + Math.sin(t * 6) * 0.04]; break;
    case 'point_at_viewer': p.R = [up(0.95), 1.25]; p.viewer = easeOut((t - 0.2) / 0.3) * (1 + Math.max(0, Math.sin(t * 7)) * 0.08); p.over = true; break;
    case 'hold_up': p.R = [up(0.95), 1.75 + Math.sin(t * 3) * 0.04]; break;
    case 'think': p.R = [0.9, 2.91]; p.long = 1.2; p.over = true; p.head = 0.1; break;
    case 'nod': p.dyHead = -Math.abs(Math.sin(t * 6)) * 0.05; break;
    case 'shake_head': p.head = Math.sin(t * 9) * 0.16; break;
    case 'jump': case 'celebrate': case 'laugh': { const q = Math.abs(Math.sin(t * (action === 'laugh' ? 11 : 6))); p.dy = q * { jump: 0.35, celebrate: 0.16, laugh: 0.03 }[action]; if (action === 'laugh') { both([0.55, -1.5]); p.head = 0.1 + sw * 0.03; } else both([1.75 + sw * 0.12, 0.8]); break; }
    case 'dance': { const q = Math.sin(t * 7); p.rot = q * 0.12; p.L = [1.3 + q, 0.9]; p.R = [1.3 - q, 0.9]; p.l = [0.3 + q * 0.15, -0.4]; p.r = [0.3 - q * 0.15, -0.4]; p.dy = Math.abs(q) * 0.05; break; }
    case 'cower': both([0.9, 2.91]); p.long = 1.2; p.over = true; p.dy = -0.06; p.dx = Math.sin(t * 46) * 0.008; break;
    case 'sit': p.l = [1.25, -1.2]; p.r = [1.25, -1.2]; p.dy = -0.3; break;
    case 'shrug': both([0.75 + easeOut(t / 0.3) * 0.25, 1.25]); p.head = Math.sin(t * 3) * 0.1; break;
    case 'faint': p.rot = -1.45 * easeOut((t - 0.4) / 0.6); p.dx = 0.95 * easeOut((t - 0.4) / 0.6); both([0.9, 0.2]); break;
    case 'hug': case 'hug_pat': case 'tearful_hug': p.hug = true; break;
    case 'cook': p.R = [0.95 + Math.sin(t * 5) * 0.12, -0.35 + Math.cos(t * 5) * 0.14]; p.L = [0.75, -0.5]; break;
    case 'hide_forehead': both([2.1, 1.71]); p.long = 1.35; p.over = true; break;
    case 'yawn_shock': if (t < at - 0.38) { p.R = [0.9, 2.91]; p.long = 1.2; } else if (t > at) both([1.3, 1.5]); p.over = true; break;
    case 'look_up': p.head = -0.16; break; case 'look_down': p.head = 0.18; break; case 'look_around': p.turn = Math.sin(t * 2.4); break;
    case 'talk': p.R = [0.75 + Math.sin(t * 4) * 0.2, 0.9 + Math.sin(t * 5.3) * 0.25]; break;
  }
  return p;
}
const hairline = (r, low = 0.42, k = 1.08) => { const a0 = Math.asin(low / k), out = []; for (let i = 0; i <= 10; i++) { const a = lerp(a0, PI - a0, i / 10); out.push([Math.cos(a) * r * k, Math.sin(a) * r * k]); } return out; };
function hair(P, s, r, tall, back) { // tall: a high hairline leaves room for words
  const c = s.hair_color, a = s.accent_color, low = back ? -0.2 : tall ? 0.72 : 0.46, edge = hairline(r, low), dip = [[-r * 0.45, r * (low + 0.06)], [r * 0.1, r * (low - 0.02)], [r * 0.5, r * (low + 0.08)]], o = { close: true, fill: c, w: 0.026 }, cap = (fill = c) => P.line([...edge, ...dip], { ...o, fill });
  const spikes = (n, h) => { const top = []; const a0 = Math.asin(low / 1.05); for (let i = 0; i <= n * 2; i++) { const q = lerp(a0, PI - a0, i / (n * 2)), k = i % 2 ? 1.05 + h : 1.03; top.push([Math.cos(q) * r * k, Math.sin(q) * r * k]); } P.line([...top, ...dip], o); };
  switch (s.hair) {
    case 'none': break; case 'spiky': spikes(7, 0.42); break; case 'flame': case 'shaggy': spikes(6, 0.24); break;
    case 'bun': P.oval(0, r * 1.3, r * 0.36, r * 0.33, { fill: c, w: 0.026 }); cap(); break;
    case 'curly': for (let i = 0; i <= 8; i++) { const q = lerp(0.35, PI - 0.35, i / 8); P.oval(Math.cos(q) * r * 1.02, Math.sin(q) * r * 1.02, r * 0.25, r * 0.25, { fill: c, w: 0.024 }); } break;
    case 'long': case 'bob': for (const k of [-1, 1]) P.curve([[k * r * 0.7, r * 0.75], [k * r * 1.22, r * 0.4], [k * r * 1.2, -r * (s.hair === 'long' ? 1.25 : 0.55)], [k * r * 0.86, -r * (s.hair === 'long' ? 1.25 : 0.6)], [k * r * 0.9, r * 0.1]], o); cap(); break;
    case 'ponytail': P.curve([[r * 0.7, r * 0.8], [r * 1.6, r * 0.7], [r * 1.5, -r * 0.5], [r * 1.15, -r * 0.2], [r * 1.1, r * 0.4]], o); cap(); break;
    case 'bandana': cap(a); for (const x of [-0.5, 0, 0.5]) P.oval(x * r, r * 0.88, r * 0.06, undefined, { fill: '#fff', w: 0 }); P.line([[r * 0.9, r * 0.55], [r * 1.35, r * 0.75], [r * 1.25, r * 0.35]], { ...o, fill: a }); break;
    case 'cap': case 'helmet': case 'beanie': cap(a); if (s.hair === 'cap') P.curve([[-r * 0.2, r * (low + 0.1)], [r * 0.9, r * (low + 0.16)], [r * 1.5, r * (low - 0.02)], [r * 0.6, r * (low - 0.04)]], { ...o, fill: shade(a, -0.15) }); if (s.hair === 'beanie') P.oval(0, r * 1.18, r * 0.16, undefined, { fill: '#fff', w: 0.024 }); break;
    case 'hood': P.oval(0, 0, r * 1.2, r * 1.2, { fill: s.top_color, w: 0.026 }); P.oval(0, -r * 0.05, r * 0.98, r * 0.96, { fill: '#fff', w: 0.022 }); break;
    case 'slick': cap(); P.curve([[-r * 0.5, r * 0.75], [0, r * 0.98], [r * 0.55, r * 0.8]], { c: shade(c, 0.4), w: 0.018 }); break;
    default: cap();
  }
}
function face(P, s, r, e, o) { // o: mouth, t, turn, tall
  const [lift, tilt, open0, pup, curve, gape] = FACES[e], A = new Set(s.accessories), q = (o.t + s.id.length * 0.7) % 3.4, blink = q < 0.14 && open0 > 0.4 ? 0.1 : 1, open = open0 * blink, m = clamp(Math.max(gape, o.mouth)), x0 = o.turn * r * 0.3, ey = o.tall ? -r * 0.06 : r * 0.08, gap = r * 0.36, big = open0 > 1.1 || e === 'trembling';
  if (A.has('beard')) P.curve([[-r * 0.92, -r * 0.2], [-r * 0.6, -r * 0.95], [0, -r * 1.25], [r * 0.6, -r * 0.95], [r * 0.92, -r * 0.2], [0, -r * 0.32]], { close: true, fill: s.hair_color, w: 0.024 });
  if (!A.has('sunglasses')) for (const k of [-1, 1]) { const x = x0 + k * gap;
    if (open < 0.4) P.curve([[x - r * 0.15, ey], [x, ey + (curve > 0.5 ? r * 0.13 : -r * 0.08)], [x + r * 0.15, ey]], { w: 0.03 });
    else if (big) { P.oval(x, ey, r * 0.235, r * 0.27 * Math.min(open, 1.25) * (blink < 1 ? 0.2 : 1), { fill: '#fff', w: 0.022 }); if (blink === 1) P.oval(x + o.turn * r * 0.08, ey, r * 0.085 * pup, undefined, { fill: INK, w: 0 }); }
    else P.oval(x, ey, r * 0.1, r * 0.155 * clamp(open, 0.5, 1.1), { fill: INK, w: 0 }); }
  if (!(A.has('sunglasses') && (o.tall || lift <= 0.6))) for (const k of [-1, 1]) { const x = x0 + k * gap, y = ey + r * (A.has('sunglasses') ? 0.34 : big ? 0.4 : 0.33) + lift * r * 0.07, d = k * tilt * r * 0.16; P.line([[x - r * 0.17, y + d * (k > 0 ? 1 : 1)], [x + r * 0.17, y - d]], { w: 0.03 }); }
  if (A.has('round_glasses') || A.has('glasses')) { for (const k of [-1, 1]) (A.has('glasses') ? P.rect(x0 + k * gap - r * 0.28, ey - r * 0.24, r * 0.56, r * 0.48, null, { w: 0.024 }) : P.oval(x0 + k * gap, ey, r * 0.31, undefined, { w: 0.026, c: '#8a5a34' })); P.line([[x0 - r * 0.07, ey], [x0 + r * 0.07, ey]], { w: 0.022 }); }
  if (A.has('sunglasses')) { for (const k of [-1, 1]) { P.curve([[x0 + k * gap - r * 0.32, ey + r * 0.16], [x0 + k * gap + r * 0.32, ey + r * 0.16], [x0 + k * gap + r * 0.27, ey - r * 0.24], [x0 + k * gap - r * 0.27, ey - r * 0.24]], { close: true, fill: INK, w: 0.04 }); P.line([[x0 + k * gap - r * 0.12, ey + r * 0.02], [x0 + k * gap, ey + r * 0.12]], { c: '#dfe8ff', w: 0.022 }); } P.line([[x0 - r * 0.95 - o.turn * r * 0.3, ey + r * 0.12], [x0 + r * 0.95 - o.turn * r * 0.3, ey + r * 0.12]], { w: 0.03 }); }
  const my = -r * 0.5, w = r * (e === 'whistle' ? 0.09 : 0.3);
  if (m < 0.08 && e !== 'whistle') P.curve([[x0 - w, my + curve * r * 0.06], [x0, my - curve * r * 0.26], [x0 + w, my + curve * r * 0.06]], { w: 0.032 });
  else { const h = r * (0.1 + m * 0.3), c = Math.max(0, curve); P.curve([[x0 - w * 0.95, my + h * 0.35], [x0 - w * 0.5, my + h * (0.75 - c * 0.5)], [x0 + w * 0.5, my + h * (0.75 - c * 0.5)], [x0 + w * 0.95, my + h * 0.35], [x0 + w * 0.5, my - h * 0.85], [x0 - w * 0.5, my - h * 0.85]], { close: true, fill: '#7c2230', w: 0.028 }); if (h > r * 0.2) P.oval(x0, my - h * 0.42, w * 0.4, h * 0.22, { fill: '#ff8a8f', w: 0 }); }
  if (A.has('moustache')) for (const k of [-1, 1]) P.curve([[x0, -r * 0.3], [x0 + k * r * 0.2, -r * 0.24], [x0 + k * r * 0.4, -r * 0.38], [x0 + k * r * 0.15, -r * 0.4]], { close: true, fill: s.hair_color, w: 0.02 });
  if (['happy', 'excited', 'embarrassed', 'touched', 'playful', 'content'].includes(e)) for (const k of [-1, 1]) P.oval(x0 + k * r * 0.62, -r * 0.26, r * 0.13, r * 0.08, { fill: 'rgba(255,120,120,.45)', w: 0 });
  if (['sad', 'touched', 'trembling'].includes(e)) { const d = (o.t * 0.8) % 1; P.oval(x0 + gap * 1.15, ey - r * (0.25 + d * 0.6), r * 0.07, r * 0.11, { fill: '#8fd0ff', w: 0.014 }); }
  if (A.has('headphones')) { P.curve([[-r * 1.05, 0], [-r * 0.95, r * 0.9], [0, r * 1.3], [r * 0.95, r * 0.9], [r * 1.05, 0]], { w: 0.05 }); for (const k of [-1, 1]) P.oval(k * r * 1.06, -r * 0.05, r * 0.16, r * 0.27, { fill: s.accent_color }); }
  if (A.has('crown')) P.line([[-r * 0.5, r], [-r * 0.58, r * 1.5], [-r * 0.24, r * 1.25], [0, r * 1.6], [r * 0.24, r * 1.25], [r * 0.58, r * 1.5], [r * 0.5, r]], { close: true, fill: '#ffd34f' });
  if (A.has('bow')) for (const k of [-1, 1]) P.line([[r * 0.5, r * 0.95], [r * (0.5 + k * 0.32), r * 1.16], [r * (0.5 + k * 0.32), r * 0.74]], { close: true, fill: s.accent_color, w: 0.022 });
  if (A.has('antenna')) { P.line([[0, r], [0, r * 1.4]], {}); P.oval(0, r * 1.48, r * 0.1, undefined, { fill: s.accent_color }); }
}
const EMOJI = { cupcake: '🧁', cupcakes: '🧁', envelope: '✉️', photo: '🖼️', coffee: '☕', flowers: '💐', gift: '🎁', book: '📕', parcel: '📦', bag: '👜', pan: '🍳', ladle: '🥄', lantern: '🏮', chest: '🧰', chair: '🪑', tree: '🌳', car: '🚗', tv: '📺', bed: '🛏️', cake: '🎂', clock: '🕰️', mirror: '🪞', telescope: '🔭', robot_toy: '🤖', campfire: '🔥', globe: '🌍', plant: '🪴', box: '📦', laptop: '💻', shopping_bag: '🛍️', phone: '📱', door: '🚪', rolling_fruit: '🍊' };
function carried(P, name, x, y, t) {
  if (name === 'phone') { P.rect(x - 0.09, y - 0.02, 0.18, 0.32, '#2b3040'); P.rect(x - 0.068, y + 0.02, 0.136, 0.24, '#a9e0ff', { w: 0.01 }); return; }
  if (/list|letter/.test(name)) { const h = name === 'long_list' ? 0.75 : 0.32; P.rect(x - 0.13, y + 0.26 - h, 0.26, h, '#fffdf2'); for (let q = y + 0.18; q > y + 0.3 - h; q -= 0.075) P.line([[x - 0.08, q], [x + 0.08, q]], { w: 0.012 }); return; }
  P.text(EMOJI[name] ?? '⭐', x, y + 0.1, 0.32, { rot: Math.sin(t * 3) * 0.06 });
}
function person(g, job, p, t, e, talk) {
  const s = p.spec, T = t + p.phase, at = p.forehead?.at ?? 0, k = BUILD[s.build], f = { left: -1, right: 1 }[p.facing] ?? 0, P = pen(g, `${s.id}${Math.floor(T * 7) % 5}`, 0.0065), away = p.facing === 'away' && !p.mirror, q = pose(p.action, t, T, job.duration, at, f), r = HEAD, w = s.build === 'broad' ? 1.35 : 1;
  const enter = p.action === 'walk_in_left' ? -1.6 * (1 - ease(t / 1.1)) : p.action === 'walk_in_right' ? 1.6 * (1 - ease(t / 1.1)) : 0, turn = clamp(q.side || (q.turn ?? (q.hug ? f : f * 0.85)), -1, 1);
  g.save(); g.translate(p.x + enter + (q.dx ?? 0), -p.y); g.fillStyle = 'rgba(29,26,36,.16)'; g.beginPath(); g.ellipse(0, 0, 0.34 * k, 0.05, 0, 0, 7); g.fill(); g.scale(k * p.k, k * p.k); g.translate(0, -q.dy); g.rotate(q.rot);
  if (SIGN.has(job.scene.set) && p.action === 'point') q.R = [lerp(0.3, 2.45, easeOut(t / 0.35)), 0.1 + Math.sin(t * 6) * 0.05];
  const limb = (x, y, [a, b], dir, n1, n2) => { const x1 = x + Math.sin(a) * n1 * dir, y1 = y - Math.cos(a) * n1, c = a + b; return [[x, y], [x1, y1], [x1 + Math.sin(c) * n2 * dir, y1 - Math.cos(c) * n2]]; }, stroke = (pts, o) => P.curve([pts[0], [lerp(pts[0][0], pts[1][0], 0.85), lerp(pts[0][1], pts[1][1], 0.85)], [lerp(pts[1][0], pts[2][0], 0.15), lerp(pts[1][1], pts[2][1], 0.15)], pts[2]], o);
  const A = new Set(s.accessories), dress = ['dress', 'coat'].includes(s.outfit);
  if (A.has('backpack')) P.rect(-0.25, 0.68, 0.5, 0.42, s.accent_color);
  for (const [i, leg] of [q.l, q.r].entries()) { const d = i ? 1 : -1, pts = limb(d * 0.07 * w, HIP, leg, q.side || d, 0.31, 0.31), foot = pts[2], toe = q.side || d * 0.6; stroke(pts, { w: 0.062 }); P.oval(foot[0] + toe * 0.055, foot[1] + 0.035, 0.1, 0.05, { fill: shade(s.accent_color, -0.25), w: 0.022 }); }
  // shirt: the splash of colour that tells people apart
  const sh = 0.15 * w, hp = dress ? 0.3 * w : 0.17 * w, hem = dress ? HIP - 0.16 : HIP - 0.03, body = [[-sh, NECK - 0.03], [sh, NECK - 0.03], [hp, hem], [-hp, hem]]; P.line(body, { close: true, fill: s.top_color, w: 0.032 });
  if (s.outfit === 'dress') P.line([[-sh - (hp - sh) * 0.55, 0.78], [sh + (hp - sh) * 0.55, 0.78], [hp, hem], [-hp, hem]], { close: true, fill: s.bottom_color, w: 0.022 });
  if (s.outfit === 'apron') P.line([[-sh * 0.75, NECK - 0.14], [sh * 0.75, NECK - 0.14], [hp * 0.85, hem - 0.05], [-hp * 0.85, hem - 0.05]], { close: true, fill: s.bottom_color, w: 0.022 });
  if (s.outfit === 'suit') { P.line([[-0.05, NECK - 0.03], [0, NECK - 0.3], [0.05, NECK - 0.03]], { close: true, fill: '#fff', w: 0.018 }); P.line([[0, NECK - 0.07], [0, NECK - 0.26]], { c: s.accent_color, w: 0.04 }); }
  if (s.outfit === 'overalls') P.line([[-hp, 0.84], [hp, 0.84], [hp, hem], [-hp, hem]], { close: true, fill: s.bottom_color, w: 0.022 });
  if (/stripes|checks/.test(s.pattern)) for (const y of [0.72, 0.83, 0.94]) P.line([[-hp * 0.85, y], [hp * 0.85, y]], { c: s.accent_color, w: 0.032 });
  if (s.pattern === 'dots') for (const [x, y] of [[-0.07, 0.98], [0.07, 0.9], [-0.06, 0.82]]) P.oval(x, y, 0.016, undefined, { fill: s.accent_color, w: 0 });
  if (s.pattern === 'trim') P.line([[-hp * 0.93, hem + 0.045], [hp * 0.93, hem + 0.045]], { c: s.accent_color, w: 0.045 });
  const sign = { star: '★', heart: '♥', bolt: '⚡', moon: '☾', sun: '☀', question: '?', number: '7', leaf: '♣', paw: '●', skull: '☠' }[s.emblem]; if (sign && !away) P.text(sign, turn * 0.03, 0.87, 0.2, { fill: s.accent_color });
  if (A.has('scarf')) P.rect(-0.16, NECK - 0.08, 0.32, 0.1, s.accent_color); if (A.has('badge')) P.oval(-0.08, 0.98, 0.03, undefined, { fill: '#ffd34f', w: 0.014 });
  const arms = () => { const hands = []; for (const [i, arm] of [q.L, q.R].entries()) { const d = i ? 1 : -1; let pts = limb(d * sh * 0.85, NECK - 0.08, arm, (!q.both && q.side) || d, 0.27 * (q.long ?? 1), 0.27 * (q.long ?? 1)); if (q.hug) { const s1 = f || 1; pts = [[s1 * sh * 0.5, NECK - 0.1], [s1 * 0.25, NECK - 0.16 - i * 0.12], [s1 * 0.5, NECK - 0.06 - i * 0.16]]; }
      stroke(pts, { w: 0.058 }); const h = pts[2]; if (i && q.viewer) { const z = q.viewer; P.oval(h[0], h[1], 0.115 * z, undefined, { fill: '#fff', w: 0.03 }); P.oval(h[0] - 0.015, h[1] + 0.035, 0.062 * z, 0.068 * z, { fill: '#fff', w: 0.028 }); } else P.oval(h[0], h[1], 0.045, undefined, { fill: '#fff', w: 0.026 }); if (!i && A.has('watch')) P.line([[lerp(pts[1][0], h[0], 0.68) - 0.035, lerp(pts[1][1], h[1], 0.68)], [lerp(pts[1][0], h[0], 0.68) + 0.035, lerp(pts[1][1], h[1], 0.68)]], { c: '#f2b52e', w: 0.05 }); hands.push(h); } return hands; };
  let hands; if (!q.over) hands = arms();
  g.save(); g.translate(0, -(NECK + r * 0.92 + (q.dyHead ?? 0))); g.rotate(q.head + turn * 0.03); const tall = !!p.forehead;
  P.oval(0, 0, r, r * 0.97, { fill: '#ffffff', w: 0.042 });
  if (away) hair(P, s, r, false, true); else { face(P, s, r, e, { mouth: talk, t: T, turn, tall }); hair(P, s, r, tall); }
  if (p.forehead && t >= at && !away) { const z = t - at, pop = p.forehead.style === 'fade' ? 1 : 1 + Math.exp(-z * 7) * Math.sin(z * 20) * 0.5 - Math.exp(-z * 14), text = p.forehead.text; let fs = r * 0.62, L; for (; fs > 0.04; fs *= 0.94) { g.font = fontOf(100, 'Lilita'); L = wrap(g, text, r * 1.62 * 100 / fs); if (L.length * fs <= r * 0.66 && L.every((l) => g.measureText(l).width * fs / 100 <= r * 1.64)) break; } if (p.forehead.style === 'fade') g.globalAlpha = clamp(z / 0.6); if (p.forehead.style === 'blink' && z < 0.5 && Math.floor(z * 12) % 2) g.globalAlpha = 0.15; g.save(); g.translate(0, -r * 0.5); g.scale(Math.max(0.01, pop), Math.max(0.01, pop)); L.forEach((l, i) => P.text(l, 0, ((L.length - 1) / 2 - i) * fs * 0.98, fs, { fill: '#ffe23d', edge: '#d8262b', ew: 24 })); g.restore(); g.globalAlpha = 1; }
  if (['surprised', 'scared'].includes(e) && !away) { const z = 0.5 + 0.5 * Math.sin(T * 14); for (const a of e === 'surprised' ? [2.55, 2.25, 0.6, 0.9] : [2.5, 0.64]) { const a1 = r * (1.5 + z * 0.06), b1 = r * (1.78 + z * 0.1); P.line([[Math.cos(a) * a1, Math.sin(a) * a1], [Math.cos(a) * b1, Math.sin(a) * b1]], { c: e === 'scared' ? '#5db4ef' : '#f2584a', w: 0.045 }); } }
  g.restore(); if (q.over) hands = arms();
  if (p.holding) carried(P, p.holding, hands[1][0], hands[1][1], T);
  g.restore();
}
function thing(g, p, t) { // loose props and the stove
  const P = pen(g, p.name + p.position, 0.008); g.save(); g.translate(p.x, -p.y);
  if (p.name === 'stove') { P.rect(-0.46, 0, 0.92, 0.72, '#e7a873'); P.rect(-0.5, 0.7, 1, 0.08, '#9fd9c0'); P.rect(-0.3, 0.78, 0.6, 0.09, '#5a6070'); for (const x of [-0.16, 0, 0.16]) P.curve([[x - 0.04, 0.87], [x, 0.95 + Math.sin(t * 13 + x * 20) * 0.02], [x + 0.04, 0.87]], { c: '#3f9bf0', w: 0.022 }); P.curve([[-0.26, 1.16], [-0.24, 0.94], [0, 0.9], [0.24, 0.94], [0.26, 1.16]], { close: true, fill: '#cfd5de' }); P.line([[-0.28, 1.16], [0.28, 1.16]], { w: 0.04 }); for (const k of [0, 1, 2]) { const q = (t * 0.5 + k / 3) % 1; P.curve([[-0.1 + k * 0.1, 1.24 + q * 0.4], [-0.05 + k * 0.1, 1.32 + q * 0.4], [-0.1 + k * 0.1, 1.4 + q * 0.4]], { c: `rgba(255,255,255,${0.9 * (1 - q)})`, w: 0.035 }); } }
  else if (['sign', 'note'].includes(p.name)) { P.line([[0, 0], [0, 0.6]], { w: 0.05 }); P.rect(-0.38, 0.55, 0.76, 0.42, '#fff4cf'); if (p.text) { g.font = fontOf(100, 'Lilita'); P.text(p.text, 0, 0.76, Math.min(0.2, 66 / g.measureText(p.text).width)); } }
  else if (p.name === 'table') { P.rect(-0.4, 0.5, 0.8, 0.08, '#d9a066'); for (const x of [-0.32, 0.32]) P.line([[x, 0.5], [x, 0]], { w: 0.045 }); }
  else P.text(EMOJI[p.name] ?? '⭐', 0, 0.25, 0.5);
  g.restore();
}
/** Places people side by side with even gaps, because a flat picture has no depth to spread into. */
export function stickPeople(job) {
  const sc = job.scene, order = { far_left: -3, left: -1, hug_left: -1, front_left: -2, center: 0, hug_right: 1, right: 1, front_right: 2, far_right: 3 }, front = sc.characters.filter((c) => !c.position.startsWith('back')).sort((a, b) => order[a.position] - order[b.position]), back = sc.characters.filter((c) => c.position.startsWith('back')), sign = SIGN.has(sc.set), people = [];
  const row = (list, gap, y, k) => list.forEach((c, i) => people.push({ ...c, spec: job.cast.find((q) => q.id === c.id), x: (i - (list.length - 1) / 2) * (list.every((q) => /hug/.test(q.action)) && list.length === 2 ? 0.62 : gap) + (sign && list.length === 1 ? -0.55 : 0), y, k, phase: i * 1.37 + y, mirror: sc.set === 'bathroom' && c.facing === 'away' }));
  row(back, 0.95, 0.34, 0.82); row(front, front.length > 3 ? 0.72 : 0.92, sign ? 0.02 : 0.1, 1); const props = sc.props.map((p) => { const own = people.find((c) => c.position === p.position); return { ...p, x: own ? own.x + (p.name === 'stove' ? 0 : 0.5) : (order[p.position] ?? 0) * 0.45, y: p.name === 'stove' ? -0.2 : 0.02 }; }); return { people, props };
}
function camera(job, shots, t, people, aspect) {
  const sc = job.scene, now = shots.findLast((s) => t >= s.from - 1e-6), { shot, move, focus, intensity: k, dur } = now, u = t - now.from, e = ease(u / dur), group = ['wide', 'full', 'two_shot', 'top_down', 'high_angle'].includes(shot) || focus === 'group', subj = people.find((p) => p.id === focus), set = subj && !group ? [subj] : people;
  const tv = (p) => travel(p.action, t, job.duration, p.forehead?.at ?? 0, true) * 0.6, xs = set.map((p) => p.x + tv(p)), cx = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : 0, top = Math.max(1.2, ...set.map((p) => p.y + (NECK + HEAD * 1.9) * BUILD[p.spec.build] * p.k)), head = top - HEAD * 0.95, span = xs.length ? Math.max(...xs) - Math.min(...xs) : 0;
  let v = { wide: 3.7, full: 2.75, medium: 2.15, close_up: 1.55, extreme_close_up: 1.05, two_shot: 2.5, over_shoulder: 2.1, low_angle: 2.1, high_angle: 2.9, dutch: 2, top_down: 3.4, insert: 1.2, mirror: 1.75 }[shot], cy = { wide: 1.55, full: 1.12, two_shot: head - 0.3, high_angle: 1.05, top_down: 1.2, close_up: head - 0.12, extreme_close_up: head - 0.02, insert: head - 0.35, mirror: head - 0.1 }[shot] ?? head - 0.3;
  if (set.length > 1) v = Math.max(v, (span + 1.02) / aspect); if (aspect < 0.7 && set.length === 1) v = Math.max(v, { full: 2.5, medium: 2.05 }[shot] ?? 0); if (aspect > 1.2) v *= 0.86;
  if (sc.on_screen_text && !SIGN.has(sc.set)) { v *= 1.15; cy += v * 0.07; } if (sc.picture?.layout === 'inset') { v *= 1.3; cy += v * 0.15; }
  if (sc.bubbles?.length) { v = Math.max(2, 1.25 / aspect); cy = head + v * 0.085; } const signShot = SIGN.has(sc.set) && (group || !subj); if (signShot) { v = Math.max(4.05, 2.28 / aspect); cy = 1.72; }
  v *= now.punch ?? 1; const shift = signShot ? -cx : subj?.holding && set.length === 1 ? 0.1 : 0; if (subj?.holding && set.length === 1 && aspect < 0.7) v = Math.max(v, 2);
  let x = cx + shift, y = cy, z = 1, roll = shot === 'dutch' ? 0.12 : shot === 'low_angle' ? -0.03 : 0, hand = 0.006; const kk = Math.min(1.3, k);
  switch (move) {
    case 'push_in': z += 0.2 * k * e; break; case 'creep_in': z += 0.11 * k * (u / dur); break; case 'pull_out': z += 0.22 * k * (1 - e); break; case 'reveal': z = lerp(1.25, 0.72, ease((u / dur - 0.2) / 0.8)); break;
    case 'rush_in': z = lerp(0.72, 1.02, easeOut(u / Math.min(0.6, dur))) + 0.05 * (u / dur); break; case 'snap_zoom': z += 0.4 * kk * easeOut((u - Math.min(dur * 0.4, 1.2)) / 0.16); break; case 'whip_pan': x -= 3.2 * (1 - easeOut(u / 0.3)); break; case 'dolly_to': z = lerp(0.85, 1.25, ease(u / dur)); break;
    case 'pan_left': case 'orbit_right': x += lerp(0.28, -0.28, e) * k; break; case 'pan_right': case 'orbit_left': x += lerp(-0.28, 0.28, e) * k; break; case 'crane_up': y += lerp(-0.25, 0.1, e) * k; break; case 'crane_down': y += lerp(0.35, 0, e) * k; break; case 'handheld': hand = 0.028 * k; break;
  }
  let shake = 0; if (sc.effects.includes('screen_shake')) { const hits = job.sfx.filter((q) => ['impact', 'boom', 'door_slam', 'thunder'].includes(q.name)).map((q) => q.time); for (const h of hits.length ? hits : [0.1]) if (t >= h) shake += Math.exp(-(t - h) * 5) * 0.09; }
  return { x: x + wob(t, 1) * hand + Math.sin(t * 71) * shake, y: y + wob(t, 2) * hand + Math.sin(t * 93) * shake, v: v / z, roll, shot };
}
function sky(g, job, t, W, H) { // weather falls in front, in screen space
  const S = H / 1920, kinds = [job.scene.weather, job.scene.effects.includes('sparkles') ? 'sparkles' : ''], r = rng(job.seed + 'w');
  for (const n of kinds) { const spec = { rain: [90, 1500], snow: [70, 190], dust: [30, -40], embers: [34, -170], fireflies: [22, -25], sparkles: [26, -40] }[n]; if (!spec) { if (n === 'fog') { g.fillStyle = 'rgba(240,244,250,.35)'; g.fillRect(0, 0, W, H); } continue; }
    for (let i = 0; i < spec[0]; i++) { const a = r() * 6.28, q = 0.6 + r() * 0.8, x = r() * W + Math.sin(t + a) * 22 * S, y = ((r() * H + t * spec[1] * S * q) % H + H) % H; if (n === 'rain') { g.strokeStyle = 'rgba(70,120,190,.55)'; g.lineWidth = 5 * S; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 7 * S, y + 52 * S); g.stroke(); } else { g.globalAlpha = n === 'snow' ? 0.95 : 0.4 + 0.5 * Math.abs(Math.sin(t * 3 + a)); g.fillStyle = { snow: '#fff', dust: '#ffeec0', embers: '#ff8a3c', fireflies: '#e6ff7a', sparkles: '#ffe066' }[n]; g.beginPath(); g.arc(x, y, (n === 'snow' ? 11 : 7) * S * q, 0, 7); g.fill(); g.globalAlpha = 1; } } }
}
export function drawStick(g, job, t, shots, feel, flash) {
  const W = job.width, H = job.height, aspect = W / H, { people, props } = (job.stick ??= stickPeople(job)), c = camera(job, shots, t, people, aspect), z = H / c.v, half = (c.v * aspect) / 2 + 0.3, view = { l: c.x - half, r: c.x + half, b: c.y - c.v / 2 - 0.3, top: c.y + c.v / 2 + 0.3 }, now = job.words.find((w) => t >= w.start - 0.05 && t <= w.end + 0.12);
  g.save(); g.translate(W / 2, H / 2); g.rotate(c.roll); g.scale(z, z); g.translate(-c.x, c.y);
  place(g, job, t, view);
  if (['close_up', 'extreme_close_up', 'medium'].includes(c.shot)) { g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(view.l - 1, -view.top - 1, view.r - view.l + 2, view.top - view.b + 2); } // paler behind close shots, so people stand out
  const glass = people.find((p) => p.mirror); if (glass) { const M = pen(g, 'mirror', 0.01), y = glass.y; M.rect(glass.x - 0.62, y + 0.86, 1.24, 1.5, '#b98556', { w: 0.04 }); M.rect(glass.x - 0.54, y + 0.94, 1.08, 1.34, '#eafaff', { w: 0.028 }); for (const d of [0, 0.1]) M.line([[glass.x + 0.22 + d, y + 2.2], [glass.x + 0.42 + d * 0.9, y + 1.95]], { c: '#fff', w: 0.04 }); }
  for (const p of props.filter((q) => q.name !== 'stove' && !q.position.startsWith('front'))) thing(g, p, t);
  for (const p of people) { const go = travel(p.action, t, job.duration, p.forehead?.at ?? 0) * 0.6, talker = now?.speaker === p.id, e = acted(p.action, t, p.forehead?.at ?? 0, feel(p, t)), away = p.action === 'walk_away' ? 1 - 0.1 * t : 1; if (p.mirror) { g.save(); g.beginPath(); g.rect(p.x - 0.53, -(p.y + 2.27), 1.06, 1.32); g.clip(); } person(g, job, { ...p, x: p.x + go, k: p.k * away, action: p.action === 'idle' && talker ? 'talk' : p.action }, t, e, job.mouths[p.id]?.[Math.floor(t * job.fps)] ?? 0); if (p.mirror) g.restore(); }
  for (const p of props.filter((q) => q.name === 'stove' || q.position.startsWith('front'))) thing(g, p, t);
  g.restore(); sky(g, job, t, W, H);
  const fx = new Set(job.scene.effects); let dark = fx.has('slow_dim') ? 0.6 * ease(t / job.duration) : 0; if (fx.has('light_flicker')) { const q = rng(`${Math.floor(t * 14)}f`)(); dark = Math.max(dark, q < 0.3 ? 0.6 : q < 0.42 ? 0.3 : 0); } if (dark) { g.fillStyle = `rgba(15,14,35,${dark})`; g.fillRect(0, 0, W, H); } if (flash) { g.fillStyle = `rgba(255,255,255,${clamp(flash) * 0.6})`; g.fillRect(0, 0, W, H); }
}

// Original sound: every effect and music bed is synthesised here, so there are no samples to license.
import { RATE as VR } from './tts.js';
export const SR = 48000;
const TAU = Math.PI * 2;
function rng(seed) { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const env = (t, a, d, len) => (t < a ? t / a : Math.exp(-(t - a) / d)) * Math.min(1, (len - t) * 60);
function gen(len, f) { const o = new Float32Array(Math.round(len * SR)); for (let i = 0; i < o.length; i++) o[i] = f(i / SR, i); return o; }
function filt(x, type, fc, q = 0.7) { // state-variable filter; fc may be a function of time
  let lo = 0, bd = 0; const o = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) { const f = 2 * Math.sin(Math.PI * Math.min(0.24, (typeof fc === 'function' ? fc(i / SR) : fc) / SR)); lo += f * bd; const hi = x[i] - lo - (1 / q) * bd; bd += f * hi; o[i] = type === 'lp' ? lo : type === 'hp' ? hi : bd; } return o;
}
const noise = (len, r) => gen(len, () => r() * 2 - 1);
const mul = (x, f) => x.map((v, i) => v * f(i / SR));
function add(...xs) { const o = new Float32Array(Math.max(...xs.map((x) => x.length))); for (const x of xs) for (let i = 0; i < x.length; i++) o[i] += x[i]; return o; }
function put(dst, x, at, g = 1) { const s = Math.round(at * SR); for (let i = Math.max(0, -s); i < x.length && s + i < dst.length; i++) dst[s + i] += x[i] * g; }
const sweep = (len, f, e) => { let p = 0; return gen(len, (t) => { p += (TAU * f(t)) / SR; return Math.sin(p) * e(t); }); };
const bell = (f, len, k = 1) => gen(len, (t) => (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t * 6) + 0.25 * Math.sin(TAU * f * 5.4 * t) * Math.exp(-t * 12)) * env(t, 0.003, len / 4, len) * 0.5 * k);
const thump = (f, len, r) => add(sweep(len, (t) => f * (1 + 1.6 * Math.exp(-t * 28)), (t) => env(t, 0.002, len / 5, len)), mul(filt(noise(0.06, r), 'lp', 1800), (t) => Math.exp(-t * 70) * 0.5));

const FX = {
  whoosh: (r) => mul(filt(noise(0.6, r), 'bp', (t) => 300 + 2600 * Math.sin((t / 0.6) * Math.PI), 1.4), (t) => Math.sin((t / 0.6) * Math.PI) ** 2 * 0.9),
  impact: (r) => add(thump(62, 0.9, r), mul(filt(noise(0.5, r), 'lp', 900), (t) => Math.exp(-t * 14) * 0.7)),
  boom: (r) => add(sweep(2.4, (t) => 38 + 50 * Math.exp(-t * 7), (t) => env(t, 0.004, 0.65, 2.4)), mul(filt(noise(2, r), 'lp', 260), (t) => Math.exp(-t * 2.6) * 0.9)),
  riser: (r) => add(mul(filt(noise(2.2, r), 'bp', (t) => 250 + 3200 * (t / 2.2) ** 2, 2), (t) => (t / 2.2) ** 2 * Math.min(1, (2.2 - t) * 40) * 0.8), sweep(2.2, (t) => 110 * 2 ** ((t / 2.2) * 2), (t) => (t / 2.2) ** 2 * 0.25 * Math.min(1, (2.2 - t) * 40))),
  heartbeat: (r) => { const o = new Float32Array(SR * 2.7); for (const t of [0, 0.24, 0.9, 1.14, 1.8, 2.04]) put(o, thump(48, 0.35, r), t, t % 0.9 < 0.1 ? 1 : 0.7); return o; },
  door_creak: () => { let p = 0; return gen(1.5, (t) => { const f = 150 + 190 * Math.sin(t * 2.1) + 28 * Math.sin(t * 43); p += f / SR; const saw = (p % 1) * 2 - 1; return saw * saw * saw * (0.4 + 0.6 * Math.abs(Math.sin(t * 17 + Math.sin(t * 5) * 4))) * Math.sin((t / 1.5) * Math.PI) * 0.32; }); },
  door_slam: (r) => add(thump(85, 0.6, r), mul(filt(noise(0.35, r), 'lp', 2200), (t) => Math.exp(-t * 26)), mul(filt(noise(0.9, r), 'bp', 320, 2), (t) => Math.exp(-t * 7) * 0.35)),
  footsteps: (r) => { const o = new Float32Array(SR * 2); for (let i = 0; i < 5; i++) put(o, add(thump(105, 0.14, r), mul(filt(noise(0.1, r), 'bp', 900 + r() * 500, 1), (t) => Math.exp(-t * 55) * 0.8)), i * 0.37, 0.6); return o; },
  knock: (r) => { const o = new Float32Array(SR * 1.1); for (const t of [0, 0.24, 0.48]) put(o, add(thump(190, 0.16, r), mul(filt(noise(0.08, r), 'bp', 1100, 2), (q) => Math.exp(-q * 60))), t, 0.8); return o; },
  wind: (r) => mul(filt(noise(5, r), 'bp', (t) => 380 + 200 * Math.sin(t * 1.3) + 110 * Math.sin(t * 2.9), 3), (t) => Math.sin((t / 5) * Math.PI) * 0.7),
  rain: (r) => mul(add(filt(noise(6, r), 'hp', 2600).map((v) => v * 0.2), filt(noise(6, r), 'bp', 900, 0.6).map((v) => v * 0.18)), (t) => Math.min(1, t * 2, (6 - t) * 1.2)),
  thunder: (r) => mul(filt(noise(3.4, r), 'lp', (t) => 90 + 900 * Math.exp(-t * 3.5), 0.9), (t) => Math.min(1, t * 40) * Math.exp(-t * 1.25) * (0.7 + 0.3 * Math.sin(t * 13) * Math.sin(t * 5)) * 2.2),
  static: (r) => mul(filt(noise(0.9, r), 'hp', 1500), (t) => (Math.sin(t * 90) > -0.4 ? 0.35 : 0.1) * Math.min(1, t * 60, (0.9 - t) * 30)),
  glitch: (r) => { const o = new Float32Array(SR * 0.5); for (let i = 0; i < 8; i++) { const f = 180 + r() * 1900; put(o, gen(0.045, (t) => Math.sign(Math.sin(TAU * f * t)) * 0.3), i * 0.055 + r() * 0.01); } return o; },
  ding: () => bell(1318, 1.3, 0.8), chime: () => { const o = new Float32Array(SR * 2.2); [784, 988, 1175, 1568].forEach((f, i) => put(o, bell(f, 1.6, 0.5), i * 0.1)); return o; },
  pop: () => sweep(0.1, (t) => 380 + 900 * (t / 0.1), (t) => env(t, 0.002, 0.03, 0.1) * 0.8),
  boing: () => sweep(0.7, (t) => 190 + 130 * Math.sin(t * 52) * Math.exp(-t * 3) + 60 * t, (t) => env(t, 0.004, 0.24, 0.7) * 0.7),
  record_scratch: (r) => mul(filt(noise(0.5, r), 'bp', (t) => 900 + 1700 * Math.abs(Math.sin(t * 15)), 4), (t) => Math.abs(Math.sin(t * 15)) * Math.min(1, (0.5 - t) * 12) * 1.5),
  sad_trombone: () => { const o = new Float32Array(SR * 2.4); [[233, 0.36], [220, 0.36], [208, 0.36], [196, 1.1]].forEach(([f, d], i) => { let p = 0; put(o, gen(d, (t) => { p += (f * (1 + 0.018 * Math.sin(t * 34) * (i === 3 ? 1 : 0.3))) / SR; let s = 0; for (let h = 1; h < 8; h++) s += Math.sin(TAU * p * h) / h; return s * 0.28 * Math.min(1, t * 25, (d - t) * 14); }), i * 0.38); }); return o; },
  drumroll: (r) => { const o = new Float32Array(SR * 1.7); for (let t = 0; t < 1.5; t += 0.045) put(o, mul(filt(noise(0.08, r), 'bp', 1500, 0.8), (q) => Math.exp(-q * 45)), t, 0.25 + 0.55 * (t / 1.5)); return o; },
  rimshot: (r) => { const o = new Float32Array(SR * 1.3), hit = mul(filt(noise(0.12, r), 'bp', 1900, 1), (t) => Math.exp(-t * 40)); put(o, thump(170, 0.16, r), 0); put(o, hit, 0, 0.9); put(o, thump(130, 0.18, r), 0.17); put(o, hit, 0.17, 0.9); put(o, mul(filt(noise(0.8, r), 'hp', 5200), (t) => Math.exp(-t * 6) * 0.5), 0.38); return o; },
  phone_buzz: () => gen(1.3, (t) => (t % 0.65 < 0.42 ? Math.sign(Math.sin(TAU * 148 * t)) * 0.13 + Math.sin(TAU * 74 * t) * 0.2 : 0)),
  clock_tick: (r) => { const o = new Float32Array(SR * 3); for (let i = 0; i < 6; i++) put(o, mul(filt(noise(0.03, r), 'bp', i % 2 ? 2300 : 3100, 5), (t) => Math.exp(-t * 130) * 2), i * 0.5); return o; },
  crickets: () => gen(4, (t) => Math.sin(TAU * 4400 * t) * (Math.sin(TAU * 31 * t) > 0 ? 1 : 0) * (t % 0.9 < 0.5 ? 1 : 0) * 0.09 * Math.min(1, t * 3, (4 - t) * 2)),
  birds: (r) => { const o = new Float32Array(SR * 2.6); for (let i = 0; i < 9; i++) { const f = 2300 + r() * 1500, d = 0.07 + r() * 0.08, k = r() > 0.5 ? 1 : -1; put(o, sweep(d, (t) => f + k * 1100 * (t / d), (t) => Math.sin((t / d) * Math.PI) * 0.22), r() * 2.3); } return o; },
  typing: (r) => { const o = new Float32Array(SR * 1.6); for (let t = 0; t < 1.5; t += 0.07 + r() * 0.1) put(o, mul(filt(noise(0.03, r), 'bp', 1700 + r() * 1600, 2), (q) => Math.exp(-q * 110)), t, 0.7); return o; },
  whisper_noise: (r) => mul(filt(noise(2.4, r), 'bp', (t) => 1900 + 900 * Math.sin(t * 7) + 500 * Math.sin(t * 17), 2.2), (t) => (0.35 + 0.65 * Math.abs(Math.sin(t * 9) * Math.sin(t * 4.1))) * Math.sin((t / 2.4) * Math.PI) * 0.5),
  crowd: (r) => { const len = 5, o = new Float32Array(SR * len); for (let v = 0; v < 16; v++) { const f = 105 + r() * 190, rate = 3.2 + r() * 2.6, a = r() * 9, b = r() * 9; let p = 0; const x = gen(len, (t) => { p += (f * (1 + 0.1 * Math.sin(t * rate * 1.3 + a) + 0.05 * Math.sin(t * 2.1 + b))) / SR; return ((p % 1) * 2 - 1) * Math.max(0, Math.sin(t * rate * 2 + a)) ** 0.7 * (Math.sin(t * 0.9 + b) > -0.5 ? 1 : 0.1); }); const F = 480 + r() * 420; put(o, filt(x, 'bp', (t) => F + 260 * Math.sin(t * rate + b), 3), 0, 0.5); put(o, filt(x, 'bp', (t) => F * 2.6 + 400 * Math.sin(t * rate * 0.8 + a), 4), 0, 0.25); } return mul(o, (t) => Math.min(1, t * 5, (len - t) * 2.5)); },
  rooster: () => { const o = new Float32Array(SR * 1.6); for (const [at, d, f0, f1] of [[0, 0.14, 620, 760], [0.2, 0.12, 700, 820], [0.38, 0.2, 760, 1000], [0.62, 0.85, 1050, 640]]) { let p = 0; put(o, gen(d, (t) => { const u = t / d, f = f0 + (f1 - f0) * u + Math.sin(u * Math.PI) * 130 + 16 * Math.sin(t * 190); p += f / SR; let s = 0; for (let h = 1; h < 7; h++) s += Math.sin(TAU * p * h) / h ** 0.8; return s * Math.sin(u * Math.PI) ** 0.5 * 0.2; }), at); } return o; },
  whistle: () => { const o = new Float32Array(SR * 1.3); for (const [at, d, f0, f1] of [[0, 0.28, 1500, 1900], [0.32, 0.2, 1900, 1680], [0.56, 0.6, 1680, 1330]]) o.set(sweep(d, (t) => f0 + (f1 - f0) * (t / d) + 22 * Math.sin(t * 38), (t) => Math.sin((t / d) * Math.PI) ** 0.6 * 0.4), Math.round(at * SR)); return o; },
  sizzle: (r) => mul(filt(noise(4, r), 'hp', 3800), (t) => (0.22 + 0.12 * Math.sin(t * 23) * Math.sin(t * 7)) * Math.min(1, t * 3, (4 - t) * 2)),
  success: () => { const o = new Float32Array(SR * 1.5); [523, 659, 784, 1047].forEach((f, i) => put(o, bell(f, 0.9, 0.55), i * 0.09)); return o; },
  fail_buzz: () => gen(0.6, (t) => (Math.sign(Math.sin(TAU * 116 * t)) + Math.sign(Math.sin(TAU * 123 * t))) * 0.13 * Math.min(1, t * 80, (0.6 - t) * 30)),
};
const cache = new Map();
export function sfx(name) { if (!cache.has(name)) { const x = FX[name](rng(name)); let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); const g = p > 0 ? 0.7 / p : 1; cache.set(name, x.map((v) => v * g)); } return cache.get(name); }
export const SFX_NAMES = Object.keys(FX);

// Music: small generative arrangements. hz() takes semitones from A3.
const hz = (n) => 220 * 2 ** (n / 12);
const MOODS = {
  dread: { bpm: 52, chords: [[-12, -5, 1], [-12, -4, 2], [-14, -7, 0], [-13, -6, 1]], bars: 4, pad: 0.55, sub: 0.5, pluck: 0.1, scale: [0, 1, 3, 7, 8], detune: 0.008, cut: 620, tick: 0 },
  tense: { bpm: 96, chords: [[-12, -5, 0], [-12, -5, 1], [-12, -4, 0], [-14, -7, -2]], bars: 2, pad: 0.35, sub: 0.45, pluck: 0.26, scale: [0, 3, 5, 7, 8], detune: 0.005, cut: 900, tick: 0.25, ost: true },
  playful: { bpm: 126, chords: [[3, 7, 10], [0, 3, 7], [-4, 0, 3], [-2, 2, 5]], bars: 1, pad: 0.1, sub: 0.4, pluck: 0.5, scale: [3, 5, 7, 10, 12, 15], detune: 0.002, cut: 2200, tick: 0.35, kick: true, stac: true },
  tender: { bpm: 72, chords: [[-4, 0, 3], [-9, -5, 0], [-12, -5, 3], [-7, -2, 2]], bars: 2, pad: 0.42, sub: 0.25, pluck: 0.42, scale: [0, 3, 7, 10, 12], detune: 0.003, cut: 1300, tick: 0 },
  curious: { bpm: 104, chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]], bars: 1, pad: 0.2, sub: 0.35, pluck: 0.48, scale: [0, 4, 7, 9, 12, 16], detune: 0.002, cut: 1700, tick: 0.22, kick: true },
  wonder: { bpm: 84, chords: [[-9, -2, 3], [-7, 0, 5], [-12, 0, 3], [-9, -5, 2]], bars: 2, pad: 0.45, sub: 0.3, pluck: 0.4, scale: [3, 5, 10, 12, 15, 17], detune: 0.004, cut: 1900, tick: 0 },
  upbeat: { bpm: 118, chords: [[3, 7, 10], [-2, 2, 5], [0, 3, 7], [-4, 0, 3]], bars: 1, pad: 0.24, sub: 0.42, pluck: 0.46, scale: [3, 5, 7, 10, 15, 17], detune: 0.003, cut: 2600, tick: 0.4, kick: true },
  romantic: { bpm: 76, chords: [[-4, 0, 3, 7], [-2, 2, 5], [-5, -2, 2, 5], [0, 3, 7]], bars: 2, pad: 0.46, sub: 0.22, pluck: 0.46, scale: [3, 5, 7, 10, 12, 15, 19], detune: 0.004, cut: 1500, tick: 0 },
  epic: { bpm: 88, chords: [[-12, -5, 0], [-16, -9, -4, 0], [-9, -2, 3], [-14, -7, -2, 2]], bars: 2, pad: 0.62, sub: 0.55, pluck: 0.2, scale: [0, 3, 7, 10, 12], detune: 0.006, cut: 1500, tick: 0, kick: true },
  soft_piano: { bpm: 66, chords: [[-9, -2, 3], [-14, -7, 2], [-12, -5, 0], [-16, -4, 0]], bars: 1, pad: 0.1, sub: 0.08, pluck: 0.95, scale: [3, 5, 7, 10, 12, 15], detune: 0.001, cut: 900, tick: 0 },
  corporate: { bpm: 110, chords: [[-9, -5, -2], [-2, 2, 5], [0, 3, 7], [-4, 0, 3]], bars: 2, pad: 0.34, sub: 0.3, pluck: 0.36, scale: [3, 7, 10, 12, 15], detune: 0.002, cut: 2000, tick: 0.18 },
};
export function music(mood, len, seed, hard) { // hard: stop dead instead of fading
  const L = new Float32Array(Math.ceil(len * SR)), Rr = new Float32Array(L.length); if (mood === 'none') return [L, Rr];
  const m = MOODS[mood], r = rng(seed + mood), beat = 60 / m.bpm, bar = beat * 4 * m.bars;
  for (let b = 0, t = 0; t < len; b++, t += bar) {
    const ch = m.chords[b % 4], d = Math.min(bar + 0.6, len - t + 0.2);
    for (const [i, n] of ch.entries()) for (const side of [0, 1]) { const f = hz(n) * (1 + (side ? 1 : -1) * m.detune), ph = r() * 9; const x = filt(gen(d, (q) => { let s = 0; for (let h = 1; h < 6; h++) s += Math.sin(TAU * f * h * q + ph * h) / (h * 1.3); return s * Math.min(1, q / (bar * 0.22), (d - q) / 0.55) * 0.16; }), 'lp', (q) => m.cut * (1 + 0.3 * Math.sin(q * 0.8 + i))); put(side ? Rr : L, x, t, m.pad); }
    const sub = (at, dd, g) => { const x = gen(dd, (q) => Math.sin(TAU * hz(ch[0] - (ch[0] > -6 ? 24 : 12)) * q) * Math.min(1, q * 30, (dd - q) * 10) * 0.34); put(L, x, at, g); put(Rr, x, at, g); };
    if (m.kick) for (let k = 0; k < 4 * m.bars; k += 2) { sub(t + k * beat, beat * 0.9, m.sub); const kk = thump(52, 0.22, r); put(L, kk, t + k * beat, 0.3); put(Rr, kk, t + k * beat, 0.3); } else sub(t, Math.min(bar, d), m.sub);
    const steps = 8 * m.bars; let last = -1;
    for (let k = 0; k < steps; k++) { const at = t + (k * beat) / 2; if (m.ost ? false : r() > (k % 2 ? 0.45 : 0.78)) continue; let n = m.ost ? ch[k % 3] + 12 : (() => { const o = [...ch.map((c) => c + 12), ...m.scale]; let q; do q = Math.floor(r() * o.length); while (q === last); last = q; return o[q]; })(); const f = hz(n), dd = m.stac ? 0.28 : 1.5, pan = 0.35 + r() * 0.3, x = gen(dd, (q) => (Math.sin(TAU * f * q) + 0.35 * Math.sin(TAU * f * 2 * q) * Math.exp(-q * 7) + 0.18 * Math.sin(TAU * f * 4 * q) * Math.exp(-q * 16)) * env(q, 0.004, dd / 4.5, dd) * 0.26); put(L, x, at, m.pluck * (1 - pan) * 1.5); put(Rr, x, at, m.pluck * pan * 1.5); if (!m.stac) { put(Rr, x, at + beat * 0.75, m.pluck * 0.24); put(L, x, at + beat * 1.5, m.pluck * 0.13); } }
    if (m.tick) for (let k = 1; k < steps; k += 2) { const x = mul(filt(noise(0.05, r), 'hp', 6200), (q) => Math.exp(-q * 85)); put(L, x, t + (k * beat) / 2, m.tick * 0.3); put(Rr, x, t + (k * beat) / 2, m.tick * 0.3); }
  }
  const fade = (x) => x.map((v, i) => v * Math.min(1, i / (SR * 0.4), (len * SR - i) / (SR * (hard ? 0.05 : 1.2))));
  return [fade(L), fade(Rr)];
}

const H = Array.from({ length: 31 }, (_, i) => { const n = i - 15, s = n === 0 ? 0.5 : Math.sin((Math.PI * n) / 2) / (Math.PI * n); return s * (0.54 + 0.46 * Math.cos((Math.PI * n) / 15)) * 2; });
export function up2(x) { const o = new Float32Array(x.length * 2); for (let i = 0; i < o.length; i++) { let s = 0; for (let k = i & 1 ? 0 : 1, j; k < 31; k += 1) { j = i - k + 15; if (!(j & 1) && j >= 0 && j < o.length) s += H[k] * x[j >> 1]; } o[i] = s; } return o; }

/** moods: [{mood, at}], each playing until the next. Pieces overlap slightly so the change is soft. */
function score(moods, length, seed) {
  const L = new Float32Array(Math.ceil(length * SR)), Rr = new Float32Array(L.length);
  moods.forEach(({ mood, at }, i) => { const end = Math.min(length, (moods[i + 1]?.at ?? length) + (moods[i + 1] && moods[i + 1].mood !== 'none' ? 0.5 : 0)), [a, b] = music(mood, end - at, seed + i, moods[i + 1]?.mood === 'none'); put(L, a, at); put(Rr, b, at); });
  return [L, Rr];
}
/** voices: [{pcm,at}] fx: [{name,at,volume}] -> 16-bit stereo WAV buffer */
export function mix({ length, voices, fx, mood, moods, musicVolume, seed }) {
  const N = Math.ceil(length * SR), V = new Float32Array(N), F = new Float32Array(N), [mL, mR] = moods?.length > 1 ? score(moods, length, seed) : music(moods?.[0].mood ?? mood, length, seed);
  for (const v of voices) put(V, up2(v.pcm), v.at); for (const f of fx) put(F, sfx(f.name), f.at, f.volume * 0.75);
  const b = Buffer.alloc(44 + N * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + N * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 4, 40);
  let duck = 0; const q = (x) => Math.round(Math.tanh(x) * 32000);
  for (let i = 0; i < N; i++) { const a = Math.abs(V[i]); duck = a > duck ? duck + (a - duck) * 0.004 : duck * 0.99995; const g = musicVolume * 1.15 * (1 - 0.62 * Math.min(1, duck * 9)); b.writeInt16LE(q(V[i] + F[i] + mL[i] * g), 44 + i * 4); b.writeInt16LE(q(V[i] + F[i] + mR[i] * g), 46 + i * 4); }
  return b;
}
export function envelope(pcm, fps) { const n = VR / fps, out = []; let mx = 0.02; for (let i = 0; i < pcm.length; i += n) { let e = 0, c = 0; for (let k = i | 0; k < Math.min(pcm.length, i + n); k++) { e += pcm[k] ** 2; c++; } out.push(Math.sqrt(e / Math.max(1, c))); mx = Math.max(mx, out.at(-1)); } return out.map((v) => +Math.min(1, (v / mx) * 1.25).toFixed(2)); }

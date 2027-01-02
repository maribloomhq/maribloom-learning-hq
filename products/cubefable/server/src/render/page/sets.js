import { THREE, box, group, mat, shade, rng, canvasTex } from './util.js';
import { filipinoSets } from './sets_ph.js';

const speck = (base, n, k, rep) => canvasTex(256, 256, (g) => { g.fillStyle = base; g.fillRect(0, 0, 256, 256); const r = rng(base); for (let i = 0; i < n; i++) { g.fillStyle = shade(base, (r() - 0.5) * k); const s = 6 + r() * 20; g.fillRect(Math.floor(r() * 256), Math.floor(r() * 256), s, s); } }, rep);
const planks = (base, rep) => canvasTex(256, 256, (g) => { const r = rng(base); for (let i = 0; i < 4; i++) { g.fillStyle = shade(base, (r() - 0.5) * 0.25); g.fillRect(i * 64, 0, 64, 256); g.fillStyle = shade(base, -0.45); g.fillRect(i * 64, 0, 3, 256); g.fillRect(i * 64, r() * 220, 64, 3); } }, rep);
const tiles = (a, b, rep) => canvasTex(128, 128, (g) => { g.fillStyle = a; g.fillRect(0, 0, 128, 128); g.fillStyle = b; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64); g.strokeStyle = shade(a, -0.3); g.lineWidth = 2; g.strokeRect(0, 0, 64, 64); g.strokeRect(64, 64, 64, 64); }, rep);
const texMat = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: o.rough ?? 0.9, emissive: o.glow ? '#ffffff' : '#000000', emissiveMap: o.glow ? map : null, emissiveIntensity: o.glow ?? 0 });
function floor(s, map, w = 30, d = 30, z = 0) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), texMat(map)); m.rotation.x = -Math.PI / 2; m.position.z = z; m.receiveShadow = true; s.add(m); return m; }
function room(s, { wall, trim, floorMap, w = 9, h = 5, back = -3.6, wallMap }) {
  floor(s, floorMap, w + 2, 20, 4);
  const mm = wallMap ? texMat(wallMap) : undefined;
  box(s, [w, h, 0.2], [0, h / 2, back], wall, { r: 0, cast: false, material: mm });
  for (const k of [-1, 1]) { box(s, [0.2, h, 18], [k * w / 2, h / 2, back + 9], shade(wall, -0.08), { r: 0, cast: false }); box(s, [0.1, 0.22, 18], [k * (w / 2 - 0.12), 0.11, back + 9], trim, { r: 0.01 }); }
  box(s, [w, 0.22, 0.12], [0, 0.11, back + 0.14], trim, { r: 0.01 });
  box(s, [w, 0.14, 0.14], [0, h - 0.4, back + 0.12], trim, { r: 0.01 });
}
const windowOn = (s, L, [x, y, z], w = 1.5, h = 1.5) => { const g = group(s, x, y, z); box(g, [w + 0.24, h + 0.24, 0.1], [0, 0, 0], '#efe6d6', { r: 0.02 }); box(g, [w, h, 0.06], [0, 0, 0.04], L.window, { glow: L.windowGlow, r: 0.01 }); box(g, [0.08, h, 0.05], [0, 0, 0.09], '#efe6d6', { r: 0.01 }); box(g, [w, 0.08, 0.05], [0, 0, 0.09], '#efe6d6', { r: 0.01 }); box(g, [w + 0.5, 0.1, 0.24], [0, -h / 2 - 0.14, 0.08], '#efe6d6', { r: 0.02 }); return g; };
const lamp = (s, x, z, L, h = 1.5) => { const g = group(s, x, 0, z); box(g, [0.4, 0.06, 0.4], [0, 0.03, 0], '#3a3440'); box(g, [0.06, h, 0.06], [0, h / 2, 0], '#3a3440'); box(g, [0.5, 0.42, 0.5], [0, h + 0.1, 0], L.lampOn ? '#ffd08a' : '#d8c6a4', { glow: L.lampOn ? 1.3 : 0, r: 0.07, seg: 2, cast: false }); if (L.lampOn) pt(s, '#ffb45e', 9 * L.lampOn, 7, x, h + 0.1, z + 0.35); return g; };
const pt = (s, c, i, d, x, y, z) => { const p = new THREE.PointLight(c, i, d, 1.7); p.position.set(x, y, z); p.userData.base = i; s.add(p); return p; };
export function tree(s, x, z, k = 1, leaf = '#3f8a4a', r = Math.random) { const g = group(s, x, 0, z, r() * 3); g.scale.setScalar(k); box(g, [0.34, 1.5, 0.34], [0, 0.75, 0], '#6b4a33', { r: 0.05 }); box(g, [1.7, 1.0, 1.7], [0, 1.9, 0], leaf, { r: 0.2, seg: 2 }); box(g, [1.25, 0.85, 1.25], [0.08, 2.7, 0], shade(leaf, 0.07), { r: 0.18, seg: 2 }); box(g, [0.7, 0.6, 0.7], [0, 3.3, 0.05], shade(leaf, 0.14), { r: 0.14, seg: 2 }); return g; }
function house(s, x, z, wall, roof, L, r) { const g = group(s, x, 0, z); box(g, [3, 2.6, 2.4], [0, 1.3, 0], wall, { r: 0.05 }); for (let i = 0; i < 4; i++) box(g, [3.5 - i * 0.75, 0.42, 2.9 - i * 0.55], [0, 2.75 + i * 0.4, 0], shade(roof, i * 0.04), { r: 0.05 }); box(g, [0.66, 1.35, 0.1], [0, 0.68, 1.22], shade(roof, -0.2), { r: 0.03 }); box(g, [0.08, 0.08, 0.08], [0.2, 0.66, 1.3], '#ffd35c'); for (const k of [-1, 1]) { const lit = L.dark && r() > 0.35; box(g, [0.66, 0.66, 0.08], [k * 0.95, 1.45, 1.21], lit ? '#ffcf73' : L.window, { glow: lit ? 1.1 : 0.05, r: 0.02 }); box(g, [0.78, 0.09, 0.14], [k * 0.95, 1.08, 1.24], '#f2ead9', { r: 0.02 }); box(g, [0.05, 0.66, 0.1], [k * 0.95, 1.45, 1.22], '#f2ead9', { r: 0.01 }); } box(g, [0.4, 0.9, 0.4], [1, 3.7, -0.3], '#8c5448', { r: 0.03 }); return g; }
function streetLamp(s, x, z, L) { const g = group(s, x, 0, z); box(g, [0.3, 0.16, 0.3], [0, 0.08, 0], '#2c3038'); box(g, [0.1, 3.4, 0.1], [0, 1.7, 0], '#2c3038'); box(g, [0.5, 0.1, 0.1], [0.22, 3.36, 0], '#2c3038'); box(g, [0.34, 0.16, 0.26], [0.42, 3.24, 0], L.dark ? '#ffe0a0' : '#cfd3d8', { glow: L.dark ? 2 : 0 }); if (L.dark) pt(s, '#ffc27a', 16, 8, x + 0.42, 3, z + 0.2); }

const build = {
  story_sign(s, L, r, text = '') {
    floor(s, speck('#5d9a45', 140, 0.35, [12, 12]), 50, 50);
    for (let i = 0; i < 7; i++) tree(s, -9 + i * 3 + r(), -8 - r() * 3, 1.1, '#3f7a3c', r);
    for (const x of [-0.42, 0.42]) box(s, [0.1, 1.5, 0.1], [x, 0.35, -0.6], '#5a3420', { r: 0.02 });
    const planks = canvasTex(1024, 1400, (g) => {
      g.fillStyle = '#9a5c30'; g.fillRect(0, 0, 1024, 1400);
      for (let p = 0; p < 7; p++) { g.fillStyle = ['#a5653a', '#965a30', '#a0623a'][p % 3]; g.fillRect(0, p * 200, 1024, 196); g.fillStyle = '#4a2814'; g.fillRect(0, p * 200 + 194, 1024, 7); for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(70,35,15,${0.1 + r() * 0.2})`; g.lineWidth = 2 + r() * 3; const y = p * 200 + r() * 190; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(340, y + r() * 26 - 13, 680, y + r() * 26 - 13, 1024, y); g.stroke(); } }
      const words = text.toUpperCase().split(/\s+/); let fs = 210, L2;
      for (; fs > 50; fs -= 8) { g.font = `${fs}px Lilita`; L2 = []; for (const w of words) { const q = L2.length ? `${L2.at(-1)} ${w}` : w; if (L2.length && g.measureText(q).width <= 900) L2[L2.length - 1] = q; else L2.push(w); } if (L2.length * fs * 1.08 < 1240 && L2.every((l) => g.measureText(l).width <= 920)) break; }
      g.textAlign = 'center'; g.textBaseline = 'middle'; L2.forEach((l, i) => { const y = 700 + (i - (L2.length - 1) / 2) * fs * 1.08; g.fillStyle = 'rgba(255,205,150,.35)'; g.fillText(l, 512, y + 6); g.fillStyle = '#1b0e08'; g.fillText(l, 512, y); });
    });
    const M = new THREE.MeshStandardMaterial({ map: planks, roughness: 0.85 }); box(s, [1.04, 1.42, 0.08], [0, 1.34, -0.5], '#fff', { r: 0, material: M });
    for (const x of [-0.46, 0.46]) for (const y of [0.72, 1.96]) box(s, [0.04, 0.04, 0.03], [x, y, -0.45], '#d8c9a0', { metal: 0.5, r: 0.015 });
  },
  neighborhood(s, L, r) {
    floor(s, speck(L.dark ? '#3c5a42' : '#69a556', 90, 0.3, [10, 10]), 50, 50);
    box(s, [50, 0.06, 3.4], [0, 0.03, 0.6], '#b9b2a6', { r: 0 }); for (let i = -12; i < 12; i++) box(s, [0.04, 0.065, 3.4], [i * 2, 0.035, 0.6], '#958e83', { r: 0 });
    box(s, [50, 0.05, 7], [0, 0.02, 6], '#4a4c55', { r: 0 });
    const P = [['#e7c9a0', '#a8483d'], ['#9fc0cc', '#3d5573'], ['#d9a8a0', '#6b4560'], ['#c9d3a2', '#4f6b45'], ['#e8dcc2', '#8a5a3c']];
    P.forEach(([w, f], i) => house(s, (i - 2) * 4.3, -5.4, w, f, L, r));
    for (let i = 0; i < 6; i++) tree(s, (i - 2.5) * 4.3, -4.3 - r() * 0.5, 0.62, '#4c9355', r);
    for (let i = -3; i < 4; i++) { if (i) box(s, [0.09, 0.62, 0.09], [i * 2.15, 0.31, -1.55], '#f1ece0'); }
    box(s, [0.1, 0.8, 0.1], [1.9, 0.4, -1.4], '#6b4a33'); box(s, [0.34, 0.3, 0.5], [1.9, 0.92, -1.4], '#cc4b3f', { r: 0.06 });
    streetLamp(s, -2.1, -1.3, L); streetLamp(s, 5, -1.3, L);
  },
  bedroom(s, L, r) {
    room(s, { wall: '#7d8fb3', trim: '#efe7d8', floorMap: planks('#a5754c', [4, 7]) });
    box(s, [2.1, 0.45, 3], [-2.9, 0.28, -2], '#7a5236'); box(s, [2, 0.34, 2.9], [-2.9, 0.62, -2], '#f2ecdf', { r: 0.1, seg: 2 }); box(s, [2.06, 0.3, 1.9], [-2.9, 0.72, -1.5], '#d05f5a', { r: 0.1, seg: 2 }); box(s, [1.2, 0.26, 0.6], [-2.9, 0.88, -3], '#fffaf0', { r: 0.1, seg: 2 }); box(s, [2.2, 1.3, 0.16], [-2.9, 0.65, -3.42], '#7a5236');
    windowOn(s, L, [0.1, 2.3, -3.44], 1.5, 1.6); box(s, [0.42, 2.1, 0.14], [-0.98, 2.25, -3.36], '#e0b45c', { r: 0.06 }); box(s, [0.42, 2.1, 0.14], [1.18, 2.25, -3.36], '#e0b45c', { r: 0.06 });
    box(s, [1.25, 2.35, 0.14], [2.9, 1.18, -3.45], '#8a5e3c'); box(s, [0.1, 0.1, 0.12], [2.5, 1.1, -3.33], '#ffd35c'); for (const y of [0.7, 1.7]) box(s, [0.8, 0.7, 0.04], [2.9, y, -3.36], '#7a5032');
    lamp(s, -1.45, -2.9, L, 1.15); box(s, [3, 0.04, 2.2], [0.3, 0.02, -0.4], '#e9d6b0', { r: 0.02 }); box(s, [2.5, 0.05, 1.7], [0.3, 0.025, -0.4], '#c86f5a', { r: 0.02 });
    box(s, [0.04, 1, 0.8], [-4.36, 2.4, -1], '#ffcf57'); box(s, [0.05, 0.5, 0.4], [-4.34, 2.4, -1], '#3f6f9f'); box(s, [0.5, 1.7, 1.6], [4.1, 0.85, -1.3], '#dfc9a0'); for (let i = 0; i < 9; i++) box(s, [0.3, 0.42, 0.11], [3.9, 1.25, -2 + i * 0.17], ['#c8553d', '#3f7f9f', '#e0b84c', '#6a9a5a'][i % 4], { r: 0.01 });
  },
  living_room(s, L, r) {
    room(s, { wall: '#c98f6b', trim: '#f3e8d2', floorMap: planks('#8a5d3d', [4, 7]) });
    box(s, [3, 0.5, 1.1], [0, 0.35, -2.6], '#3f7a78', { r: 0.12, seg: 2 }); box(s, [3.1, 0.9, 0.35], [0, 0.85, -3.1], '#37706e', { r: 0.12, seg: 2 }); for (const k of [-1, 1]) { box(s, [0.35, 0.75, 1.15], [k * 1.55, 0.5, -2.6], '#37706e', { r: 0.1, seg: 2 }); box(s, [0.6, 0.5, 0.2], [k * 0.85, 0.85, -2.75], '#f0b64c', { r: 0.1, seg: 2, rot: [-0.2, 0, k * 0.15] }); }
    windowOn(s, L, [-2.8, 2.5, -3.44], 1.4, 1.5); box(s, [1.3, 0.95, 0.06], [0, 2.6, -3.44], '#5a3b2a'); box(s, [1.1, 0.76, 0.07], [0, 2.6, -3.42], '#f0d9a0'); box(s, [0.5, 0.3, 0.08], [-0.15, 2.5, -3.41], '#5f9a86');
    box(s, [1.3, 3, 0.5], [3.1, 1.5, -3.2], '#6b452e'); for (let y = 0; y < 4; y++) for (let i = 0; i < 7; i++) box(s, [0.13, 0.4 + r() * 0.12, 0.3], [2.62 + i * 0.16, 0.5 + y * 0.7, -2.98], ['#c8553d', '#3f7f9f', '#e0b84c', '#6a9a5a', '#8a5a9a'][Math.floor(r() * 5)], { r: 0.01 });
    lamp(s, -3.6, -2.6, L, 1.7); box(s, [3.4, 0.04, 2.3], [0, 0.02, -0.6], '#efe0bd', { r: 0.02 });
  },
  hallway(s, L) {
    floor(s, tiles('#8f8a80', '#7b766d', [5, 18]), 5, 30, -3);
    box(s, [5, 4, 0.2], [0, 2, -14], '#5c655f', { r: 0 });
    for (const k of [-1, 1]) { box(s, [0.2, 4, 30], [k * 2.1, 2, -2], '#74806f', { r: 0 }); box(s, [0.06, 1.1, 30], [k * 1.98, 0.55, -2], '#56604f', { r: 0 }); for (let i = 0; i < 5; i++) { box(s, [0.1, 2.3, 1.1], [k * 1.97, 1.15, -i * 2.8 - 1], '#6d4630', { r: 0.02 }); box(s, [0.08, 0.1, 0.1], [k * 1.9, 1.1, -i * 2.8 - 0.65], '#d8b24c'); } }
    box(s, [4.4, 0.15, 30], [0, 3.85, -2], '#4d544d', { r: 0 }); for (let i = 0; i < 5; i++) { box(s, [0.9, 0.08, 0.3], [0, 3.74, -i * 3], '#fff1c8', { glow: 1.1 }); } pt(s, '#ffe2a8', 10, 7, 0, 3.3, 0.3); pt(s, '#ffe2a8', 6, 7, 0, 3.3, -6); box(s, [1.2, 2.5, 0.1], [0, 1.25, -13.85], '#2a1c16'); box(s, [0.8, 0.25, 0.08], [0, 2.85, -13.8], '#d23c32', { glow: 1.2 });
  },
  kitchen(s, L) {
    room(s, { wall: '#e6d3a8', trim: '#fbf5e6', floorMap: tiles('#e9e2d2', '#5f8f8c', [6, 11]) });
    box(s, [5.6, 1, 0.95], [-0.7, 0.5, -3], '#4f8a86'); box(s, [5.7, 0.12, 1.05], [-0.7, 1.05, -3], '#f6f0e2'); for (let i = 0; i < 5; i++) { box(s, [0.95, 0.75, 0.05], [-2.95 + i * 1.12, 0.5, -2.5], '#5d9b96', { r: 0.02 }); box(s, [0.3, 0.05, 0.05], [-2.95 + i * 1.12, 0.75, -2.45], '#f0c45c'); } for (const x of [-2.9, 1.3]) { box(s, [1.4, 1, 0.55], [x, 3, -3.2], '#4f8a86'); box(s, [0.03, 0.9, 0.56], [x, 3, -3.18], '#3d706d'); }
    windowOn(s, L, [-0.8, 2.75, -3.44], 1.5, 1.2); box(s, [1.25, 2.7, 1], [3.1, 1.35, -3], '#d8dfe2', { r: 0.1, seg: 2, metal: 0.2, rough: 0.4 }); box(s, [1.27, 0.03, 1.02], [3.1, 1.75, -3], '#9aa4a8'); box(s, [0.07, 0.6, 0.08], [2.62, 2.2, -2.45], '#8a9498'); box(s, [0.55, 0.4, 0.5], [1.3, 1.3, -3], '#c8553d', { r: 0.08 }); box(s, [0.35, 0.5, 0.35], [-2.9, 1.35, -3], '#e8b04c', { r: 0.1 });
    for (const x of [-1.5, 1.2]) { box(s, [0.03, 1.3, 0.03], [x, 4.3, -1.3], '#333'); box(s, [0.55, 0.25, 0.55], [x, 3.6, -1.3], '#c8553d', { r: 0.07 }); box(s, [0.3, 0.1, 0.3], [x, 3.46, -1.3], '#ffe6b0', { glow: 1.6 }); } pt(s, '#ffdca6', 9, 7, 0, 3.3, -0.8);
  },
  classroom(s, L) {
    room(s, { wall: '#9cb89a', trim: '#f2ead6', floorMap: planks('#c29a66', [5, 7]), w: 10 });
    box(s, [4.6, 2, 0.1], [0, 2.3, -3.45], '#8a5e3c'); box(s, [4.3, 1.75, 0.06], [0, 2.3, -3.39], '#2f5548', { r: 0.01 }); const t = canvasTex(1024, 416, (g) => { g.fillStyle = '#2f5548'; g.fillRect(0, 0, 1024, 416); g.strokeStyle = g.fillStyle = 'rgba(240,240,225,.85)'; g.lineWidth = 6; g.beginPath(); g.arc(190, 210, 90, 0, 7); g.moveTo(190, 210); g.lineTo(280, 210); g.stroke(); g.strokeRect(420, 120, 180, 180); g.beginPath(); g.moveTo(740, 300); g.lineTo(840, 110); g.lineTo(940, 300); g.closePath(); g.stroke(); g.fillRect(420, 340, 260, 5); g.fillRect(420, 365, 180, 5); }); const b = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 1.75), texMat(t)); b.position.set(0, 2.3, -3.35); s.add(b);
    box(s, [4.4, 0.08, 0.2], [0, 1.28, -3.3], '#8a5e3c'); box(s, [0.6, 0.6, 0.08], [3.5, 3.4, -3.45], '#fff', { r: 0.1, seg: 2 }); box(s, [0.04, 0.2, 0.03], [3.5, 3.46, -3.38], '#222'); box(s, [0.15, 0.04, 0.03], [3.56, 3.4, -3.38], '#222');
    for (const [x, z] of [[-3, -1.9], [3, -1.9], [-3.4, 0.2], [3.4, 0.2]]) { box(s, [1.2, 0.09, 0.75], [x, 0.85, z], '#d8a860'); for (const a of [-0.5, 0.5]) for (const c of [-0.28, 0.28]) box(s, [0.07, 0.82, 0.07], [x + a, 0.41, z + c], '#56606a'); box(s, [0.4, 0.07, 0.3], [x - 0.2, 0.93, z], '#c8553d', { r: 0.01 }); }
    for (const z of [-1.6, 1]) { box(s, [0.08, 1.6, 1.7], [-4.86, 2.5, z], L.window, { glow: L.windowGlow }); box(s, [0.1, 0.07, 1.7], [-4.83, 2.5, z], '#f2ead6'); }
  },
  office(s, L) {
    room(s, { wall: '#cfd6da', trim: '#8a949c', floorMap: speck('#5d6a78', 160, 0.16, [5, 8]), w: 10 });
    for (let i = 0; i < 4; i++) { box(s, [2.1, 2.9, 0.08], [-3.4 + i * 2.25, 2.1, -3.42], L.window, { glow: L.windowGlow }); box(s, [0.1, 3, 0.14], [-4.5 + i * 2.25, 2.1, -3.38], '#77838c'); }
    for (const x of [-2.9, 2.9]) { box(s, [1.9, 0.09, 0.95], [x, 0.95, -2], '#b98b5e'); for (const k of [-0.85, 0.85]) box(s, [0.08, 0.92, 0.85], [x + k, 0.46, -2], '#56606a'); box(s, [0.85, 0.55, 0.06], [x, 1.42, -2.15], '#20242b'); box(s, [0.77, 0.47, 0.04], [x, 1.42, -2.11], '#7fd0e8', { glow: 0.7 }); box(s, [0.1, 0.18, 0.1], [x, 1.08, -2.18], '#20242b'); box(s, [0.15, 0.18, 0.15], [x + 0.65, 1.08, -1.85], '#e0684c', { r: 0.03 }); }
    box(s, [0.45, 1, 0.45], [4.3, 0.5, -3], '#e4e8ea'); box(s, [0.38, 0.55, 0.38], [4.3, 1.28, -3], '#8ccbe8', { opacity: 0.7, r: 0.08 });
  },
  forest(s, L, r) {
    floor(s, speck(L.dark ? '#33473a' : '#5b8a4c', 120, 0.4, [12, 12]), 60, 60); for (let i = 0; i < 9; i++) box(s, [1.5 + r() * 0.4, 0.04, 1.2], [Math.sin(i * 0.9) * 0.7, 0.02, 3.5 - i * 1.3], L.dark ? '#5b5040' : '#b08c5e', { r: 0.02, rot: [0, r(), 0] });
    for (let i = 0; i < 34; i++) { const a = r(), z = 1.5 - a * 15, x = (1.9 + r() * 6 + a * 1.2) * (r() > 0.5 ? 1 : -1); tree(s, x, z, 0.95 + r() * 0.65, ['#3b7a48', '#2f6a52', '#4c8a44'][i % 3], r); }
    for (let i = 0; i < 7; i++) tree(s, -6 + i * 2, -11 - r() * 2, 1.5, '#2f6650', r);
    for (let i = 0; i < 12; i++) { const x = (1.2 + r() * 3) * (r() > 0.5 ? 1 : -1), z = 1 - r() * 5; if (i % 3) box(s, [0.3 + r() * 0.4, 0.26, 0.35], [x, 0.12, z], '#7d8288', { r: 0.1, seg: 2, rot: [0, r() * 3, 0] }); else { box(s, [0.09, 0.2, 0.09], [x, 0.1, z], '#f3ead8'); box(s, [0.28, 0.14, 0.28], [x, 0.25, z], '#d5503f', { r: 0.06, seg: 2 }); } }
  },
  park(s, L, r) {
    floor(s, speck(L.dark ? '#3f6446' : '#7cb85c', 90, 0.28, [12, 12]), 60, 60); for (let i = 0; i < 5; i++) box(s, [7 + r() * 5, 3 + r() * 2, 5], [-14 + i * 7, 0.2, -16], shade('#5f9c55', i % 2 ? 0.06 : -0.06), { r: 1.4, seg: 4 });
    for (let i = 0; i < 9; i++) tree(s, -9 + i * 2.3 + r(), -6 - r() * 3, 0.85 + r() * 0.5, ['#58a055', '#e39a4a', '#69ad52'][i % 3], r);
    box(s, [4.4, 0.05, 2.1], [-3.4, 0.02, -3], '#63b7d6', { r: 0.02, rough: 0.15 }); const g = group(s, 2.7, 0, -2, -0.35); for (let i = 0; i < 3; i++) { box(g, [1.9, 0.07, 0.17], [0, 0.52, -0.2 + i * 0.2], '#b57f4c'); box(g, [1.9, 0.16, 0.06], [0, 0.72 + i * 0.2, -0.36], '#b57f4c'); } for (const k of [-0.8, 0.8]) box(g, [0.09, 0.52, 0.5], [k, 0.26, 0], '#3c434c');
    for (let i = 0; i < 26; i++) { const x = -5 + r() * 10, z = -4 + r() * 4.5; box(s, [0.05, 0.18, 0.05], [x, 0.09, z], '#4f8f45', { cast: false }); box(s, [0.13, 0.09, 0.13], [x, 0.21, z], ['#ffd24c', '#f08ab0', '#ffffff'][i % 3], { r: 0.03, cast: false }); }
  },
  city_street(s, L, r) {
    floor(s, speck('#4b4e58', 80, 0.12, [10, 10]), 60, 60); box(s, [60, 0.14, 3], [0, 0.07, -0.8], '#a29e98', { r: 0.02 }); for (let i = -6; i < 7; i++) box(s, [1.1, 0.02, 0.16], [i * 2.2, 0.012, 3.6], '#f0d060', { r: 0 });
    for (let i = 0; i < 7; i++) { const w = 2.7, h = 5 + r() * 6, x = (i - 3) * 2.9; box(s, [w, h, 2.4], [x, h / 2, -4], ['#8a6a62', '#5f7288', '#a08a6a', '#6c6480', '#4f6a6a'][i % 5], { r: 0.03 }); for (let y = 1; y < h / 0.95 - 1; y++) for (let k = -1; k < 2; k++) { const on = L.dark ? r() > 0.42 : r() > 0.9; box(s, [0.46, 0.55, 0.05], [x + k * 0.78, y * 0.95 + 1, -2.78], on ? '#ffd27a' : '#2f3c4e', { glow: on ? 1 : 0.05, r: 0.01, cast: false }); } const c = ['#e8574a', '#3fb6b0', '#f0b43c', '#c65ad0'][i % 4]; box(s, [2.2, 0.14, 0.7], [x, 1.52, -2.55], c); box(s, [1.9, 1.15, 0.06], [x, 0.78, -2.77], '#ffe7b0', { glow: L.dark ? 0.85 : 0.1 }); }
    streetLamp(s, -2.3, -0.1, L); streetLamp(s, 3.2, -0.1, L); box(s, [0.34, 0.66, 0.34], [2.2, 0.45, -0.3], '#cf4338', { r: 0.07 }); if (L.neon) { pt(s, '#ff3fb0', 14, 9, -2.6, 2.4, 0.6); pt(s, '#2fd6ff', 14, 9, 2.6, 2.4, 0.6); }
  },
  rooftop(s, L, r) {
    floor(s, speck('#6a6e78', 120, 0.14, [5, 5]), 12, 12); for (const z of [-3.2]) box(s, [12, 0.7, 0.35], [0, 0.35, z], '#8d8a86'); for (const k of [-1, 1]) box(s, [0.35, 0.7, 10], [k * 5.6, 0.35, 1.5], '#8d8a86');
    for (let i = 0; i < 26; i++) { const h = 3 + r() * 8, x = -17 + (i % 13) * 2.8, z = -11 - Math.floor(i / 13) * 5 - r(); box(s, [2.3, h + 6, 2.3], [x, h / 2 - 5.4, z], ['#43506a', '#564a66', '#3f5d66'][i % 3], { r: 0.02, cast: false }); for (let y = 0; y < 6; y++) for (let k = -1; k < 2; k++) if (r() > 0.45) box(s, [0.32, 0.36, 0.04], [x + k * 0.65, h - 3 - y * 0.85, z + 1.17], '#ffd58a', { glow: L.dark ? 1.1 : 0.1, r: 0, cast: false }); }
    box(s, [1.4, 1, 1.1], [3.4, 0.5, -1.9], '#a8b0b6', { r: 0.05 }); for (let i = 0; i < 4; i++) box(s, [1.1, 0.07, 0.05], [3.4, 0.25 + i * 0.18, -1.33], '#6d767c'); const g = group(s, -3.9, 0, -2); for (const a of [-0.5, 0.5]) for (const c of [-0.5, 0.5]) box(g, [0.1, 1.2, 0.1], [a, 0.6, c], '#5a4636'); box(g, [1.4, 1.5, 1.4], [0, 1.9, 0], '#9a6a48', { r: 0.2, seg: 2 }); box(g, [1.5, 0.25, 1.5], [0, 2.75, 0], '#5a4636', { r: 0.1 });
  },
  laboratory(s, L) {
    room(s, { wall: '#3c4a5c', trim: '#8fa6b8', floorMap: tiles('#70808e', '#657583', [7, 12]), w: 10 });
    box(s, [7, 1, 0.9], [0, 0.5, -2.95], '#aebcc6', { rough: 0.35 }); for (const [x, c] of [[-2.8, '#58f0a8'], [-2, '#ff7ac0'], [-1.2, '#5ac8ff']]) { box(s, [0.35, 0.85, 0.35], [x, 1.45, -2.9], c, { glow: 0.9, r: 0.12, seg: 2 }); box(s, [0.4, 0.1, 0.4], [x, 1.03, -2.9], '#2a333d'); box(s, [0.4, 0.1, 0.4], [x, 1.92, -2.9], '#2a333d'); }
    for (const [x, w] of [[1.1, 1.7], [3, 1.4]]) { box(s, [w, 1.05, 0.08], [x, 2.5, -3.4], '#1b232c'); box(s, [w - 0.14, 0.9, 0.05], [x, 2.5, -3.35], '#1f6f86', { glow: 0.8 }); for (let i = 0; i < 5; i++) box(s, [w * 0.12, 0.15 + ((i * 37) % 50) / 100, 0.05], [x - w * 0.32 + i * w * 0.16, 2.35, -3.31], '#8ff0ff', { glow: 1, r: 0.01 }); } for (const k of [-1, 1]) { box(s, [1.1, 3, 1.1], [k * 4, 1.5, -2.5], '#73e0d0', { glow: 0.35, opacity: 0.45, r: 0.25, seg: 3 }); box(s, [1.3, 0.3, 1.3], [k * 4, 0.15, -2.5], '#2a333d'); } pt(s, '#62f0d0', 7, 7, -3, 2, -1.5);
  },
  cave(s, L, r) {
    floor(s, speck('#5a5260', 140, 0.28, [8, 8]), 30, 30); for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI, x = -Math.cos(a) * (4.6 + r()), z = 1 - Math.sin(a) * (5.5 + r()); box(s, [1.7 + r(), 2 + r() * 3.5, 1.7 + r()], [x, 1 + r() * 1.4, z], shade('#534a5c', (r() - 0.5) * 0.2), { r: 0.2, seg: 2, rot: [r() * 0.3, r() * 3, r() * 0.3] }); }
    for (let i = 0; i < 16; i++) { const h = 0.6 + r() * 1.7; box(s, [0.35, h, 0.35], [-4 + r() * 8, 5.2 - h / 2, -1 - r() * 4], '#494152', { r: 0.1 }); } box(s, [14, 1, 12], [0, 5.6, -3], '#3b3444', { r: 0 });
    for (const [x, z, c] of [[-2.8, -2.6, '#56e0ff'], [2.9, -2.2, '#c07aff'], [1, -4, '#56e0ff']]) { for (let i = 0; i < 4; i++) box(s, [0.2, 0.55 + r() * 0.7, 0.2], [x + (r() - 0.5) * 0.6, 0.35, z + (r() - 0.5) * 0.4], c, { glow: 1.1, r: 0.03, rot: [(r() - 0.5) * 0.8, 0.6, (r() - 0.5) * 0.9] }); pt(s, c, 7, 6, x, 0.9, z + 0.5); }
  },
  space(s, L, r) {
    const f = floor(s, speck('#9a86a8', 150, 0.25, [9, 9]), 50, 50); for (let i = 0; i < 9; i++) { const x = -7 + r() * 14, z = -1.8 - r() * 6; box(s, [1 + r(), 0.14, 1 + r()], [x, 0.03, z], '#7d6a8c', { r: 0.06, seg: 2, rot: [0, r(), 0] }); } for (let i = 0; i < 6; i++) box(s, [1 + r() * 2, 0.6 + r() * 1.6, 1.4], [-9 + i * 3.6, 0.3, -9 - r() * 3], '#85739a', { r: 0.25, seg: 2, rot: [0, r() * 2, 0.1] });
    const g = group(s, 2.9, 0, -3.4); box(g, [1.1, 2.3, 1.1], [0, 1.75, 0], '#f1ede4', { r: 0.2, seg: 3 }); box(g, [0.8, 0.5, 0.8], [0, 3.1, 0], '#e0523f', { r: 0.16, seg: 2 }); box(g, [0.45, 0.4, 0.45], [0, 3.5, 0], '#e0523f', { r: 0.12, seg: 2 }); box(g, [0.5, 0.5, 0.08], [0, 2.2, 0.56], '#62c6e8', { glow: 0.5, r: 0.12, seg: 3 }); for (const k of [-1, 1]) box(g, [0.35, 0.95, 0.7], [k * 0.65, 0.65, 0], '#e0523f', { r: 0.08, rot: [0, 0, k * 0.2] }); box(g, [0.7, 0.35, 0.7], [0, 0.45, 0], '#4a4f5a');
    const p = group(s, -4.5, 7.2, -17); p.rotation.z = 0.35; box(p, [3, 3, 3], [0, 0, 0], '#e8a45c', { r: 1.1, seg: 6, cast: false }); box(p, [3.05, 0.4, 3.05], [0, 0.3, 0], '#c97b48', { r: 0.19, seg: 4, cast: false }); box(p, [5.6, 0.07, 5.6], [0, 0, 0], '#f3dcae', { r: 0.03, cast: false, opacity: 0.75 });
  },
  cafe(s, L, r) {
    room(s, { wall: '#c98a63', trim: '#f3e6cf', floorMap: planks('#8a5c3c', [5, 9]), w: 9.6 }); box(s, [5.2, 1.15, 0.9], [-1.1, 0.57, -2.7], '#5a3a28'); box(s, [5.4, 0.12, 1.05], [-1.1, 1.2, -2.7], '#f0dfc0'); for (let i = 0; i < 6; i++) box(s, [0.76, 0.85, 0.05], [-3.25 + i * 0.86, 0.58, -2.22], '#6d4933', { r: 0.02 });
    box(s, [2.6, 1.5, 0.1], [-1.2, 3.15, -3.42], '#26302c', { r: 0.03 }); for (let i = 0; i < 8; i++) box(s, [0.5 + r() * 0.5, 0.07, 0.03], [-1.85 + (i % 2) * 1.25, 3.6 - Math.floor(i / 2) * 0.28, -3.35], i < 2 ? '#ffd27a' : '#efe9da', { r: 0.01, cast: false });
    box(s, [0.95, 0.7, 0.6], [-2.7, 1.6, -2.8], '#c8ccd0', { metal: 0.4, rough: 0.35, r: 0.08 }); box(s, [0.3, 0.12, 0.3], [-2.7, 1.34, -2.45], '#3a3a40'); for (let i = 0; i < 4; i++) box(s, [0.18, 0.2, 0.18], [-0.7 + i * 0.3, 1.36, -2.65], ['#f7f2e6', '#e07a5a', '#5f9c97', '#f2c14e'][i], { r: 0.04 }); windowOn(s, L, [3, 2.3, -3.44], 1.9, 2);
    for (const [x, z] of [[-3.3, -0.9], [3.1, -1.2]]) { box(s, [0.14, 0.9, 0.14], [x, 0.45, z], '#3a2c26'); box(s, [1.15, 0.09, 1.15], [x, 0.94, z], '#e6c79a', { r: 0.04 }); box(s, [0.2, 0.18, 0.2], [x + 0.2, 1.07, z], '#ffffff', { r: 0.04 }); for (const k of [-1, 1]) { box(s, [0.5, 0.08, 0.5], [x + k * 0.95, 0.52, z], '#b5553f'); box(s, [0.1, 0.5, 0.1], [x + k * 0.95, 0.26, z], '#3a2c26'); } }
    for (const x of [-3, -1, 1, 3]) { box(s, [0.03, 1.1, 0.03], [x, 4.45, -1.7], '#2a2422'); box(s, [0.42, 0.3, 0.42], [x, 3.8, -1.7], '#ffcf87', { glow: 1.3, r: 0.1, cast: false }); } pt(s, '#ffc078', 11, 8, 0, 3.5, -0.9);
  },
  shop(s, L, r) {
    room(s, { wall: '#eef1f4', trim: '#ffffff', floorMap: tiles('#f5f3ee', '#e4ded2', [6, 10]), w: 9.6 }); const pal = ['#ff8a5c', '#ffcf4a', '#4fb7a8', '#5f8fe0', '#e070a0', '#8a70d8'];
    for (const x of [-3.05, 0, 3.05]) { box(s, [2.5, 3.1, 0.12], [x, 1.6, -3.42], '#d9c4a2'); for (let k = 0; k < 4; k++) { box(s, [2.5, 0.08, 0.6], [x, 0.5 + k * 0.78, -3.15], '#f7ead2', { r: 0.02 }); for (let i = 0; i < 5; i++) { const h = 0.28 + r() * 0.28, w = 0.2 + r() * 0.16; box(s, [w, h, 0.26], [x - 0.98 + i * 0.49, 0.54 + k * 0.78 + h / 2, -3.1], pal[Math.floor(r() * 6)], { r: 0.05, seg: 2 }); } } }
    box(s, [1.9, 1.05, 0.8], [-3.2, 0.52, -1], '#4a6fb5'); box(s, [2, 0.1, 0.92], [-3.2, 1.1, -1], '#ffffff'); box(s, [0.5, 0.36, 0.3], [-3.4, 1.33, -1.05], '#2e333d'); box(s, [1.3, 0.7, 1], [3.3, 0.35, -1], '#e9dcc4'); for (let i = 0; i < 3; i++) box(s, [0.34, 0.3, 0.34], [2.95 + i * 0.36, 0.85, -1], pal[i * 2], { r: 0.06, seg: 2 });
    for (const x of [-2.4, 0, 2.4]) box(s, [1.5, 0.07, 0.3], [x, 4.5, -1.2], '#ffffff', { glow: 1.3, cast: false }); pt(s, '#ffffff', 8, 8, 0, 3.9, -0.6);
  },
  beach(s, L, r) {
    floor(s, speck(L.dark ? '#8f8674' : '#f0d6a0', 120, 0.14, [12, 12]), 60, 24, 6.5); const sea = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.MeshStandardMaterial({ color: L.dark ? '#1f4a6a' : '#38b2cf', roughness: 0.22 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.02, -25); s.add(sea); for (let i = 0; i < 12; i++) { const m = box(s, [3 + r() * 4, 0.05, 0.14], [-14 + r() * 28, 0.01, -6 - r() * 13], '#e6fbff', { cast: false, r: 0.02 }); m.userData.drift = 0.1 + r() * 0.1; } box(s, [60, 0.05, 0.45], [0, 0.01, -5.4], '#f3fdff', { cast: false });
    for (const [x, z, k] of [[-3.8, -3.4, 1], [4.3, -4.2, 1.2], [-6.8, -4.6, 1.15], [7.4, -3.2, 0.95]]) { const g = group(s, x, 0, z, r() * 3); g.scale.setScalar(k); for (let i = 0; i < 5; i++) box(g, [0.3 - i * 0.02, 0.72, 0.3 - i * 0.02], [i * i * 0.045, 0.34 + i * 0.68, 0], i % 2 ? '#a9784c' : '#99683f'); for (let i = 0; i < 7; i++) { const a = i * 0.9, f = group(g, 0.75, 3.55, 0, a); box(f, [1.3, 0.1, 0.4], [0.6, 0.05, 0], '#4fa857', { rot: [0, 0, -0.18] }); box(f, [0.85, 0.09, 0.3], [1.5, -0.27, 0], '#5fba64', { rot: [0, 0, -0.55] }); } }
    const u = group(s, 2.5, 0, -2.1); box(u, [0.08, 2.5, 0.08], [0, 1.25, 0], '#f5efe2'); for (let i = 0; i < 3; i++) box(u, [2.1 - i * 0.65, 0.2, 2.1 - i * 0.65], [0, 2.35 + i * 0.19, 0], i % 2 ? '#ffffff' : '#ff6f5c', { r: 0.07, seg: 2 }); box(u, [0.85, 0.06, 1.7], [-0.15, 0.04, 0.3], '#5aa7e0', { r: 0.02 }); box(s, [0.42, 0.42, 0.42], [-2.3, 0.2, -1.5], '#ffcf4a', { r: 0.19, seg: 4 });
  },
  stage(s, L) {
    const c = L.stage ?? '#3f6fb0'; floor(s, canvasTex(8, 8, (g) => { g.fillStyle = c; g.fillRect(0, 0, 8, 8); }), 60, 60); box(s, [4.6, 0.16, 3.4], [0, -0.07, -0.3], shade(c, 0.25), { r: 0.07, seg: 2 });
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) box(s, [0.7, 1 + i * 0.75, 0.7], [k * (2.3 + i * 0.8), 0.5 + i * 0.37, -3.2 - i * 0.55], shade(c, 0.08 + i * 0.06), { r: 0.12, seg: 2 });
  },
};
Object.assign(build, filipinoSets({ floor, room, speck, planks, tiles, texMat, pt, tree }));

/** Small things for hands and table tops. Origin is the bottom centre. */
export function item(g, name) {
  const B = (d, p, c, o) => box(g, d, p, c, { r: 0.02, ...o }), cup = (x) => { B([0.2, 0.17, 0.2], [x, 0.09, 0], '#e8a05c', { r: 0.03 }); for (let i = -2; i < 3; i++) B([0.016, 0.16, 0.01], [x + i * 0.042, 0.09, 0.1], '#c47a3c', { r: 0.003 }); B([0.27, 0.11, 0.27], [x, 0.21, 0], '#ff9ec0', { r: 0.05, seg: 3 }); B([0.19, 0.1, 0.19], [x, 0.29, 0], '#ffb6d0', { r: 0.045, seg: 3 }); B([0.1, 0.08, 0.1], [x, 0.36, 0], '#ffd0e0', { r: 0.035, seg: 3 }); B([0.07, 0.07, 0.07], [x, 0.42, 0], '#e0304a', { r: 0.033, seg: 4 }); for (const [a, b, c] of [[-0.09, 0.05, '#fff3a0'], [0.07, 0.02, '#8fe0ff'], [0.0, -0.03, '#ffffff'], [-0.02, 0.07, '#a0f0b0']]) B([0.035, 0.014, 0.014], [x + a, 0.25 + b, 0.13], c, { r: 0.005 }); };
  const sheet = (w, h, draw) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: canvasTex(512, Math.round((512 * h) / w), draw), roughness: 0.9 })); m.position.set(0, h / 2, 0.013); g.add(m); };
  switch (name) {
    case 'cupcake': cup(0); break;
    case 'cupcakes': B([0.66, 0.05, 0.36], [0, 0.02, 0], '#f4ead6'); for (const k of [-0.16, 0.16]) { const n = g.children.length; cup(k); for (const o of g.children.slice(n)) o.position.y += 0.045; } break;
    case 'envelope': B([0.46, 0.31, 0.02], [0, 0.155, 0], '#f3e3c0'); sheet(0.45, 0.3, (c, w, h) => { c.fillStyle = '#f6e8c8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9ab78'; c.lineWidth = 7; c.beginPath(); c.moveTo(0, 0); c.lineTo(w / 2, h * 0.58); c.lineTo(w, 0); c.stroke(); c.lineWidth = 4; c.strokeRect(3, 3, w - 6, h - 6); c.fillStyle = '#c8384a'; c.beginPath(); c.arc(w / 2, h * 0.56, 36, 0, 7); c.fill(); c.fillStyle = '#ef8a94'; c.font = '44px sans-serif'; c.textAlign = 'center'; c.fillText('♥', w / 2, h * 0.56 + 16); }); break;
    case 'letter': B([0.36, 0.46, 0.012], [0, 0.23, 0], '#fbf4e0', { r: 0.005 }); sheet(0.35, 0.45, (c, w, h) => { c.fillStyle = '#fdf6e4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4a5678'; c.lineWidth = 7; c.lineCap = 'round'; for (let l = 0; l < 5; l++) { c.beginPath(); const y = h * (0.22 + l * 0.14), e = w * (l === 4 ? 0.5 : 0.86); for (let x = w * 0.13; x < e; x += 7) c.lineTo(x, y + Math.sin(x * 0.17 + l) * 13 + Math.sin(x * 0.43) * 7); c.stroke(); } }); break;
    case 'list': B([0.34, 0.95, 0.012], [0, 0.47, 0], '#fbf4e0', { r: 0.005 }); sheet(0.33, 0.94, (c, w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); c.lineCap = 'round'; for (let l = 0; l < 13; l++) { const y = h * (0.06 + l * 0.072); c.strokeStyle = '#3a4670'; c.lineWidth = 13; c.beginPath(); for (let x = w * 0.1; x < w * 0.58; x += 9) c.lineTo(x, y + Math.sin(x * 0.17 + l * 2) * 12); c.stroke(); c.strokeStyle = '#d8433a'; c.beginPath(); for (let x = w * 0.7; x < w * 0.9; x += 9) c.lineTo(x, y + Math.sin(x * 0.2 + l) * 10); c.stroke(); } }); break;
    case 'long_list': { let p = g; for (let i = 0; i < 7; i++) { const q = group(p, 0, i ? 0.27 : 0.1, 0); if (i) q.userData.wave = i; box(q, [0.38, 0.28, 0.012], [0, 0.14, 0], '#fffaf0', { r: 0.004 }); for (let l = 0; l < 3; l++) for (const f of [0.009, -0.009]) { box(q, [0.17, 0.022, 0.004], [-0.06, 0.06 + l * 0.085, f], '#3a4670', { r: 0, cast: false }); box(q, [0.07, 0.022, 0.004], [0.11, 0.06 + l * 0.085, f], '#d8433a', { r: 0, cast: false }); } p = q; } break; }
    case 'bag': B([0.5, 0.42, 0.24], [0, 0.1, 0], '#3fb86a', { r: 0.05 }); for (let i = 0; i < 4; i++) B([0.51, 0.045, 0.25], [0, -0.05 + i * 0.1, 0], i % 2 ? '#ffd23f' : '#f06aa0', { r: 0.01 }); B([0.3, 0.05, 0.05], [0, 0.42, 0], '#2a8a4c'); for (const k of [-1, 1]) B([0.05, 0.14, 0.05], [k * 0.13, 0.35, 0], '#2a8a4c'); break;
    case 'pan': B([0.56, 0.5, 0.07], [0, 0.2, 0], '#3a3d46', { r: 0.03, metal: 0.4, rough: 0.35 }); B([0.46, 0.4, 0.03], [0, 0.2, 0.035], '#5a5e6a', { r: 0.01, metal: 0.4, rough: 0.35 }); B([0.1, 0.36, 0.06], [0, -0.2, 0], '#8a5226', { r: 0.02 }); break;
    case 'ladle': B([0.06, 0.4, 0.05], [0, -0.2, 0.08], '#9a5e2e'); B([0.17, 0.12, 0.15], [0, -0.38, 0.08], '#b87842', { r: 0.05, seg: 2 }); break;
    case 'photo': B([0.36, 0.42, 0.016], [0, 0.21, 0], '#ffffff', { r: 0.005 }); sheet(0.35, 0.41, (c, w, h) => { c.fillStyle = '#fffdf6'; c.fillRect(0, 0, w, h); c.fillStyle = '#efe4cc'; c.fillRect(w * 0.08, h * 0.07, w * 0.84, h * 0.72); }); break; // seen from behind
    case 'phone': B([0.2, 0.38, 0.03], [0, 0.19, 0], '#15161c', { r: 0.015 }); B([0.17, 0.33, 0.01], [0, 0.19, 0.016], '#8fe0ff', { glow: 1.1, r: 0.004 }); break;
    case 'coffee': B([0.18, 0.28, 0.18], [0, 0.14, 0], '#ffffff', { r: 0.04 }); B([0.19, 0.12, 0.19], [0, 0.14, 0], '#b5683f', { r: 0.04 }); B([0.2, 0.05, 0.2], [0, 0.3, 0], '#3a2c26'); break;
    case 'flowers': for (let i = 0; i < 7; i++) { const a = i * 0.9, d = i ? 0.11 : 0; B([0.02, 0.34, 0.02], [Math.cos(a) * d * 0.5, 0.17, Math.sin(a) * d * 0.5], '#4f9a55'); B([0.13, 0.11, 0.13], [Math.cos(a) * d, 0.37 + (i % 3) * 0.05, Math.sin(a) * d], ['#f0587a', '#ffd24c', '#ff9ec4', '#ffffff'][i % 4], { r: 0.045, seg: 2 }); } B([0.2, 0.2, 0.2], [0, 0.1, 0], '#e8f0f6'); break;
    case 'gift': B([0.34, 0.28, 0.34], [0, 0.14, 0], '#d8504a'); B([0.06, 0.29, 0.35], [0, 0.145, 0], '#ffd35c'); B([0.35, 0.29, 0.06], [0, 0.145, 0], '#ffd35c'); for (const k of [-1, 1]) B([0.13, 0.08, 0.06], [k * 0.06, 0.32, 0], '#ffd35c', { rot: [0, 0, k * 0.4] }); break;
    case 'book': B([0.3, 0.4, 0.07], [0, 0.2, 0], '#3f6fa8'); B([0.28, 0.37, 0.05], [0.014, 0.2, 0], '#fbf3d8', { r: 0.005 }); break;
    case 'parcel': B([0.46, 0.32, 0.36], [0, 0.16, 0], '#c69a64'); B([0.08, 0.325, 0.365], [0, 0.162, 0], '#e0c08c', { r: 0.005 }); break;
  }
}

export function prop(s, name, x, z, text) {
  const g = group(s, x, 0, z), B = (d, p, c, o) => box(g, d, p, c, o);
  switch (name) {
    case 'rolling_fruit': { const r = rng('fruit'); for (let i = 0; i < 11; i++) { const k = 0.15 + r() * 0.07, d = r() > 0.4 ? 1 : -1, m = B([k, k * 0.94, k], [d * (-2.6 + r() * 1.4), k / 2, -1.5 + r() * 2.6], ['#ffb52e', '#e0452f', '#5fb548', '#ff8a3c'][i % 4], { r: k * 0.45, seg: 3 }); m.userData.roll = { v: d * (1.1 + r() * 1.3), r: k / 2, hop: r() * 6 }; } break; }
    case 'stove': { B([1.15, 0.62, 0.62], [0, 0.31, 0], '#c98a50'); B([1.2, 0.06, 0.68], [0, 0.64, 0], '#8fd0c0'); B([0.9, 0.12, 0.5], [0, 0.73, 0], '#e8ecef', { metal: 0.3, rough: 0.4 }); for (const k of [-1, 1]) B([0.1, 0.1, 0.05], [k * 0.28, 0.73, 0.27], '#d8433a', { r: 0.04 }); B([0.5, 0.05, 0.4], [0.08, 0.81, 0], '#4f9fff', { glow: 1.5, cast: false }); B([0.56, 0.3, 0.46], [0.08, 0.98, 0], '#c8d0d6', { r: 0.1, seg: 3, metal: 0.5, rough: 0.3 }); for (const k of [-1, 1]) B([0.1, 0.06, 0.16], [0.08 + k * 0.31, 1.06, 0], '#3a3a42'); B([0.48, 0.03, 0.38], [0.08, 1.135, 0], '#e8903c', { r: 0.01 }); for (let i = 0; i < 3; i++) { const m = B([0.11, 0.2, 0.11], [0.3 + i * 0.07, 1.3 + i * 0.17, -0.05], '#fff0d0', { opacity: 0.34, r: 0.05, seg: 3, cast: false }); m.material = m.material.clone(); m.material.depthWrite = false; m.material.emissive = new THREE.Color('#ffcf8a'); m.material.emissiveIntensity = 0.6; m.userData.flame = 1.3 + i; } break; }
    case 'phone': B([0.5, 0.6, 0.5], [0, 0.3, 0], '#8a6748'); B([0.3, 0.03, 0.5], [0, 0.63, 0], '#15161c'); B([0.25, 0.03, 0.43], [0, 0.645, 0], '#8fe0ff', { glow: 1.3, r: 0.01 }); break;
    case 'cupcake': case 'envelope': { B([0.62, 0.08, 0.62], [0, 0.72, 0], '#a8734a'); B([0.12, 0.7, 0.12], [0, 0.35, 0], '#7c5334'); const q = group(g, 0, 0.76, 0); item(q, name); q.scale.setScalar(1.25); if (name === 'envelope') q.rotation.x = -0.25; break; }
    case 'lantern': B([0.34, 0.07, 0.34], [0, 0.04, 0], '#33363e'); B([0.24, 0.34, 0.24], [0, 0.25, 0], '#ffc866', { glow: 1.8, cast: false }); B([0.34, 0.08, 0.34], [0, 0.46, 0], '#33363e'); B([0.16, 0.1, 0.05], [0, 0.55, 0], '#33363e'); pt(s, '#ffb050', 9, 6, x, 0.6, z + 0.35); break;
    case 'door': B([1.5, 2.7, 0.16], [0, 1.35, 0], '#efe3cc'); B([1.2, 2.45, 0.2], [0, 1.23, 0.02], '#a8433a'); for (const y of [0.7, 1.75]) B([0.8, 0.75, 0.05], [0, y, 0.12], '#8f372f'); B([0.12, 0.12, 0.14], [0.44, 1.15, 0.17], '#ffd35c'); break;
    case 'chest': B([0.95, 0.45, 0.6], [0, 0.23, 0], '#8a5a34'); B([1, 0.28, 0.65], [0, 0.58, 0], '#9a6740', { r: 0.1, seg: 2 }); for (const k of [-0.34, 0.34]) B([0.1, 0.72, 0.68], [k, 0.37, 0], '#e0b04c'); B([0.16, 0.2, 0.06], [0, 0.46, 0.33], '#ffd35c'); break;
    case 'table': B([1.5, 0.1, 0.9], [0, 0.85, 0], '#b07a48'); for (const a of [-0.64, 0.64]) for (const c of [-0.34, 0.34]) B([0.1, 0.82, 0.1], [a, 0.41, c], '#8a5c34'); break;
    case 'chair': B([0.62, 0.1, 0.6], [0, 0.5, 0], '#c98a4c'); B([0.62, 0.72, 0.09], [0, 0.92, -0.26], '#c98a4c'); for (const a of [-0.25, 0.25]) for (const c of [-0.24, 0.24]) B([0.08, 0.5, 0.08], [a, 0.25, c], '#8a5c34'); break;
    case 'tree': tree(g, 0, 0, 0.9, '#4c9355', () => 0.3); break;
    case 'car': B([2.5, 0.55, 1.1], [0, 0.55, 0], '#e0b03c', { r: 0.14, seg: 2 }); B([1.35, 0.5, 1], [-0.1, 1.02, 0], '#e0b03c', { r: 0.14, seg: 2 }); B([1.15, 0.34, 1.03], [-0.1, 1.04, 0], '#35485a', { r: 0.05 }); for (const a of [-0.8, 0.8]) B([0.5, 0.5, 1.16], [a, 0.27, 0], '#23252b', { r: 0.16, seg: 2 }); B([0.05, 0.16, 0.25], [1.26, 0.6, 0.33], '#fff2c0', { glow: 1.4 }); break;
    case 'sign': case 'note': { const sg = name === 'sign', w = sg ? 1.25 : 0.6, h = sg ? 0.72 : 0.72, y = sg ? 1.25 : 0.95; if (sg) B([0.1, 1.5, 0.1], [0, 0.75, -0.06], '#6b4a33'); else B([0.5, 0.6, 0.4], [0, 0.3, 0], '#8a6748'); B([w, h, 0.08], [0, y, 0], sg ? '#c99558' : '#fbf3d8', { r: 0.03 }); const t = canvasTex(512, Math.round(512 * h / w), (c, W, H) => { c.fillStyle = sg ? '#c99558' : '#fbf3d8'; c.fillRect(0, 0, W, H); c.fillStyle = '#3a2417'; c.textAlign = 'center'; c.textBaseline = 'middle'; const words = (text || '').split(' '), lines = []; let fs = sg ? 120 : 110; c.font = `${fs}px Lilita`; for (const wd of words) { const last = lines.at(-1); if (last && c.measureText(`${last} ${wd}`).width < W * 0.88) lines[lines.length - 1] = `${last} ${wd}`; else lines.push(wd); } const wide = Math.max(1, ...lines.map((l) => c.measureText(l).width)); fs = Math.min(fs, fs * W * 0.88 / wide, H * 0.9 / Math.max(1, lines.length) / 1.1); c.font = `${fs}px Lilita`; lines.forEach((l, i) => c.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * fs * 1.1)); }); const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, h * 0.94), texMat(t)); m.position.set(0, y, 0.045); g.add(m); break; }
    case 'gift': B([0.7, 0.6, 0.7], [0, 0.3, 0], '#d8504a'); B([0.76, 0.14, 0.76], [0, 0.62, 0], '#e2635c'); B([0.14, 0.72, 0.78], [0, 0.36, 0], '#ffd35c'); B([0.78, 0.72, 0.14], [0, 0.36, 0], '#ffd35c'); for (const k of [-1, 1]) B([0.26, 0.18, 0.14], [k * 0.13, 0.78, 0], '#ffd35c', { r: 0.06, rot: [0, 0, k * 0.4] }); break;
    case 'book': B([0.55, 0.5, 0.45], [0, 0.25, 0], '#8a6748'); B([0.5, 0.12, 0.36], [0, 0.57, 0], '#3f6fa8'); B([0.46, 0.08, 0.37], [0.02, 0.57, 0.01], '#fbf3d8', { r: 0.01 }); break;
    case 'tv': B([1.3, 0.45, 0.5], [0, 0.23, 0], '#7a5236'); B([1.25, 0.85, 0.3], [0, 0.95, 0], '#2a2c34', { r: 0.07 }); B([1.05, 0.66, 0.05], [0, 0.97, 0.15], '#a8d8ff', { glow: 1.2 }); pt(s, '#9fd0ff', 5, 5, x, 1, z + 0.6); break;
    case 'bed': B([1.5, 0.4, 2.1], [0, 0.25, 0], '#7a5236'); B([1.45, 0.3, 2], [0, 0.56, 0], '#f2ecdf', { r: 0.1, seg: 2 }); B([1.5, 0.24, 1.3], [0, 0.66, 0.3], '#4f7fb0', { r: 0.09, seg: 2 }); break;
    case 'cake': B([0.9, 0.7, 0.9], [0, 0.35, 0], '#f2ead9'); B([0.66, 0.24, 0.66], [0, 0.84, 0], '#f08ab0', { r: 0.07, seg: 2 }); B([0.46, 0.2, 0.46], [0, 1.05, 0], '#fff3e0', { r: 0.06, seg: 2 }); for (const k of [-0.12, 0, 0.12]) { B([0.04, 0.16, 0.04], [k, 1.23, 0], '#62b6e8'); B([0.05, 0.07, 0.05], [k, 1.35, 0], '#ffc34c', { glow: 2 }); } break;
    case 'clock': B([0.62, 2, 0.4], [0, 1, 0], '#6b452e'); B([0.74, 0.16, 0.48], [0, 2.05, 0], '#57361f'); B([0.46, 0.46, 0.05], [0, 1.62, 0.2], '#fbf3d8', { r: 0.1, seg: 2 }); B([0.035, 0.17, 0.03], [0, 1.69, 0.24], '#222'); B([0.12, 0.035, 0.03], [0.05, 1.62, 0.24], '#222'); B([0.3, 0.8, 0.03], [0, 0.85, 0.2], '#2a1a12'); B([0.14, 0.14, 0.03], [0, 0.65, 0.23], '#ffd35c'); break;
    case 'mirror': B([1, 2.1, 0.12], [0, 1.1, 0], '#c79a4c', { r: 0.05 }); B([0.82, 1.9, 0.05], [0, 1.1, 0.06], '#a8c8d8', { rough: 0.08, metal: 0.7 }); break;
    case 'telescope': for (const a of [0, 2.1, 4.2]) B([0.06, 1, 0.06], [Math.cos(a) * 0.2, 0.48, Math.sin(a) * 0.2], '#6b4a33', { rot: [Math.sin(a) * -0.3, 0, Math.cos(a) * 0.3] }); B([0.24, 0.24, 1.1], [0, 1.15, 0], '#3f5f8f', { rot: [0.5, 0, 0], r: 0.06 }); B([0.3, 0.3, 0.2], [0, 1.42, -0.5], '#e0b04c', { rot: [0.5, 0, 0] }); break;
    case 'robot_toy': B([0.3, 0.3, 0.24], [0, 0.35, 0], '#62a8c8'); B([0.34, 0.26, 0.28], [0, 0.64, 0], '#8fc8de'); for (const k of [-1, 1]) { B([0.07, 0.07, 0.03], [k * 0.08, 0.66, 0.15], '#ffcf4c', { glow: 1.4 }); B([0.1, 0.2, 0.14], [k * 0.09, 0.1, 0], '#3f5f70'); B([0.08, 0.24, 0.1], [k * 0.2, 0.36, 0], '#3f5f70'); } break;
    case 'campfire': for (let i = 0; i < 4; i++) B([0.14, 0.14, 0.85], [0, 0.1, 0], '#5f4029', { rot: [0, i * 0.79, 0] }); for (const [a, b, h, c] of [[0, 0, 0.6, '#ff8a2c'], [0.1, 0.08, 0.42, '#ffc34c'], [-0.1, 0.03, 0.36, '#ff5a2c']]) { const f = B([0.24, h, 0.24], [a, 0.15 + h / 2, b], c, { glow: 2, r: 0.08, cast: false }); f.userData.flame = h; } pt(s, '#ff9a40', 16, 8, x, 0.9, z + 0.3); break;
    case 'globe': B([0.5, 0.6, 0.5], [0, 0.3, 0], '#8a6748'); B([0.3, 0.06, 0.3], [0, 0.63, 0], '#c79a4c'); { const q = B([0.5, 0.5, 0.5], [0, 0.98, 0], '#4a9fd0', { r: 0.2, seg: 4 }); q.userData.spin = 0.8; box(q, [0.24, 0.2, 0.06], [0.05, 0.05, 0.235], '#68b05a', { r: 0.02 }); box(q, [0.06, 0.24, 0.22], [0.235, -0.03, 0], '#68b05a', { r: 0.02 }); box(q, [0.22, 0.16, 0.06], [-0.05, 0, -0.235], '#68b05a', { r: 0.02 }); } break;
    case 'plant': B([0.42, 0.4, 0.42], [0, 0.2, 0], '#c8684a', { r: 0.06 }); for (let i = 0; i < 6; i++) { const a = i * 1.05; B([0.14, 0.75, 0.06], [Math.cos(a) * 0.16, 0.68, Math.sin(a) * 0.16], i % 2 ? '#4f9a55' : '#62b060', { r: 0.03, rot: [Math.sin(a) * 0.45, -a, -Math.cos(a) * 0.45] }); } break;
    case 'flowers': B([0.3, 0.45, 0.3], [0, 0.23, 0], '#8fc0e0', { r: 0.08, seg: 2 }); for (let i = 0; i < 7; i++) { const a = i * 0.9, d = i ? 0.17 : 0, h = 0.82 + (i % 3) * 0.08; B([0.03, 0.5, 0.03], [Math.cos(a) * d * 0.7, h - 0.25, Math.sin(a) * d * 0.7], '#4f9a55'); B([0.2, 0.17, 0.2], [Math.cos(a) * d, h, Math.sin(a) * d], ['#f0587a', '#ffd24c', '#ff9ec4', '#ffffff'][i % 4], { r: 0.07, seg: 2 }); } break;
    case 'coffee': B([0.5, 0.75, 0.5], [0, 0.38, 0], '#8a5c34'); B([0.26, 0.38, 0.26], [0, 0.95, 0], '#ffffff', { r: 0.05, seg: 2 }); B([0.275, 0.17, 0.275], [0, 0.94, 0], '#b5683f', { r: 0.05, seg: 2 }); B([0.29, 0.06, 0.29], [0, 1.16, 0], '#3a2c26', { r: 0.02 }); break;
    case 'laptop': B([0.95, 0.8, 0.7], [0, 0.4, 0], '#d8b384'); B([0.78, 0.04, 0.52], [0, 0.83, 0], '#c3c9d1', { r: 0.02 }); B([0.78, 0.52, 0.04], [0, 1.1, -0.27], '#c3c9d1', { r: 0.02, rot: [-0.16, 0, 0] }); B([0.7, 0.44, 0.02], [0, 1.1, -0.245], '#9fe0ff', { glow: 0.9, r: 0.01, rot: [-0.16, 0, 0] }); break;
    case 'shopping_bag': B([0.6, 0.7, 0.34], [0, 0.35, 0], '#ff7a5c', { r: 0.03 }); B([0.3, 0.2, 0.02], [0, 0.38, 0.175], '#fff3e0', { r: 0.01 }); for (const k of [-1, 1]) for (const a of [-0.13, 0.13]) B([0.03, 0.22, 0.03], [a, 0.8, k * 0.12], '#fff3e0'); for (const k of [-1, 1]) B([0.29, 0.03, 0.03], [0, 0.91, k * 0.12], '#fff3e0'); break;
    case 'box': B([0.85, 0.7, 0.75], [0, 0.35, 0], '#c69a64'); B([0.14, 0.72, 0.77], [0, 0.355, 0], '#e0c08c', { r: 0.01 }); break;
  }
  return g;
}

export const LIGHT = { // sky top/bottom, hemi sky/ground/intensity, key colour/intensity/direction, exposure
  day: { sky: ['#4f9fe0', '#cfeaf7'], hemi: ['#dff0ff', '#9a8f78', 1.5], key: ['#fff3da', 3.1, [4, 8, 6]], ex: 1, window: '#bfe6ff', windowGlow: 0.9, lampOn: 0, stage: '#4d8fd0' },
  sunset: { sky: ['#c2260f', '#ffb020'], hemi: ['#ffcf9a', '#8a5a48', 1.35], key: ['#ffc07a', 2.9, [4, 5, 7]], ex: 1, window: '#ffb040', windowGlow: 1.2, lampOn: 1, stage: '#f0702a' },
  dusk: { sky: ['#1c129c', '#d8489a'], hemi: ['#d3b8ff', '#5a4470', 1.35], key: ['#ffd0e0', 2.3, [-4, 6, 7]], ex: 1, window: '#b070e0', windowGlow: 1, lampOn: 1, stage: '#6a35b8' },
  golden_hour: { sky: ['#5a6fb0', '#ffb574'], hemi: ['#ffd8b8', '#7a5a5a', 1.1], key: ['#ffb066', 3.6, [6, 4, 4]], ex: 1, window: '#ffc27a', windowGlow: 1.1, lampOn: 0.4, stage: '#d98a4c' },
  dawn: { sky: ['#7f8fc8', '#ffd0c4'], hemi: ['#e8dcf4', '#75687a', 1.25], key: ['#ffd2b8', 2.3, [-6, 4, 4]], ex: 1, window: '#ffdcd0', windowGlow: 0.9, lampOn: 0.3, stage: '#b58fc0' },
  night: { sky: ['#0b1330', '#2f4674'], hemi: ['#7f9be0', '#2d2c44', 0.85], key: ['#a9c0ff', 1.5, [-4, 8, 5]], ex: 1.08, window: '#3a5690', windowGlow: 0.5, lampOn: 1, dark: true, stage: '#2c3f78' },
  moonlit: { sky: ['#0a1526', '#35577a'], hemi: ['#6f9cc8', '#1f2836', 0.62], key: ['#bfe0ff', 2.3, [5, 8, -1.5]], rim: true, ex: 1.05, window: '#7fb0e0', windowGlow: 0.9, lampOn: 0, dark: true, stage: '#2a4a68' },
  lamplight: { sky: ['#0c1020', '#2a2f4c'], hemi: ['#a890a0', '#3a2c2c', 0.55], key: ['#ffb068', 1.7, [-3, 5, 5]], ex: 1.05, window: '#24365e', windowGlow: 0.5, lampOn: 1.7, dark: true, stage: '#5a3f38' },
  storm: { sky: ['#141a26', '#48566a'], hemi: ['#8fa3b8', '#2f343c', 0.75], key: ['#b8cce0', 1.3, [-3, 8, 4]], ex: 1, window: '#5f7488', windowGlow: 0.45, lampOn: 0.8, dark: true, stage: '#3c4a5a' },
  neon: { sky: ['#160a30', '#5a2070'], hemi: ['#9a6ae0', '#203050', 0.75], key: ['#ff6ac8', 1.9, [-5, 5, 5]], fill: ['#2fd6ff', 1.9, [5, 4, 3]], ex: 1.05, window: '#7a3fd0', windowGlow: 0.9, lampOn: 0.7, dark: true, neon: true, stage: '#4a2480' },
  red_alert: { sky: ['#18060a', '#5a1414'], hemi: ['#a04848', '#260c10', 0.6], key: ['#ff4a3a', 2.4, [3, 7, 5]], ex: 1.05, window: '#8a1c1c', windowGlow: 0.8, lampOn: 0.4, dark: true, stage: '#5a1a1c' },
  golden_morning: { sky: ['#4fa4ee', '#ffdf9c'], hemi: ['#fff0d0', '#b08a6a', 1.25], key: ['#ffc86a', 3.5, [-5, 4.5, 6]], ex: 1, window: '#ffe2a8', windowGlow: 0.9, lampOn: 0.2, stage: '#e8b45c' },
  cool_morning: { sky: ['#8fc4ee', '#e0f2ff'], hemi: ['#e0f0ff', '#8fa4b8', 1.3], key: ['#d8ecff', 2.5, [-5, 6, 6]], ex: 1, window: '#eaf7ff', windowGlow: 1.2, lampOn: 0, stage: '#8fb8d8' },
  midday: { sky: ['#2f8fe8', '#c8ecff'], hemi: ['#ffffff', '#c8b898', 1.45], key: ['#fff6e0', 3.3, [2.5, 9, 5]], ex: 1, window: '#bfe6ff', windowGlow: 0.5, lampOn: 0, stage: '#5fa8e0' },
  studio: { sky: ['#f3c64c', '#ffe9a8'], hemi: ['#ffffff', '#d8b890', 1.7], key: ['#ffffff', 2.6, [3, 7, 7]], ex: 1, window: '#d8f0ff', windowGlow: 0.9, lampOn: 0, stage: '#f0b53c' },
};

export function buildSet(scene, name, lighting, seed, text) {
  const L = LIGHT[lighting], r = rng(seed), indoor = ['bedroom', 'living_room', 'hallway', 'kitchen', 'classroom', 'office', 'laboratory', 'cave', 'cafe', 'shop', 'filipino_kitchen', 'bathroom'].includes(name), inSpace = name === 'space';
  const sky = inSpace ? ['#05060f', '#2a2450'] : L.sky;
  scene.background = canvasTex(8, 512, (g) => { const q = g.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, sky[0]); q.addColorStop(0.75, sky[1]); q.addColorStop(1, sky[1]); g.fillStyle = q; g.fillRect(0, 0, 8, 512); });
  const hemi = new THREE.HemisphereLight(L.hemi[0], L.hemi[1], L.hemi[2] * 1.15); scene.add(hemi);
  const key = new THREE.DirectionalLight(L.key[0], L.key[1]); key.position.set(...L.key[2]); if (indoor && L.rim) key.position.z = 3; key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -6, right: 6, top: 7, bottom: -3, near: 0.5, far: 24 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 4; scene.add(key, key.target);
  const fill = L.fill ? new THREE.DirectionalLight(L.fill[0], L.fill[1]) : new THREE.DirectionalLight(L.dark ? '#7f9fff' : '#ffffff', L.dark ? 0.7 : 0.5); fill.position.set(...(L.fill?.[2] ?? [-L.key[2][0], 3, -4])); scene.add(fill);
  if (L.dark) { const face = new THREE.DirectionalLight('#dfe6ff', L.rim ? 1.25 : 0.8); face.position.set(0.5, 2.6, 9); scene.add(face, face.target); }
  build[name](scene, L, r, text);
  if ((L.dark || inSpace) && !indoor && name !== 'stage') { const n = 130; for (let i = 0; i < n; i++) { const m = box(scene, [0.1, 0.1, 0.02], [-26 + r() * 52, 6 + r() * 26, -34], '#ffffff', { glow: 1.2, r: 0, cast: false, receive: false }); m.scale.setScalar(0.5 + r() * 1.1); } if (!inSpace && lighting !== 'storm') box(scene, [2.4, 2.4, 0.5], [5.2, 12, -30], '#fff4d0', { glow: 1, r: 0.24, seg: 3, cast: false }); }
  if (!indoor && !L.dark && !inSpace && name !== 'stage') for (let i = 0; i < 6; i++) { const c = group(scene, -14 + i * 5.5 + r() * 2, 9 + r() * 5, -24); for (let k = 0; k < 3; k++) box(c, [2.4 - k * 0.5, 0.8, 1], [(k - 1) * 1.1, k % 2 ? 0.45 : 0, 0], '#ffffff', { r: 0.3, seg: 2, cast: false, receive: false, glow: 0.35 }); c.userData.drift = 0.12; }
  const fogC = sky[1]; scene.fog = new THREE.Fog(fogC, indoor ? 14 : 16, indoor ? 40 : 46);
  return { L, hemi, key, fill, indoor };
}

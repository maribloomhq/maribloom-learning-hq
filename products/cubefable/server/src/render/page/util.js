import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { THREE };
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export function rng(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => { h |= 0; h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Smooth deterministic wobble in about -1..1 */
export const wob = (t, s = 0) => (Math.sin(t * 1.7 + s * 5.1) + Math.sin(t * 2.9 + s * 2.3) * 0.6 + Math.sin(t * 5.3 + s) * 0.25) / 1.85;
export const shade = (hex, k) => { const c = new THREE.Color(hex); k < 0 ? c.multiplyScalar(1 + k) : c.lerp(new THREE.Color('#ffffff'), k); return `#${c.getHexString()}`; };

let round = 1;
/** Clay and similar looks soften every edge. */
export const setRound = (k) => { round = k; };
const geo = new Map(), mats = new Map();
export function mat(color, o = {}) {
  const key = JSON.stringify([color, o.rough, o.glow, o.metal, o.opacity]);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({
    color, roughness: o.rough ?? 0.78, metalness: o.metal ?? 0,
    emissive: o.glow ? color : '#000000', emissiveIntensity: o.glow ?? 0,
    transparent: o.opacity !== undefined, opacity: o.opacity ?? 1,
  }));
  return mats.get(key);
}
export function box(parent, [w, h, d], [x, y, z], color, o = {}) {
  const r = Math.min((o.r ?? 0.04) * round + (round > 1 && o.r !== 0 ? 0.02 : 0), w / 2.05, h / 2.05, d / 2.05), seg = round > 1 ? Math.max(3, o.seg ?? 1) : o.seg ?? 1;
  const k = [w, h, d, r, seg].join();
  if (!geo.has(k)) geo.set(k, r > 0 ? new RoundedBoxGeometry(w, h, d, seg, r) : new THREE.BoxGeometry(w, h, d));
  const m = new THREE.Mesh(geo.get(k), o.material ?? mat(color, o));
  m.position.set(x, y, z);
  if (o.rot) m.rotation.set(...o.rot);
  m.castShadow = o.cast ?? true; m.receiveShadow = o.receive ?? true;
  parent.add(m); return m;
}
export const group = (parent, x = 0, y = 0, z = 0, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent?.add(g); return g; };
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

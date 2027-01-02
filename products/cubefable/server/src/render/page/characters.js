import { THREE, box, group, shade, clamp, lerp, ease, easeOut, wob, rng, canvasTex } from './util.js';

const BUILDS = {
  kid: { s: 0.8, w: 0.95, leg: 0.4, torso: 0.52, head: 1.1 },
  average: { s: 1, w: 1, leg: 0.5, torso: 0.62, head: 1 },
  tall: { s: 1.08, w: 0.92, leg: 0.68, torso: 0.72, head: 0.92 },
  broad: { s: 1.05, w: 1.28, leg: 0.44, torso: 0.7, head: 1 },
};
// The bold look: wide shoulders and a small head. Head parts are modelled at full size, then scaled by `head`.
const BOLD = {
  kid: { s: 0.84, w: 1.2, leg: 0.56, torso: 0.64, head: 0.74 },
  average: { s: 1, w: 1.24, leg: 0.74, torso: 0.78, head: 0.64 },
  tall: { s: 1.1, w: 1.18, leg: 0.86, torso: 0.82, head: 0.6 },
  broad: { s: 1.05, w: 1.5, leg: 0.7, torso: 0.82, head: 0.64 },
};
// The toy look: the bold parts on short bodies with big heads.
const TOY = {
  kid: { s: 0.86, w: 1.06, leg: 0.36, torso: 0.5, head: 1.02 },
  average: { s: 0.98, w: 1.14, leg: 0.5, torso: 0.62, head: 0.94 },
  tall: { s: 1.02, w: 1.1, leg: 0.64, torso: 0.68, head: 0.9 },
  broad: { s: 1, w: 1.36, leg: 0.5, torso: 0.66, head: 0.92 },
};
/** How far a running figure has gone sideways. The camera uses it to keep up. */
export const travel = (action, t, dur, label = 0, camera = false) => {
  if (action === 'show_off') { const stop = Math.max(0.4, label - 0.6), go = label + 1.4; return t < stop ? -2.1 * (1 - t / stop) : t > go && !camera ? 7 * (t - go) ** 1.4 : 0; }
  if (action === 'tearful_hug') { const run = label + 1.5; return 0.75 * (1 - ease((t - run) / 0.28)) + (camera ? 0 : 0.1 * Math.sin(Math.PI * clamp((t - run + 0.3) / 0.3))); }
  const m = /(run|sprint)_(left|right)$/.exec(action); return m ? (m[2] === 'left' ? -1 : 1) * (t - dur / 2) * (m[1] === 'sprint' ? 4 : 2.5) : 0;
};
/** Acted-out moments change the face along the way. t runs from scene start, L is when the forehead words arrive. */
export const acted = (action, t, L, e) => ({
  yawn_shock: () => (t < L - 0.38 ? 'yawn' : t < L ? 'sleepy' : 'surprised'), show_off: () => (t < L ? 'smug' : 'scared'),
  wave_then_shy: () => (t < L + 0.15 ? 'happy' : t < L + 0.95 ? 'embarrassed' : 'whistle'), tearful_hug: () => (t < L ? 'neutral' : t < L + 1.75 ? 'trembling' : 'touched'),
}[action]?.() ?? e);
export const FACES = { // brow lift, brow tilt (+ = worried), eye openness, pupil scale, mouth curve, resting gape
  neutral: [0, 0, 1, 1, 0.12, 0], happy: [0.15, 0.1, 0.95, 1.1, 0.9, 0.1], excited: [0.5, 0.1, 1.18, 1.2, 1, 0.4],
  sad: [0.1, 0.75, 0.75, 1.05, -0.7, 0], worried: [0.3, 0.6, 1.02, 0.9, -0.35, 0], scared: [0.7, 0.6, 1.3, 0.55, -0.5, 0.35],
  surprised: [0.9, 0, 1.32, 0.8, 0, 0.6], angry: [-0.5, -0.8, 0.78, 0.85, -0.6, 0], smug: [0.1, -0.25, 0.62, 1, 0.6, 0],
  sleepy: [-0.1, 0.25, 0.32, 1, 0, 0], determined: [-0.35, -0.5, 0.85, 0.95, 0.05, 0],
  yawn: [0.5, 0.3, 0.15, 1, 0, 0.95], whistle: [0.5, 0.1, 0.8, 1, 0, 0], unimpressed: [-0.35, -0.12, 0.95, 1, -0.3, 0], trembling: [0.35, 0.85, 1.05, 1.1, -0.5, 0], content: [0.25, 0.25, 0.3, 1, 0.9, 0],
  playful: [0.05, -0.1, 0.95, 1, 0.95, 0], embarrassed: [0.35, 0.6, 0.72, 1, -0.3, 0], touched: [0.3, 0.45, 0.3, 1, 0.85, 0],
};

export function buildCharacter(spec, look) {
  const bold = look !== 'toon', toy = look === 'toy', B = (toy ? TOY : bold ? BOLD : BUILDS)[spec.build], shadeKind = spec.kind === 'shade', robot = spec.kind === 'robot', critter = spec.kind === 'critter';
  const skin = shadeKind ? '#08080d' : spec.skin;
  const top = shadeKind ? '#0a0a10' : spec.top_color, bottom = shadeKind ? '#08080d' : spec.bottom_color;
  const so = { rough: shadeKind ? 1 : robot ? 0.35 : 0.7, metal: robot ? 0.35 : 0 };
  const leg = B.leg * (shadeKind ? 1.8 : 1), torsoH = B.torso * (shadeKind ? 1.35 : 1), armLen = (shadeKind ? 0.95 : bold ? 0.66 : 0.52) * (torsoH / 0.62) ** 0.5;
  const root = group(null), body = group(root), hip = group(body, 0, leg, 0), acc = spec.accent_color;
  root.scale.setScalar(B.s);
  const tw = 0.66 * B.w * (shadeKind ? 0.85 : 1), td = bold ? 0.46 : 0.42, wear = bold && !shadeKind && !robot ? fabric(spec) : {};

  // torso: slightly tapered stack gives these figures their own outline
  const torso = group(hip);
  box(torso, [tw, torsoH * 0.62, td], [0, torsoH * 0.66, 0], top, { r: 0.09, seg: 3, ...so, material: wear.body });
  box(torso, [tw * 0.9, torsoH * 0.5, td * 0.94], [0, torsoH * 0.25, 0], spec.outfit === 'overalls' ? bottom : top, { r: 0.07, seg: 2, ...so, material: spec.outfit === 'overalls' ? undefined : wear.body });
  const fz = td / 2;
  if (spec.outfit === 'apron') { box(torso, [tw * 0.66, torsoH * 0.5, 0.03], [0, torsoH * 0.62, fz + 0.012], bottom, { r: 0.02 }); box(torso, [tw * 0.96, torsoH * 0.62, 0.05], [0, torsoH * 0.04, fz + 0.035], bottom, { r: 0.03 }); box(torso, [tw * 0.4, 0.15, 0.03], [0, torsoH * 0.12, fz + 0.065], shade(bottom, -0.16), { r: 0.02 }); box(torso, [tw * 1.03, 0.06, td * 1.06], [0, torsoH * 0.34, 0], shade(bottom, -0.2), { r: 0.02 }); for (const s of [-1, 1]) box(torso, [0.06, torsoH * 0.3, 0.03], [s * tw * 0.27, torsoH * 0.9, fz + 0.012], bottom, { r: 0.01 }); }
  if (toy && spec.outfit === 'dress') box(torso, [tw * 1.5, 0.24, td * 1.7], [0, -0.26, 0], bottom, { r: 0.05 });
  if (!shadeKind) {
    if (spec.outfit === 'hoodie') { box(torso, [tw * 0.55, 0.16, 0.06], [0, 0.2, fz], shade(top, -0.18), { r: 0.03 }); box(torso, [tw * 0.98, 0.14, td * 1.08], [0, torsoH * 0.97, -0.02], shade(top, -0.12), { r: 0.06, seg: 2 }); if (!bold || !spec.emblem || spec.emblem === 'none') { box(torso, [0.025, 0.2, 0.02], [0.07, torsoH * 0.72, fz + 0.01], acc, { r: 0.01 }); box(torso, [0.025, 0.16, 0.02], [-0.07, torsoH * 0.74, fz + 0.01], acc, { r: 0.01 }); } }
    if (spec.outfit === 'suit' || spec.outfit === 'coat') { box(torso, [0.2, torsoH * 0.55, 0.03], [0, torsoH * 0.68, fz], '#f4f1ea', { r: 0.01 }); box(torso, [0.075, torsoH * 0.46, 0.03], [0, torsoH * 0.66, fz + 0.02], acc, { r: 0.01 }); for (const s of [-1, 1]) box(torso, [0.1, torsoH * 0.6, 0.04], [s * 0.13, torsoH * 0.68, fz + 0.01], shade(top, 0.1), { r: 0.01, rot: [0, 0, s * 0.12] }); }
    if (spec.outfit === 'coat') box(torso, [tw * 1.08, 0.34, td * 1.1], [0, -0.08, 0], shade(top, -0.06), { r: 0.05 });
    if (spec.outfit === 'dress') { box(torso, [tw * 1.15, 0.2, td * 1.25], [0, 0.06, 0], toy ? bottom : top, { r: 0.05 }); box(torso, [tw * 1.35, 0.2, td * 1.5], [0, -0.1, 0], toy ? bottom : top, { r: 0.05 }); box(torso, [tw * 0.94, 0.07, td], [0, 0.2, 0], acc, { r: 0.02 }); }
    if (spec.outfit === 'overalls') { box(torso, [tw * 0.6, torsoH * 0.42, 0.05], [0, torsoH * 0.55, fz], bottom, { r: 0.02 }); for (const s of [-1, 1]) { box(torso, [0.09, torsoH * 0.34, td * 1.05], [s * tw * 0.26, torsoH * 0.86, 0], bottom, { r: 0.02 }); box(torso, [0.06, 0.06, 0.03], [s * tw * 0.24, torsoH * 0.72, fz + 0.03], acc, { r: 0.02 }); } }
    if (spec.outfit === 'uniform') { box(torso, [tw * 1.02, 0.09, td * 1.04], [0, 0.05, 0], '#22242c', { r: 0.02 }); box(torso, [0.1, 0.07, 0.03], [0, 0.05, fz + 0.02], acc, { r: 0.01 }); for (const s of [-1, 1]) box(torso, [0.16, 0.05, td * 0.8], [s * tw * 0.4, torsoH * 0.98, 0], acc, { r: 0.02 }); box(torso, [0.13, 0.13, 0.02], [tw * 0.24, torsoH * 0.72, fz + 0.01], shade(top, -0.2), { r: 0.02 }); }
    if (spec.outfit === 'tee' && !bold) box(torso, [tw * 1.01, 0.09, td * 1.01], [0, torsoH * 0.52, 0], acc, { r: 0.02 });
    if (robot) { box(torso, [0.3, 0.2, 0.03], [0, torsoH * 0.62, fz + 0.01], '#15202b', { r: 0.03 }); for (let i = 0; i < 3; i++) box(torso, [0.05, 0.05, 0.03], [-0.08 + i * 0.08, torsoH * 0.62, fz + 0.025], acc, { glow: 1.4, r: 0.02 }); }
  }

  if (spec.pattern === 'trim') { box(torso, [tw * 1.02, 0.08, td * 1.04], [0, 0.03, 0], acc, { r: 0.03 }); box(torso, [tw * 1.0, 0.07, td * 1.12], [0, torsoH * 0.93, 0], acc, { r: 0.03 }); }
  if (bold && !shadeKind) { // collar and chest picture
    box(torso, [0.34, 0.07, td * 0.96], [0, torsoH * 0.97, 0], spec.outfit === 'suit' || spec.outfit === 'coat' ? '#f4f1ea' : shade(top, -0.22), { r: 0.03, seg: 2 });
    if (spec.emblem && spec.emblem !== 'none') { const e = new THREE.Mesh(new THREE.PlaneGeometry(...(spec.emblem === 'question' ? [0.27, 0.27] : [0.4, 0.4])), new THREE.MeshStandardMaterial({ map: emblemTex(spec.emblem, acc), transparent: true, roughness: 0.8 })); e.position.set(0, torsoH * (spec.emblem === 'question' ? 0.7 : 0.62), fz + 0.02); torso.add(e); }
  }
  const legs = [-1, 1].map((s) => {
    const p = group(body, s * tw * 0.25, leg, 0);
    box(p, [tw * (bold ? 0.46 : 0.4), leg * 0.84, bold ? 0.38 : 0.3], [0, -leg * 0.4, 0], spec.outfit === 'dress' ? skin : spec.outfit === 'apron' ? shade(top, -0.45) : bottom, { r: 0.05, seg: 2, ...so });
    if (spec.outfit === 'jersey') box(p, [tw * 0.44, leg * 0.42, 0.36], [0, -leg * 0.66, 0], skin, { r: 0.05, seg: 2 });
    if (spec.outfit === 'jersey') box(p, [tw * 0.5, leg * 0.52, 0.42], [0, -leg * 0.2, 0], bottom, { r: 0.05, seg: 2 });
    if (bold && !shadeKind) box(p, [tw * 0.5, 0.05, 0.54], [0, -leg + 0.025, 0.06], '#f4f1ea', { r: 0.02 });
    box(p, [tw * (bold ? 0.48 : 0.44), 0.15, bold ? 0.5 : 0.42], [0, -leg + (bold ? 0.115 : 0.075), 0.05], shadeKind ? skin : shade(acc, -0.35), { r: 0.06, seg: 2 });
    return p;
  });
  const arms = [-1, 1].map((s) => {
    const sh = group(torso, s * (tw / 2 + (bold ? 0.14 : 0.085)), torsoH * 0.88, 0), aw = shadeKind ? 0.13 : bold ? 0.31 : 0.19;
    box(sh, [aw, armLen * 0.55, aw + 0.03], [0, -armLen * 0.22, 0], spec.outfit === 'jersey' ? skin : spec.outfit === 'overalls' ? shade(top, -0.05) : top, { r: 0.06, seg: 2, ...so, material: wear.sleeve });
    const el = group(sh, 0, -armLen * 0.46, 0);
    box(el, [aw * 0.92, armLen * 0.45, aw * 0.98], [0, -armLen * 0.18, 0], ['tee', 'dress', 'jersey'].includes(spec.outfit) ? skin : shade(top, -0.07), { r: 0.05, seg: 2, ...so, material: wear.sleeve && (spec.outfit !== 'tee' || spec.pattern === 'striped_sleeves') && spec.outfit !== 'dress' ? wear.sleeve : undefined });
    box(el, [aw * 1.15, 0.19, aw * 1.15], [0, -armLen * 0.46, 0], robot ? acc : skin, { r: 0.07, seg: 2, ...so });
    if (spec.pattern === 'trim') box(el, [aw * 1.02, 0.07, aw * 1.08], [0, -armLen * 0.34, 0], acc, { r: 0.03 });
    if (spec.accessories.includes('watch') && s < 0) { box(el, [aw * 1.24, 0.08, aw * 1.26], [0, -armLen * 0.33, 0], '#ffc62e', { metal: 0.45, rough: 0.25, r: 0.03 }); box(el, [0.17, 0.15, 0.06], [0, -armLen * 0.33, aw * 0.63], '#ffe28a', { glow: 0.25, r: 0.05, seg: 2 }); }
    if (!shadeKind) box(el, [0.07, 0.1, 0.07], [-s * aw * 0.55, -armLen * 0.43, 0.05], robot ? acc : skin, { r: 0.03, ...so });
    return { sh, el, s };
  });

  // head
  const hs = bold && !shadeKind ? B.head : 1, hk = bold && !shadeKind ? 1 : bold ? 1 : B.head; // hs scales finished head parts, hk sizes them
  const hw = 0.96 * hk * (shadeKind ? 0.62 : 1), hh = (bold ? 0.88 : 0.82) * hk * (shadeKind ? 0.95 : 1), hd = 0.82 * hk * (shadeKind ? 0.7 : 1);
  const neck = group(torso, 0, torsoH * 0.98, 0), head = group(neck, 0, (hh / 2) * hs + (bold ? 0.03 : 0.015), 0); head.scale.setScalar(hs);
  box(head, [hw, hh, hd], [0, 0, 0], skin, { r: bold ? 0.24 * hk : 0.17 * B.head, seg: 5, ...so });
  const H = spec.hair_color, hr = { r: 0.07, seg: 2, rough: 0.9 };
  const cap = (h = 0.2, c = H) => box(head, [hw * 1.07, h, hd * 1.07], [0, hh / 2 - h * 0.22, -0.01], c, { ...hr, r: 0.09 });
  const back = (h, c = H) => box(head, [hw * 1.05, h, 0.16], [0, hh / 2 - h / 2, -hd / 2 + 0.01], c, hr);
  if (!(bold && !shadeKind && tufts(head, spec, hw, hh, hd, cap, back, toy)) && !shadeKind) switch (spec.hair) {
    case 'flame': case 'shaggy': case 'short': cap(); back(0.62); box(head, [hw * 0.62, 0.15, 0.13], [-hw * 0.14, hh * 0.41, hd / 2], H, { ...hr, rot: [0, 0, 0.14] }); box(head, [hw * 0.34, 0.13, 0.12], [hw * 0.3, hh * 0.42, hd / 2], H, { ...hr, rot: [0, 0, -0.2] }); break;
    case 'bob': cap(0.24); back(0.78); for (const s of [-1, 1]) box(head, [0.14, 0.66, hd * 0.86], [s * hw * 0.5, 0.02, -0.06], H, hr); box(head, [hw * 0.92, 0.17, 0.12], [0, hh * 0.37, hd / 2], H, hr); break;
    case 'long': cap(0.24); back(1.35); for (const s of [-1, 1]) box(head, [0.14, 1.05, hd * 0.62], [s * hw * 0.5, -0.14, -0.14], H, hr); box(head, [hw * 0.5, 0.18, 0.12], [-hw * 0.24, hh * 0.38, hd / 2], H, { ...hr, rot: [0, 0, 0.25] }); box(head, [hw * 0.44, 0.16, 0.12], [hw * 0.27, hh * 0.39, hd / 2], H, { ...hr, rot: [0, 0, -0.25] }); break;
    case 'bun': cap(); back(0.5); box(head, [0.38, 0.34, 0.38], [0, hh / 2 + 0.2, -0.12], H, { r: 0.14, seg: 3 }); box(head, [0.3, 0.07, 0.3], [0, hh / 2 + 0.06, -0.12], acc, { r: 0.03 }); box(head, [hw * 0.7, 0.13, 0.12], [-0.08, hh * 0.42, hd / 2], H, { ...hr, rot: [0, 0, 0.12] }); break;
    case 'spiky': cap(0.16); back(0.45); { const r = rng(spec.id); for (let i = 0; i < 9; i++) box(head, [0.2, 0.34, 0.2], [-hw * 0.4 + (i % 3) * hw * 0.4, hh / 2 + 0.07, -hd * 0.34 + Math.floor(i / 3) * hd * 0.36], H, { r: 0.05, rot: [0.5 - Math.floor(i / 3) * 0.1, 0, 0.35 - (i % 3) * 0.35 + r() * 0.2] }); } break;
    case 'curly': { const r = rng(spec.id); for (let i = 0; i < 30; i++) { const a = r() * 6.28, u = r(); const x = Math.cos(a) * hw * 0.5 * Math.sqrt(u), z = Math.sin(a) * hd * (toy ? 0.4 : 0.5) * Math.sqrt(u) - (toy ? 0.06 : 0); box(head, [0.27, 0.25, 0.27], [x, hh / 2 + 0.06 - u * 0.1 + r() * 0.06, z], H, { r: 0.1, seg: 2, rot: [r(), r(), r()] }); } for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box(head, [0.22, 0.24, 0.24], [s * hw * 0.5, 0.26 - i * 0.18, -0.06 - i * 0.07], H, { r: 0.09, seg: 2, rot: [i, i, 0] }); back(0.82); } break;
    case 'ponytail': cap(); back(0.45); box(head, [0.2, 0.16, 0.2], [0, hh * 0.32, -hd / 2 - 0.13], acc, { r: 0.05 }); box(head, [0.26, 0.72, 0.22], [0, -0.06, -hd / 2 - 0.26], H, { r: 0.09, seg: 2, rot: [0.25, 0, 0] }); box(head, [hw * 0.8, 0.14, 0.12], [0.06, hh * 0.41, hd / 2], H, { ...hr, rot: [0, 0, -0.1] }); break;
    case 'helmet': box(head, [hw * 1.2, hh * 0.5, hd * 1.2], [0, hh * 0.47, -0.03], acc, { r: 0.2, seg: 4 }); box(head, [hw * 1.16, hh * 0.7, hd * 0.7], [0, hh * 0.15, -hd * 0.27], acc, { r: 0.12, seg: 3 }); box(head, [hw * 1.22, 0.1, hd * 1.22], [0, hh * 0.27, -0.03], shade(acc, -0.35), { r: 0.04 }); box(head, [hw * 1.0, 0.13, 0.1], [0, hh * 0.44, hd * 0.58], '#20242e', { r: 0.03 }); box(head, [0.2, 0.1, hd * 1.0], [0, hh * 0.72, -0.03], '#ffffff', { r: 0.06, seg: 2 }); break;
    case 'slick': cap(0.2); back(0.6); for (let i = 0; i < 6; i++) box(head, [hw * 0.175, 0.13, hd * 1.06], [(i - 2.5) * hw * 0.17, hh / 2 + 0.07 - Math.abs(i - 2.5) * 0.014, -0.03], i % 2 ? H : shade(H, 0.14), { r: 0.06, seg: 3, rough: 0.25, rot: [0.09, 0, 0] }); for (const s of [-1, 1]) box(head, [0.06, 0.28, hd * 0.55], [s * hw * 0.51, hh * 0.24, -0.1], H, { r: 0.02 }); break;
    case 'bandana': back(0.5); box(head, [hw * 1.08, 0.3, hd * 1.08], [0, hh / 2 - 0.03, -0.01], acc, { r: 0.12, seg: 3 }); box(head, [hw * 1.1, 0.07, hd * 1.1], [0, hh / 2 - 0.16, -0.01], shade(acc, -0.2), { r: 0.03 }); for (let i = 0; i < 8; i++) box(head, [0.07, 0.07, 0.02], [(i % 4 - 1.5) * hw * 0.24 + (i > 3 ? 0.06 : 0), hh / 2 - 0.07 + (i > 3 ? 0.11 : 0), hd * 0.545 - (i > 3 ? 0.05 : 0)], '#ffffff', { r: 0.03, cast: false }); for (const s of [-1, 1]) box(head, [0.2, 0.12, 0.07], [hw * 0.45 + s * 0.02, hh * 0.3 + s * 0.09, -hd * 0.56], acc, { r: 0.03, rot: [0, 0, s * 0.5] }); break;
    case 'cap': box(head, [hw * 1.08, 0.26, hd * 1.08], [0, hh / 2 - 0.01, 0], acc, { r: 0.1, seg: 3 }); box(head, [hw * 0.8, 0.06, 0.34], [0, hh / 2 - 0.1, hd / 2 + 0.17], shade(acc, -0.15), { r: 0.03 }); back(0.5); break;
    case 'beanie': box(head, [hw * 1.08, 0.3, hd * 1.08], [0, hh / 2 + 0.02, 0], acc, { r: 0.13, seg: 3 }); box(head, [hw * 1.12, 0.12, hd * 1.12], [0, hh / 2 - 0.12, 0], shade(acc, -0.2), { r: 0.05 }); box(head, [0.2, 0.18, 0.2], [0, hh / 2 + 0.24, 0], '#f4f1ea', { r: 0.08, seg: 2 }); back(0.55); break;
    case 'hood': box(head, [hw * 1.16, 0.2, hd * 1.14], [0, hh / 2 + 0.01, -0.03], top, { r: 0.09, seg: 2 }); box(head, [hw * 1.14, hh * 0.98, 0.2], [0, 0, -hd / 2], top, { r: 0.08 }); for (const s of [-1, 1]) box(head, [0.14, hh * 0.98, hd * 0.95], [s * (hw / 2 + 0.03), 0, -0.05], top, { r: 0.06 }); break;
  }
  if (critter) {
    const e = spec.ears ?? 'cat', inner = shade(skin, 0.45);
    for (const s of [-1, 1]) {
      const sz = { cat: [0.26, 0.3, 0.12], bear: [0.26, 0.24, 0.14], fox: [0.33, 0.34, 0.12], bunny: [0.2, 0.72, 0.13] }[e];
      const g = group(head, s * hw * (e === 'bunny' ? 0.22 : 0.34), hh / 2 + sz[1] * 0.33, -0.05); g.rotation.z = -s * (e === 'bunny' ? 0.1 : 0.22);
      box(g, sz, [0, 0, 0], skin, { r: e === 'bear' ? 0.11 : 0.05, seg: 2 }); box(g, [sz[0] * 0.55, sz[1] * 0.6, 0.03], [0, -0.02, sz[2] / 2], inner, { r: 0.02 });
    }
    box(torso, [0.16, 0.16, 0.5], [0, 0.12, -0.42], skin, { r: 0.07, seg: 2, rot: [0.5, 0, 0] }); box(torso, [0.2, 0.2, 0.2], [0, 0.27, -0.66], e === 'fox' ? '#fff6ea' : skin, { r: 0.09, seg: 2 });
    box(head, [hw * 0.42, hh * 0.25, 0.12], [0, -hh * 0.2, hd / 2], shade(skin, 0.5), { r: 0.06, seg: 2 }); 
  }
  const fy = toy ? -0.1 * hh : 0; // toys have a tall forehead, so the face sits lower
  const A = new Set(spec.accessories); let shades = null;
  if (A.has('round_glasses')) { for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.02, 10, 32), new THREE.MeshStandardMaterial({ color: '#7a5230', roughness: 0.4 })); m.position.set(s * hw * 0.195, 0.03 + fy, hd / 2 + 0.05); head.add(m); box(head, [0.03, 0.035, hd * 0.5], [s * (hw / 2 + 0.005), 0.06 + fy, hd * 0.25], '#7a5230', { r: 0.01 }); } box(head, [0.07, 0.03, 0.04], [0, 0.05 + fy, hd / 2 + 0.05], '#7a5230', { r: 0.01 }); }
  if (A.has('sunglasses')) { shades = group(head); for (const s of [-1, 1]) { box(shades, [hw * 0.37, 0.25, 0.07], [s * hw * 0.205, 0.02 + fy, hd / 2 + 0.045], '#15151c', { r: 0.07, seg: 3, rough: 0.15 }); box(shades, [hw * 0.1, 0.035, 0.01], [s * hw * 0.205 - 0.06, 0.08 + fy, hd / 2 + 0.083], '#9fb4d8', { glow: 0.5, r: 0.01, rot: [0, 0, 0.5] }); box(shades, [0.035, 0.05, hd * 0.6], [s * (hw / 2 + 0.01), 0.06 + fy, hd * 0.2], '#15151c', { r: 0.01 }); } box(shades, [0.1, 0.05, 0.05], [0, 0.07 + fy, hd / 2 + 0.05], '#15151c', { r: 0.02 }); }
  if (A.has('glasses')) { for (const s of [-1, 1]) { const g = group(head, s * hw * 0.225, 0.02, hd / 2 + 0.05); for (const [w, h, x, y] of [[0.34, 0.035, 0, 0.16], [0.34, 0.035, 0, -0.16], [0.035, 0.34, 0.16, 0], [0.035, 0.34, -0.16, 0]]) box(g, [w, h, 0.04], [x, y, 0], '#1d1d24', { r: 0.012, cast: false }); box(head, [0.03, 0.04, hd * 0.6], [s * (hw / 2 + 0.01), 0.1, hd * 0.2], '#1d1d24', { r: 0.01 }); } box(head, [0.1, 0.035, 0.04], [0, 0.05, hd / 2 + 0.05], '#1d1d24', { r: 0.01 }); }
  if (A.has('headphones')) { box(head, [hw * 1.16, 0.09, 0.14], [0, hh / 2 + 0.07, 0], '#24242c', { r: 0.04 }); for (const s of [-1, 1]) { box(head, [0.08, hh * 0.6, 0.12], [s * (hw / 2 + 0.06), 0.2, 0], '#24242c', { r: 0.03 }); box(head, [0.15, 0.32, 0.3], [s * (hw / 2 + 0.07), -0.04, 0], acc, { r: 0.06, seg: 2 }); } }
  if (A.has('crown')) { box(head, [hw * 0.66, 0.1, hd * 0.66], [0, hh / 2 + 0.13, 0], '#ffc93c', { metal: 0.4, rough: 0.3 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; box(head, [0.1, 0.17, 0.1], [Math.cos(a) * hw * 0.29, hh / 2 + 0.24, Math.sin(a) * hd * 0.29], '#ffc93c', { metal: 0.4, rough: 0.3 }); } }
  if (A.has('bow')) for (const s of [-1, 1]) box(head, [0.22, 0.2, 0.1], [hw * 0.26 + s * 0.13, hh / 2 + 0.11, hd * 0.25], acc, { r: 0.05, rot: [0, 0, s * 0.35] });
  if (A.has('moustache')) for (const s of [-1, 1]) box(head, [0.2, 0.09, 0.07], [s * 0.1, -hh * 0.19, hd / 2 + 0.03], H, { r: 0.03, rot: [0, 0, s * -0.25] });
  if (A.has('beard')) { box(head, [hw * 1.03, hh * 0.24, hd * 0.6], [0, -hh * 0.43, hd * 0.22], H, { r: 0.07, seg: 2 }); }
  if (A.has('antenna') || robot) { box(head, [0.05, 0.28, 0.05], [0, hh / 2 + 0.13, 0], '#8c95a3', { metal: 0.6 }); box(head, [0.14, 0.14, 0.14], [0, hh / 2 + 0.31, 0], acc, { glow: 1.2, r: 0.06, seg: 2 }); if (robot) for (const s of [-1, 1]) box(head, [0.1, 0.26, 0.26], [s * (hw / 2 + 0.03), 0, 0], shade(skin, -0.3), { r: 0.04 }); }
  if (A.has('scarf')) { box(torso, [tw * 1.02, 0.16, td * 1.3], [0, torsoH * 0.98, 0], acc, { r: 0.07, seg: 2 }); box(torso, [0.17, 0.38, 0.07], [tw * 0.22, torsoH * 0.72, fz + 0.06], acc, { r: 0.03 }); }
  if (A.has('backpack')) { box(torso, [tw * 0.86, torsoH * 0.85, 0.28], [0, torsoH * 0.55, -fz - 0.15], acc, { r: 0.09, seg: 2 }); for (const s of [-1, 1]) box(torso, [0.08, torsoH * 0.75, 0.04], [s * tw * 0.3, torsoH * 0.65, fz + 0.01], shade(acc, -0.25), { r: 0.01 }); }
  if (A.has('satchel')) { box(torso, [0.1, torsoH * 1.2, 0.03], [0, torsoH * 0.55, fz + 0.02], '#7a4e2d', { r: 0.01, rot: [0, 0, 0.75] }); box(torso, [0.14, 0.26, 0.34], [-tw / 2 - 0.05, 0.02, 0.05], '#7a4e2d', { r: 0.04 }); }
  if (A.has('badge')) box(torso, [0.12, 0.12, 0.03], [-tw * 0.24, torsoH * 0.74, fz + 0.02], '#ffd860', { metal: 0.5, rough: 0.3, rot: [0, 0, 0.78] });

  // face is a small drawing refreshed per frame
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const glowFace = robot || shadeKind;
  const fm = glowFace ? new THREE.MeshBasicMaterial({ map: tex, transparent: true }) : new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.55 });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(hw * 0.9, hh * 0.9), fm); plane.position.z = hd / 2 + (critter ? 0.066 : 0.008); plane.position.y = fy; head.add(plane);
  let tag = null, lid = null, finger = null;
  let lastFace = '';

  function drawFace(emotion, t, mouth, popAt = -1, action0 = '') {
    const [lift, tilt, open0, pup, curve, gape] = FACES[emotion];
    const p = (t + (spec.id.length * 0.7)) % 3.4, blink = p < 0.15 && emotion !== 'scared' ? Math.abs(p - 0.075) / 0.075 : 1;
    const open = open0 * blink, m = clamp(Math.max(gape, mouth)), lookX = wob(t * 0.5, spec.id.length) * 7;
    const key = [popAt >= 0 && popAt < 1 ? popAt.toFixed(2) : '', ['trembling', 'touched', 'playful', 'embarrassed', 'scared', 'whistle'].includes(emotion) ? t.toFixed(2) : '', emotion, open.toFixed(2), m.toFixed(2), lookX.toFixed(0)].join();
    if (key === lastFace) return; lastFace = key;
    g.clearRect(0, 0, 512, 512); g.lineCap = 'round'; g.lineJoin = 'round';
    if (shadeKind) { g.fillStyle = emotion === 'angry' ? '#ff4a3a' : '#f4f6ff'; g.shadowColor = g.fillStyle; g.shadowBlur = 40; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(256 + s * 96, 220, 34, 36 * clamp(open, 0.15, 1.2), 0, 0, 7); g.fill(); } if (m > 0.1 || emotion === 'smug' || emotion === 'happy') { g.lineWidth = 12; g.strokeStyle = g.fillStyle; g.beginPath(); g.moveTo(130, 340); for (let i = 1; i <= 8; i++) g.lineTo(130 + i * 31.5, 340 + (i % 2 ? 1 : -1) * (12 + m * 26) + Math.sin((i / 8) * Math.PI) * 30); g.stroke(); } g.shadowBlur = 0; tex.needsUpdate = true; return; }
    if (robot) {
      g.fillStyle = '#101a24'; g.beginPath(); g.roundRect(28, 70, 456, 372, 90); g.fill();
      g.fillStyle = g.strokeStyle = spec.accent_color; g.shadowColor = spec.accent_color; g.shadowBlur = 22;
      for (const s of [-1, 1]) { g.save(); g.translate(256 + s * 105, 215); g.rotate(-s * tilt * 0.35); const h = 104 * clamp(open, 0.1, 1.3); g.beginPath(); g.roundRect(-42, -h / 2, 84, h, Math.min(34, h / 2)); g.fill(); g.restore(); }
      for (let i = 0; i < 7; i++) { const h = m > 0.05 ? 12 + 70 * m * Math.abs(Math.sin(t * 19 + i * 1.9)) : 10; const y = 352 - Math.sin((i / 6) * Math.PI) * -22 * curve; g.fillRect(256 - 98 + i * 30, y - h / 2, 16, h); }
      g.shadowBlur = 0; tex.needsUpdate = true; return;
    }
    if (bold) { boldFace(g, spec, { emotion, lift, tilt, open, m, curve, lookX, t, sweat: action0 === 'wave_then_shy' || emotion === 'scared', size: (toy ? 1.34 : 1) * (popAt >= 0 ? 1 + Math.exp(-popAt * 5) * 0.32 : 1) }); tex.needsUpdate = true; return; }
    const ex = 118, ey = 232, ink = '#2a1d1a';
    for (const s of [-1, 1]) {
      g.fillStyle = 'rgba(255,90,90,.20)'; g.beginPath(); g.ellipse(256 + s * 178, 330, 44, 26, 0, 0, 7); g.fill();
      const w = 52, h = 68 * clamp(open, 0.05, 1.35);
      if (open < 0.12) { g.strokeStyle = ink; g.lineWidth = 12; g.beginPath(); g.arc(256 + s * ex, ey - 16, 46, 0.35, Math.PI - 0.35); g.stroke(); }
      else {
        g.save(); g.beginPath(); g.ellipse(256 + s * ex, ey, w, h, 0, 0, 7); g.fillStyle = '#fffdf8'; g.fill(); g.clip();
        const px = 256 + s * ex + lookX - s * 5, pr = 35 * (0.55 + pup * 0.45);
        g.fillStyle = spec.eye_color; g.beginPath(); g.ellipse(px, ey + 4, pr, pr * 1.2, 0, 0, 7); g.fill();
        g.fillStyle = '#120d10'; g.beginPath(); g.ellipse(px, ey + 5, pr * 0.62, pr * 0.78, 0, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(px - 11, ey - 15, 10.5, 0, 7); g.arc(px + 12, ey + 18, 5, 0, 7); g.fill(); g.restore();
        g.strokeStyle = ink; g.lineWidth = 9; g.beginPath(); g.ellipse(256 + s * ex, ey, w, h, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
      }
      g.save(); g.translate(256 + s * ex, ey - 92 - lift * 26); g.rotate(s * tilt * 0.42); g.strokeStyle = spec.hair === 'none' || critter ? shade(skin, -0.5) : shade(spec.hair_color, -0.15); g.lineWidth = 19; g.beginPath(); g.moveTo(-42, 4); g.quadraticCurveTo(0, -10, 42, 4); g.stroke(); g.restore();
    }
    const my = critter ? 384 : 378;
    if (critter) { g.fillStyle = ink; g.beginPath(); g.roundRect(230, 318, 52, 32, 14); g.fill(); }
    else { g.fillStyle = shade(skin, -0.16); g.beginPath(); g.roundRect(240, 288, 32, 24, 11); g.fill(); }
    const mw = critter ? 48 : 74;
    if (m < 0.08) { g.strokeStyle = ink; g.lineWidth = 12; g.beginPath(); g.moveTo(256 - mw, my - curve * 12); g.quadraticCurveTo(256, my + curve * 44, 256 + mw, my - curve * 12); g.stroke(); }
    else {
      const hgt = 14 + m * 62, ww = mw * (1.02 - m * 0.28);
      g.save(); g.beginPath(); g.moveTo(256 - ww, my - curve * 10); g.quadraticCurveTo(256, my - hgt * 0.35 * (1 - Math.max(0, curve)) , 256 + ww, my - curve * 10); g.quadraticCurveTo(256 + ww * 0.7, my + hgt, 256, my + hgt); g.quadraticCurveTo(256 - ww * 0.7, my + hgt, 256 - ww, my - curve * 10); g.closePath();
      g.fillStyle = '#4a1820'; g.fill(); g.clip(); g.fillStyle = '#fff8f0'; g.fillRect(256 - ww, my - 22, ww * 2, 24 + m * 4); g.fillStyle = '#e8707a'; g.beginPath(); g.ellipse(256, my + hgt + 4, ww * 0.6, hgt * 0.42, 0, 0, 7); g.fill(); g.restore();
    }
    if (emotion === 'sad') { g.fillStyle = 'rgba(140,205,255,.9)'; const d = (t * 0.6) % 1; g.beginPath(); g.ellipse(256 + ex + 20, ey + 70 + d * 90, 11, 16, 0, 0, 7); g.fill(); }
    if (emotion === 'scared') { g.fillStyle = 'rgba(160,215,255,.85)'; g.beginPath(); g.ellipse(440, 130 + ((t * 30) % 40), 12, 19, 0, 0, 7); g.fill(); }
    tex.needsUpdate = true;
  }

  const headY = (leg + torsoH + (hh / 2) * hs) * B.s;
  const facing = { camera: 0, left: -0.95, right: 0.95, away: Math.PI }[spec.facing ?? 'camera'];

  function update({ action, emotion, t, dur, mouth = 0, x = 0, z = 0, face = 'camera', lookAt = null, speaking = false, phase = 0, label = 0, arrive = 'pop' }) {
    emotion = acted(action, t, label, emotion); if (!toy && emotion === 'trembling') emotion = 'sad'; let sq = 1; const L = label, spring = (at, amp = 0.16, sp = 20, dec = 7) => (t < at ? 0 : Math.exp(-(t - at) * dec) * Math.sin((t - at) * sp) * amp);
    const base = { camera: 0, left: -0.95, right: 0.95, away: Math.PI }[face] ?? facing;
    const P = { aL: 0.04, aR: 0.04, zL: 0.08, zR: 0.08, eL: 0.12, eR: 0.12, lL: 0, lR: 0, hx: 0, hy: 0, hz: 0, tx: 0, tz: 0, y: 0, dx: 0, dz: 0, ry: base, fall: 0 };
    const T = t + phase, breathe = Math.sin(T * 2.1) * (toy ? 0.022 : 0.012); P.y = 0; P.hz = wob(T * (toy ? 0.8 : 0.55), phase) * (toy ? 0.075 : 0.03); if (toy) { P.hx = Math.sin(T * 1.3) * 0.03; sq += Math.sin(T * 2.6) * 0.008; } P.aL += breathe; P.aR -= breathe;
    const walk = (sp, amp = 0.62) => { const s = Math.sin(T * sp); P.lL = s * amp; P.lR = -s * amp; P.aL = -s * amp * 0.9; P.aR = s * amp * 0.9; P.eL = P.eR = 0.45; P.y = Math.abs(Math.cos(T * sp)) * 0.05; P.tz = s * 0.03; };
    if (speaking) { const s = Math.sin(T * 5.1), q = Math.sin(T * 3.3 + 1); P.hx = mouth * 0.07; P.hz += s * 0.03; P.aR = 0.45 + q * 0.25; P.eR = 1.25 + s * 0.3; P.aL = 0.25 - q * 0.18; P.eL = 0.9 - s * 0.25; }
    const rest = api.item && !['cook', 'run_left', 'run_right', 'hide_run_left', 'hide_run_right', 'offer', 'hold_up', 'wave', 'point', 'think', 'reach'].includes(action); // carry it in front of the chest
    const reach = Math.min(dur * 0.55, 1.7), a = clamp(t / reach);
    switch (action) {
      case 'walk_in_left': case 'walk_in_right': { const s = action === 'walk_in_left' ? -1 : 1; if (a < 1) { walk(9); P.dx = s * 3.1 * (1 - easeOut(a) * 0.3 - a * 0.7); P.ry = lerp(-s * 1.35, base, ease((a - 0.75) * 4)); } break; }
      case 'walk_away': walk(7.5); P.dz = -t * 0.75; P.ry = Math.PI; break;
      case 'walk_forward': walk(7, 0.5); P.dz = -1.4 + Math.min(t * 0.55, 1.9); break;
      case 'run': walk(14, 0.95); P.eL = P.eR = 1.5; P.tx = 0.22; P.y *= 1.8; break;
      case 'wave': P.aR = 0.15; P.zR = 2.55 + Math.sin(T * 9) * 0.18; P.eR = 0.35 + Math.sin(T * 9) * 0.35; P.hz = 0.08; break;
      case 'point': { const k = easeOut(t / 0.35); P.aR = 1.5 * k; P.eR = 0.05; P.zR = 0.12; P.tx = 0.05 * k; break; }
      case 'think': P.aR = 1.0; P.eR = 1.95; P.zR = -0.28; P.aL = 0.55; P.eL = 1.5; P.zL = -0.3; P.hx = -0.1; P.hy = 0.25; P.hz = 0.1 + wob(T, 2) * 0.03; break;
      case 'nod': P.hx = 0.12 + Math.sin(T * 7) * 0.16; break;
      case 'shake_head': P.hy = Math.sin(T * 8) * 0.38; break;
      case 'jump': { const j = Math.abs(Math.sin(T * 5)); P.y = j * 0.42; P.zL = P.zR = 1.1 + j; P.lL = P.lR = -0.12 * j; break; }
      case 'cower': P.y = -0.06; P.tx = 0.3; P.hx = -0.12; P.aL = P.aR = 1.5; P.eL = P.eR = 1.75; P.zL = P.zR = -0.22; P.dx = Math.sin(T * 38) * 0.012; P.lL = 0.14; P.lR = -0.05; break;
      case 'dance': { const s = Math.sin(T * 7.5); P.y = Math.abs(s) * 0.09; P.tz = s * 0.14; P.hz = -s * 0.17; P.zL = 1.25 + s * 0.8; P.zR = 1.25 - s * 0.8; P.eL = P.eR = 1.1; P.lL = s * 0.25; P.lR = -s * 0.25; P.ry = base + s * 0.25; break; }
      case 'sit': P.y = -leg * 0.52; P.lL = P.lR = -1.45; P.aL = P.aR = 0.5; P.eL = P.eR = 0.5; break;
      case 'look_around': P.hy = Math.sin(T * 1.9) * 0.68; P.hx = Math.sin(T * 1.1) * 0.06; break;
      case 'look_up': P.hx = -0.36 * ease(t / 0.6); P.tx = -0.06; break;
      case 'reach': { const k = ease(t / 0.9); P.aR = 1.45 * k; P.aL = 0.3 * k; P.eR = 0.1; P.tx = 0.16 * k; P.dz = 0.15 * k; break; }
      case 'shrug': { const k = ease(Math.sin(clamp(t / 1.6) * Math.PI) * 1.3); P.zL = P.zR = 0.1 + 0.55 * k; P.aL = P.aR = 0.35 * k; P.eL = P.eR = 1.55 * k; P.hz = 0.2 * k; P.y = 0.02 * k; break; }
      case 'celebrate': { const s = Math.sin(T * 9); P.zL = 2.7 + s * 0.2; P.zR = 2.7 - s * 0.2; P.y = Math.abs(Math.sin(T * 6)) * 0.22; P.hx = -0.12; break; }
      case 'laugh': P.hx = -0.16 + Math.sin(T * 17) * 0.05; P.y = Math.abs(Math.sin(T * 8.5)) * 0.035; P.aR = 0.85; P.eR = 1.75; P.zR = -0.25; P.tx = -0.05; break;
      case 'faint': { const k = ease((t - dur * 0.3) / 0.7); P.fall = k; P.zL = P.zR = 0.2 + k * 1.1; break; }
      case 'creep': { const s = Math.sin(T * 1.6); P.aL = P.aR = 1.15 + s * 0.08; P.eL = P.eR = 0.55; P.tx = 0.14; P.hz = s * 0.14; P.dz = Math.min(t * 0.22, 1.1); P.lL = Math.sin(T * 2.2) * 0.2; P.lR = -P.lL; break; }
      case 'offer': { const k = ease(t / 0.7); P.aR = 0.45 + 0.75 * k; P.eR = 0.9 - 0.65 * k; P.tx = 0.08 * k; break; }
      case 'look_down': P.hx = 0.3 * ease(t / 0.5); break;
      case 'run_left': case 'run_right': case 'hide_run_left': case 'hide_run_right': { walk(13, 0.95); P.dx = travel(action, t, dur); P.ry = action.endsWith('left') ? -0.85 : 0.85; P.tx = 0.16; P.y *= 1.7; P.eL = P.eR = 1.4; if (api.item && !action.startsWith('hide')) { P.aR = 2.35 + Math.sin(T * 11) * 0.3; P.eR = 0.3; } const s0 = Math.sin(T * 13); if (action.startsWith('hide')) { P.aL = P.aR = 2.15; P.eL = P.eR = 1.25; P.zL = P.zR = -0.42; if (toy) { P.aL = 2.62 + s0 * 0.05; P.aR = 2.62 - s0 * 0.05; P.eL = P.eR = 0.85; P.zL = P.zR = -0.32; } if (api.item) { P.aL = s0 * 0.8; P.eL = 1.3; P.zL = 0.1; P.aR = toy ? 2.45 : 1.95; P.eR = toy ? 0.8 : 1.0; P.zR = -0.4; } } break; }
      case 'look_away': { const k = ease((t - dur * 0.42) / 0.3), s = base <= 0 ? 1 : -1; P.hy = s * 1.25 * k; P.hx = 0.1 * k; P.hz = s * 0.1 * k; P.aR = 0.25 * k; P.zR = 0.3 * k; P.eR = 0.5 * k; P.tz = s * 0.05 * k; break; }
      case 'yawn_shock': { const w = L - 0.38, y = Math.sin(clamp(t / w) * Math.PI) ** 0.7, c = clamp((t - w) / 0.38), j = clamp((t - L) / 0.4); if (t < w) { P.zL = 0.1 + 2.5 * y; P.zR = 0.1 + 2.2 * y; P.eL = 1.3 * y; P.eR = 1.1 * y; P.hx = -0.25 * y; P.tz = 0.07 * Math.sin(t * 2.4); sq += 0.06 * y; } else if (t < L) { sq -= 0.13 * ease(c); P.hx = 0.1 * c; } else { P.y = 0.34 * Math.sin(j * Math.PI); P.dz = -0.3 * easeOut(j); P.zL = P.zR = 0.25 + 1.25 * Math.exp(-(t - L) * 1.1); P.eL = P.eR = 0.5; sq += j < 1 ? 0.15 * Math.sin(j * Math.PI) : -spring(L + 0.4, 0.13); P.dx += Math.sin(t * 36) * 0.008; } break; }
      case 'show_off': { const stop = Math.max(0.4, L - 0.6), go = L + 1.4, slap = L + 1.05; P.dx = travel(action, t, dur, L); if (t < stop) { walk(8.5, 0.55); P.ry = 0.7; P.tx = -0.13; P.tz = Math.sin(T * 8.5) * 0.09; P.hx = -0.1; P.zL = 0.3; P.y *= 1.8; sq += Math.cos(T * 17) * 0.035; } else if (t < L) { const f = ease((t - stop) / 0.3), d = ease((t - stop - 0.34) / 0.22); P.ry = lerp(0.7, 0, f); P.aL = 2.35 * f * (1 - d); P.eL = 1.35 * f * (1 - d); P.zL = -0.25 * f; P.hz = 0.14; P.tx = -0.08; } else if (t < go) { const k = ease((t - L - 0.8) / 0.25); P.hy = Math.sin((t - L) * 13) * 0.42 * (1 - k); P.y = Math.abs(Math.sin(clamp((t - L) / 0.26) * Math.PI)) * 0.16; P.aL = 2.5 * k; P.eL = 0.95 * k; P.zL = -0.3 * k; P.hx = 0.14 * k; sq += spring(L, 0.14) - (t > slap ? Math.exp(-(t - slap) * 9) * 0.15 : 0); } else { walk(21, 0.6); P.ry = 1.2; P.tx = 0.24; P.hx = 0.1; P.aL = 2.5; P.eL = 0.95; P.zL = -0.3; sq += Math.sin(T * 42) * 0.03; } break; }
      case 'wave_then_shy': { const s = base <= 0 ? 1 : -1; if (t < L + 0.15) { P.zR = 2.45 + Math.sin(T * 13) * 0.25; P.eR = 0.3 + Math.sin(T * 13) * 0.3; P.aR = 0.15; P.y = Math.abs(Math.sin(T * 6.5)) * 0.07; sq += Math.sin(T * 13) * 0.03; } else { const k = ease((t - L - 0.75) / 0.3); sq += spring(L + 0.15, -0.12); P.hy = s * 1.15 * k; P.hx = -0.13 * k; P.hz = s * 0.09 * k + Math.sin(T * 5) * 0.05 * k; P.aL = P.aR = -0.35 * k; P.zL = P.zR = 0.16; P.y = Math.abs(Math.sin(T * 5)) * 0.025 * k; } break; }
      case 'sprint_left': case 'sprint_right': { walk(19, 1.05); P.dx = travel(action, t, dur); P.ry = action.endsWith('left') ? -0.95 : 0.95; P.tx = 0.3; P.hx = -0.1; P.y *= 2.6; P.eL = P.eR = 1.5; sq += Math.cos(T * 38) * 0.05; break; }
      case 'tearful_hug': { const s = base <= 0 ? -1 : 1, run = L + 1.5, hit = run + 0.28, k = ease((t - run) / 0.28); P.dx = -s * travel(action, t, dur, L) + s * 0.1 * k; P.ry = lerp(base * 0.25, base, ease((t - run + 0.35) / 0.2)); if (t < run) { const c = Math.max(0, (t - run + 0.3) / 0.3); P.hx = 0.09 + Math.sin(t * 27) * 0.012 * (t > L ? 1 : 0); P.aL = P.aR = 0.25; P.eL = P.eR = 0.8; P.zL = P.zR = -0.12; P.tx = -0.16 * ease(c); sq -= 0.09 * ease(c); P.y = 0; } else if (t < hit) { walk(20, 0.9); P.ry = base; P.tx = 0.25; P.aL = P.aR = 1.2; P.zL = P.zR = 0.3; sq += 0.06; } else { P.aL = P.aR = 0.82; P.eL = P.eR = 0.42; P.zL = P.zR = -0.24; P.hy = -s * 0.78 * ease((t - hit) / 0.3); P.hz = -s * 0.17 + Math.sin(T * 1.8) * 0.03; sq -= Math.exp(-(t - hit) * 6) * Math.cos((t - hit) * 18) * 0.14; } break; }
      case 'hug_pat': { const s = base <= 0 ? -1 : 1, k = ease(t / 0.45), pat = Math.sin(t * 7.5) * 0.14, far = s > 0; P.hy = -s * 0.78 * k; P.hz = s * 0.1 + Math.sin(T * 1.8) * 0.03; P.dx = s * 0.08 * k; const near = 0.5 * k, up = (1.95 + pat) * k; P.aL = far ? near : up; P.aR = far ? up : near; P.eL = far ? 0.42 * k : 0.25 * k; P.eR = far ? 0.25 * k : 0.42 * k; P.zL = P.zR = -0.2 * k; break; }
      case 'hug': { const k = ease(t / 0.55), s = base <= 0 ? -1 : 1, q = Math.sin(T * 1.8) * 0.03; P.aL = P.aR = (spec.build === 'kid' ? 0.82 : 0.5) * k; P.eL = P.eR = 0.42 * k; P.zL = P.zR = -0.24 * k; P.hy = -s * 0.78 * k; P.hz = -s * 0.15 * k + q; P.tz = q; P.dx = s * 0.1 * k; break; }
      case 'point_at_viewer': { const up = clamp((t - 0.25) / 0.3), p = easeOut(up), tap = p * Math.exp(-((t - 0.25) % 1.9) * 3) * Math.sin(((t - 0.25) % 1.9) * 14) * 0.14; if (t < 0.25) sq -= 0.1 * Math.sin((t / 0.25) * Math.PI); P.aR = (1.3 + tap) * p; P.eR = 0.85 * p; P.zR = lerp(0.08, 0.14, p); P.hz += 0.06 * p; sq += spring(0.3, 0.08); finger ??= box(arms[1].el, [0.13, 0.34, 0.13], [-0.06, -armLen * 0.46 - 0.16, 0.03], skin, { r: 0.05, seg: 2 }); break; }
      case 'hug_then_point': { const k = ease(t / 0.3), o = ease((t - 0.95) / 0.45), p = easeOut((t - 1.55) / 0.3), s = base <= 0 ? -1 : 1, tap = p * Math.exp(-((t - 1.55) % 1.9) * 3) * Math.sin(((t - 1.55) % 1.9) * 14) * 0.14; P.ry = base * (1 - o); const rest1 = [lerp(0.82, 0.12, o) * k, lerp(0.42, 0.25, o), lerp(-0.24, 0.12, o)], out1 = [lerp(0.82, 1.3 + tap, p) * k, lerp(0.42, 0.85, p), lerp(-0.24, 0.14, p)], [A1, B1] = s > 0 ? [out1, rest1] : [rest1, out1]; [P.aL, P.eL, P.zL] = A1; [P.aR, P.eR, P.zR] = B1; sq += spring(1.0, 0.09) - 0.1 * Math.sin(Math.PI * clamp((t - 0.7) / 0.28)); finger ??= box(arms[s > 0 ? 0 : 1].el, [0.13, 0.34, 0.13], [s * 0.06, -armLen * 0.46 - 0.2, 0.05], skin, { r: 0.05, seg: 3 }); finger.scale.y = Math.max(0.01, p); finger.visible = p > 0.05; P.hy = -s * 0.78 * k * (1 - o); P.hz = -s * 0.15 * k * (1 - o) + o * (0.07 + Math.sin(T * 1.7) * 0.035); P.dx = s * 0.1 * (1 - o); break; }
      case 'cook': { P.aR = 1.15 + Math.sin(T * 4) * 0.1; P.eR = 0.75 + Math.cos(T * 4) * 0.1; P.zR = -0.12 + Math.sin(T * 4) * 0.14; P.aL = 0.75; P.eL = 1.1; P.zL = -0.1; P.hx = 0.05 + Math.sin(T * 2) * 0.02; break; }
      case 'hide_forehead': { const k = ease((t - dur * 0.3) / 0.28); P.aL = 2.5 * k; P.eL = 0.95 * k; P.zL = -0.3 * k; P.hx = 0.16 * k; P.hy = (k < 1 ? Math.sin(T * 9) * 0.3 * (1 - k) : Math.sin(T * 5) * 0.08); break; }
      case 'hold_up': P.aR = 1.75; P.eR = 0.65; P.zR = 0.05; break;
    }
    if (emotion === 'scared' && action === 'idle') { P.aL = P.aR = 0.6; P.eL = P.eR = 1.7; P.zL = P.zR = -0.15; P.dx += Math.sin(T * 34) * 0.008; }
    if (emotion === 'sad' && action === 'idle') { P.hx += 0.16; P.tx += 0.06; }
    if (lookAt !== null && Math.abs(P.hy) < 0.01) P.hy = clamp(lookAt - P.ry, -0.6, 0.6) * ease(t / 0.4);
    if (rest) { P.aR = (toy ? 0.42 : 0.72) + wob(T, 7) * 0.02; P.eR = 0.95; P.zR = -0.5; }
    if (face === 'away' && action !== 'walk_away') P.dz = -P.dz; // forward means the way the character faces
    if (toy && /^(hide_)?run_/.test(action)) sq += Math.cos(T * 26) * 0.04;
    body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    root.position.set(x + P.dx, 0, z + P.dz); root.rotation.y = P.ry;
    body.position.y = P.y; body.rotation.x = -P.fall * 1.5; body.position.z = -P.fall * 0.2; if (P.fall) body.position.y = P.fall * 0.22;
    torso.rotation.set(P.tx, 0, P.tz); neck.rotation.set(P.hx - P.tx * 0.5, P.hy, P.hz);
    legs[0].rotation.x = P.lL; legs[1].rotation.x = P.lR;
    for (const [i, aa, zz, ee] of [[0, P.aL, P.zL, P.eL], [1, P.aR, P.zR, P.eR]]) { arms[i].sh.rotation.set(-aa, 0, arms[i].s * zz); arms[i].el.rotation.x = -ee; }
    if (api.item) api.item.quaternion.copy(torso.quaternion).multiply(arms[1].sh.quaternion).multiply(arms[1].el.quaternion).invert(); // things stay upright
    if (tag && arrive !== 'pop') { const q = t - label, on = label <= 0 ? 1 : q < 0 ? 0 : arrive === 'fade' ? ease(q / 0.9) : q > 0.2 || Math.floor(q / 0.05) % 2 === 0 ? 1 : 0; tag.visible = on > 0.01; tag.material.opacity = on; tag.scale.setScalar(arrive === 'fade' ? 1 + 0.1 * (1 - on) : 1 + Math.exp(-Math.max(0, q) * 7) * 0.25); }
    else if (tag) { const q = t - label, k = label <= 0 ? 1 : q < 0 ? 0 : 1 + Math.exp(-q * 9) * Math.sin(q * 24) * 0.5 - Math.exp(-q * 16); tag.visible = k > 0.01; tag.scale.setScalar(Math.max(0.01, k)); tag.material.opacity = 0.93 + Math.sin(t * 5) * 0.07; }
    if (action === 'hide_forehead') { lid ??= hat(); const k = ease((t - dur * 0.3) / 0.28); lid.visible = k > 0; lid.position.set(-0.75 * (1 - k), lerp(-0.35, 0, k) + Math.sin(k * Math.PI) * 0.55, 0.45 * (1 - k)); lid.rotation.z = (1 - k) * 0.9; if (tag && k > 0.92) tag.visible = false; }
    if (action === 'show_off') { const s0 = Math.max(0.4, L - 0.6), up = ease((t - s0 - 0.2) / 0.2); if (shades) { shades.position.y = up * hh * 0.5; shades.position.z = up * 0.03; shades.rotation.x = -0.25 * up; } const k = easeOut((t - L - 0.88) / 0.17); if (t > L + 0.88) lid ??= hat(); if (lid) { lid.visible = t > L + 0.88; lid.position.set(-0.7 * (1 - k), lerp(-0.2, 0, k) + Math.sin(k * Math.PI) * 0.5, 0.4 * (1 - k)); lid.rotation.z = (1 - k) * 0.9; if (shades) shades.visible = k < 0.9; if (tag && k > 0.9) tag.visible = false; } }
    if (toy && action.startsWith('hide_run')) { const bob = Math.sin(T * 26) * 0.015, y = hh * 0.25 + bob, z = hd / 2 + 0.17; if (api.item) reachHead(1, new THREE.Vector3(0.12, y - 0.26, z - 0.1), true); else for (const i of [0, 1]) reachHead(i, new THREE.Vector3(arms[i].s * 0.2, y + 0.02, z)); if (tag) tag.scale.setScalar(1.22 + Math.sin(t * 9) * 0.05); }
    torso.scale.y = 1 + breathe * 0.6;
    drawFace(emotion, toy ? T * 1.25 : T, mouth, ['yawn_shock', 'show_off'].includes(action) ? t - L : -1, t > L + 0.15 ? action : '');
  }
  const hat = () => { const q = group(head); box(q, [hw * 1.17, hh * 0.56, hd * 1.22], [0, hh * 0.4, 0], '#d8433a', { r: 0.12, seg: 3 }); box(q, [hw * 0.9, 0.06, 0.4], [0, hh * 0.13, hd * 0.6 + 0.16], '#b23028', { r: 0.03, rot: [0.12, 0, 0] }); box(q, [0.1, 0.06, 0.1], [0, hh * 0.69, 0], '#ffffff', { r: 0.02 }); return q; };
  /** Glowing words across the forehead, in as few lines as keeps them large. */
  function label(text) {
    const w = hw * 0.97, h = hh * 0.36, tx = canvasTex(1024, Math.round((1024 * h) / w), (g, W, H) => {
      const words = text.split(/\s+/); let fs = 0, K; g.font = '100px Lilita'; // try every way to break the line and keep the largest
      for (let m = 0; m < 1 << Math.min(8, words.length - 1); m++) { const L = [words[0]]; for (let i = 1; i < words.length; i++) if (m >> (i - 1) & 1) L.push(words[i]); else L[L.length - 1] += ` ${words[i]}`; if (L.some((l) => /^[^\p{L}\p{N}]/u.test(l))) continue; const q = Math.min((H * 0.9) / L.length, (W * 0.9 * 100) / Math.max(...L.map((l) => g.measureText(l).width))); if (q > fs + 0.5) { fs = q; K = L; } } g.font = `${fs}px Lilita`;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; for (const pass of [0, 1, 2]) K.forEach((l, i) => { const y = H / 2 + (i - (K.length - 1) / 2) * fs + fs * 0.03; g.shadowColor = pass === 0 ? '#ff5a1a' : pass === 1 ? 'transparent' : '#fff2a0'; g.shadowBlur = pass === 0 ? fs * 0.3 : pass === 2 ? fs * 0.12 : 0; if (pass < 2) { g.strokeStyle = pass ? '#8f1408' : '#ff5a1a'; g.lineWidth = fs * (pass ? 0.16 : 0.24); g.strokeText(l, W / 2, y); } else { g.fillStyle = '#ffe94a'; g.fillText(l, W / 2, y); } });
    });
    tag = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, transparent: true, toneMapped: false, fog: false, depthWrite: false })); tag.position.set(0, hh * 0.265, hd / 2 + 0.11); tag.renderOrder = 3; head.add(tag);
  }
  /** Cartoon reach: bends and slightly stretches an arm so the hand lands on a spot of the head, whatever the body size. */
  function reachHead(i, spot, face = false) {
    const a = arms[i], up = a.sh.parent; root.updateWorldMatrix(true, true);
    const T = up.worldToLocal(head.localToWorld(spot.clone())), A = a.sh.position.clone(), d = T.clone().sub(A), len = d.length(), dir = d.clone().normalize();
    const pole = new THREE.Vector3(a.s * 1.7, -0.2, 0.35); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const E = A.clone().addScaledVector(d, 0.5).addScaledVector(pole, 0.4), down = new THREE.Vector3(0, -1, 0), L1 = armLen * 0.46, L2 = armLen * 0.46;
    const q1 = new THREE.Quaternion().setFromUnitVectors(down, E.clone().sub(A).normalize()), q2 = new THREE.Quaternion().setFromUnitVectors(down, T.clone().sub(E).normalize());
    const k1 = E.distanceTo(A) / L1, k2 = T.distanceTo(E) / L2; a.sh.quaternion.copy(q1); a.el.quaternion.copy(q1.clone().invert().multiply(q2));
    a.el.position.y = -L1 * k1; a.sh.children[0].scale.y = k1; for (const c of a.el.children) { c.userData.y0 ??= c.position.y; if (c !== api.item) c.position.y = c.userData.y0 - L2 * (k2 - 1); } a.el.children[0].scale.y = k2; a.el.children[0].position.y = a.el.children[0].userData.y0 * k2;
    if (face && api.item) { api.item.position.y = api.handY - L2 * (k2 - 1); const q = new THREE.Quaternion(), h = new THREE.Quaternion(); a.el.getWorldQuaternion(q); head.getWorldQuaternion(h); api.item.quaternion.copy(q.invert().multiply(h)); }
  }
  const api = { label, root, head, hand: arms[1].el, handY: -armLen * 0.5, update, headY, height: headY + (hh / 2) * hs * B.s, scale: B.s, item: null };
  return api;
}

// ---- parts used only by the bold look ----
const cone = new Map();
/** One chunky lock of hair: a tapered, slightly bent, flat-shaded spike from `at` pointing along `dir`. */
function lock(head, at, dir, len, rad, material, bend = 0.25) {
  const k = bend.toFixed(1);
  if (!cone.has(k)) { const q = new THREE.ConeGeometry(1, 1, 5, 4); q.translate(0, 0.5, 0); const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), bulge = 1 + Math.sin(y * Math.PI) * 0.45; p.setXYZ(i, p.getX(i) * bulge, y, p.getZ(i) * bulge * 0.62 + y * y * Number(k)); } q.computeVertexNormals(); cone.set(k, q); }
  const m = new THREE.Mesh(cone.get(k), material), up = new THREE.Vector3(...dir).normalize(), out = new THREE.Vector3(at[0] * 0.6, 0.1, at[2] + 0.001).normalize();
  const side = new THREE.Vector3().crossVectors(up, out).normalize(), fwd = new THREE.Vector3().crossVectors(side, up).normalize();
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, fwd)); m.position.set(...at); m.scale.set(rad, len, rad); m.castShadow = m.receiveShadow = true; head.add(m);
}
function tufts(head, spec, hw, hh, hd, cap, back, toy) {
  const style = spec.hair, plan = { // crown height, fringe length, side length, back length
    short: [0.24, 0.26, 0.3, 0.45], shaggy: [0.36, 0.4, 0.55, 0.62], spiky: [0.62, 0.3, 0.3, 0.45], flame: [0.95, 0.18, 0.2, 0.4], bob: [0.2, 0.34, 0.85, 0.85], long: [0.2, 0.36, 1.35, 1.5], ponytail: [0.22, 0.34, 0.5, 0.4] }[style];
  if (!plan) return false;
  if (toy) { plan[1] = Math.min(plan[1], 0.13); plan[0] *= 0.78; }
  const [crown, fringe, side, rear] = plan, r = rng(spec.id + style), tone = (style === 'flame' ? ['#ff5a1a', '#ff8a1f', '#ffc22e'] : [0.8, 1, 1.35].map((k) => `#${new THREE.Color(spec.hair_color).multiplyScalar(k).getHexString()}`)).map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, flatShading: true, emissive: style === 'flame' ? color : '#000', emissiveIntensity: style === 'flame' ? 0.5 : 0 })), c = () => tone[Math.floor(r() * 3)];
  cap(0.2, style === 'flame' ? '#ff6a1c' : spec.hair_color); back(Math.min(0.8, rear), style === 'flame' ? '#ff6a1c' : spec.hair_color);
  const top = hh / 2;
  for (let i = 0; i < 16; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 16), x = Math.cos(a) * hw * 0.46 * q, z = Math.sin(a) * hd * 0.44 * q - 0.02; lock(head, [x, top + 0.02, z], [x * (style === 'flame' ? 0.5 : 1.7) + 0.18, style === 'flame' || style === 'spiky' ? 1.1 : 0.55, z * 1.3 + 0.12], crown * (1.1 - q * 0.45) * (0.8 + r() * 0.45), 0.15, c(), 0.3); }
  for (let i = 0; i < 7; i++) { const u = i / 6 - 0.5; lock(head, [u * hw * 0.96, top + 0.02, hd * 0.44], [u * 0.5 + 0.16, -1, 0.34], fringe * (0.8 + Math.abs(u) * 0.9 + r() * 0.3), 0.125, c(), -0.3); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) lock(head, [s * hw * 0.5, top - 0.03, hd * (0.3 - i * 0.24)], [s * 0.16, -1, 0.05], side * (0.8 + r() * 0.35), 0.15, c(), -0.1);
  for (let i = 0; i < 6; i++) lock(head, [(i / 5 - 0.5) * hw * 0.95, top - 0.04, -hd * 0.5], [(i / 5 - 0.5) * 0.3, -1, -0.12], rear * (0.85 + r() * 0.3), 0.16, c(), -0.1);
  if (style === 'ponytail') { box(head, [0.2, 0.16, 0.2], [0, top * 0.75, -hd / 2 - 0.13], spec.accent_color, { r: 0.05 }); for (let i = 0; i < 5; i++) lock(head, [(i - 2) * 0.05, top * 0.75, -hd / 2 - 0.18], [(i - 2) * 0.12, -1, -0.35], 0.95 + r() * 0.2, 0.15, c(), -0.3); }
  return true;
}
/** Small simple features, readable on a phone. */
function boldFace(g, spec, { emotion, lift, tilt, open, m, curve, lookX, t, size = 1, sweat = false }) {
  const ink = '#15100f', ex = size > 1 ? 104 : 92, ey = 236, shock = emotion === 'scared' || emotion === 'surprised';
  for (const s of [-1, 1]) {
    const x = 256 + s * ex + lookX * 0.5;
    if (shock) { g.fillStyle = '#fff'; g.strokeStyle = ink; g.lineWidth = 6; g.beginPath(); g.ellipse(x, ey, 35 * size, 38 * size * clamp(open, 0.1, 1.3), 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = ink; g.beginPath(); g.arc(x, ey, 11 * size * size, 0, 7); g.fill(); if (size > 1) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 6, ey - 8, 6, 0, 7); g.fill(); } }
    else if (open < 0.4) { g.strokeStyle = ink; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 24, ey); g.quadraticCurveTo(x, ey + 12, x + 24, ey); g.stroke(); }
    else { g.save(); g.translate(x, ey); g.scale(size, size * 0.96); g.translate(-x, -ey); const h = 39 * open; g.fillStyle = ink; g.beginPath(); g.ellipse(x, ey, 25, h, 0, 0, 7); g.fill(); g.save(); g.clip(); g.fillStyle = spec.eye_color; g.globalAlpha = 0.75; g.beginPath(); g.ellipse(x, ey + h * 0.62, 21, h * 0.5, 0, 0, 7); g.fill(); g.restore(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - 7, ey - h * 0.38, 8.5, 10.5, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x + 9, ey + h * 0.36, 4, 0, 7); g.fill(); g.restore(); }
    if (emotion === 'embarrassed') { g.fillStyle = 'rgba(255,70,80,.42)'; g.beginPath(); g.ellipse(x + s * 38, ey + 72, 40, 22, 0, 0, 7); g.fill(); }
    if (emotion === 'unimpressed') { g.fillStyle = spec.skin; g.fillRect(x - 40, ey - 62, 80, 56); g.strokeStyle = ink; g.lineWidth = 9; g.beginPath(); g.moveTo(x - 38, ey - 6); g.lineTo(x + 38, ey - 6); g.stroke(); }
    if (emotion === 'whistle') { g.fillStyle = 'rgba(255,70,80,.38)'; g.beginPath(); g.ellipse(x + s * 38, ey + 72, 38, 20, 0, 0, 7); g.fill(); }
    if (emotion === 'trembling') { g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(x + Math.sin(t * 22) * 2, ey + 28, 20, 7, 0, 0, 7); g.fill(); const d = (t * 0.55 + (s > 0 ? 0 : 0.45)) % 1; g.fillStyle = 'rgba(110,200,255,.95)'; g.beginPath(); g.ellipse(x + s * 14, ey + 50 + d * 120, 12, 18, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + s * 14 - 4, ey + 44 + d * 120, 4, 0, 7); g.fill(); }
    if (emotion === 'touched' && s > 0) { g.fillStyle = 'rgba(110,200,255,.95)'; const d = Math.min(1, (t * 0.35) % 1.6); g.beginPath(); g.ellipse(x + 22, ey + 34 + d * 78, 11, 17, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 18, ey + 28 + d * 78, 4, 0, 7); g.fill(); }
    g.save(); g.translate(x, ey - 64 - (emotion === 'playful' ? (s > 0 ? 0.95 + 0.4 * Math.sin(t * 6) : -0.45) : lift) * (emotion === 'playful' ? 30 : 20) - (size - 1) * 22); g.rotate(s * (tilt * 0.42 - 0.02)); g.strokeStyle = spec.hair === 'none' || spec.kind === 'critter' ? '#3a2a22' : shade(spec.hair_color, -0.5); g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(-26, 3); g.quadraticCurveTo(0, -7, 26, 3); g.stroke(); g.restore();
    if (emotion === 'sad') { g.fillStyle = 'rgba(120,200,255,.95)'; const d = (t * 0.7 + (s > 0 ? 0.4 : 0)) % 1; g.beginPath(); g.ellipse(x + s * 10, ey + 45 + d * 100, 9, 15, 0, 0, 7); g.fill(); }
  }
  const y = spec.kind === 'critter' ? 376 : 350; g.strokeStyle = ink; g.lineCap = 'round';
  if (spec.kind === 'critter') { g.fillStyle = ink; g.beginPath(); g.ellipse(256, 318, 20, 14, 0, 0, 7); g.fill(); }
  if (sweat && spec.kind !== 'critter') { const d = (t * 0.9) % 1.3; g.globalAlpha = clamp(3 - d * 2.6); g.fillStyle = '#8fd8ff'; g.strokeStyle = '#2f8fd0'; g.lineWidth = 5; const X = 452, Y = 170 + d * 90; g.beginPath(); g.moveTo(X, Y - 42); g.quadraticCurveTo(X + 30, Y + 4, X, Y + 20); g.quadraticCurveTo(X - 30, Y + 4, X, Y - 42); g.fill(); g.stroke(); g.globalAlpha = 1; g.strokeStyle = ink; }
  if (emotion === 'whistle') { g.fillStyle = '#4a1218'; g.lineWidth = 8; g.beginPath(); g.ellipse(262, y - 2, 13 + Math.sin(t * 9) * 3, 15 + Math.sin(t * 9) * 3, 0, 0, 7); g.fill(); g.stroke(); }
  else if (emotion === 'trembling') { g.lineWidth = 9; g.beginPath(); for (let i = 0; i <= 24; i++) { const u = i / 12 - 1; g.lineTo(256 + u * 40, y - 8 + u * u * 15 + Math.sin(u * 8 + t * 26) * 4.5); } g.stroke(); }
  else if (m <= 0.12) { g.lineWidth = 9; g.beginPath(); g.moveTo(256 - 42, y - curve * 9); g.quadraticCurveTo(256, y + curve * 30, 256 + 42, y - curve * 9); g.stroke(); }
  else { const w = 34 - m * 6 + Math.max(0, curve) * 12, h = 10 + m * 42; g.fillStyle = '#4a1218'; g.lineWidth = 6; g.beginPath(); g.ellipse(256, y + h * 0.3, w, h, 0, 0, 7); g.fill(); g.save(); g.clip(); g.fillStyle = '#ee6f78'; g.beginPath(); g.ellipse(256, y + h * 1.1, w * 0.8, h * 0.6, 0, 0, 7); g.fill(); g.restore(); g.stroke(); }
}
function fabric({ pattern = 'none', top_color: top, accent_color: acc }) {
  if (pattern === 'none' || pattern === 'trim') return {};
  const make = (kind) => new THREE.MeshStandardMaterial({ roughness: 0.78, map: canvasTex(256, 256, (g) => {
    g.fillStyle = kind === 'plain' ? acc : top; g.fillRect(0, 0, 256, 256); g.fillStyle = acc;
    if (kind === 'stripes') for (let i = 0; i < 5; i++) g.fillRect(0, i * 52 + 14, 256, 25);
    if (kind === 'checks') { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) g.fillRect(x * 64, y * 64, 64, 64); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 4; for (let i = 0; i < 4; i++) { g.strokeRect(i * 64 + 32, -9, 999, 999); g.strokeRect(-9, i * 64 + 32, 999, 999); } }
    if (kind === 'dots') for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { g.beginPath(); g.arc(x * 56 + (y % 2) * 28, y * 56 + 16, 13, 0, 7); g.fill(); }
    if (kind === 'flames') for (const [c, h] of [[acc, 150], [shade(acc, 0.45), 92]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, 256); for (let i = 0; i < 5; i++) { const x = i * 51.2; g.quadraticCurveTo(x + 4, 256 - h * 0.5, x + 24 + (i % 2) * 10, 256 - h * (i % 2 ? 1 : 0.72)); g.quadraticCurveTo(x + 40, 256 - h * 0.4, x + 51.2, 256 - h * 0.22); } g.lineTo(256, 256); g.fill(); }
  }) });
  if (pattern === 'striped_sleeves') return { sleeve: make('stripes') };
  if (pattern === 'varsity') return { sleeve: make('plain') };
  const m = make(pattern); return { body: m, sleeve: m };
}
const emblemTex = (kind, color) => canvasTex(256, 256, (g) => {
  g.translate(128, 128); g.fillStyle = color; g.strokeStyle = 'rgba(15,12,20,.55)'; g.lineWidth = 9; g.lineJoin = 'round'; const go = () => { g.stroke(); g.fill(); }, dot = (x, y, a, b = a) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
  g.beginPath();
  if (kind === 'star') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 44 : 104; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); go(); }
  if (kind === 'heart') { g.moveTo(0, 92); g.bezierCurveTo(-150, -10, -70, -125, 0, -50); g.bezierCurveTo(70, -125, 150, -10, 0, 92); go(); }
  if (kind === 'bolt') { for (const [x, y] of [[20, -108], [-62, 18], [-8, 18], [-26, 108], [66, -28], [10, -28]]) g.lineTo(x, y); g.closePath(); go(); }
  if (kind === 'moon') { g.arc(0, 0, 92, 0.7, 5.2); g.quadraticCurveTo(-36, 6, 70, 59); g.closePath(); go(); }
  if (kind === 'sun') { for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12, q = i % 2 ? 66 : 108; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); go(); }
  if (kind === 'skull') { g.arc(0, -18, 78, 0, 7); go(); g.beginPath(); g.roundRect(-44, 40, 88, 52, 12); go(); g.fillStyle = '#17131f'; dot(-30, -12, 21, 25); dot(30, -12, 21, 25); for (const x of [-18, 0, 18]) g.fillRect(x - 3, 62, 6, 28); }
  if (kind === 'paw') { dot(0, 40, 58, 48); for (const [x, y] of [[-78, -12], [-30, -62], [30, -62], [78, -12]]) dot(x, y, 23, 30); }
  if (kind === 'leaf') { g.moveTo(-80, 84); g.bezierCurveTo(-120, -60, 20, -110, 96, -96); g.bezierCurveTo(104, 30, 20, 110, -80, 84); go(); g.beginPath(); g.moveTo(-96, 100); g.lineTo(50, -50); g.stroke(); }
  if (kind === 'question') { g.fillStyle = '#ffc62e'; g.strokeStyle = '#8a5a08'; g.beginPath(); g.arc(0, 0, 104, 0, 7); go(); g.font = '170px Lilita'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1d2a55'; g.fillText('?', 0, 10); }
  if (kind === 'number') { g.font = '190px Lilita'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText('7', 0, 8); g.fillText('7', 0, 8); }
});

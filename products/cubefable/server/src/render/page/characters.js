import { THREE, box, group, mat, shade, clamp, lerp, ease, easeOut, wob, rng } from './util.js';

const BUILDS = {
  kid: { s: 0.8, w: 0.95, leg: 0.4, torso: 0.52, head: 1.1 },
  average: { s: 1, w: 1, leg: 0.5, torso: 0.62, head: 1 },
  tall: { s: 1.08, w: 0.92, leg: 0.68, torso: 0.72, head: 0.92 },
  broad: { s: 1.05, w: 1.28, leg: 0.44, torso: 0.7, head: 1 },
};
const FACES = { // brow lift, brow tilt (+ = worried), eye openness, pupil scale, mouth curve, resting gape
  neutral: [0, 0, 1, 1, 0.12, 0], happy: [0.15, 0.1, 0.95, 1.1, 0.9, 0.1], excited: [0.5, 0.1, 1.18, 1.2, 1, 0.4],
  sad: [0.1, 0.75, 0.75, 1.05, -0.7, 0], worried: [0.3, 0.6, 1.02, 0.9, -0.35, 0], scared: [0.7, 0.6, 1.3, 0.55, -0.5, 0.35],
  surprised: [0.9, 0, 1.32, 0.8, 0, 0.6], angry: [-0.5, -0.8, 0.78, 0.85, -0.6, 0], smug: [0.1, -0.25, 0.62, 1, 0.6, 0],
  sleepy: [-0.1, 0.25, 0.32, 1, 0, 0], determined: [-0.35, -0.5, 0.85, 0.95, 0.05, 0],
};

export function buildCharacter(spec) {
  const B = BUILDS[spec.build], shadeKind = spec.kind === 'shade', robot = spec.kind === 'robot', critter = spec.kind === 'critter';
  const skin = shadeKind ? '#08080d' : spec.skin;
  const top = shadeKind ? '#0a0a10' : spec.top_color, bottom = shadeKind ? '#08080d' : spec.bottom_color;
  const so = { rough: shadeKind ? 1 : robot ? 0.35 : 0.7, metal: robot ? 0.35 : 0 };
  const leg = B.leg * (shadeKind ? 1.8 : 1), torsoH = B.torso * (shadeKind ? 1.35 : 1), armLen = (shadeKind ? 0.95 : 0.52) * (torsoH / 0.62) ** 0.5;
  const root = group(null), body = group(root), hip = group(body, 0, leg, 0), acc = spec.accent_color;
  root.scale.setScalar(B.s);
  const tw = 0.66 * B.w * (shadeKind ? 0.85 : 1), td = 0.42;

  // torso: slightly tapered stack gives these figures their own outline
  const torso = group(hip);
  box(torso, [tw, torsoH * 0.62, td], [0, torsoH * 0.66, 0], top, { r: 0.09, seg: 3, ...so });
  box(torso, [tw * 0.9, torsoH * 0.5, td * 0.94], [0, torsoH * 0.25, 0], spec.outfit === 'overalls' ? bottom : top, { r: 0.07, seg: 2, ...so });
  const fz = td / 2;
  if (!shadeKind) {
    if (spec.outfit === 'hoodie') { box(torso, [tw * 0.55, 0.16, 0.06], [0, 0.2, fz], shade(top, -0.18), { r: 0.03 }); box(torso, [tw * 0.98, 0.14, td * 1.08], [0, torsoH * 0.97, -0.02], shade(top, -0.12), { r: 0.06, seg: 2 }); box(torso, [0.025, 0.2, 0.02], [0.07, torsoH * 0.72, fz + 0.01], acc, { r: 0.01 }); box(torso, [0.025, 0.16, 0.02], [-0.07, torsoH * 0.74, fz + 0.01], acc, { r: 0.01 }); }
    if (spec.outfit === 'suit' || spec.outfit === 'coat') { box(torso, [0.2, torsoH * 0.55, 0.03], [0, torsoH * 0.68, fz], '#f4f1ea', { r: 0.01 }); box(torso, [0.075, torsoH * 0.46, 0.03], [0, torsoH * 0.66, fz + 0.02], acc, { r: 0.01 }); for (const s of [-1, 1]) box(torso, [0.1, torsoH * 0.6, 0.04], [s * 0.13, torsoH * 0.68, fz + 0.01], shade(top, 0.1), { r: 0.01, rot: [0, 0, s * 0.12] }); }
    if (spec.outfit === 'coat') box(torso, [tw * 1.08, 0.34, td * 1.1], [0, -0.08, 0], shade(top, -0.06), { r: 0.05 });
    if (spec.outfit === 'dress') { box(torso, [tw * 1.15, 0.2, td * 1.25], [0, 0.06, 0], top, { r: 0.05 }); box(torso, [tw * 1.35, 0.2, td * 1.5], [0, -0.1, 0], top, { r: 0.05 }); box(torso, [tw * 0.94, 0.07, td], [0, 0.2, 0], acc, { r: 0.02 }); }
    if (spec.outfit === 'overalls') { box(torso, [tw * 0.6, torsoH * 0.42, 0.05], [0, torsoH * 0.55, fz], bottom, { r: 0.02 }); for (const s of [-1, 1]) { box(torso, [0.09, torsoH * 0.34, td * 1.05], [s * tw * 0.26, torsoH * 0.86, 0], bottom, { r: 0.02 }); box(torso, [0.06, 0.06, 0.03], [s * tw * 0.24, torsoH * 0.72, fz + 0.03], acc, { r: 0.02 }); } }
    if (spec.outfit === 'uniform') { box(torso, [tw * 1.02, 0.09, td * 1.04], [0, 0.05, 0], '#22242c', { r: 0.02 }); box(torso, [0.1, 0.07, 0.03], [0, 0.05, fz + 0.02], acc, { r: 0.01 }); for (const s of [-1, 1]) box(torso, [0.16, 0.05, td * 0.8], [s * tw * 0.4, torsoH * 0.98, 0], acc, { r: 0.02 }); box(torso, [0.13, 0.13, 0.02], [tw * 0.24, torsoH * 0.72, fz + 0.01], shade(top, -0.2), { r: 0.02 }); }
    if (spec.outfit === 'tee') box(torso, [tw * 1.01, 0.09, td * 1.01], [0, torsoH * 0.52, 0], acc, { r: 0.02 });
    if (robot) { box(torso, [0.3, 0.2, 0.03], [0, torsoH * 0.62, fz + 0.01], '#15202b', { r: 0.03 }); for (let i = 0; i < 3; i++) box(torso, [0.05, 0.05, 0.03], [-0.08 + i * 0.08, torsoH * 0.62, fz + 0.025], acc, { glow: 1.4, r: 0.02 }); }
  }

  const legs = [-1, 1].map((s) => {
    const p = group(body, s * tw * 0.25, leg, 0);
    box(p, [tw * 0.4, leg * 0.8, 0.3], [0, -leg * 0.4, 0], spec.outfit === 'dress' ? skin : bottom, { r: 0.05, seg: 2, ...so });
    box(p, [tw * 0.44, 0.15, 0.42], [0, -leg + 0.075, 0.05], shadeKind ? skin : shade(acc, -0.35), { r: 0.06, seg: 2 });
    return p;
  });
  const arms = [-1, 1].map((s) => {
    const sh = group(torso, s * (tw / 2 + 0.085), torsoH * 0.88, 0), aw = shadeKind ? 0.13 : 0.19;
    box(sh, [aw, armLen * 0.55, aw + 0.03], [0, -armLen * 0.22, 0], spec.outfit === 'overalls' ? shade(top, -0.05) : top, { r: 0.06, seg: 2, ...so });
    const el = group(sh, 0, -armLen * 0.46, 0);
    box(el, [aw * 0.92, armLen * 0.45, aw * 0.98], [0, -armLen * 0.18, 0], spec.outfit === 'tee' || spec.outfit === 'dress' ? skin : shade(top, -0.07), { r: 0.05, seg: 2, ...so });
    box(el, [aw * 1.15, 0.19, aw * 1.15], [0, -armLen * 0.46, 0], robot ? acc : skin, { r: 0.07, seg: 2, ...so });
    if (!shadeKind) box(el, [0.07, 0.1, 0.07], [-s * aw * 0.55, -armLen * 0.43, 0.05], robot ? acc : skin, { r: 0.03, ...so });
    return { sh, el, s };
  });

  // head
  const hw = 0.96 * B.head * (shadeKind ? 0.62 : 1), hh = 0.82 * B.head * (shadeKind ? 0.95 : 1), hd = 0.82 * B.head * (shadeKind ? 0.7 : 1);
  const neck = group(torso, 0, torsoH * 0.98, 0), head = group(neck, 0, hh / 2 + 0.015, 0);
  box(head, [hw, hh, hd], [0, 0, 0], skin, { r: 0.17 * B.head, seg: 4, ...so });
  const H = spec.hair_color, hr = { r: 0.07, seg: 2, rough: 0.9 };
  const cap = (h = 0.2, c = H) => box(head, [hw * 1.07, h, hd * 1.07], [0, hh / 2 - h * 0.22, -0.01], c, { ...hr, r: 0.09 });
  const back = (h, c = H) => box(head, [hw * 1.05, h, 0.16], [0, hh / 2 - h / 2, -hd / 2 + 0.01], c, hr);
  if (!shadeKind) switch (spec.hair) {
    case 'short': cap(); back(0.62); box(head, [hw * 0.62, 0.15, 0.13], [-hw * 0.14, hh * 0.41, hd / 2], H, { ...hr, rot: [0, 0, 0.14] }); box(head, [hw * 0.34, 0.13, 0.12], [hw * 0.3, hh * 0.42, hd / 2], H, { ...hr, rot: [0, 0, -0.2] }); break;
    case 'bob': cap(0.24); back(0.78); for (const s of [-1, 1]) box(head, [0.14, 0.66, hd * 0.86], [s * hw * 0.5, 0.02, -0.06], H, hr); box(head, [hw * 0.92, 0.17, 0.12], [0, hh * 0.37, hd / 2], H, hr); break;
    case 'long': cap(0.24); back(1.35); for (const s of [-1, 1]) box(head, [0.14, 1.05, hd * 0.62], [s * hw * 0.5, -0.14, -0.14], H, hr); box(head, [hw * 0.5, 0.18, 0.12], [-hw * 0.24, hh * 0.38, hd / 2], H, { ...hr, rot: [0, 0, 0.25] }); box(head, [hw * 0.44, 0.16, 0.12], [hw * 0.27, hh * 0.39, hd / 2], H, { ...hr, rot: [0, 0, -0.25] }); break;
    case 'bun': cap(); back(0.5); box(head, [0.38, 0.34, 0.38], [0, hh / 2 + 0.2, -0.12], H, { r: 0.14, seg: 3 }); box(head, [0.3, 0.07, 0.3], [0, hh / 2 + 0.06, -0.12], acc, { r: 0.03 }); box(head, [hw * 0.7, 0.13, 0.12], [-0.08, hh * 0.42, hd / 2], H, { ...hr, rot: [0, 0, 0.12] }); break;
    case 'spiky': cap(0.16); back(0.45); { const r = rng(spec.id); for (let i = 0; i < 9; i++) box(head, [0.2, 0.34, 0.2], [-hw * 0.4 + (i % 3) * hw * 0.4, hh / 2 + 0.07, -hd * 0.34 + Math.floor(i / 3) * hd * 0.36], H, { r: 0.05, rot: [0.5 - Math.floor(i / 3) * 0.1, 0, 0.35 - (i % 3) * 0.35 + r() * 0.2] }); } break;
    case 'curly': { const r = rng(spec.id); for (let i = 0; i < 30; i++) { const a = r() * 6.28, u = r(); const x = Math.cos(a) * hw * 0.5 * Math.sqrt(u), z = Math.sin(a) * hd * 0.5 * Math.sqrt(u); box(head, [0.27, 0.25, 0.27], [x, hh / 2 + 0.06 - u * 0.1 + r() * 0.06, z], H, { r: 0.1, seg: 2, rot: [r(), r(), r()] }); } for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box(head, [0.22, 0.24, 0.24], [s * hw * 0.5, 0.26 - i * 0.18, -0.06 - i * 0.07], H, { r: 0.09, seg: 2, rot: [i, i, 0] }); back(0.82); } break;
    case 'ponytail': cap(); back(0.45); box(head, [0.2, 0.16, 0.2], [0, hh * 0.32, -hd / 2 - 0.13], acc, { r: 0.05 }); box(head, [0.26, 0.72, 0.22], [0, -0.06, -hd / 2 - 0.26], H, { r: 0.09, seg: 2, rot: [0.25, 0, 0] }); box(head, [hw * 0.8, 0.14, 0.12], [0.06, hh * 0.41, hd / 2], H, { ...hr, rot: [0, 0, -0.1] }); break;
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
  const A = new Set(spec.accessories);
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
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(hw * 0.9, hh * 0.9), fm); plane.position.z = hd / 2 + (critter ? 0.066 : 0.008); head.add(plane);
  let lastFace = '';

  function drawFace(emotion, t, mouth) {
    const [lift, tilt, open0, pup, curve, gape] = FACES[emotion];
    const p = (t + (spec.id.length * 0.7)) % 3.4, blink = p < 0.15 && emotion !== 'scared' ? Math.abs(p - 0.075) / 0.075 : 1;
    const open = open0 * blink, m = clamp(Math.max(gape, mouth)), lookX = wob(t * 0.5, spec.id.length) * 7;
    const key = [emotion, open.toFixed(2), m.toFixed(2), lookX.toFixed(0)].join();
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

  const headY = (leg + torsoH + hh / 2) * B.s;
  const facing = { camera: 0, left: -0.95, right: 0.95, away: Math.PI }[spec.facing ?? 'camera'];

  function update({ action, emotion, t, dur, mouth = 0, x = 0, z = 0, face = 'camera', lookAt = null, speaking = false, phase = 0 }) {
    const base = { camera: 0, left: -0.95, right: 0.95, away: Math.PI }[face] ?? facing;
    const P = { aL: 0.04, aR: 0.04, zL: 0.08, zR: 0.08, eL: 0.12, eR: 0.12, lL: 0, lR: 0, hx: 0, hy: 0, hz: 0, tx: 0, tz: 0, y: 0, dx: 0, dz: 0, ry: base, fall: 0 };
    const T = t + phase, breathe = Math.sin(T * 2.1) * 0.012; P.y = 0; P.hz = wob(T * 0.55, phase) * 0.03; P.aL += breathe; P.aR -= breathe;
    const walk = (sp, amp = 0.62) => { const s = Math.sin(T * sp); P.lL = s * amp; P.lR = -s * amp; P.aL = -s * amp * 0.9; P.aR = s * amp * 0.9; P.eL = P.eR = 0.45; P.y = Math.abs(Math.cos(T * sp)) * 0.05; P.tz = s * 0.03; };
    if (speaking) { const s = Math.sin(T * 5.1), q = Math.sin(T * 3.3 + 1); P.hx = mouth * 0.07; P.hz += s * 0.03; P.aR = 0.45 + q * 0.25; P.eR = 1.25 + s * 0.3; P.aL = 0.25 - q * 0.18; P.eL = 0.9 - s * 0.25; }
    const arrive = Math.min(dur * 0.55, 1.7), a = clamp(t / arrive);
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
      case 'hold_up': P.aR = 1.75; P.eR = 0.65; P.zR = 0.05; break;
    }
    if (emotion === 'scared' && action === 'idle') { P.aL = P.aR = 0.6; P.eL = P.eR = 1.7; P.zL = P.zR = -0.15; P.dx += Math.sin(T * 34) * 0.008; }
    if (emotion === 'sad' && action === 'idle') { P.hx += 0.16; P.tx += 0.06; }
    if (lookAt !== null && Math.abs(P.hy) < 0.01) P.hy = clamp(lookAt - P.ry, -0.6, 0.6) * ease(t / 0.4);
    if (face === 'away' && action !== 'walk_away') P.dz = -P.dz; // forward means the way the character faces
    root.position.set(x + P.dx, 0, z + P.dz); root.rotation.y = P.ry;
    body.position.y = P.y; body.rotation.x = -P.fall * 1.5; body.position.z = -P.fall * 0.2; if (P.fall) body.position.y = P.fall * 0.22;
    torso.rotation.set(P.tx, 0, P.tz); neck.rotation.set(P.hx - P.tx * 0.5, P.hy, P.hz);
    legs[0].rotation.x = P.lL; legs[1].rotation.x = P.lR;
    for (const [i, aa, zz, ee] of [[0, P.aL, P.zL, P.eL], [1, P.aR, P.zR, P.eR]]) { arms[i].sh.rotation.set(-aa, 0, arms[i].s * zz); arms[i].el.rotation.x = -ee; }
    torso.scale.y = 1 + breathe * 0.6;
    drawFace(emotion, T, mouth);
  }
  return { root, head, hand: arms[1].el, handY: -armLen * 0.5, update, headY, height: headY + (hh / 2) * B.s, scale: B.s };
}

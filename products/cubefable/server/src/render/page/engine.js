import { THREE, clamp, lerp, ease, easeOut, wob, rng, box } from './util.js';
import { buildCharacter } from './characters.js';
import { buildSet, prop } from './sets.js';
import { drawOverlay } from './overlay.js';

const SPOT = { far_left: [-1.75, -0.4], left: [-0.72, 0], center: [0, 0], right: [0.72, 0], far_right: [1.75, -0.4], back_left: [-1.35, -2], back_center: [0, -2.3], back_right: [1.35, -2], front_left: [-1.15, 1.05], front_right: [1.15, 1.05] };
const FOV = 35, VK = 2 * Math.tan((FOV * Math.PI) / 360), ASPECT = 9 / 16;
let R, out, og, cur;

function init(W, H) {
  const c = document.createElement('canvas');
  R = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setPixelRatio(1); R.setSize(W, H, false);
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.outputColorSpace = THREE.SRGBColorSpace;
  out = new OffscreenCanvas(W, H); og = out.getContext('2d', { alpha: false });
}

window.loadScene = async (job) => {
  await Promise.all([document.fonts.load('40px Lilita'), document.fonts.load('40px Barlow')]);
  if (!R || out.width !== job.width) init(job.width, job.height);
  if (cur) cur.scene.traverse((o) => { if (o.isMesh && o.material.map) { o.material.map.dispose(); } });
  const sc = job.scene, scene = new THREE.Scene(), env = buildSet(scene, sc.set, sc.lighting, job.seed + sc.set, sc.on_screen_text);
  const people = sc.characters.map((c, i) => { const spec = job.cast.find((k) => k.id === c.id), rig = buildCharacter(spec, job.style.look); scene.add(rig.root); let [x, z] = SPOT[c.position]; if (sc.set === 'hallway') x = clamp(x, -1.15, 1.15); return { ...c, spec, rig, x, z, phase: i * 1.37 }; });
  for (const p of sc.props) { let [x, z] = SPOT[p.position]; if (people.some((q) => q.position === p.position)) { x += x >= 0 ? 0.85 : -0.85; z -= 0.5; } const n = scene.children.length; prop(scene, p.name, x, z, p.text); if (p.position.startsWith('front')) for (const o of scene.children.slice(n)) o.userData.front = true; }
  cur = { job, scene, env, people, points: weather(scene, sc, job.seed), lights: [] };
  scene.traverse((o) => { if (o.isPointLight) cur.lights.push(o); });
  const bold = job.style.look === 'bold'; R.toneMapping = bold ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping; // neutral keeps colours strong
  R.toneMappingExposure = env.L.ex * (bold ? 0.98 : 1.12);
  if (bold) { const white = new THREE.Color('#ffffff'); env.key.color.lerp(white, 0.55); env.hemi.color.lerp(white, 0.5); } // skin and clothes keep their own colour in warm or cool light
  const cams = [sc.camera, ...(sc.cuts ?? [])], at = cams.map((_, i) => { const x = (job.duration * i) / cams.length; return i ? job.words.map((w) => w.start).reduce((b, s) => (Math.abs(s - x) < Math.abs(b - x) && Math.abs(s - x) < 0.5 ? s : b), x) : 0; });
  cur.shots = cams.map((c, i) => ({ ...c, from: at[i], dur: (at[i + 1] ?? job.duration) - at[i] }));
  cur.back = scene.children.filter((o) => !o.isLight && !people.some((p) => p.rig.root === o) && !cur.points.some((q) => q.m === o) && !(o.target));
  return true;
};

function weather(scene, sc, seed) {
  const kinds = { rain: [260, '#bcd4ee', [0.018, 0.5, 0.018]], snow: [220, '#ffffff', [0.055, 0.055, 0.055]], dust: [90, '#ffe9c0', [0.022, 0.022, 0.022]], embers: [70, '#ff8a3c', [0.035, 0.035, 0.035]], fireflies: [36, '#d8ff7a', [0.05, 0.05, 0.05]], sparkles: [60, '#fff0a0', [0.06, 0.06, 0.06]] }, sets = [];
  const names = [sc.weather, sc.effects.includes('sparkles') ? 'sparkles' : 'none'];
  if (sc.weather === 'fog') { scene.fog.near = 3.5; scene.fog.far = 17; }
  for (const n of names) { if (!kinds[n]) continue; const [count, color, size] = kinds[n], r = rng(seed + n);
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: n === 'rain' ? 0.55 : n === 'dust' ? 0.5 : 0.95, fog: false }), count); m.frustumCulled = false; scene.add(m);
    sets.push({ n, m, p: Array.from({ length: count }, () => [-5 + r() * 10, r() * 7, -5 + r() * 9, r() * 6.28, 0.6 + r() * 0.8]) }); }
  return sets;
}
const M = new THREE.Matrix4();
function moveWeather(t) {
  for (const { n, m, p } of cur.points) { p.forEach(([x, y, z, a, k], i) => { let X = x, Y = y, Z = z, s = 1;
    if (n === 'rain') Y = ((y - t * 11 * k) % 7 + 7) % 7; else if (n === 'snow') { Y = ((y - t * 0.9 * k) % 7 + 7) % 7; X += Math.sin(t + a) * 0.3; }
    else if (n === 'embers') { Y = (y + t * 0.9 * k) % 7; X += Math.sin(t * 2 + a) * 0.25; } else if (n === 'sparkles') { Y = (y * 0.5 + t * 0.3) % 3.5; s = Math.max(0.01, Math.sin(t * 5 + a)); } else { X += Math.sin(t * 0.5 * k + a) * 0.5; Y = (y * 0.55) + Math.sin(t * 0.7 + a * 2) * 0.25; if (n === 'fireflies') s = Math.max(0.01, Math.sin(t * 2.4 * k + a)); }
    M.makeScale(s, s, s).setPosition(X, Y, Z); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; }
}

function aim(T) { // camera solver: picks framing from who is on screen, then applies the move
  const { job, people, env } = cur, now = cur.shots.findLast((s) => T >= s.from - 1e-6), { shot, move, focus, intensity: k, dur } = now, t = T - now.from, e = ease(t / dur);
  const subj = people.find((p) => p.id === focus), set = subj ? [subj] : people, settle = (p) => (p.action === 'walk_away' ? -0.4 * dur * 0.75 : p.action === 'creep' ? 0.5 : 0);
  const xs = set.map((p) => p.x), cx = set.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : 0, cz = set.length ? set.reduce((a, p) => a + p.z + settle(p), 0) / set.length : -0.5;
  const head = set.length ? Math.max(...set.map((p) => p.rig.headY * (p.action === 'sit' ? 0.82 : 1))) : 1.3, topY = set.length ? Math.max(...set.map((p) => p.rig.height)) : 1.8, span = set.length ? Math.max(...xs) - Math.min(...xs) + 1.35 : 1.5;
  let v = { wide: 6, full: 3.9, medium: 2.95, close_up: 2.15, extreme_close_up: 1.4, two_shot: 3.2, over_shoulder: 2.9, low_angle: 3.2, high_angle: 3.8, dutch: 2.8, top_down: 4.8 }[shot];
  if (job.style.look === 'bold' && set.length) v *= { close_up: 0.76, extreme_close_up: 0.84, medium: 0.8, dutch: 0.8, low_angle: 0.85 }[shot] ?? 1; // smaller heads, so move in
  if (!['extreme_close_up', 'close_up', 'over_shoulder'].includes(shot) || set.length > 1) v = Math.max(v, span / ASPECT);
  let ly = { wide: topY * 0.62, full: topY * 0.5, medium: head - 0.34, close_up: head - 0.2, extreme_close_up: head - 0.02, two_shot: head - 0.42, over_shoulder: head - 0.3, low_angle: head - 0.35, high_angle: head - 0.55, dutch: head - 0.28, top_down: 0.7 }[shot];
  if (job.style.look === 'bold' && set.length) ly += { close_up: 0.03, extreme_close_up: -0.03, medium: 0.02 }[shot] ?? 0;
  let d = v / VK, az = { medium: 0.14, close_up: 0.1, dutch: 0.3, low_angle: -0.16, wide: 0.06 }[shot] ?? 0, el = { wide: 0.1, low_angle: -0.32, high_angle: 0.62, top_down: 1.12, full: 0.05 }[shot] ?? 0.03, roll = shot === 'dutch' ? 0.2 : 0;
  let tx = cx, tz = cz, px = 0, py = 0;
  if (shot === 'over_shoulder' && people.length > 1) { const a = subj ?? people[0], b = people.find((p) => p !== a); az = Math.atan2(b.x - a.x, b.z - a.z) * 0.74; const gap = Math.hypot(a.x - b.x, a.z - b.z); d = Math.max(gap + 2.5, d * 0.95); tx = lerp(a.x, b.x, 0.28); tz = lerp(a.z, b.z, 0.28); }
  if (subj && ['close_up', 'extreme_close_up', 'medium'].includes(shot)) az += { left: -0.75, right: 0.75 }[subj.facing] ?? 0; // come round to see the face
  let hand = 0.25;
  switch (move) {
    case 'push_in': d *= 1 - 0.24 * k * e; break; case 'pull_out': d *= 1 - 0.2 * k * (1 - e); break; case 'creep_in': d *= 1 - 0.13 * k * (t / dur); hand = 0.7; break;
    case 'pan_left': px = lerp(0.55, -0.55, e) * k; break; case 'pan_right': px = lerp(-0.55, 0.55, e) * k; break;
    case 'orbit_left': az += lerp(0.38, -0.3, e) * k; break; case 'orbit_right': az += lerp(-0.38, 0.3, e) * k; break;
    case 'crane_up': el += lerp(-0.06, 0.34, e) * k; py = lerp(-0.35, 0, e) * k; break; case 'crane_down': el += lerp(0.42, 0, e) * k; py = lerp(0.5, 0, e) * k; break;
    case 'handheld': hand = 2.1 * k; break; case 'snap_zoom': d *= 1 - 0.34 * Math.min(1.3, k) * easeOut((t - Math.min(dur * 0.4, 1.2)) / 0.16); break;
  }
  const maxX = job.scene.set === 'hallway' ? 1.7 : env.indoor ? 4.1 : 20; el = Math.max(el, -0.35);
  let x = tx + Math.sin(az) * Math.cos(el) * d + px, y = Math.max(0.22, ly + Math.sin(el) * d), z = tz + Math.cos(az) * Math.cos(el) * d;
  let sh = 0; if (job.scene.effects.includes('screen_shake')) { const hits = job.sfx.filter((s) => ['impact', 'boom', 'door_slam', 'thunder'].includes(s.name)).map((s) => s.time); for (const h of hits.length ? hits : [0.1]) if (t >= h) sh += Math.exp(-(t - h) * 5) * 0.16; }
  const f = hand * 0.022;
  const cam = cur.cam ??= new THREE.PerspectiveCamera(FOV, ASPECT, 0.1, 90);
  cam.position.set(clamp(x, -maxX, maxX) + wob(t, 1) * f + Math.sin(t * 71) * sh, y + wob(t, 2) * f + Math.sin(t * 93) * sh, z);
  cam.up.set(0, 1, 0); cam.lookAt(tx + px * 0.9 + wob(t * 0.9, 3) * f, ly + py + wob(t * 0.8, 4) * f, tz); cam.rotateZ(roll + wob(t, 5) * f * 0.25);
  return cam;
}

function frame(i) {
  const { job, scene, env, people, lights } = cur, t = i / job.fps, dur = job.duration, fx = new Set(job.scene.effects);
  const now = job.words.find((w) => t >= w.start - 0.05 && t <= w.end + 0.12), talker = now && people.find((p) => p.id === now.speaker);
  for (const p of people) { const speaking = p === talker, mouth = job.mouths[p.id]?.[i] ?? 0; const other = talker && !speaking && p.facing !== 'away' ? Math.atan2(talker.x - p.x, talker.z - p.z + 1.1) : null;
    p.rig.update({ action: p.action === 'talk' ? 'idle' : p.action, emotion: feel(p, t), t, dur, mouth, x: p.x, z: p.z, face: p.facing, speaking, lookAt: other, phase: p.phase }); }
  scene.traverse((o) => { const u = o.userData; if (u.flame) o.scale.set(1 + wob(t * 4, u.flame) * 0.15, 1 + wob(t * 5, u.flame * 9) * 0.28, 1); if (u.spin) o.rotation.y = t * u.spin; if (u.drift) { u.x0 ??= o.position.x; o.position.x = u.x0 + t * u.drift; } });
  moveWeather(t);
  let k = 1, flash = 0;
  if (fx.has('light_flicker')) { const r = rng(Math.floor(t * 14) + 'f')(); k = r < 0.3 ? 0.25 : r < 0.42 ? 0.6 : 1; }
  if (fx.has('slow_dim')) k *= lerp(1, 0.3, ease(t / dur));
  if (fx.has('lightning')) { const hits = job.sfx.filter((s) => s.name === 'thunder').map((s) => Math.max(0, s.time - 0.15)); for (const h of hits.length ? hits : [dur * 0.3]) { const q = t - h; if (q >= 0 && q < 0.5) flash += q < 0.07 ? 1 : q < 0.13 ? 0.15 : Math.exp(-(q - 0.13) * 9) * 0.9; } }
  const L = env.L; env.hemi.intensity = L.hemi[2] * 1.15 * lerp(0.35, 1, k) + flash * 2.2; env.key.intensity = L.key[1] * k + flash * 5; for (const l of lights) l.intensity = l.userData.base * k * (1 + wob(t * 3, l.position.x) * 0.05);
  paint(scene, aim(t), t);
  drawOverlay(og, job, t, flash);
}
const feel = (p, t) => cur.shots.filter((s) => s.emotion && s.focus === p.id && t >= s.from).at(-1)?.emotion ?? p.emotion;
const CLOSE = new Set(['close_up', 'extreme_close_up', 'medium', 'low_angle', 'dutch']);
let soft;
/** Close shots in the bold look get a soft background: the set is drawn small and blurred, then people are drawn sharp on top. */
function paint(scene, cam, t) {
  const W = out.width, H = out.height, shot = cur.shots.findLast((s) => t >= s.from - 1e-6).shot; og.globalAlpha = 1;
  if (cur.job.style.look !== 'bold' || !CLOSE.has(shot) || !cur.people.length) { R.setViewport(0, 0, W, H); R.render(scene, cam); og.drawImage(R.domElement, 0, 0); return; }
  const w = Math.round(W / 3), h = Math.round(H / 3), folk = cur.people.map((p) => p.rig.root), bg = scene.background, front = cur.back.filter((o) => o.userData.front);
  folk.forEach((o) => (o.visible = false)); R.setViewport(0, 0, w, h); R.setScissor(0, 0, w, h); R.setScissorTest(true); R.render(scene, cam); R.setScissorTest(false); folk.forEach((o) => (o.visible = true));
  if (!soft || soft.width !== w) soft = new OffscreenCanvas(w, h); const g = soft.getContext('2d'); g.filter = `blur(${(w / 360) * (shot === 'medium' ? 2.2 : 3.6)}px)`; g.drawImage(R.domElement, 0, H - h, w, h, -w * 0.02, -h * 0.02, w * 1.04, h * 1.04);
  og.imageSmoothingQuality = 'high'; og.drawImage(soft, 0, 0, W, H);
  cur.back.forEach((o) => (o.visible = front.includes(o))); scene.background = null; R.setClearColor(0, 0); R.setViewport(0, 0, W, H); R.render(scene, cam); scene.background = bg; cur.back.forEach((o) => (o.visible = true));
  og.drawImage(R.domElement, 0, 0);
}
window.renderFrame = async (i, type = 'image/jpeg', q = 0.94) => {
  frame(i); const b = new Uint8Array(await (await out.convertToBlob({ type, quality: q })).arrayBuffer());
  let s = ''; for (let j = 0; j < b.length; j += 32768) s += String.fromCharCode.apply(null, b.subarray(j, j + 32768)); return btoa(s);
};

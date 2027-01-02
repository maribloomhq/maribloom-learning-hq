import { THREE, clamp, lerp, ease, easeOut, wob, rng, box, setRound } from './util.js';
import { drawFlat, finish } from './flat.js';
import { drawStick } from './stick.js';
import { buildCharacter, travel } from './characters.js';
import { buildSet, prop, item } from './sets.js';
import { drawOverlay, SIGNS } from './overlay.js';

const SPOT = { far_left: [-1.75, -0.4], left: [-0.72, 0], center: [0, 0], right: [0.72, 0], far_right: [1.75, -0.4], back_left: [-1.35, -2], back_center: [0, -2.3], back_right: [1.35, -2], front_left: [-1.15, 1.05], front_right: [1.15, 1.05], hug_left: [-0.4, 0.14], hug_right: [0.4, -0.06] };
const FOV = 35, VK = 2 * Math.tan((FOV * Math.PI) / 360), FLAT = new Set(['picture', 'title_card']);
// How each look is drawn. big: cartoon proportions. blur: soft background in close shots. step: frames held, as in stop motion.
const LOOK = { toy: { big: true, blur: true, vivid: true, round: 1.02, ex: 1.1, rim: 1.9, grade: true }, block: { blur: true, vivid: true }, toon: { big: true }, clay: { blur: true, vivid: true, round: 1.9, step: 2, matte: true }, comic: { vivid: true, ink: true }, cinematic: { blur: true, film: true } };
let R, out, og, cur;

function init(W, H) {
  const c = document.createElement('canvas');
  R = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setPixelRatio(1); R.setSize(W, H, false);
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.outputColorSpace = THREE.SRGBColorSpace;
  out = new OffscreenCanvas(W, H); og = out.getContext('2d', { alpha: false });
}

window.loadScene = async (job) => {
  await Promise.all([document.fonts.load('40px Lilita'), document.fonts.load('40px Barlow'), document.fonts.load('40px Baloo', 'क')]);
  if (!R || out.width !== job.width || out.height !== job.height) init(job.width, job.height);
  job.pics = {}; for (const [k, url] of Object.entries(job.images ?? {})) { const im = new Image(); im.src = url; await im.decode(); const c = new OffscreenCanvas(8, 8), g = c.getContext('2d'); g.drawImage(im, 0, 0, 8, 8); im.clear = [0, 7, 56, 63].every((p) => g.getImageData(p % 8, p >> 3, 1, 1).data[3] < 128); job.pics[k] = im; } // clear corners mean a cut-out
  if (cur) cur.scene.traverse((o) => { if (o.isMesh && o.material.map) { o.material.map.dispose(); } });
  if (FLAT.has(job.scene.set)) { cur = { job, flat: true, scene: new THREE.Scene(), shots: shotList(job) }; return true; }
  if (job.style.look === 'stickman') { cur = { job, stick: true, scene: new THREE.Scene(), shots: shotList(job) }; return true; }
  const how = LOOK[job.style.look]; setRound(how.round ?? 1);
  const sc = job.scene, scene = new THREE.Scene(), env = buildSet(scene, sc.set, sc.lighting, job.seed + sc.set, sc.on_screen_text);
  const people = sc.characters.map((c, i) => { const spec = job.cast.find((k) => k.id === c.id), rig = buildCharacter(spec, job.style.look); scene.add(rig.root); if (c.holding) { rig.item = new THREE.Group(); rig.item.position.set(0, rig.handY - 0.02, 0.17); const q = new THREE.Group(); q.position.y = 0.04; rig.item.add(q); item(q, c.holding); rig.hand.add(rig.item); } let [x, z] = SPOT[c.position]; if (sc.set === 'hallway') x = clamp(x, -1.15, 1.15); if (c.forehead) rig.label(c.forehead.text); if (/hug/.test(c.action)) z = spec.build === 'kid' ? 0.14 : -0.06; return { ...c, spec, rig, x, z, phase: i * 1.37 }; });
  if (sc.set === 'bathroom' && people[0]?.facing === 'away') { const a = people[0], rig = buildCharacter(a.spec, job.style.look); if (a.forehead) rig.label(a.forehead.text); scene.add(rig.root); people.push({ ...a, rig, facing: 'camera', x: a.x, z: -1.5 - a.z, twin: true }); } // what the mirror shows
  for (const p of sc.props) { let [x, z] = SPOT[p.position]; const cook = p.name === 'stove' && people.find((q) => q.position === p.position); const seat = p.name === 'chair' && people.find((q) => q.position === p.position && q.action === 'sit'); if (cook) z = cook.z + 0.72; else if (seat) z = seat.z - 0.06; else if (people.some((q) => q.position === p.position)) { x += x >= 0 ? 0.85 : -0.85; z -= 0.5; } const n = scene.children.length; prop(scene, p.name, x, z, p.text); if (p.position.startsWith('front') || cook) for (const o of scene.children.slice(n)) o.userData.front = true; }
  cur = { job, how, scene, env, people, points: weather(scene, sc, job.seed), lights: [] };
  scene.traverse((o) => { if (o.isPointLight) cur.lights.push(o); });
  R.toneMapping = how.vivid ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping; // neutral keeps colours strong
  R.toneMappingExposure = env.L.ex * (how.ex ?? (how.ink ? 0.6 : how.vivid ? 0.98 : how.film ? 0.86 : 0.98));
  if (how.vivid) { const white = new THREE.Color('#ffffff'); env.key.color.lerp(white, 0.55); env.hemi.color.lerp(white, 0.5); } // skin and clothes keep their own colour in warm or cool light
  if (how.rim) { const l = new THREE.DirectionalLight('#fff0d8', how.rim); l.position.set(-env.key.position.x * 0.8, 4.5, -6); scene.add(l, l.target); }
  if (how.film) { env.hemi.intensity *= 0.8; env.L = { ...env.L, hemi: [env.L.hemi[0], env.L.hemi[1], env.L.hemi[2] * 0.8], key: [env.L.key[0], env.L.key[1] * 1.15, env.L.key[2]] }; }
  if (how.ink || how.matte) restyle(scene, people, how);
  cur.shots = shotList(job);
  cur.back = scene.children.filter((o) => !o.isLight && !people.some((p) => p.rig.root === o) && !cur.points.some((q) => q.m === o) && !(o.target));
  return true;
};

function shotList(job) {
  const sc = job.scene, cams = [sc.camera, ...(sc.cuts ?? [])], at = cams.map((_, i) => { const x = (job.duration * i) / cams.length; if (cams[i].at !== undefined && i) return Math.min(cams[i].at, job.duration - 0.1); return i ? job.words.map((w) => w.start).reduce((b, s) => (Math.abs(s - x) < Math.abs(b - x) && Math.abs(s - x) < 0.5 ? s : b), x) : 0; });
  const shots = cams.map((c, i) => ({ ...c, from: at[i], dur: (at[i + 1] ?? job.duration) - at[i] })), max = job.style.max_shot_seconds ?? Infinity, n = shots.map((s) => Math.max(1, Math.ceil(s.dur / max - 1e-6)));
  for (let left = (job.scene.shot_count ?? 0) - n.reduce((a, b) => a + b, 0); left > 0; left--) { const i = shots.reduce((b, s, k) => (s.dur / n[k] > shots[b].dur / n[b] ? k : b), 0); if (shots[i].dur / (n[i] + 1) < 0.5) break; n[i]++; } // no shot shorter than half a second
  return shots.flatMap((s, i) => shorten(s, n[i], max, job));
}
/** Splits a long shot into new angles, on a word where one is near. Moments acted to one camera only get closer. */
function shorten(s, n, max, job) {
  if (n < 2) return [s]; const end = s.from + s.dur, at = [s.from], sc = job.scene, folk = sc.characters, sign = SIGNS.has(sc.set);
  for (let j = 1; j < n; j++) { const x = s.from + (s.dur * j) / n, w = job.words.map((q) => q.start).filter((q) => Math.abs(q - x) < Math.min(0.4, s.dur / n / 3) && q - at[j - 1] <= max && end - q <= (n - j) * max).sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0]; at.push(w ?? Math.max(x, end - (n - j) * max)); }
  const fixed = !folk.length || sc.bubbles?.length || ['mirror', 'insert'].includes(s.shot) || folk.some((c) => /yawn_shock|show_off|wave_then_shy|tearful_hug|hug_then_point/.test(c.action) || (job.style.look !== 'stickman' && c.forehead && /run|sprint|chase/.test(c.action))); // a runner seen from the side would lose forehead words in a close-up
  return at.map((from, j) => { const dur = (at[j + 1] ?? end) - from; if (!j) return { ...s, dur }; const base = { ...s, from, dur, move: 'creep_in', emotion: undefined, at: undefined };
    if (fixed || j % 2 === 0) return { ...base, punch: j % 2 ? (sign && !folk.length ? 1.22 : 0.8) : 0.9 };
    const other = folk.filter((c) => c.id !== s.focus), who = other.length ? other[(j >> 1) % other.length] : folk[0]; return { ...base, shot: /close_up/.test(s.shot) && who.id === s.focus ? 'medium' : 'close_up', move: 'push_in', intensity: 0.5, focus: who.id }; });
}
let steps;
const INK = new Map(), ink = (k) => { if (!INK.has(k)) { const m = new THREE.MeshBasicMaterial({ color: '#15121c', side: THREE.BackSide }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${k.toFixed(4)};`); }; m.customProgramCacheKey = () => `ink${k}`; INK.set(k, m); } return INK.get(k); };
/** Comic: flat bands of light and ink outlines. Clay: fully matte. Textures are shared, so faces keep animating. */
function restyle(scene, people, how) {
  const made = new Map(), swap = (m) => { if (!m.isMeshStandardMaterial) return m; if (!made.has(m)) { if (how.matte) { const c = m.clone(); c.map = m.map; c.emissiveMap = m.emissiveMap; c.roughness = 1; c.metalness = 0; made.set(m, c); } else { steps ??= Object.assign(new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1), { needsUpdate: true }); made.set(m, new THREE.MeshToonMaterial({ color: m.color, map: m.map, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, depthWrite: m.depthWrite, side: m.side, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits, gradientMap: steps })); } } return made.get(m); };
  const lines = [], folk = new Set(people.map((p) => p.rig.root));
  scene.traverse((o) => { if (!o.isMesh) return; o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material); let top = o; while (top.parent && top.parent !== scene) top = top.parent; if (how.ink && o.castShadow && !o.isInstancedMesh && !(o.material.transparent)) lines.push([o, folk.has(top) ? 0.018 : 0.022]); });
  for (const [o, k] of lines) { const e = new THREE.Mesh(o.geometry, ink(k)); e.castShadow = e.receiveShadow = false; o.add(e); }
}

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
function moveWeather(t, eye) {
  for (const { n, m, p } of cur.points) { p.forEach(([x, y, z, a, k], i) => { let X = x, Y = y, Z = z, s = 1;
    if (n === 'rain') Y = ((y - t * 11 * k) % 7 + 7) % 7; else if (n === 'snow') { Y = ((y - t * 0.9 * k) % 7 + 7) % 7; X += Math.sin(t + a) * 0.3; }
    else if (n === 'embers') { Y = (y + t * 0.9 * k) % 7; X += Math.sin(t * 2 + a) * 0.25; } else if (n === 'sparkles') { Y = (y * 0.5 + t * 0.3) % 3.5; s = Math.max(0.01, Math.sin(t * 5 + a)); } else { X += Math.sin(t * 0.5 * k + a) * 0.5; Y = (y * 0.55) + Math.sin(t * 0.7 + a * 2) * 0.25; if (n === 'fireflies') s = Math.max(0.01, Math.sin(t * 2.4 * k + a)); }
    if (Math.hypot(X - eye.x, Z - eye.z) < 1.3) s = 0.0001; // nothing may fly right past the lens
    M.makeScale(s, s, s).setPosition(X, Y, Z); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; }
}

function aim(T) { // camera solver: picks framing from who is on screen, then applies the move
  let set; const { job, people, env, how } = cur, ASPECT = out.width / out.height, wide = clamp((ASPECT - 0.5625) / 1.215), now = cur.shots.findLast((s) => T >= s.from - 1e-6), { shot, move, focus, intensity: k, dur } = now, t = T - now.from, e = ease(t / dur);
  const subj = people.find((p) => p.id === focus && (shot === 'mirror') === !!p.twin), set0 = subj ? [subj] : people.filter((p) => !p.twin), settle = (p) => (p.action === 'walk_away' ? -0.4 * dur * 0.75 : p.action === 'creep' ? 0.5 : 0);
  set = set0; if (subj && !subj.twin) { const go = travel(subj.action, T, job.duration, subj.forehead?.at ?? 0, true) * (subj.facing === 'left' && subj.action === 'tearful_hug' ? 1 : 1); if (go) set = [{ ...subj, x: subj.x + go }]; }
  const xs = set.map((p) => p.x), cx = set.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : 0, cz = set.length ? set.reduce((a, p) => a + p.z + settle(p), 0) / set.length : -0.5;
  const head = set.length ? Math.max(...set.map((p) => p.rig.headY * (p.action === 'sit' ? 0.82 : 1))) : 1.3, topY = set.length ? Math.max(...set.map((p) => p.rig.height)) : 1.8, span = set.length ? Math.max(...xs) - Math.min(...xs) + (set.length > 1 ? (set.every((p) => /hug/.test(p.action)) ? 0.95 : 1.55) : 1.35) : 1.5;
  let v = { wide: 6, full: 3.9, medium: 2.95, close_up: 2.15, extreme_close_up: 1.4, two_shot: 3.2, over_shoulder: 2.9, low_angle: 3.2, high_angle: 3.8, dutch: 2.8, top_down: 4.8, insert: 1.02, mirror: 2.45 }[shot];
  v *= lerp(1, { close_up: how.big ? 1 : 0.92, extreme_close_up: 0.95, medium: how.big ? 0.98 : 0.8, over_shoulder: 0.82 }[shot] ?? 0.76, wide); // landscape frames are short, so move in
  if (!how.big && set.length) v *= { close_up: 0.76, extreme_close_up: 0.84, medium: 0.8, dutch: 0.8, low_angle: 0.85 }[shot] ?? 1; // smaller heads, so move in
  if (!['extreme_close_up', 'close_up', 'over_shoulder', 'insert', 'mirror'].includes(shot) || set.length > 1) v = Math.max(v, span / ASPECT);
  let ly = { wide: topY * 0.62, full: topY * 0.5, medium: head - 0.34, close_up: head - 0.2, extreme_close_up: head - 0.02, two_shot: head - 0.42, over_shoulder: head - 0.3, low_angle: head - 0.35, high_angle: head - 0.55, dutch: head - 0.28, top_down: 0.7, insert: head, mirror: head - 0.16 }[shot];
  if (!how.big && set.length) ly += { close_up: 0.03, extreme_close_up: -0.03, medium: 0.02 }[shot] ?? 0;
  if (job.scene.on_screen_text && !SIGNS.has(job.scene.set) && move !== 'reveal' && ['medium', 'close_up', 'two_shot', 'low_angle', 'dutch'].includes(shot)) { v *= 1.16; ly += v * 0.09; } // headroom for the title
  if (job.scene.bubbles?.length && subj) { v = Math.max(2.72, 1.5 / ASPECT); ly = head + (ASPECT < 0.9 ? 0.19 : 0.1) * v / 2.72; } // the face sits below the bubbles
  const tray = job.scene.picture?.layout === 'inset', side = ASPECT > 1.2; if (tray && !side) { v *= 1.3; ly += v * 0.15; } // leave room for the framed picture
  let d = v / VK, az = { medium: 0.14, close_up: 0.1, dutch: 0.3, low_angle: -0.16, wide: 0.06, mirror: 0.58 }[shot] ?? 0, el = { wide: 0.1, low_angle: -0.32, high_angle: 0.62, top_down: 1.12, full: 0.05 }[shot] ?? 0.03, roll = shot === 'dutch' ? 0.2 : 0;
  let tx = cx + (tray && side ? v * ASPECT * 0.1 : 0), tz = cz, px = 0, py = 0;
  if (shot === 'over_shoulder' && people.length > 1) { const a = subj ?? people[0], b = people.find((p) => p !== a); az = Math.atan2(b.x - a.x, b.z - a.z) * 0.74; const gap = Math.hypot(a.x - b.x, a.z - b.z); d = Math.max(gap + 2.5, d * 0.95); tx = lerp(a.x, b.x, 0.28); tz = lerp(a.z, b.z, 0.28); }
  if (job.scene.set === 'sari_sari_store' && !set.length) { ly = 1.82; az = 0; el = 0.02; v = Math.max(5.2, 3.3 / ASPECT); d = v / VK; }
  if (subj?.action === 'tearful_hug' && shot === 'close_up') { az = subj.facing === 'left' ? -0.3 : 0.3; v *= 1.06; d = v / VK; }
  if (subj?.action === 'hug_then_point') az += (subj.facing === 'left' ? -0.5 : 0.5) * (1 - ease((T - 0.6) / 0.6));
  if (how.grade && subj && /^hide_run/.test(subj.action) && shot === 'medium') az += subj.facing === 'left' || subj.action.endsWith('left') ? -0.5 : 0.35;
  if (shot === 'mirror' && move === 'snap_zoom') ly += 0.1 * easeOut((t - Math.min(dur * 0.4, 1.2)) / 0.16);
  if (subj && !['tearful_hug', 'hug_pat', 'show_off', 'wave_then_shy', 'yawn_shock', 'hug', 'look_away', 'hug_then_point'].includes(subj.action) && !/run_|sprint_/.test(subj.action) && ['close_up', 'extreme_close_up', 'medium'].includes(shot)) az += { left: -0.75, right: 0.75 }[subj.facing] ?? 0; // come round to see the face
  d *= now.punch ?? 1; let hand = 0.25, close = null; if (shot === 'insert' && subj?.rig.item) { close = subj.rig.item.children[0].localToWorld(new THREE.Vector3(0, 0.19, 0)); tx = close.x; ly = close.y; tz = close.z; if (subj.holding === 'cupcakes') v *= 1.5; d = v / VK; az = { left: -0.75, right: 0.75 }[subj.facing] ?? 0.08; el = 0.14; }
  switch (move) {
    case 'rush_in': d *= 1 - 0.34 * k * easeOut(t / Math.min(0.75, dur)) - 0.05 * (t / dur); break;
    case 'whip_pan': { const q = 1 - easeOut(t / 0.3); px = -4.5 * q; az += 0.5 * q; d *= 1 - 0.06 * (t / dur); hand = 0.8; break; }
    case 'dolly_to': { const q = ease((t / dur - 0.3) / 0.5), all = people.filter((p) => !p.twin), mx = all.reduce((a, p) => a + p.x, 0) / all.length, sp = Math.max(...all.map((p) => p.x)) - Math.min(...all.map((p) => p.x)) + 1.5; d = lerp(Math.max(3, sp / ASPECT), 2.05, q * Math.min(1, k)) / VK; tx = lerp(mx, cx, q); ly = lerp(head - 0.4, head + 0.02, q); const shy = subj?.action === 'wave_then_shy' ? ease((t - (subj.forehead?.at ?? 0) - 0.75) / 0.35) : 0; az = lerp(lerp(0, subj?.facing === 'left' ? -0.5 : 0.5, q), 0.12, shy); break; }
    case 'reveal': { const q = ease((t / dur - 0.24) / 0.76) * Math.min(1, k); d = lerp(d, Math.max(8.4, 5.4 / ASPECT) / VK, q); ly = lerp(ly, 1.75, q); tx = lerp(tx, 0, q); el = lerp(el, 0.1, q); break; }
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
  if (cur.stick) { const t = i / cur.job.fps; og.globalAlpha = 1; drawStick(og, cur.job, t, cur.shots, feel, lightning(cur.job, t)); drawOverlay(og, cur.job, t, 0); return; }
  if (cur.flat) { const t = i / cur.job.fps; og.globalAlpha = 1; drawFlat(og, cur.job, t, cur.shots); if (cur.job.style.look === 'cinematic') finish(og, cur.job, i); drawOverlay(og, cur.job, t, 0); return; }
  const { job, how, scene, env, people, lights } = cur, real = i / job.fps, t = how.step ? Math.floor(i / how.step) * how.step / job.fps : real, dur = job.duration, fx = new Set(job.scene.effects);
  const now = job.words.find((w) => t >= w.start - 0.05 && t <= w.end + 0.12), talker = now && people.find((p) => p.id === now.speaker);
  for (const p of people) { const speaking = p === talker, mouth = job.mouths[p.id]?.[i] ?? 0; const other = talker && !speaking && p.facing !== 'away' ? Math.atan2(talker.x - p.x, talker.z - p.z + 1.1) : null;
    p.rig.update({ action: p.action === 'talk' ? 'idle' : p.action, emotion: feel(p, t), t, dur, mouth, x: p.x, z: p.z, face: p.facing, speaking, lookAt: other, phase: p.phase, label: p.forehead?.at ?? 0, arrive: p.forehead?.style ?? 'pop' }); }
  scene.traverse((o) => { const u = o.userData; if (u.flame) o.scale.set(1 + wob(t * 4, u.flame) * 0.15, 1 + wob(t * 5, u.flame * 9) * 0.28, 1); if (u.pop !== undefined) { const q = t - u.pop, k = q < 0 ? 0.001 : Math.max(0.001, 1 + Math.exp(-q * 8) * Math.sin(q * 22) * 0.45 - Math.exp(-q * 16)); o.scale.setScalar(k); } if (u.flap) { const q = Math.max(0, Math.sin(t * 2.1 + 0.4)); o.rotation.z = u.flap * (0.15 + q * (0.9 + 0.6 * Math.sin(t * 30))); } if (u.hop) { u.y0 ??= o.position.y; const q = Math.max(0, Math.sin(t * 2.1 + 0.4)); o.position.y = u.y0 + q * 0.07 * Math.abs(Math.sin(t * 15)); o.scale.y = 1 + q * 0.06 * Math.sin(t * 30); } if (u.wave) o.rotation.x = -0.36 + Math.sin(t * 13 - u.wave * 0.9) * 0.3; if (u.roll) { u.x0 ??= o.position.x; u.y0 ??= o.position.y; const w = u.roll; o.position.x = u.x0 + w.v * t; o.position.y = u.y0 + Math.abs(Math.sin(t * 7 + w.hop)) * 0.16 * Math.exp(-t * 0.8); o.rotation.z = (-w.v * t) / w.r; } if (u.spin) o.rotation.y = t * u.spin; if (u.drift) { u.x0 ??= o.position.x; o.position.x = u.x0 + t * u.drift; } });
  moveWeather(t, aim(t).position);
  let k = 1, flash = 0;
  if (fx.has('light_flicker')) { const r = rng(Math.floor(t * 14) + 'f')(); k = r < 0.3 ? 0.25 : r < 0.42 ? 0.6 : 1; }
  if (fx.has('slow_dim')) k *= lerp(1, 0.3, ease(t / dur));
  flash += lightning(job, t);
  const L = env.L; env.hemi.intensity = L.hemi[2] * 1.15 * lerp(0.35, 1, k) + flash * 2.2; env.key.intensity = L.key[1] * k + flash * 5; for (const l of lights) l.intensity = l.userData.base * k * (1 + wob(t * 3, l.position.x) * 0.05);
  paint(scene, aim(t), t); whip(t);
  if (how.grade) { const W = out.width, H = out.height, q = og.createLinearGradient(0, 0, W * 0.3, H); q.addColorStop(0, 'rgba(255,214,150,.26)'); q.addColorStop(1, 'rgba(255,170,130,.16)'); og.globalCompositeOperation = 'soft-light'; og.fillStyle = q; og.fillRect(0, 0, W, H); og.globalCompositeOperation = 'source-over'; }
  if (how.film) finish(og, job, i);
  drawOverlay(og, job, real, flash);
}
function lightning(job, t) { let f = 0; if (!job.scene.effects.includes('lightning')) return f; const hits = job.sfx.filter((s) => s.name === 'thunder').map((s) => Math.max(0, s.time - 0.15)); for (const h of hits.length ? hits : [job.duration * 0.3]) { const q = t - h; if (q >= 0 && q < 0.5) f += q < 0.07 ? 1 : q < 0.13 ? 0.15 : Math.exp(-(q - 0.13) * 9) * 0.9; } return f; }
const feel = (p, t) => cur.shots.filter((s) => s.emotion && s.focus === p.id && t >= s.from).at(-1)?.emotion ?? p.emotion;
const CLOSE = new Set(['insert', 'close_up', 'extreme_close_up', 'medium', 'low_angle', 'dutch']);
let soft;
/** Sideways smear while the camera whips round. */
function whip(t) { const now = cur.shots.findLast((s) => t >= s.from - 1e-6), q = now.move === 'whip_pan' ? 1 - clamp((t - now.from) / 0.24) : 0; if (q <= 0) return; const W = out.width, H = out.height; for (let i = 1; i < 7; i++) { og.globalAlpha = 0.45 / i ** 0.5; og.drawImage(out, 0, 0, W, H, (i % 2 ? 1 : -1) * i * W * 0.035 * q, 0, W, H); } og.globalAlpha = 1; }
/** Close shots in some looks get a soft background: the set is drawn small and blurred, then people are drawn sharp on top. */
function paint(scene, cam, t) {
  const W = out.width, H = out.height, { shot, move } = cur.shots.findLast((s) => t >= s.from - 1e-6); og.globalAlpha = 1;
  if (cur.how.grade && !CLOSE.has(shot) && shot !== 'mirror' && cur.people.length) { // wide shots: a light softness behind sharp people, ground shadows kept
    const folk = cur.people.map((p) => p.rig.root), bg = scene.background; R.setViewport(0, 0, W, H); R.render(scene, cam); og.filter = `blur(${Math.min(W, H) / 430}px)`; og.drawImage(R.domElement, 0, 0); og.filter = 'none';
    const front = cur.back.filter((o) => o.userData.front); cur.back.forEach((o) => (o.visible = front.includes(o))); scene.background = null; R.setClearColor(0, 0); R.render(scene, cam); scene.background = bg; cur.back.forEach((o) => (o.visible = true)); og.drawImage(R.domElement, 0, 0); return;
  }
  if (!cur.how.blur || !CLOSE.has(shot) || move === 'reveal' || !cur.people.length) { R.setViewport(0, 0, W, H); R.render(scene, cam); og.drawImage(R.domElement, 0, 0); return; }
  const w = Math.round(W / 3), h = Math.round(H / 3), ref = Math.min(w, h), folk = cur.people.map((p) => p.rig.root), bg = scene.background, front = cur.back.filter((o) => o.userData.front);
  folk.forEach((o) => (o.visible = false)); R.setViewport(0, 0, w, h); R.setScissor(0, 0, w, h); R.setScissorTest(true); R.render(scene, cam); R.setScissorTest(false); folk.forEach((o) => (o.visible = true));
  if (!soft || soft.width !== w) soft = new OffscreenCanvas(w, h); const g = soft.getContext('2d'); g.filter = `blur(${(ref / 360) * (shot === 'medium' ? 2.2 : 3.6)}px)`; g.drawImage(R.domElement, 0, H - h, w, h, -w * 0.02, -h * 0.02, w * 1.04, h * 1.04);
  og.imageSmoothingQuality = 'high'; og.drawImage(soft, 0, 0, W, H);
  cur.back.forEach((o) => (o.visible = front.includes(o))); scene.background = null; R.setClearColor(0, 0); R.setViewport(0, 0, W, H); R.render(scene, cam); scene.background = bg; cur.back.forEach((o) => (o.visible = true));
  og.drawImage(R.domElement, 0, 0);
}
window.renderFrame = async (i, type = 'image/jpeg', q = 0.94) => {
  frame(i); const b = new Uint8Array(await (await out.convertToBlob({ type, quality: q })).arrayBuffer());
  let s = ''; for (let j = 0; j < b.length; j += 32768) s += String.fromCharCode.apply(null, b.subarray(j, j + 32768)); return btoa(s);
};

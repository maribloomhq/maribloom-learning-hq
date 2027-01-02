// Turns the short, plain-word request of POST /studio into a full storyboard. No AI: exact catalog names always work, and
// common English or Tagalog words are matched to the nearest one. Everything that was guessed is returned in `notes`.
import { z } from 'zod';
import * as C from './catalog.js';
import { config } from './config.js';
import { UserError } from './db.js';
import { characterSchema, sceneSchema, styleSchema, checkStoryboard, guessSceneSeconds } from './schema.js';

/** Ready-made Filipino cast. Use the id alone, or send an object with the same id to change details. */
export const CAST = {
  pako: { name: 'Pako', build: 'kid', skin: '#f0bd8e', hair: 'spiky', hair_color: '#1b1514', outfit: 'hoodie', top_color: '#24386e', bottom_color: '#1f2d55', accent_color: '#1fb5ac', eye_color: '#5a3520', pattern: 'trim', emblem: 'question' },
  lola: { name: 'Lola', skin: '#eab98f', hair: 'bun', hair_color: '#b4b4bd', outfit: 'dress', top_color: '#8a4fc0', bottom_color: '#c4a8ea', accent_color: '#f3e6ff', eye_color: '#5a3520', pattern: 'dots', accessories: ['round_glasses'] },
  kapitbahay: { name: 'Kapitbahay', build: 'tall', skin: '#e0a876', hair: 'slick', hair_color: '#17120f', outfit: 'tee', top_color: '#f0f0f4', bottom_color: '#2c2f3c', accent_color: '#e0a92c', accessories: ['sunglasses', 'watch'] },
  barkada: { name: 'Barkada', skin: '#dba070', hair: 'curly', hair_color: '#3a2820', outfit: 'jersey', top_color: '#1f9a50', bottom_color: '#f6f6f2', accent_color: '#ffffff', eye_color: '#4a2c1a', emblem: 'number' },
  tindera: { name: 'Tindera', build: 'broad', skin: '#e5b080', hair: 'bandana', hair_color: '#2a1a14', outfit: 'apron', top_color: '#ff8a5c', bottom_color: '#fff3d8', accent_color: '#e0433a' },
  ate: { name: 'Ate', skin: '#f0c49a', hair: 'long', hair_color: '#2a1a14', outfit: 'dress', top_color: '#f06aa0', bottom_color: '#f7b3cc', accent_color: '#ffd23f' },
  kuya: { name: 'Kuya', skin: '#dba070', hair: 'short', hair_color: '#1b1514', outfit: 'tee', top_color: '#ffa23a', bottom_color: '#3f5f8f', accent_color: '#ffffff' },
  mang_ben: { name: 'Mang Ben', build: 'broad', skin: '#e0a876', hair: 'short', hair_color: '#6a6a70', outfit: 'tee', top_color: '#4f8fe8', bottom_color: '#6b5a48', accent_color: '#f4f1ea', accessories: ['moustache'] },
  bata: { name: 'Bata', build: 'kid', skin: '#f0bd8e', hair: 'bob', hair_color: '#1b1514', outfit: 'tee', top_color: '#8fd14f', bottom_color: '#d8604a', accent_color: '#ffd23f' },
};
const S = (max) => z.string().max(max).default('');
const sceneIn = z.object({ say: S(900), shot: S(400), light: S(200), camera: S(300), animation: S(600), text: S(120), characters: z.array(z.string().max(40)).max(6).optional(), speaker: z.string().max(40).optional() }).strict();
const briefSchema = z.object({
  file_name: z.string().trim().min(1).max(120), voice_id: z.string().trim().max(60).default(''),
  characters: z.array(z.union([z.string().max(40), z.record(z.string(), z.unknown())])).max(8).default([]),
  scenes: z.array(sceneIn).min(1).max(20),
  ending: z.object({ question: z.string().trim().min(1).max(80), options: z.array(z.string().trim().min(1).max(48)).max(2).default([]), say: z.string().max(320).optional() }).strict().nullish(),
  language: z.enum(Object.keys(C.LANGUAGES)).default('fil'), look: z.enum(Object.keys(C.LOOKS)).default('toy'), aspect: z.enum(Object.keys(C.ASPECTS)).default('9:16'), music: z.enum(C.MUSIC).default('playful'), voice_speed: z.number().min(0.7).max(1.2).default(1.1),
}).strict();

// Word lists: first match wins, so the more specific ones come first.
const PLACE = [[/\bsign\b|karatula|signboard/, 'sari_sari_store'], [/mirror|salamin|bathroom|banyo|\bcr\b/, 'bathroom'], [/palengke|market|talipapa/, 'palengke'], [/filipino kitchen|kusina|kitchen|cooking|nagluluto/, 'filipino_kitchen'], [/sari.?sari|tindahan/, 'sari_sari_store'], [/house front|front of (the |his |her |a )?house|outside (the |his |her )?(house|home)|harap ng bahay|barangay house/, 'barangay_house'], [/barangay|street|kalye|neighbou?rhood|tricycle|outside|labas|road/, 'barangay_street'], [/classroom|school|eskwela|paaralan/, 'classroom'], [/bedroom|kwarto|\bbed\b|kama/, 'bedroom'], [/living room|sala|sofa/, 'living_room'], [/office|opisina/, 'office'], [/\bcaf[eé]\b|coffee shop/, 'cafe'], [/mall|\bshop\b|grocery/, 'shop'], [/beach|dagat|seaside/, 'beach'], [/\bspace\b|planet|kalawakan|\bmoon\b|buwan\b/, 'space'], [/rooftop|bubong/, 'rooftop'], [/skyscraper|\bcity\b|lungsod|siyudad/, 'city_street'], [/forest|gubat/, 'forest'], [/\bpark\b|garden|plaza/, 'park'], [/\blab\b|laborator/, 'laboratory'], [/\bcave\b|kuweba/, 'cave'], [/hallway|corridor/, 'hallway'], [/plain|blank|studio background|stage/, 'stage']];
const LIGHT = [[/golden morning|morning sun|umaga/, 'golden_morning'], [/cool|window light/, 'cool_morning'], [/mid.?day|noon|tanghali|harsh sun/, 'midday'], [/golden|warm|afternoon|hapon/, 'golden_hour'], [/sunset|orange|pink sky|takipsilim/, 'sunset'], [/sunrise|dawn|madaling araw/, 'dawn'], [/dusk|twilight/, 'dusk'], [/moon/, 'moonlit'], [/candle|lamp|kandila/, 'lamplight'], [/storm|thunder|lightning|bagyo|kidlat/, 'storm'], [/neon/, 'neon'], [/red alert|emergency|danger|\bred\b/, 'red_alert'], [/brown.?out|black.?out|dark|night|gabi|dilim/, 'night'], [/morning/, 'golden_morning'], [/studio/, 'studio'], [/bright|day|sunny|araw|colou?rful/, 'day']];
const SHOT = [[/extreme close|eyes only/, 'extreme_close_up'], [/close.?up|closeup|\bface\b|mukha/, 'close_up'], [/two.?shot|both of them/, 'two_shot'], [/over.?the.?shoulder|over shoulder/, 'over_shoulder'], [/low.?angle/, 'low_angle'], [/high.?angle/, 'high_angle'], [/top.?down|bird|from above|overhead/, 'top_down'], [/dutch|tilted/, 'dutch'], [/medium|waist/, 'medium'], [/full.?body|full shot|\bfull\b/, 'full'], [/wide|establishing|malayo/, 'wide']];
const MOVE = [[/whip/, 'whip_pan'], [/snap|crash zoom/, 'snap_zoom'], [/(fast|quick|rapid|mabilis)[ -]*(push|zoom|dolly)|rush/, 'rush_in'], [/slow|creep|dahan/, 'creep_in'], [/push|zoom in|dolly.?in|lapit|\bzoom\b/, 'push_in'], [/pull|zoom out|dolly.?out|layo/, 'pull_out'], [/orbit right|arc right/, 'orbit_right'], [/orbit|\barc\b|around|ikot/, 'orbit_left'], [/crane down|tilt down/, 'crane_down'], [/crane|rise|tilt up/, 'crane_up'], [/hand.?held|shak/, 'handheld'], [/reveal/, 'reveal'], [/pan left/, 'pan_left'], [/\bpan\b|tracking|follow/, 'pan_right'], [/static|still|locked/, 'static']];
const ACT = [[/hug|yakap/, 'hug', 'happy'], [/cover\w* .*(forehead|noo)|hid\w* .*(forehead|noo)|tinatakpan/, 'hide_forehead', 'embarrassed'], [/(chas|habol)/, 'run_right', 'angry'], [/sprint|dash/, 'sprint_right', 'scared'], [/\brun|takbo/, 'run_right', 'scared'], [/walks? away|umalis/, 'walk_away'], [/walks? in|enters|pumasok/, 'walk_in_left'], [/walk|lakad|strut/, 'walk_forward'], [/cook|stir|luto|halo/, 'cook', 'happy'], [/yawn|hikab/, 'yawn_shock', 'yawn'], [/jump|talon|leap/, 'jump', 'excited'], [/wave|kaway/, 'wave', 'happy'], [/point|turo/, 'point'], [/laugh|tawa/, 'laugh', 'happy'], [/dance|sayaw/, 'dance', 'happy'], [/celebrat|cheer|diwang/, 'celebrate', 'excited'], [/faint|himatay/, 'faint', 'scared'], [/cower|tremb|nginig|takot|shiver/, 'cower', 'scared'], [/shakes? (his|her|their|the)? ?head|iling/, 'shake_head', 'worried'], [/\bnod|tango/, 'nod'], [/shrug|kibit/, 'shrug'], [/look\w* away|iwas/, 'look_away', 'embarrassed'], [/look\w* up|tingala/, 'look_up'], [/look\w* down|yuko/, 'look_down', 'sad'], [/look\w* around|linga/, 'look_around', 'worried'], [/think|isip|wonder/, 'think'], [/sit|upo/, 'sit'], [/holds? up|shows?\b|pakita/, 'hold_up'], [/offer|abot|gives?\b/, 'offer', 'happy'], [/reach/, 'reach'], [/talk|speak|says|usap|explain/, 'talk']];
const MOOD = [[/shock|surpris|gulat|wide.?eyed|eyes (pop|wide)|gasp/, 'surprised'], [/scared|panic|afraid|terrif|takot/, 'scared'], [/\bsad|cry|cries|tear|malungkot|iyak/, 'sad'], [/angry|mad\b|galit/, 'angry'], [/worr|nervous|kaba|anxious/, 'worried'], [/excite|sabik/, 'excited'], [/smug|proud|yabang|confident/, 'smug'], [/embarrass|hiya|shy/, 'embarrassed'], [/eyebrow|playful|wink|cheeky|kindat/, 'playful'], [/sleepy|tired|antok|pagod/, 'sleepy'], [/determin|serious|seryoso/, 'determined'], [/touched|emotional|naantig/, 'touched'], [/unimpressed|deadpan|bored/, 'unimpressed'], [/happy|smil|ngiti|masaya|grin|joy/, 'happy']];
const HOLD = [[/phone|cellphone|\bcp\b|selpon/, 'phone'], [/long list|listahan/, 'long_list'], [/\blist\b/, 'list'], [/\bbag\b|bayong/, 'bag'], [/\bpan\b|kawali/, 'pan'], [/ladle|sandok/, 'ladle'], [/letter|sulat/, 'letter'], [/coffee|kape/, 'coffee'], [/flowers?|bulaklak/, 'flowers'], [/gift|regalo/, 'gift'], [/\bbook\b|libro/, 'book'], [/photo|litrato/, 'photo'], [/envelope|sobre/, 'envelope']];
const SOUND = [[/thunder|lightning|kidlat|kulog/, 'thunder'], [/rooster|tandang/, 'rooster'], [/explo|sabog|earthquake|lindol/, 'boom'], [/crowd|chaos|gulo|market|palengke/, 'crowd'], [/knock|katok/, 'knock'], [/heartbeat|kaba/, 'heartbeat'], [/\brun|takbo|sprint|chas/, 'footsteps']];
const SKY = [[/rain|ulan|bagyo|storm/, 'rain'], [/snow|nyebe/, 'snow'], [/fog|mist|ulap/, 'fog'], [/dust|alikabok|sparkl/, 'dust'], [/ash|ember|lava|bulkan/, 'embers']];
const low = (s) => s.toLowerCase(), slug = (s) => low(s).normalize('NFD').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 'c$1').slice(0, 32);
/** An exact catalog name anywhere in the text wins over the word list. */
function pick(text, table, names = []) { const t = low(text); if (!t) return null; const exact = [...names].sort((a, b) => b.length - a.length).find((n) => (n.includes('_') ? t.includes(n) : t.trim() === n)); if (exact) return exact; return table.find(([re]) => re.test(t))?.[1] ?? null; }
const plain = (s) => s.replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]/gu, '').replace(/\s+/g, ' ').trim();
/** Voices read "A o B" as Tagalog words; respell the letters while captions keep them. */
function line(text, speaker) { const say = text.replace(/\bA (o|or) B\b/g, 'Ey $1 Bii').replace(/(^|[\s(])A(?=\)|…|\.\.\.)/g, '$1Ey').replace(/(^|[\s(])B(?=\)|…|\.\.\.)/g, '$1Bii'); return { speaker, text, ...(say !== text ? { say } : {}), pause_after: 0.12 }; }
function split(text, speaker) { const out = []; for (const part of plain(text).match(/[^.!?]+[.!?…"')\]]*\s*|[.!?]+\s*/g) ?? []) { const p = part.trim(); if (!p) continue; if (out.length && (out.at(-1) + p).length < 240) out[out.length - 1] += ` ${p}`; else out.push(p); } const rows = out.filter((x) => /[\p{L}\p{N}]/u.test(x)); if (rows.some((r) => r.length > 320) || rows.length > 6) throw new UserError('One scene says too much. Keep "say" under about 300 characters, or split it into two scenes.'); return rows.map((r) => line(r, speaker)); }

function buildCast(list, voice, notes) {
  const cast = []; for (const [i, c] of (list.length ? list : ['pako']).entries()) {
    const raw = typeof c === 'string' ? { id: slug(c), name: c } : { ...c, id: slug(String(c.id ?? c.name ?? '')) }, base = CAST[raw.id];
    if (!raw.id) throw new UserError(`characters.${i}: give it a name or an id.`);
    if (typeof c === 'string' && !base) notes.push(`characters.${i}: "${c}" is not a ready-made character, so it was given a default look. Ready-made: ${Object.keys(CAST).join(', ')}.`);
    const name = typeof c === 'string' && base ? base.name : raw.name ?? base?.name ?? raw.id, r = characterSchema.safeParse({ ...base, ...raw, name, voice });
    if (!r.success) throw new UserError(`characters.${i}: ${r.error.issues.slice(0, 5).map((x) => `${x.path.join('.')} ${x.message}`).join('; ')}`); cast.push(r.data);
  } return cast;
}
const SPOTS = { 1: ['center'], 2: ['left', 'right'], 3: ['left', 'center', 'right'], 4: ['left', 'right', 'back_left', 'back_right'], 5: ['left', 'center', 'right', 'back_left', 'back_right'], 6: ['left', 'center', 'right', 'back_left', 'back_right', 'back_center'] };
const nameIn = (c, t) => [c.id.replaceAll('_', ' '), c.id, low(c.name)].some((n) => new RegExp(`(^|[^\\p{L}\\p{N}_])${n.replace(/[^\p{L}\p{N} _]/gu, '.')}($|[^\\p{L}\\p{N}_])`, 'u').test(t));

function buildScene(s, i, cast, prev, notes, look) {
  const where = `scenes.${i}`, all = low(`${s.shot} ; ${s.animation} ; ${s.camera}`), set = pick(s.shot, PLACE, Object.keys(C.SETS).filter((k) => !['picture', 'title_card'].includes(k))) ?? pick(s.animation, PLACE) ?? prev?.set ?? 'barangay_street';
  if (!pick(s.shot, PLACE, Object.keys(C.SETS)) && !pick(s.animation, PLACE)) notes.push(`${where}.shot: no known place found, so "${set}" was used.`);
  const lighting = pick(s.light, LIGHT, C.LIGHTING) ?? (s.light ? null : prev?.lighting) ?? 'day'; if (s.light && !pick(s.light, LIGHT, C.LIGHTING)) notes.push(`${where}.light: "${s.light.slice(0, 40)}" was not recognised, so "day" was used.`);
  let who = s.characters ? s.characters.map((n) => cast.find((c) => c.id === slug(n)) ?? (() => { throw new UserError(`${where}.characters: "${n}" is not in your characters list.`); })()) : cast.filter((c) => nameIn(c, low(`${s.shot} ; ${s.animation} ; ${s.text}`)));
  const signs = set === 'story_sign' || (set === 'sari_sari_store' && /\bsign|karatula/.test(all)); if (signs && !s.characters) who = look === 'stickman' ? [cast[0]] : []; else if (!who.length && !s.characters) { who = prev?.who?.length ? prev.who : [cast[0]]; notes.push(`${where}: no character was named, so ${who.map((c) => c.name).join(' and ')} was used.`); }
  who = [...new Map(who.slice(0, 6).map((c) => [c.id, c])).values()];
  // Text: "PAKO: P50" glows on that forehead; anything else is a title, or the words on the sign.
  const tag = s.text.match(/^\s*([^:]{1,40}):\s*(.+)$/s), owner = tag && (who.find((c) => nameIn(c, low(tag[1]))) ?? (/forehead|noo/i.test(tag[1]) ? who[0] : null)); let title = owner ? '' : s.text.trim();
  if (owner && tag[2].trim().length > 40) throw new UserError(`${where}.text: forehead words can have up to 40 characters.`); if (title.length > 80) throw new UserError(`${where}.text: on-screen text can have up to 80 characters.`);
  const clauses = s.animation.split(/[.;,\n]|\bthen\b|\bwhile\b|\band\b(?=[^,.;]*)/i).filter((x) => x.trim()), spots = SPOTS[who.length] ?? [], lines = s.say.trim() ? split(s.say, s.speaker && s.speaker !== 'narrator' ? cast.find((c) => c.id === slug(s.speaker))?.id ?? (() => { throw new UserError(`${where}.speaker: "${s.speaker}" is not in your characters list.`); })() : 'narrator') : [];
  const hugging = who.length === 2 && /hug|yakap/.test(all);
  let last = who[0]; const own = new Map(who.map((c) => [c.id, ''])); for (const cl of clauses) { const hit = who.filter((c) => nameIn(c, low(cl))); if (hit.length) last = hit[0]; for (const c of hit.length ? hit : last ? [last] : []) own.set(c.id, `${own.get(c.id)} ; ${cl}`); }
  const characters = who.map((c, n) => {
    const t = low(own.get(c.id)), exact = pick(t, [], C.ACTIONS.filter((a) => a.includes('_'))), m = ACT.find(([re]) => re.test(t)); let action = exact ?? m?.[1] ?? 'idle', emotion = pick(t, MOOD, C.EMOTIONS) ?? m?.[2] ?? 'neutral', position = spots[n], facing = who.length === 1 ? 'camera' : who.length === 2 ? (n ? 'left' : 'right') : 'camera';
    if (action === 'run_right' && n % 2 && !/chas|habol/.test(t)) action = 'run_left'; if (action === 'hug' && !hugging) action = 'celebrate'; if (hugging) { action = 'hug'; position = n ? 'hug_right' : 'hug_left'; facing = n ? 'left' : 'right'; if (emotion === 'neutral') emotion = 'happy'; }
    const mirror = set === 'bathroom' && who.length === 1 && /mirror|salamin/.test(all); if (mirror) { facing = 'away'; if (action !== 'yawn_shock') action = 'idle'; } else if (action === 'yawn_shock' && owner?.id !== c.id) { action = 'idle'; emotion = 'yawn'; }
    if (owner?.id === c.id && !hugging && !mirror) facing = 'camera'; // forehead words must face the viewer
    const holding = signs ? null : pick(t, HOLD, []) ?? (action === 'cook' ? 'ladle' : null), at = action === 'yawn_shock' ? 1.2 : 0.5;
    return { id: c.id, position, facing, action, emotion, ...(holding ? { holding } : {}), ...(owner?.id === c.id ? { forehead: { text: tag[2].trim(), at } } : {}) };
  });
  const mirror = characters[0]?.facing === 'away' && set === 'bathroom', focus = (owner ?? who.find((c) => nameIn(c, low(s.camera))) ?? (pick(s.shot, SHOT, C.SHOTS) === 'close_up' ? who.find((c) => nameIn(c, low(s.shot))) : null) ?? (who.length === 1 ? who[0] : null))?.id ?? 'group';
  let shot = mirror ? 'mirror' : pick(`${s.shot} ; ${s.camera}`, SHOT, C.SHOTS.filter((x) => !['insert', 'mirror'].includes(x))) ?? (!who.length ? 'wide' : who.length === 1 ? 'medium' : hugging ? 'medium' : 'two_shot'), move = pick(`${s.camera}`, MOVE, C.MOVES) ?? (shot === 'mirror' ? 'snap_zoom' : 'push_in');
  if (signs && who.length && !s.characters) { Object.assign(characters[0], { action: 'point', emotion: 'surprised', facing: 'camera' }); shot = 'wide'; }
  if (!who.length) shot = set === 'story_sign' ? 'close_up' : 'wide'; if (shot === 'two_shot' && who.length < 2) shot = 'medium'; if (shot === 'over_shoulder' && who.length < 2) shot = 'medium'; if (move === 'dolly_to' && who.length < 2) move = 'push_in';
  const speedy = characters.some((c) => /sprint/.test(c.action)), sfx = []; for (const [re, name] of SOUND) if (re.test(all) && sfx.length < 3) sfx.push({ name, at: 0, volume: name === 'crowd' ? 0.7 : 0.5 });
  if (['rush_in', 'whip_pan', 'snap_zoom'].includes(move)) sfx.push({ name: 'whoosh', at: 0, volume: 0.5 }); for (const c of characters) if (c.forehead) sfx.push({ name: 'ding', at: c.forehead.at, volume: 0.9 });
  const scene = { id: `s${i + 1}`, set, lighting, weather: pick(`${all} ${s.light}`, SKY) && !['bathroom', 'filipino_kitchen', 'bedroom', 'living_room', 'classroom', 'office', 'cafe', 'shop', 'hallway'].includes(set) ? pick(`${all} ${s.light}`, SKY) : 'none', camera: { shot, move, focus, intensity: signs ? 0.6 : 0.8 }, characters, props: set === 'filipino_kitchen' && characters.some((c) => c.action === 'cook') ? [{ name: 'stove', position: characters.find((c) => c.action === 'cook').position }] : [], lines, sfx: sfx.slice(0, 6), effects: [...(speedy ? ['speed_lines'] : []), ...(/shak|earthquake|lindol/.test(all) ? ['screen_shake'] : []), ...(/lightning|kidlat/.test(all + low(s.light)) ? ['lightning'] : [])], min_duration: lines.length ? 1.5 : 3, ...(title ? { on_screen_text: title } : {}) };
  if (set === 'sari_sari_store' && !signs && title) { scene.set = 'barangay_street'; notes.push(`${where}: the store sign would show this text, so the scene moved to the street in front of it. Say "sign" in "shot" to use the sign.`); }
  return { scene, set, lighting, who };
}

/** Returns { file_name, story, notes }. Throws a readable error when the request cannot become a video. */
export function readBrief(body) {
  const r = briefSchema.safeParse(body); if (!r.success) throw new UserError(r.error.issues.slice(0, 8).map((x) => `${x.path.join('.') || 'body'}: ${x.message}`).join('; '));
  const b = r.data, notes = [], known = C.voices(config); let voice = b.voice_id;
  if (!voice) { voice = config.studioVoiceId || Object.keys(known).find((k) => known[k].provider !== 'local') || ''; if (!voice) throw new UserError('voice_id: give an ElevenLabs voice id.'); }
  if (!known[voice]) { if (!/^[A-Za-z0-9]{10,40}$/.test(voice)) throw new UserError(`voice_id: "${voice}" is not an ElevenLabs voice id or a studio voice name.`); if (!config.elevenLabsKey) throw Object.assign(new UserError('ELEVENLABS_API_KEY is not set on the server, so this voice cannot be used.'), { status: 503 }); voice = C.directVoice(voice); }
  const cast = buildCast(b.characters, voice, notes), scenes = []; let prev = null;
  for (const [i, s] of b.scenes.entries()) { prev = buildScene(s, i, cast, prev, notes, b.look); scenes.push(prev.scene); }
  const style = styleSchema.parse({ look: b.look, aspect: b.aspect, language: b.language, pace: 'fast', caption_style: 'pop', caption_position: 'bottom', caption_accent: '#ffdd2e', narrator_voice: voice, narrator_speed: b.voice_speed, music: b.music, music_volume: 0.42 });
  for (const s of scenes) { // a cooking shot frames only the cook, so cut to the other person too
    const cook = s.characters.find((c) => c.action === 'cook'), mate = cook && s.characters.find((c) => c !== cook); if (mate) { if (s.characters.length === 2) { cook.position = 'right'; s.props.forEach((p) => { p.position = 'right'; }); mate.position = 'far_left'; mate.facing = 'camera'; } s.camera.focus = cook.id; s.cuts = [{ shot: 'close_up', move: 'push_in', focus: mate.id }]; }
  }
  for (const s of scenes) { if (s.cuts) continue; // long scenes get a second angle so the picture keeps moving
    const long = guessSceneSeconds(sceneSchema.parse(s), { cast, style }) > 4.5; if (!long || !s.characters.length || s.camera.shot === 'mirror' || s.characters.some((c) => /yawn_shock/.test(c.action))) continue;
    const next = s.characters.find((c) => c.id !== s.camera.focus) ?? s.characters[0]; s.cuts = [{ shot: s.camera.shot === 'close_up' ? 'medium' : 'close_up', move: 'creep_in', focus: next.id }];
  }
  if (b.ending) {
    const e = b.ending, star = cast[0], from = prev.set === 'sari_sari_store' || prev.set === 'bathroom' ? 'barangay_street' : prev.set, lines = split(e.say ?? e.question, 'narrator');
    scenes.push({ id: 'ending', set: from, lighting: prev.lighting, characters: [{ id: star.id, position: 'center', facing: 'camera', action: 'point_at_viewer', emotion: 'playful' }], camera: { shot: 'close_up', move: 'rush_in', focus: star.id, intensity: 0.35 }, lines, on_screen_text: e.question, text_at: 0.2, bubbles: e.options.map((text, n) => ({ text, side: n ? 'right' : 'left', at: 0.8 + n * 0.45 })), sfx: [{ name: 'whoosh', at: 0.05, volume: 0.5 }, ...e.options.map((_, n) => ({ name: 'pop', at: 0.8 + n * 0.45, volume: 0.9 }))], min_duration: 4, transition: 'fade_out' });
  }
  const story = { cast, style, scenes: scenes.map((s) => sceneSchema.parse(s)) }, bad = checkStoryboard(story, config); if (bad.length) throw new UserError(bad.slice(0, 8).join(' '));
  const secs = story.scenes.reduce((n, s) => n + guessSceneSeconds(s, story), 0); if (secs > config.maxVideoSeconds * 1.1) throw new UserError(`This would run about ${Math.round(secs)} seconds; the limit is ${config.maxVideoSeconds}. Shorten the script.`); story.style.target_seconds = Math.max(5, Math.round(secs));
  return { file_name: b.file_name, story, notes, seconds: Math.round(secs) };
}

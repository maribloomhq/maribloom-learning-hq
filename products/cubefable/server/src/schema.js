import { z } from 'zod';
import * as C from './catalog.js';

const id = z.string().regex(/^[a-z][a-z0-9_]{0,31}$/, 'use lowercase letters, digits and underscores, starting with a letter');
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'use a #rrggbb colour');
const enumOf = (list) => z.enum(list);

export const characterSchema = z.object({
  id,
  name: z.string().min(1).max(40),
  role: z.string().max(200).default(''),
  kind: enumOf(C.CHARACTER.kinds).default('person'),
  build: enumOf(C.CHARACTER.builds).default('average'),
  skin: hex.default('#d9a07a').describe('Skin, shell or fur colour'),
  hair: enumOf(C.CHARACTER.hair).default('short'),
  hair_color: hex.default('#3a2a20'),
  outfit: enumOf(C.CHARACTER.outfits).default('tee'),
  top_color: hex.default('#3f7fbf'),
  bottom_color: hex.default('#2d3550'),
  accent_color: hex.default('#ffc845').describe('Trim, shoes, accessory colour and caption tint for this speaker'),
  eye_color: hex.default('#3b2a1a'),
  pattern: enumOf(C.CHARACTER.patterns).default('none').describe('Print on the top, drawn in accent_color'),
  emblem: enumOf(C.CHARACTER.emblems).default('none').describe('Chest picture'),
  ears: enumOf(C.CHARACTER.ears).optional().describe('critter only'),
  accessories: z.array(enumOf(C.CHARACTER.accessories)).max(3).default([]),
  voice: z.string().max(60).default('youth_bold').describe('Voice name from get_studio_catalog'),
  voice_speed: z.number().min(0.7).max(1.3).default(1),
}).strict();

export const sceneSchema = z.object({
  id: id.describe('Stable scene id such as s1; reuse it when editing'),
  purpose: z.string().max(200).default(''),
  set: enumOf(Object.keys(C.SETS)),
  lighting: enumOf(C.LIGHTING).default('day'),
  weather: enumOf(C.WEATHER).default('none'),
  camera: z.object({
    shot: enumOf(C.SHOTS).default('medium'),
    move: enumOf(C.MOVES).default('static'),
    focus: z.string().max(32).default('group').describe('character id, or "group"'),
    intensity: z.number().min(0.2).max(2).default(1),
  }).strict().default({ shot: 'medium', move: 'static', focus: 'group', intensity: 1 }),
  cuts: z.array(z.object({
    shot: enumOf(C.SHOTS).default('close_up'),
    move: enumOf(C.MOVES).default('push_in'),
    focus: z.string().max(32).default('group'),
    intensity: z.number().min(0.2).max(2).default(1),
    at: z.number().min(0).max(30).optional().describe('Seconds into the scene for this cut. Left out: evenly spaced'),
    emotion: enumOf(C.EMOTIONS).optional().describe('New expression for the focused character from this cut on'),
  }).strict()).max(5).default([]).describe('Extra camera angles inside this scene. The scene is split evenly and each cut lands on a word, so the voice flows through'),
  picture: z.object({
    asset: z.string().max(40).describe('asset_id of an uploaded picture, from get_project'),
    layout: enumOf(C.PICTURE_LAYOUTS).default('full').describe('full: fills the frame with slow camera movement. product: whole picture on a brand-coloured backdrop, with card text. inset: framed picture above a normal 3D set'),
  }).strict().optional(),
  card: z.object({
    headline: z.string().min(1).max(60),
    subline: z.string().max(100).optional(),
    bullets: z.array(z.string().min(1).max(44)).max(4).default([]),
    button: z.string().max(26).optional().describe('Call to action, for example "Book today"'),
    show_logo: z.boolean().default(true),
  }).strict().optional().describe('Text for set title_card, or beside a picture with layout product'),
  characters: z.array(z.object({
    id,
    position: enumOf(C.POSITIONS).default('center'),
    facing: enumOf(C.FACING).default('camera'),
    action: enumOf(C.ACTIONS).default('idle'),
    emotion: enumOf(C.EMOTIONS).default('neutral'),
    forehead: z.object({ text: z.string().min(1).max(40), at: z.number().min(0).max(30).default(0).describe('Seconds into the scene when it pops on; 0 means it is already there'), style: z.enum(['pop', 'blink', 'fade']).optional().describe('How it arrives: pop (default), blink on, or fade in slowly') }).strict().optional().describe('Glowing words on the forehead'),
    holding: enumOf(C.ITEMS).optional().describe('Carried in the right hand. Show it with shot insert'),
  }).strict()).max(8).default([]),
  props: z.array(z.object({
    name: enumOf(C.PROPS),
    position: enumOf(C.POSITIONS).default('front_right'),
    text: z.string().max(24).optional().describe('sign or note text'),
  }).strict()).max(4).default([]),
  lines: z.array(z.object({
    speaker: z.string().max(32).default('narrator').describe('"narrator" or a character id'),
    text: z.string().min(1).max(320),
    say: z.string().min(1).max(320).optional().describe('Only when the voice misreads something: the same line respelled for the voice, with the same number of words. Captions keep showing text'),
    pause_after: z.number().min(0).max(3).default(0.2),
    language: enumOf(Object.keys(C.LINE_LANGUAGES)).optional().describe('Only when this line is in a different language from the video'),
  }).strict()).max(6).default([]),
  sfx: z.array(z.object({
    name: enumOf(C.SFX),
    at: z.number().min(0).max(30).default(0).describe('seconds from scene start, or from the start of a line when at_line is set'),
    at_line: z.number().int().min(0).max(5).optional().describe('0-based index into lines'),
    volume: z.number().min(0).max(1).default(0.7),
  }).strict()).max(6).default([]),
  effects: z.array(enumOf(C.EFFECTS)).max(3).default([]),
  on_screen_text: z.string().max(80).optional(),
  bubbles: z.array(z.object({
    text: z.string().min(1).max(48), side: z.enum(['left', 'right', 'center']).default('left'),
    at: z.number().min(0).max(30).default(0).describe('Seconds from scene start, or from the start of a line when at_line is set'),
    at_line: z.number().int().min(0).max(5).optional().describe('0-based index into lines'),
  }).strict()).max(2).optional().describe('Big answer bubbles that bounce in on each side, for example choices A and B. Use shot close_up'),
  text_at: z.number().min(0).max(30).optional().describe('Seconds into the scene when on_screen_text appears'),
  shot_count: z.number().int().min(1).max(12).optional().describe('At least this many camera shots in the scene; extra angles are added'),
  start_delay: z.number().min(0).max(3).optional().describe('Seconds of action before the first line'),
  music_stop: z.number().min(0).max(15).optional().describe('Seconds into the scene when the music cuts out, for a beat of silence before a twist. Set music on the next scene to bring it back'),
  music: enumOf(C.MUSIC).optional().describe('Change the music from this scene on, for example tender for an emotional ending'),
  transition: enumOf(C.TRANSITIONS).default('cut'),
  min_duration: z.number().min(1).max(15).default(1.2),
}).strict();

export const styleSchema = z.object({
  narrator_voice: z.string().max(60).default('viral_narrator'),
  narrator_speed: z.number().min(0.7).max(1.3).default(1),
  music: enumOf(C.MUSIC).default('curious'),
  music_volume: z.number().min(0).max(1).default(0.35),
  caption_style: enumOf(C.CAPTION_STYLES).default('word'),
  caption_accent: hex.default('#ffd23f'),
  caption_position: z.enum(['middle', 'bottom']).default('middle').describe('bottom: lower in the frame'),
  look: enumOf(Object.keys(C.LOOKS)).default('block').describe('Visual style: ' + Object.entries(C.LOOKS).map(([k, v]) => `${k} = ${v}`).join('; ')),
  aspect: enumOf(Object.keys(C.ASPECTS)).default('9:16').describe('Frame shape. Changing it redraws every scene'),
  language: enumOf(Object.keys(C.LANGUAGES)).default('en').describe('Language of the narration and captions. Write every line in it'),
  target_seconds: z.number().int().min(5).max(600).default(30).describe('Length the buyer asked for'),
  brand: z.object({
    name: z.string().max(40).default(''),
    color: hex.default('#2b2350'),
    accent: hex.default('#ffd23f'),
    logo: z.string().max(40).optional().describe('asset_id of an uploaded logo'),
    watermark: z.boolean().default(false).describe('Small logo or name in the corner of every scene'),
  }).strict().optional().describe('For commercials and branded videos'),
  captions: z.boolean().default(true).describe('false: no spoken-word captions. Titles and signs still show'),
  fit_seconds: z.number().min(5).max(600).optional().describe('Hold shots a little longer so the video reaches this length'),
  max_shot_seconds: z.number().min(1).max(15).optional().describe('No camera shot runs longer than this; longer ones are split into new angles. Leave out for no limit'),
  pace: enumOf(C.PACES).default('fast').describe('fast: scenes cut straight into each other. normal: a short breath between scenes'),
}).strict();

/** For edits: a field that is left out stays as saved instead of falling back to its default. */
export const stylePatch = z.object(Object.fromEntries(Object.entries(styleSchema.shape).map(([k, v]) => [k, (v.removeDefault ? v.removeDefault() : v).optional()]))).strict();

const cleanText = /[\p{L}\p{N}]/u;

/** Cross-field checks the per-field schema cannot express. Returns readable problems. */
export function checkStoryboard({ cast, scenes, style }, config, assets) {
  const problems = [];
  const known = C.voices(config);
  const ids = new Set();
  for (const c of cast) {
    if (c.id === 'narrator' || c.id === 'group') problems.push(`Character id "${c.id}" is reserved.`);
    if (ids.has(c.id)) problems.push(`Character id "${c.id}" is used twice.`);
    ids.add(c.id);
    if (!known[c.voice]) problems.push(`Character "${c.id}" uses unknown voice "${c.voice}".`);
  }
  if (style && !known[style.narrator_voice]) problems.push(`Unknown narrator_voice "${style.narrator_voice}".`);
  const L = C.LANGUAGES[style?.language ?? 'en'];
  if (L.premium) for (const [who, v] of [['narrator_voice', style.narrator_voice], ...cast.map((c) => [`Character "${c.id}"`, c.voice])]) if (known[v]?.provider === 'local') problems.push(`${who}: ${L.name} needs a premium voice. Languages with included voices: ${Object.values(C.LANGUAGES).filter((x) => !x.premium).map((x) => x.name).join(', ')}.`);
  const asset = (a, where) => { if (a && assets && !assets.includes(a)) problems.push(`${where} uses picture "${a}", which is not uploaded to this project.`); };
  asset(style?.brand?.logo, 'brand.logo');
  const sceneIds = new Set();
  for (const s of scenes) {
    if (sceneIds.has(s.id)) problems.push(`Scene id "${s.id}" is used twice.`);
    sceneIds.add(s.id);
    asset(s.picture?.asset, `Scene "${s.id}"`);
    if (s.set === 'picture' && (!s.picture || s.picture.layout === 'inset')) problems.push(`Scene "${s.id}" uses set "picture", so it needs picture with layout full or product.`);
    if (s.set !== 'picture' && s.picture && s.picture.layout !== 'inset') problems.push(`Scene "${s.id}": picture layout "${s.picture.layout}" needs set "picture". Use inset on other sets.`);
    if (s.set === 'title_card' && !s.card) problems.push(`Scene "${s.id}" uses set "title_card", so it needs card.headline.`);
    if (s.card && !(s.set === 'title_card' || s.picture?.layout === 'product')) problems.push(`Scene "${s.id}": card text needs set "title_card" or a picture with layout product.`);
    if (['picture', 'title_card'].includes(s.set) && (s.characters.length || s.props.length)) problems.push(`Scene "${s.id}": set "${s.set}" cannot hold characters or props. They may still speak in lines.`);
    const here = new Set();
    for (const c of s.characters) {
      if (!ids.has(c.id)) problems.push(`Scene "${s.id}" uses character "${c.id}", which is not in the cast.`);
      if (here.has(c.id)) problems.push(`Scene "${s.id}" lists character "${c.id}" twice.`);
      here.add(c.id);
    }
    if ([s.camera, ...(s.cuts ?? [])].some((k) => k.shot === 'mirror') && !(s.set === 'bathroom' && s.characters[0]?.facing === 'away')) problems.push(`Scene "${s.id}": shot mirror needs set bathroom and its first character facing away.`);
    const spots = s.characters.map((c) => c.position);
    if (new Set(spots).size !== spots.length) problems.push(`Scene "${s.id}" puts two characters in the same position.`);
    if (s.camera.focus !== 'group' && !here.has(s.camera.focus)) problems.push(`Scene "${s.id}" focuses on "${s.camera.focus}", who is not in the scene.`);
    for (const k of s.cuts ?? []) if (k.focus !== 'group' && !here.has(k.focus)) problems.push(`Scene "${s.id}" has a cut to "${k.focus}", who is not in the scene.`);
    for (const k of [s.camera, ...(s.cuts ?? [])]) if (k.shot === 'insert' && !s.characters.find((c) => c.id === k.focus)?.holding) problems.push(`Scene "${s.id}": shot insert needs focus on a character who is holding something.`);
    s.lines.forEach((l, i) => {
      if (l.speaker !== 'narrator' && !ids.has(l.speaker)) problems.push(`Scene "${s.id}" line ${i} has unknown speaker "${l.speaker}".`);
      if (l.say && l.say.trim().split(/\s+/).length !== l.text.trim().split(/\s+/).length) problems.push(`Scene "${s.id}" line ${i}: say must have the same number of words as text.`);
      if (!cleanText.test(l.text)) problems.push(`Scene "${s.id}" line ${i} has no speakable text.`);
    });
    for (const x of s.bubbles ?? []) if (x.at_line !== undefined && x.at_line >= s.lines.length) problems.push(`Scene "${s.id}" times a bubble to line ${x.at_line}, which does not exist.`);
    if (new Set((s.bubbles ?? []).map((b) => b.side)).size !== (s.bubbles ?? []).length) problems.push(`Scene "${s.id}" puts two bubbles on the same side.`);
    for (const x of s.sfx) if (x.at_line !== undefined && x.at_line >= s.lines.length) problems.push(`Scene "${s.id}" times "${x.name}" to line ${x.at_line}, which does not exist.`);
  }
  return problems;
}

/** Spoken-time guess used before narration exists (about 2.6 words per second). */
// Measured from the included voices: seconds = (letters x 0.069 + 0.38) x pace. Re-measure if the voices change.
const PACE = { viral_narrator: 0.64, viral_deep: 0.65, viral_quick: 0.58, viral_bright: 0.68, kid_boy: 0.84, kid_girl: 0.88, tiny_squeak: 0.88, nightmare: 0.98, horror_whisper: 1.28, movie_trailer: 1.12, arena_announcer: 0.92, broken_radio: 1.05, robot: 1, old_wizard: 1.17, sea_captain: 0.91, narrator_warm: 0.89, narrator_bright: 0.9, narrator_calm: 0.92, narrator_deep: 1.01, narrator_grave: 1.03, youth_light: 1.31, youth_bold: 0.87, adult_gruff: 0.9, adult_crisp: 0.94, elder_soft: 1.07, elder_warm: 1.05 };
const LANG_PACE = { es: 1.15, fr: 0.85, it: 1, pt: 1.08, hi: 2.1, fil: 1.1 }; // measured the same way
const tempo = (voice, lang) => (LANG_PACE[lang] && C.VOICES[voice] ? LANG_PACE[lang] / (C.voiceIn(voice, C.VOICES[voice], lang).pace ?? 1) : PACE[voice] ?? 1);
/** Expected length of a scene before its narration exists. */
export function guessSceneSeconds(scene, story) {
  const said = scene.lines.reduce((n, l) => {
    const c = story?.cast.find((k) => k.id === l.speaker), voice = c ? c.voice : story?.style?.narrator_voice, speed = (c ? c.voice_speed : story?.style?.narrator_speed) || 1;
    return n + ((l.text.match(/[\p{L}\p{N}]/gu) ?? []).length * 0.069 + 0.38) * tempo(voice, l.language ?? story?.style?.language) / speed + l.pause_after;
  }, 0);
  return Math.max(scene.min_duration, (scene.start_delay ?? 0) + said + (scene.lines.length ? (story?.style?.pace === 'fast' ? 0.16 : 0.6) : 0));
}

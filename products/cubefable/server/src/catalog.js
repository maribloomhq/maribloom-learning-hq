// The creative vocabulary shared by the MCP tools, the validator and the renderer.
// Anything listed here is drawn or synthesised by our own code; no third-party art.
export const SETS = {
  neighborhood: 'Row of small block houses, pavement, street lamps, mailbox',
  bedroom: 'Bed, window, lamp, rug, posters, door',
  living_room: 'Sofa, television, bookshelf, window, plant',
  hallway: 'Long corridor of doors with a far end that can hide things',
  kitchen: 'Counter, fridge, oven, hanging lights, table',
  classroom: 'Chalkboard, desks, clock, windows',
  office: 'Desks, monitors, glass wall, water cooler',
  forest: 'Dense trees, rocks, mushrooms, winding path',
  park: 'Grass, trees, bench, pond, hills',
  city_street: 'Tall buildings with lit windows, road, signs',
  rooftop: 'Roof edge over a skyline, vents, water tank',
  laboratory: 'Benches, glowing tubes, screens',
  cave: 'Rock walls, crystals, stalactites',
  space: 'Small planet surface, stars, rocket, ringed world',
  story_sign: 'Big wooden sign that fills the frame and shows on_screen_text; the classic opening shot. No characters, use close_up',
  stage: 'Plain sweep backdrop for explainers, skits and title moments',
};
export const LIGHTING = ['day', 'sunset', 'dusk', 'golden_hour', 'dawn', 'night', 'moonlit', 'lamplight', 'storm', 'neon', 'red_alert', 'studio'];
export const WEATHER = ['none', 'rain', 'snow', 'fog', 'dust', 'embers', 'fireflies'];
export const SHOTS = ['wide', 'full', 'medium', 'close_up', 'extreme_close_up', 'two_shot', 'over_shoulder', 'low_angle', 'high_angle', 'dutch', 'top_down'];
export const MOVES = ['static', 'push_in', 'pull_out', 'pan_left', 'pan_right', 'orbit_left', 'orbit_right', 'crane_up', 'crane_down', 'handheld', 'creep_in', 'snap_zoom'];
export const EMOTIONS = ['neutral', 'happy', 'excited', 'sad', 'worried', 'scared', 'surprised', 'angry', 'smug', 'sleepy', 'determined'];
export const ACTIONS = ['idle', 'talk', 'walk_in_left', 'walk_in_right', 'walk_away', 'walk_forward', 'run', 'wave', 'point', 'think', 'nod', 'shake_head', 'jump', 'cower', 'dance', 'sit', 'look_around', 'look_up', 'reach', 'shrug', 'celebrate', 'laugh', 'faint', 'creep', 'hold_up'];
export const POSITIONS = ['far_left', 'left', 'center', 'right', 'far_right', 'back_left', 'back_center', 'back_right', 'front_left', 'front_right'];
export const FACING = ['camera', 'left', 'right', 'away'];
export const PROPS = ['phone', 'lantern', 'door', 'chest', 'table', 'chair', 'tree', 'car', 'sign', 'gift', 'book', 'tv', 'bed', 'note', 'cake', 'clock', 'mirror', 'telescope', 'robot_toy', 'campfire', 'globe', 'plant', 'box'];
export const TRANSITIONS = ['cut', 'fade_in', 'fade_out', 'fade_both', 'flash', 'glitch'];
export const EFFECTS = ['light_flicker', 'lightning', 'blackout', 'slow_dim', 'screen_shake', 'sparkles'];
export const SFX = ['whoosh', 'impact', 'boom', 'riser', 'heartbeat', 'door_creak', 'door_slam', 'footsteps', 'knock', 'wind', 'rain', 'thunder', 'static', 'glitch', 'ding', 'pop', 'boing', 'record_scratch', 'sad_trombone', 'drumroll', 'rimshot', 'phone_buzz', 'clock_tick', 'crickets', 'birds', 'chime', 'typing', 'whisper_noise', 'success', 'fail_buzz'];
export const MUSIC = ['none', 'dread', 'playful', 'tender', 'curious', 'wonder', 'tense'];
export const LOOKS = ['bold', 'toon'];
export const PACES = ['fast', 'normal'];
export const CAPTION_STYLES = ['word', 'pop', 'clean', 'eerie'];

export const CHARACTER = {
  kinds: ['person', 'robot', 'critter', 'shade'],
  builds: ['kid', 'average', 'tall', 'broad'],
  hair: ['none', 'short', 'shaggy', 'flame', 'bob', 'long', 'bun', 'spiky', 'curly', 'ponytail', 'cap', 'beanie', 'hood'],
  outfits: ['tee', 'hoodie', 'dress', 'suit', 'coat', 'overalls', 'uniform'],
  accessories: ['glasses', 'backpack', 'scarf', 'headphones', 'crown', 'bow', 'moustache', 'beard', 'satchel', 'badge', 'antenna'],
  patterns: ['none', 'stripes', 'striped_sleeves', 'checks', 'flames', 'dots', 'varsity'],
  emblems: ['none', 'star', 'heart', 'bolt', 'moon', 'sun', 'skull', 'paw', 'leaf', 'number'],
  ears: ['cat', 'bear', 'fox', 'bunny'],
};

// Kokoro-82M v1.0 voices (Apache-2.0 weights). Included in every plan. Styled voices blend them ("a:0.6+b:0.4")
// and then shape the sound with our own pitch, pace and effect settings, so they imitate no person or character.
export const VOICES = {
  viral_narrator: { provider: 'local', id: 'am_michael:0.6+am_fenrir:0.4', pace: 1.42, fx: 'studio', about: 'Fast, clear story narrator, masculine; the default for shorts' },
  viral_deep: { provider: 'local', id: 'am_michael:0.6+am_fenrir:0.4', pace: 1.38, pitch: 0.9, fx: 'studio', about: 'The same narrator, deeper' },
  viral_quick: { provider: 'local', id: 'am_puck:0.6+am_michael:0.4', pace: 1.5, pitch: 1.05, fx: 'studio', about: 'Very fast and energetic, masculine' },
  viral_bright: { provider: 'local', id: 'af_heart:0.6+af_bella:0.4', pace: 1.3, fx: 'studio', about: 'Fast, clear story narrator, feminine' },
  kid_boy: { provider: 'local', id: 'am_puck', pace: 1.05, pitch: 1.62, about: 'Cartoon kid, boyish' },
  kid_girl: { provider: 'local', id: 'af_bella', pace: 1.05, pitch: 1.24, about: 'Cartoon kid, girlish' },
  tiny_squeak: { provider: 'local', id: 'af_heart', pace: 1.05, pitch: 1.6, about: 'Tiny creature, very high' },
  nightmare: { provider: 'local', id: 'am_fenrir', pace: 0.95, pitch: 0.7, fx: 'cavern', about: 'Monster, very deep with echo' },
  horror_whisper: { provider: 'local', id: 'af_nicole', pace: 1.1, pitch: 0.95, fx: 'whisper', about: 'Breathy, close whisper for scares' },
  movie_trailer: { provider: 'local', id: 'bm_george:0.5+am_michael:0.5', pace: 0.95, pitch: 0.82, fx: 'trailer', about: 'Deep, epic trailer voice' },
  arena_announcer: { provider: 'local', id: 'am_fenrir', pace: 1.05, pitch: 0.96, fx: 'arena', about: 'Loud stadium announcer' },
  broken_radio: { provider: 'local', id: 'bm_george', pace: 0.98, pitch: 0.92, fx: 'radio', about: 'Old distorted broadcast, unsettling' },
  robot: { provider: 'local', id: 'am_michael', pace: 1.02, fx: 'robot', about: 'Flat machine voice' },
  old_wizard: { provider: 'local', id: 'bm_fable', pace: 0.94, pitch: 0.88, fx: 'aged', about: 'Ancient, wise and wobbly' },
  sea_captain: { provider: 'local', id: 'am_fenrir', pace: 0.98, pitch: 0.84, fx: 'gravel', about: 'Rough old sailor' },
  narrator_warm: { provider: 'local', id: 'af_heart', about: 'Warm adult narrator, US, feminine' },
  narrator_bright: { provider: 'local', id: 'af_bella', about: 'Bright, energetic, US, feminine' },
  narrator_calm: { provider: 'local', id: 'bf_emma', about: 'Calm, measured, UK, feminine' },
  narrator_deep: { provider: 'local', id: 'am_michael', about: 'Steady, deep, US, masculine' },
  narrator_grave: { provider: 'local', id: 'bm_george', about: 'Grave storyteller, UK, masculine; suits horror' },
  youth_light: { provider: 'local', id: 'af_nicole', about: 'Soft, close, whispery, US, feminine' },
  youth_bold: { provider: 'local', id: 'am_puck', about: 'Lively, cheeky, US, masculine' },
  adult_gruff: { provider: 'local', id: 'am_fenrir', about: 'Gruff, forceful, US, masculine' },
  adult_crisp: { provider: 'local', id: 'bf_isabella', about: 'Crisp, poised, UK, feminine' },
  elder_soft: { provider: 'local', id: 'bm_fable', about: 'Gentle, older-sounding, UK, masculine' },
};

// Premium voices appear only when the operator configures ELEVENLABS_VOICES.
export function voices(config) {
  const out = { ...VOICES };
  for (const [name, id] of Object.entries(config?.premiumVoices ?? {}))
    out[`premium_${name}`] = { provider: 'elevenlabs', id, about: `Premium voice "${name}" (uses extra credits)` };
  return out;
}

export const TEMPLATES = {
  horror: {
    summary: 'Slow-burn block-world horror that ends on a turn, not gore.',
    structure: ['Hook: one wrong detail (0-3s)', 'Ordinary rule or routine', 'The rule is broken', 'Evidence that someone is close', 'False relief', 'Reveal that changes the hook', 'Last image or line'],
    defaults: { music: 'dread', caption_style: 'word', narrator_voice: 'viral_deep', lighting: ['night', 'moonlit', 'lamplight', 'storm'], moves: ['creep_in', 'static', 'push_in', 'handheld'], sfx: ['heartbeat', 'door_creak', 'riser', 'wind', 'boom', 'knock'] },
    guidance: 'Hold still shots longer than feels safe. Keep the threat as a shade at the back of frame before any close-up. Put silence (pause_after) before the reveal. Suggest, do not show injury.',
  },
  comedy: {
    summary: 'Fast escalation with a button line.',
    structure: ['Hook: absurd claim or problem', 'Character wants something simple', 'First fix makes it worse', 'Second fix makes it much worse', 'Deadpan beat', 'Button'],
    defaults: { music: 'playful', caption_style: 'word', narrator_voice: 'viral_quick', lighting: ['day', 'studio', 'golden_hour'], moves: ['snap_zoom', 'static', 'pan_right', 'push_in'], sfx: ['boing', 'record_scratch', 'pop', 'rimshot', 'sad_trombone', 'whoosh'] },
    guidance: 'Short lines. Cut on the reaction, not the joke. Use snap_zoom once or twice only, and let one scene sit in silence.',
  },
  drama: {
    summary: 'A small human moment with a real choice.',
    structure: ['Hook: a line that implies a history', 'What they want and why it is hard', 'The gesture that fails', 'The thing nobody said', 'The choice', 'Quiet aftermath'],
    defaults: { music: 'tender', caption_style: 'word', narrator_voice: 'viral_narrator', lighting: ['golden_hour', 'dawn', 'lamplight', 'moonlit'], moves: ['push_in', 'orbit_left', 'crane_up', 'static'], sfx: ['rain', 'wind', 'clock_tick', 'chime'] },
    guidance: 'Let faces carry it: medium and close_up. One move per scene, slow. Avoid explaining the feeling in narration when the action shows it.',
  },
  educational: {
    summary: 'One idea, one demonstration, one takeaway.',
    structure: ['Hook: a question or false belief', 'Why it matters in one line', 'Demonstration step 1', 'Demonstration step 2', 'The surprising part', 'Takeaway in one sentence'],
    defaults: { music: 'curious', caption_style: 'word', narrator_voice: 'narrator_calm', lighting: ['studio', 'day'], moves: ['static', 'push_in', 'pan_left', 'crane_down'], sfx: ['ding', 'pop', 'chime', 'whoosh', 'success'] },
    guidance: 'Teach one thing. Use on_screen_text for the key term only (max 5 words). Check facts before writing them, and say "about" when a figure is rounded.',
  },
};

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
  cafe: 'Counter, menu board, round tables, warm lamps',
  shop: 'Bright store with shelves of goods, counter and window',
  beach: 'Sand, sea, palms, umbrella',
  picture: 'No 3D set: shows an uploaded picture. Needs scene.picture with layout full or product. Good for product shots, photos and artwork made elsewhere',
  title_card: 'No 3D set: clean text card in the brand colour. Needs scene.card. Use for openers, key points, offers and the closing call to action',
  sari_sari_store: 'Filipino corner store with a big wooden sign that shows on_screen_text. Opening shot: no characters, shot wide, move push_in',
  barangay_street: 'Filipino neighbourhood street: small iron-roof houses, sari-sari store, tricycle, palms, fiesta flags',
  palengke: 'Filipino wet market: striped stalls of fruit, vegetables and fish, lamps, crates',
  filipino_kitchen: 'Warm simple Filipino kitchen: capiz window, giant spoon and fork, rice pot, tiles',
  bathroom: 'Bathroom with a mirror. Put one character at center facing away and use shot mirror to see the face in the glass',
  barangay_house: 'Front of a simple Filipino house with glowing windows, palms and garden. Good with move reveal',
  stage: 'Plain sweep backdrop for explainers, skits and title moments',
};
export const LIGHTING = ['day', 'sunset', 'dusk', 'golden_hour', 'dawn', 'night', 'moonlit', 'lamplight', 'storm', 'neon', 'red_alert', 'studio', 'golden_morning', 'cool_morning', 'midday'];
export const WEATHER = ['none', 'rain', 'snow', 'fog', 'dust', 'embers', 'fireflies'];
export const SHOTS = ['wide', 'full', 'medium', 'close_up', 'extreme_close_up', 'two_shot', 'over_shoulder', 'low_angle', 'high_angle', 'dutch', 'top_down', 'insert', 'mirror'];
export const MOVES = ['static', 'push_in', 'pull_out', 'pan_left', 'pan_right', 'orbit_left', 'orbit_right', 'crane_up', 'crane_down', 'handheld', 'creep_in', 'snap_zoom', 'reveal', 'rush_in', 'whip_pan', 'dolly_to'];
export const EMOTIONS = ['neutral', 'happy', 'excited', 'sad', 'worried', 'scared', 'surprised', 'angry', 'smug', 'sleepy', 'determined', 'embarrassed', 'touched', 'playful', 'yawn', 'whistle', 'unimpressed', 'trembling', 'content'];
export const ACTIONS = ['idle', 'talk', 'walk_in_left', 'walk_in_right', 'walk_away', 'walk_forward', 'run', 'wave', 'point', 'think', 'nod', 'shake_head', 'jump', 'cower', 'dance', 'sit', 'look_around', 'look_up', 'reach', 'shrug', 'celebrate', 'laugh', 'faint', 'creep', 'hold_up', 'offer', 'look_down', 'look_away', 'hug', 'hug_then_point', 'point_at_viewer', 'yawn_shock', 'show_off', 'wave_then_shy', 'sprint_right', 'sprint_left', 'tearful_hug', 'hug_pat', 'cook', 'hide_forehead', 'run_left', 'run_right', 'hide_run_left', 'hide_run_right'];
/** Things a character can carry in the right hand. Shot `insert` is a close-up of it. */
export const ITEMS = ['cupcake', 'cupcakes', 'envelope', 'letter', 'photo', 'phone', 'coffee', 'flowers', 'gift', 'book', 'parcel', 'list', 'long_list', 'bag', 'pan', 'ladle'];
export const POSITIONS = ['far_left', 'left', 'center', 'right', 'far_right', 'back_left', 'back_center', 'back_right', 'front_left', 'front_right', 'hug_left', 'hug_right'];
export const FACING = ['camera', 'left', 'right', 'away'];
export const PROPS = ['phone', 'lantern', 'door', 'chest', 'table', 'chair', 'tree', 'car', 'sign', 'gift', 'book', 'tv', 'bed', 'note', 'cake', 'clock', 'mirror', 'telescope', 'robot_toy', 'campfire', 'globe', 'plant', 'box', 'flowers', 'coffee', 'laptop', 'shopping_bag', 'cupcake', 'envelope', 'stove', 'rolling_fruit'];
export const TRANSITIONS = ['cut', 'fade_in', 'fade_out', 'fade_both', 'flash', 'glitch'];
export const EFFECTS = ['light_flicker', 'lightning', 'blackout', 'slow_dim', 'screen_shake', 'sparkles', 'speed_lines'];
export const SFX = ['whoosh', 'impact', 'boom', 'riser', 'heartbeat', 'door_creak', 'door_slam', 'footsteps', 'knock', 'wind', 'rain', 'thunder', 'static', 'glitch', 'ding', 'pop', 'boing', 'record_scratch', 'sad_trombone', 'drumroll', 'rimshot', 'phone_buzz', 'clock_tick', 'crickets', 'birds', 'chime', 'typing', 'whisper_noise', 'success', 'fail_buzz', 'crowd', 'sizzle', 'rooster', 'whistle'];
export const MUSIC = ['none', 'dread', 'playful', 'tender', 'curious', 'wonder', 'tense', 'upbeat', 'romantic', 'epic', 'corporate', 'soft_piano'];
/** Visual styles. Any of them works with any genre. */
export const LOOKS = {
  block: '3D block animation: small heads, wide bodies, strong colour, soft backgrounds',
  toy: 'Cute blocky toy figures: big square heads with rounded edges, chunky hair, mitten hands, soft plastic shine, cheerful colour. Best for text on foreheads',
  stickman: 'Hand-drawn stickman doodles: round heads, thin line arms and legs, marker outlines and pastel places. Simple, funny and quick to draw',
  toon: 'Friendly 3D cartoon: big heads and large expressive eyes',
  clay: 'Stop-motion clay: rounded shapes, matte surfaces, hand-animated rhythm',
  comic: 'Comic book: flat shading with ink outlines',
  cinematic: 'Film look: graded colour, glow, grain and shallow focus. Still animated characters, not live footage',
};
export const ASPECTS = { '9:16': [1080, 1920], '16:9': [1920, 1080], '1:1': [1080, 1080], '4:5': [1080, 1350] };
export const ASPECT_USE = { '9:16': 'TikTok, Reels, Shorts, Stories', '16:9': 'YouTube, websites, presentations, TV', '1:1': 'Feeds and marketplaces', '4:5': 'Instagram and Facebook feed' };
export const PICTURE_LAYOUTS = ['full', 'product', 'inset'];
/** Narration languages. `f` and `m` are the included voices; premium languages need a premium voice. */
export const LANGUAGES = {
  en: { name: 'English' },
  es: { name: 'Spanish', espeak: 'es', f: 'ef_dora', m: 'em_alex' },
  fr: { name: 'French', espeak: 'fr', f: 'ff_siwis', m: 'ff_siwis', lower: 0.8 },
  it: { name: 'Italian', espeak: 'it', f: 'if_sara', m: 'im_nicola' },
  pt: { name: 'Portuguese (Brazil)', espeak: 'pt-br', f: 'pf_dora', m: 'pm_alex' },
  hi: { name: 'Hindi', espeak: 'hi', f: 'hf_alpha', m: 'hm_omega' },
  de: { name: 'German', premium: true }, nl: { name: 'Dutch', premium: true }, pl: { name: 'Polish', premium: true }, sv: { name: 'Swedish', premium: true }, tr: { name: 'Turkish', premium: true }, id: { name: 'Indonesian', premium: true }, fil: { name: 'Filipino (Tagalog, Taglish)', premium: true },
};
/** Extra languages for single lines inside a video in another language. The speaker keeps their own voice. */
export const LINE_LANGUAGES = { fil: 'Filipino (Tagalog), for short lines', ...Object.fromEntries(Object.entries(LANGUAGES).filter(([, L]) => !L.premium).map(([k, L]) => [k, L.name])) };

/** The same named voice in another language: a native speaker of that language with this voice's pitch, pace and effects. */
export function voiceIn(name, v, lang = 'en') {
  const L = LANGUAGES[lang]; if (v?.provider === 'local' && lang === 'fil') return { ...v, lang, pace: +((v.pace ?? 1) * 0.9).toFixed(3) }; // a little slower reads clearer
  if (!v || lang === 'en' || v.provider !== 'local' || !L?.espeak) return v;
  const man = v.id[1] === 'm', shift = v.pitch ? 1 : 1 + (([...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 5) - 2) * 0.03; // keeps same-base voices apart
  const pitch = +((v.pitch ?? 1) * shift * (man ? L.lower ?? 1 : 1)).toFixed(3);
  return { ...v, id: man ? L.m : L.f, lang, pitch: pitch === 1 ? undefined : pitch, pace: +(1 + ((v.pace ?? 1) - 1) * 0.5).toFixed(3) };
}
export const PACES = ['fast', 'normal'];
export const CAPTION_STYLES = ['word', 'pop', 'clean', 'eerie'];

export const CHARACTER = {
  kinds: ['person', 'robot', 'critter', 'shade'],
  builds: ['kid', 'average', 'tall', 'broad'],
  hair: ['none', 'short', 'shaggy', 'flame', 'bob', 'long', 'bun', 'spiky', 'curly', 'ponytail', 'cap', 'beanie', 'hood', 'helmet', 'slick', 'bandana'],
  outfits: ['tee', 'hoodie', 'dress', 'suit', 'coat', 'overalls', 'uniform', 'jersey', 'apron'],
  accessories: ['glasses', 'backpack', 'scarf', 'headphones', 'crown', 'bow', 'moustache', 'beard', 'satchel', 'badge', 'antenna', 'round_glasses', 'sunglasses', 'watch'],
  patterns: ['none', 'stripes', 'striped_sleeves', 'checks', 'flames', 'dots', 'varsity', 'trim'],
  emblems: ['none', 'star', 'heart', 'bolt', 'moon', 'sun', 'skull', 'paw', 'leaf', 'number', 'question'],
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
  elder_warm: { provider: 'local', id: 'af_heart:0.5+bf_emma:0.5', pace: 0.9, pitch: 0.9, fx: 'mature', about: 'Gentle older woman' },
  elder_soft: { provider: 'local', id: 'bm_fable', about: 'Gentle, older-sounding, UK, masculine' },
};

// Premium voices appear only when the operator configures ELEVENLABS_VOICES.
export function voices(config) {
  const out = { ...VOICES };
  for (const [name, id] of Object.entries(config?.premiumVoices ?? {}))
    out[`premium_${name}`] = { provider: 'elevenlabs', id, about: `Premium voice "${name}" (uses extra credits)` };
  for (const [name, id] of direct) Object.defineProperty(out, name, { value: { provider: 'elevenlabs', id, about: 'Voice given by id' } }); // usable by name, never listed
  return out;
}
const direct = new Map();
/** Makes a raw ElevenLabs voice id usable for the owner's automation API. Returns its internal name. */
export function directVoice(id) { direct.set(`id_${id}`, id); return `id_${id}`; }

/** Genres. Each is a starting point; every default can be changed by the buyer. Horror is one optional preset. */
export const GENRES = {
  story: {
    summary: 'General storytelling: adventure, fantasy, mystery, family or everyday stories.',
    structure: ['Hook: a rule, claim or problem', 'Who it happens to', 'What changes', 'The attempt', 'The cost or surprise', 'An ending that answers the hook'],
    defaults: { look: 'block', pace: 'fast', music: 'curious', caption_style: 'word', narrator_voice: 'viral_narrator', lighting: ['day', 'sunset', 'dusk'], moves: ['push_in', 'static', 'pan_right', 'snap_zoom'], sfx: ['whoosh', 'pop', 'chime', 'impact'] },
    guidance: 'One clear want per character. Change the picture every two seconds or so and end on a line that gives the first line a new meaning.',
  },
  cinematic: {
    summary: 'Film-style storytelling: patient shots, strong light, few words.',
    structure: ['Wide establishing image', 'A person inside that world', 'The detail that matters', 'The turn', 'The decision', 'Closing image that mirrors the first'],
    defaults: { look: 'cinematic', pace: 'normal', music: 'epic', caption_style: 'clean', narrator_voice: 'narrator_deep', lighting: ['golden_hour', 'dawn', 'dusk', 'moonlit'], moves: ['creep_in', 'crane_up', 'orbit_left', 'pull_out'], sfx: ['wind', 'rain', 'riser', 'boom'] },
    guidance: 'Let pictures speak: under 2 words a second on average. Hold shots 3 to 5 seconds. 16:9 suits it best, but ask which shape the user needs.',
  },
  commercial: {
    summary: 'Ads, product launches, offers, app and service promos for real businesses.',
    structure: ['Hook: the customer problem or a striking product shot (0-3s)', 'The product as the answer', 'One to three benefits, each shown', 'Proof or detail the user supplied', 'Offer', 'Closing title_card with logo and one call to action'],
    defaults: { look: 'toon', pace: 'fast', music: 'upbeat', caption_style: 'pop', narrator_voice: 'viral_bright', lighting: ['studio', 'day', 'golden_hour'], moves: ['push_in', 'orbit_right', 'snap_zoom', 'static'], sfx: ['whoosh', 'pop', 'ding', 'success'] },
    guidance: 'Ask for the product name, audience, offer and call to action. Use uploaded product pictures (set picture, layout product) and the brand colour and logo. Use only claims, prices, reviews and figures the user gave you; never invent them. Finish on one action.',
  },
  educational: {
    summary: 'One idea, one demonstration, one takeaway.',
    structure: ['Hook: a question or false belief', 'Why it matters in one line', 'Demonstration step 1', 'Demonstration step 2', 'The surprising part', 'Takeaway in one sentence'],
    defaults: { look: 'toon', pace: 'normal', music: 'curious', caption_style: 'clean', narrator_voice: 'narrator_calm', lighting: ['studio', 'day'], moves: ['static', 'push_in', 'pan_left', 'crane_down'], sfx: ['ding', 'pop', 'chime', 'whoosh', 'success'] },
    guidance: 'Teach one thing. Use on_screen_text for the key term only (max 5 words). Check facts before writing them, and say "about" when a figure is rounded.',
  },
  comedy: {
    summary: 'Fast escalation with a button line.',
    structure: ['Hook: absurd claim or problem', 'Character wants something simple', 'First fix makes it worse', 'Second fix makes it much worse', 'Deadpan beat', 'Button'],
    defaults: { look: 'block', pace: 'fast', music: 'playful', caption_style: 'word', narrator_voice: 'viral_quick', lighting: ['day', 'studio', 'golden_hour'], moves: ['snap_zoom', 'static', 'pan_right', 'push_in'], sfx: ['boing', 'record_scratch', 'pop', 'rimshot', 'sad_trombone', 'whoosh'] },
    guidance: 'Short lines. Cut on the reaction, not the joke. Use snap_zoom once or twice only, and let one scene sit in silence.',
  },
  romance: {
    summary: 'Warm meet-cutes, love letters, proposals, anniversaries.',
    structure: ['Hook: a small habit that gives the feeling away', 'How they meet or what keeps them apart', 'A shared moment', 'The near miss', 'The honest line', 'A quiet image of them together'],
    defaults: { look: 'clay', pace: 'normal', music: 'romantic', caption_style: 'clean', narrator_voice: 'narrator_warm', lighting: ['golden_hour', 'sunset', 'lamplight', 'dusk'], moves: ['orbit_left', 'push_in', 'creep_in', 'static'], sfx: ['chime', 'birds', 'rain', 'heartbeat'] },
    guidance: 'Show affection through attention: who notices what. Adults only for romantic leads. Keep it to glances, hands and words. Use two_shot and over_shoulder, and one close_up each for the honest line.',
  },
  drama: {
    summary: 'A small human moment with a real choice.',
    structure: ['Hook: a line that implies a history', 'What they want and why it is hard', 'The gesture that fails', 'The thing nobody said', 'The choice', 'Quiet aftermath'],
    defaults: { look: 'cinematic', pace: 'normal', music: 'tender', caption_style: 'clean', narrator_voice: 'viral_narrator', lighting: ['golden_hour', 'dawn', 'lamplight', 'moonlit'], moves: ['push_in', 'orbit_left', 'crane_up', 'static'], sfx: ['rain', 'wind', 'clock_tick', 'chime'] },
    guidance: 'Let faces carry it: medium and close_up. One move per scene, slow. Avoid explaining the feeling in narration when the action shows it.',
  },
  horror: {
    summary: 'Slow-burn suspense that ends on a turn, not gore.',
    structure: ['Hook: one wrong detail (0-3s)', 'Ordinary rule or routine', 'The rule is broken', 'Evidence that someone is close', 'False relief', 'Reveal that changes the hook', 'Last image or line'],
    defaults: { look: 'cinematic', pace: 'normal', music: 'dread', caption_style: 'word', narrator_voice: 'viral_deep', lighting: ['night', 'moonlit', 'lamplight', 'storm'], moves: ['creep_in', 'static', 'push_in', 'handheld'], sfx: ['heartbeat', 'door_creak', 'riser', 'wind', 'boom', 'knock'] },
    guidance: 'Hold still shots longer than feels safe. Keep the threat as a shade at the back of frame before any close-up. Put silence (pause_after) before the reveal. Suggest, do not show injury.',
  },
};

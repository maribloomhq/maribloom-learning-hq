# Automation API (for n8n)

A small private API that turns one JSON request into a finished MP4. It uses no AI to read the request, so the same request always gives the same storyboard.

| Call | Key needed | Answer |
|---|---|---|
| `GET /health` | no | `{ "ok": true }` |
| `POST /studio` | yes | 202 `{ "job": "<id>", "status": "running" }` |
| `GET /jobs/<id>` | yes | `{ "job": "<id>", "status": "running" \| "done" \| "error", "error": null }` |
| `DELETE /jobs/<id>` | yes | Cancels a running job, or deletes a finished one and its file. `{ "job": "<id>", "status": "deleted" }` |
| `GET /jobs/<id>/file` | yes | the MP4 (409 while it is not ready) |
| `POST /studio/check` | yes | free dry run: how the request was understood, with `notes` on anything guessed. Makes no video |

The key goes in the header `X-Render-Key`. Problems come back as `{ "error": "what to fix" }`: 400 bad request, 401 wrong key, 404 unknown job, 429 too many, 503 a setting is missing on the server.

Good to know:
- When a job is `done`, the answer also has `file_name`, `script` (the narration), `caption`, `notes`, `seconds` and `elevenlabs_characters`.
- One video is made at a time. Waiting jobs also say `running`.
- Sending the identical request while it is still running returns the same job, so a retry costs nothing extra.
- Error text is at most 400 characters, so it fits in a Notion field.
- Finished videos are kept for 7 days.
- After a server restart, unfinished jobs start again.

## Request

Everything comes from the request. The studio has no topic or brand of its own. Working examples: `samples/studio-request.json` (uses the `paanokung` preset) and `samples/studio-request-explainer.json` (an ad for a made-up shop, no preset).

Only `file_name` and `scenes` are required. The full JSON Schema is `samples/studio-request.schema.json`.

| Field | Default | Notes |
|---|---|---|
| `preset` | `none` | Saved defaults: `paanokung`, `maribloom`, `justchay`, `none` |
| `file_name` | | Name of the MP4. `.mp4` is added |
| `scenes` | | 1 to 20, see below |
| `characters` | a plain host | Up to 8, see below. The first one appears on the title card and ending |
| `language` | `en` | Narration language: `en`, `es`, `fr`, `it`, `pt`, `hi`, `de`, `nl`, `pl`, `sv`, `tr`, `id`, `fil`, `Taglish)`. Use `fil` for Taglish too |
| `voice_id` | `STUDIO_VOICE_ID` | ElevenLabs voice id. `voice_speed` 0.7 to 1.2, default 1.1 |
| `captions` | `true` | `false` hides the spoken-word captions. Titles and signs still show |
| `length_seconds` | as long as the voice | 5 up to the server's limit. Shots hold longer to reach it. A script that is clearly too long is refused, with the number of words to cut |
| `shots` | automatic | Total camera shots, shared over the scenes. Each scene has at least one, and more are added when a shot would reach 3 seconds |
| `title_card` | none | `{ "text": "SALE: DAY 1", "say": "", "place": "sign", "seconds": 1.6 }`, or just the text. `place`: `sign`, `sari-sari store`, or `plain card` in the brand colour |
| `ending` | none | One of the three shapes below |
| `look` | `stickman` | `stickman`, `toy`, `block`, `toon`, `clay`, `comic`, `cinematic` |
| `style` | | Another name for `look`. `blocky` means `toy` |
| `caption` | made from the request | The post caption, returned unchanged in the finished job. Left out: the file name and ending words, because the studio uses no AI to write one |
| `aspect`, `music` | `9:16`, `playful` | |
| `brand` | none | `{ "name": "Bean Corner", "color": "#4a2c1a", "accent": "#ffc845" }`. Colours the captions, plain card and button |
| `avoid_questions` | `false` | `true` refuses questions, "paano kung" and "what if" before the ending |

### ending

```json
{ "type": "question", "question": "IKAW, KAYA MO BA? A o B?", "options": ["A) KAYA KO", "B) HINDI KO KAYA"] }
{ "type": "call_to_action", "text": "Fresh beans from P280", "button": "Visit Bean Corner" }
{ "type": "none" }
```

Add `say` when the voice should say something other than the words on screen.

### preset

A preset only fills in what the request leaves out. Any field you send replaces the whole preset field, so to change one ending option, send the full `ending`. An empty string counts as not sent. `"ending": null` or `"title_card": null` means none. Presets live in `server/src/brand-presets.js`.

| Preset | Language | Characters | Ending | Other |
|---|---|---|---|---|
| `paanokung` | `fil` | Pako | "IKAW, KAYA MO BA? A o B?" with two options | Mang Juan voice, `avoid_questions: true` |
| `maribloom` | `en` | Chay | "Explore MARIBLOOM", button "workwithmaribloom.com" | purple and lilac |
| `justchay` | `fil` | Chay | "Padayon lang.", button "Follow Just Chay" | dark grey and blue |

### Quality rules for every video

- The first second has movement, a sound and words already arriving. A camera you choose for scene 1 is kept.
- No shot reaches 3 seconds. Longer moments are cut to a new angle.
- Prices become `P80`: `₱80`, `P'80` and `P 80` are corrected on screen and read as "80 pesos".
- Captions are large, outlined, and in short groups of words.

### characters

Each entry is a ready-made name, or an object.

Ready-made: `pako`, `lola`, `kapitbahay`, `barkada`, `tindera`, `ate`, `kuya`, `mang_ben`, `bata`, `host`, `chay`, `lilac` (a small robot).

```json
"characters": [
  "pako",
  { "id": "lola", "top_color": "#d83a3a" },
  { "id": "nene", "name": "Nene", "build": "kid", "hair": "ponytail", "hair_color": "#2a1a14", "outfit": "dress", "top_color": "#ffd23f", "bottom_color": "#f06aa0", "skin": "#e5b080", "accessories": ["bow"] }
]
```

For a new character only `name` is required. Choices:
- `build`: kid, average, tall, broad
- `hair`: none, short, shaggy, flame, bob, long, bun, spiky, curly, ponytail, cap, beanie, hood, helmet, slick, bandana
- `outfit`: tee, hoodie, dress, suit, coat, overalls, uniform, jersey, apron
- `accessories` (up to 3): glasses, round_glasses, sunglasses, watch, backpack, scarf, headphones, crown, bow, moustache, beard, satchel, badge, antenna
- `pattern`: none, stripes, striped_sleeves, checks, flames, dots, varsity, trim
- `emblem`: none, star, heart, bolt, moon, sun, skull, paw, leaf, number, question
- Colours are `#rrggbb`: `skin`, `hair_color`, `top_color`, `bottom_color`, `accent_color`, `eye_color`

### scenes

```json
{ "place": "...", "say": "...", "shot": "...", "light": "...", "camera": "...", "animation": "...", "text": "..." }
```

All are plain text, in English or simple Tagalog. Use the words below; anything not recognised falls back to a sensible default and is listed in `notes` by `/studio/check`.

| Field | What to write |
|---|---|
| `say` | The narration. Under about 300 characters |
| `place` | Where it happens (it may also be written in `shot`). Places: sign, sari-sari store, barangay street, house front, palengke, kitchen, bathroom mirror, bedroom, living room, classroom, office, cafe, shop, beach, park, forest, city, rooftop, space, laboratory, cave. |
| `shot` | Framing + who. Framing: wide, full, medium, close-up, extreme close-up, two-shot, low angle, high angle, top-down |
| `light` | golden morning, cool, day, midday, golden, sunset, dusk, dawn, night, moonlit, lamp, storm, neon, red alert |
| `camera` | static, push-in, slow push-in, fast push-in, pull out, pan left, pan right, orbit, crane up, crane down, handheld, snap zoom, whip pan, reveal |
| `animation` | One short sentence per character, starting with the name: "Lola cooks, happy. Pako looks up, shocked." Actions: run, sprint, chase, walk in, walk away, wave, point, laugh, dance, celebrate, jump, hug, cook, yawn, think, nod, shake head, shrug, sit, look around/up/down/away, cover forehead, cower, faint, hold up, talk. Feelings: happy, excited, shocked, scared, sad, angry, worried, proud, shy, playful, sleepy, serious, bored. Things to hold: phone, list, bag, pan, ladle, letter, coffee, flowers, gift, book, photo |
| `text` | `"PAKO: P50"` puts the words on that character's forehead (up to 40 characters). Anything else is a title, or the words on the sign when `shot` says "sign". `""` for none |

Optional: `characters` (list of ids, to say exactly who is in the scene, up to 6) and `speaker` (a character id: that character says the line, and the captions take their colour). Give the character a `voice_id` for their own voice; otherwise the narrator voice is used.

It cannot draw things outside these lists (a flood, a dinosaur, an explosion in the sky). The narration still tells them, but the picture shows the nearest place and characters.

### Styles

`stickman` (default) is hand-drawn: an 18 to 22-second sample takes about 25 seconds on 4 cores. `toy` gives Roblox-like 3D figures with the same characters, places and actions, and takes about ten times longer.

## n8n settings

Same pattern as the Story Video workflow:
1. HTTP Request, POST `https://<studio address>/studio`, your "Renderer key" header credential, JSON body, timeout 60 seconds.
2. Wait 60 seconds.
3. HTTP Request, GET `/jobs/{{ job }}`. `running`: back to step 2. `error`: write `error` to Notion. `done`: go on.
4. HTTP Request, GET `/jobs/{{ job }}/file`, response format File, timeout 300 seconds.

Allow at least 45 rounds of waiting. On 4 cores a stickman video takes under a minute, a 21-second toy video took 3 minutes 20 seconds, and busier 30-second toy videos up to about 10 minutes. A second job waits for the first.

## Put it on Railway

Railway stopped accepting `railway.json` for new services on 1 January 2027, so these are set in the dashboard.

1. In your project: New, GitHub Repo, choose this repository. In Settings, pick the branch and set **Root Directory** to `/products/cubefable`.
2. Variables:

| Variable | Value |
|---|---|
| `RAILWAY_DOCKERFILE_PATH` | `server/Dockerfile` |
| `RAILWAY_RUN_UID` | `0` (lets the server write to the volume) |
| `RENDER_KEY` | the same secret as your renderer. Use a Railway reference to the renderer's variable, so it lives in one place |
| `ELEVENLABS_API_KEY` | your ElevenLabs key |
| `STUDIO_VOICE_ID` | the voice used when a request has no `voice_id` |
| `API_ONLY` | `true` (no website or sign-up, only this API) |
| `RENDER_PAGES` | `4` |

3. Add a **Volume** to the service, mounted at `/data`. Without it, finished videos and waiting jobs disappear at every deploy.
4. Settings: Healthcheck Path `/health`. Keep serverless (app sleeping) off and replicas at 1.
5. Settings, Networking: Generate Domain. That is the address for n8n. Open `/health` on it to check.

Drawing used about 2 GB of memory and 4 processor cores in testing. With fewer cores it works but is slower; set `RENDER_PAGES` to the number of cores.

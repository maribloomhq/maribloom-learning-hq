# Storyboard guide

## Length and rhythm

- Aim for the length the user chose; `approx_seconds` in every reply tracks it.
- The `viral_` narrators speak about 4.3 words a second, so a 30 second video is 115 to 130 words. Calm narrators run about 2.8 words a second, or 75 to 85.
- One sentence per scene, 2 to 5 seconds each. 8 to 11 scenes suit 30 seconds.
- In fast videos the picture should change about every 1.5 to 2 seconds. Cinematic, romance and drama hold shots for 3 to 5 seconds. Use `cuts` for this: each adds another camera angle inside the scene while the voice keeps going. A 3 second scene wants one cut, a 5 second scene two.
- `style.pace: fast` runs scenes straight into each other. Use `normal` for cinematic pieces, romance, drama and lessons.
- A line should be under 15 words. Split longer ones between scenes.
- Put `pause_after` (0.5 to 0.9) before a reveal or a punchline.
- Write numbers and names as they should appear on screen; the voice reads them correctly.

## The fast street-story format

One reliable shape for a fast vertical story. It is an option, not the default for every video:

1. Open on `set: story_sign`, `close_up`, no characters. Put the premise in `on_screen_text`, six words at most, and let the narrator say the full sentence.
2. State a strange rule about one place ("On our street, every kid gets one door").
3. Show one kid meeting the rule, then the catch in under five words.
4. Show two friends using it, quickly. Then the lead does something different.
5. End on a line that changes what the first line meant. Hold that face.

Alternate faces and bodies: `close_up`, then `medium` or `full`, then `close_up`. Give a cut a new `emotion` when the story turns. Change `lighting` between scenes: `sunset`, `dusk` and `day` look strongest.

## Visual style

Set `style.look`. Any style suits any genre.

| Style | Feels like | Good for |
|---|---|---|
| `block` | 3D block animation, small heads, strong colour | fast stories, comedy, gaming audiences |
| `toy` | cute blocky figures with big square heads, chunky hair and mitten hands | funny shorts, family stories, words on foreheads |
| `stickman` | hand-drawn stickmen, marker lines, pastel doodle places; quickest to draw | funny what-ifs, explainers, daily shorts, words on foreheads |
| `toon` | friendly cartoon, big expressive faces | ads, children's topics, explainers |
| `clay` | stop-motion clay, rounded and matte | romance, food, gentle stories |
| `comic` | flat colour with ink outlines | education, humour, action |
| `cinematic` | graded colour, glow, grain, shallow focus | film-style stories, drama, suspense |

## Frame shape

- `9:16`: stack things. One or two characters. Keep key text out of the bottom quarter, where apps put their buttons.
- `16:9`: use the width. Three or more characters, `two_shot`, wide places and pictures beside text all work.
- `1:1` and `4:5`: one subject, short text, centred.
- Changing `style.aspect` later redraws every scene and needs fresh previews.

## Language

- Write every line, card and `on_screen_text` in `style.language`. Use natural phrasing for that audience, not a word-for-word translation.
- Every included voice name works in every included language. Accents differ by language, so listen or ask the user to.
- One line in another language: set `language` on that line. The speaker keeps their own voice. `fil` (Filipino) works this way for short lines; ask the user to listen to it.
- Filipino: ask whether they want pure Tagalog or Taglish, then write the whole script that way.
- Languages marked premium need premium voices for the narrator and every speaker.

## Scenes without a 3D set

- `set: title_card` with `card`: openers, key points, lists, offers, endings.
- `set: picture` with `picture`: uploaded photos and artwork. A whole video can be built from pictures if the user wants a style this studio does not draw.
- These scenes hold no characters or props, but anyone in the cast can speak over them.

## Characters

- `ready_made_characters` in the catalog holds a full cast. Copy entries into `cast` and adjust. Change at least the clothes or colours when the user wants their own character.
- `pattern` and `emblem` print the clothes. Give the lead an `emblem`; it makes them recognisable at once.
- `caption_style: word` shows one word at a time with the voice.

- Describe each character once, in `cast`. Every scene draws from that entry, so looks never drift.
- Give each one a distinct outline first (build, hair, ears, hat), then a distinct `top_color`. Colour alone is not enough at phone size.
- `accent_color` also tints that speaker's captions. Keep accents light and different from each other.
- `shade` is a tall dark figure for threats. `critter` needs `ears`. `robot` shows its mood on a screen face.
- Pick a different voice for each speaker and for the narrator.
- Changing a cast entry redraws every scene that character is in, which costs credits. Settle looks with previews.

## Staging

- `left` and `right` suit two people talking. `center` suits one. `back_center` puts something behind them.
- Two characters in one scene need different positions.
- `forehead` puts glowing words on a character, for example `{"text":"P50","at":0.5}`. Add sfx `ding` at the same second. Best in the `toy` style.
- Filipino places: `sari_sari_store` (sign shows on_screen_text), `barangay_street`, `palengke`, `filipino_kitchen`, `barangay_house`. Mirror scene: set `bathroom`, one character at center facing away, shot `mirror`.
- Hug: two characters at `hug_left` (facing right) and `hug_right` (facing left), both with action `hug`. Cooking: action `cook` plus prop `stove` in the same position.
- Chase: actions `run_left`, `run_right`, and `hide_run_left` or `hide_run_right` to run covering the forehead. The camera follows the focused runner.
- `music` on a scene changes the music from there on. Move `reveal` starts close and ends wide. `text_at` delays on_screen_text.
- Ending that asks for comments: `bubbles` pops in two answers, one on each side, each timed with `at_line`. Use `close_up` on one character, emotion `playful`, and action `hug_then_point` after a hug. Add sfx `pop` with the same `at_line`.
- Acted-out moments (one action carries a whole beat; `forehead.at` is the moment of surprise): `yawn_shock` (use with the mirror shot and `snap_zoom`), `show_off` (struts in, lifts sunglasses, panics, slaps on a cap, hurries off), `wave_then_shy` (waves, then looks away whistling), `tearful_hug` with `hug_pat` on the other person, `sprint_left`/`sprint_right` (add effect `speed_lines`). Works best in the `toy` look.
- Forehead text arrives by `style`: `pop`, `blink` or slow `fade`. Keep numbers on screen for at least 0.8 seconds.
- Camera: `rush_in` (fast push), `whip_pan` (use on a cut), `dolly_to` (two people, then in on the focus). Time each cut with `at`.
- Silence before a twist: set `music_stop` on the scene, then `music` (for example `soft_piano`) on the next one. `start_delay` gives action time before the first line.
- If the voice misreads a word or a single letter, respell the line in `say` with the same number of words. Captions keep showing `text`.
- `holding` puts a small object in the character's hand (cupcake, envelope, letter, photo, phone and others). If the story depends on an object, give it an `insert` shot, as the scene camera or as a cut, with `focus` on the holder.
- Seated pair: give both `sit`, put a `chair` at each position, and use `high_angle`.
- `facing` turns the body: use `camera` for most lines, `left` or `right` for a glance, `away` to show what someone sees.
- With `facing: away`, a tall figure at `back_center` can still be seen over a small character at `center`.
- Use `talk` or `idle` for the speaker. Arms and mouth move with the voice on their own.

## Voices

- Use one narrator throughout: `viral_narrator` or `viral_bright` for fast stories and ads, `narrator_warm` for romance, `narrator_deep` for cinematic pieces, `narrator_calm` for lessons, `viral_quick` for comedy, `viral_deep` for suspense.
- Give kids `kid_boy` or `kid_girl`, small creatures `tiny_squeak`, robots `robot`.
- Save `nightmare`, `horror_whisper`, `broken_radio` and `movie_trailer` for one or two short lines. They lose their effect when they narrate everything.
- If the user asks for a real person's or a known character's voice, offer the closest listed type instead.

## Camera

| Want | Shot | Move |
|---|---|---|
| Show where we are | wide | push_in, crane_down |
| Two people talking | two_shot, over_shoulder | static |
| A line that matters | close_up | creep_in, push_in |
| Fear, shock | extreme_close_up | handheld |
| Power, threat | low_angle | push_in |
| Small, lost | high_angle | pull_out |
| Something is wrong | dutch | creep_in |
| A joke lands | medium | snap_zoom |

- Change the shot size between neighbouring scenes, or the cut looks like a mistake.
- One move per scene. Leave a third of scenes `static`.
- Set `focus` to a character id to frame that person. `group` fits everyone in, so a character far from the others makes everyone smaller.
- `close_up` and `extreme_close_up` are for one character.

## Sound

- Time a sound to a moment with `at_line` (counting from 0) plus `at` seconds.
- One or two sounds per scene. `heartbeat`, `wind`, `rain` and `crickets` work as beds at 0.3 to 0.5.
- Pair `thunder` with the `lightning` effect, and `boom` or `impact` with `screen_shake`; the picture follows the sound.
- Changing only music, music volume or sound volume costs nothing on the next render.

## On-screen text

Captions are automatic. Use `on_screen_text` only for a title or a key term, five words at most.

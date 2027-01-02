# Storyboard guide

## Length and rhythm

- The `viral_` narrators speak about 4.3 words a second, so a 30 second video is 115 to 130 words. Calm narrators run about 2.8 words a second, or 75 to 85.
- One sentence per scene, 2 to 5 seconds each. 8 to 11 scenes suit 30 seconds.
- The picture should change about every 1.5 to 2 seconds. Use `cuts` for this: each adds another camera angle inside the scene while the voice keeps going. A 3 second scene wants one cut, a 5 second scene two.
- `style.pace: fast` runs scenes straight into each other. Use `normal` for slow horror or lessons.
- A line should be under 15 words. Split longer ones between scenes.
- Put `pause_after` (0.5 to 0.9) before a reveal or a punchline.
- Write numbers and names as they should appear on screen; the voice reads them correctly.

## The fast street-story format

The most reliable shape for a viral short:

1. Open on `set: story_sign`, `close_up`, no characters. Put the premise in `on_screen_text`, six words at most, and let the narrator say the full sentence.
2. State a strange rule about one place ("On our street, every kid gets one door").
3. Show one kid meeting the rule, then the catch in under five words.
4. Show two friends using it, quickly. Then the lead does something different.
5. End on a line that changes what the first line meant. Hold that face.

Alternate faces and bodies: `close_up`, then `medium` or `full`, then `close_up`. Give a cut a new `emotion` when the story turns. Change `lighting` between scenes: `sunset`, `dusk` and `day` look strongest.

## Looks

- `style.look: bold` (default) has small heads, wide bodies, simple faces, strong colour and soft backgrounds in close shots. `toon` has big heads and large eyes.
- `ready_made_characters` in the catalog holds a full cast. Copy entries into `cast` and adjust. Change at least the clothes or colours when the user wants their own character.
- `pattern` and `emblem` print the clothes. Give the lead an `emblem`; it makes them recognisable at once.
- `caption_style: word` shows one word at a time with the voice.

## Characters stay the same by design

- Describe each character once, in `cast`. Every scene draws from that entry, so looks never drift.
- Give each one a distinct outline first (build, hair, ears, hat), then a distinct `top_color`. Colour alone is not enough at phone size.
- `accent_color` also tints that speaker's captions. Keep accents light and different from each other.
- `shade` is a tall dark figure for threats. `critter` needs `ears`. `robot` shows its mood on a screen face.
- Pick a different voice for each speaker and for the narrator.
- Changing a cast entry redraws every scene that character is in, which costs credits. Settle looks with previews.

## Staging

- `left` and `right` suit two people talking. `center` suits one. `back_center` puts something behind them.
- Two characters in one scene need different positions.
- `facing` turns the body: use `camera` for most lines, `left` or `right` for a glance, `away` to show what someone sees.
- With `facing: away`, a tall figure at `back_center` can still be seen over a small character at `center`.
- Use `talk` or `idle` for the speaker. Arms and mouth move with the voice on their own.

## Voices

- Use one narrator throughout: `viral_narrator` by default, `viral_deep` for scary or sad stories, `viral_quick` for comedy.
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

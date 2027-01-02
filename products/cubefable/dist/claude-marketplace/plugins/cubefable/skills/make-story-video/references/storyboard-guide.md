# Storyboard guide

## Length and rhythm

- Narration runs about 2.6 words a second. A 30 second video is 65 to 75 spoken words.
- One idea per scene, 2 to 5 seconds each. 6 to 9 scenes suit 30 seconds.
- A line should be under 15 words. Split longer ones between scenes.
- Put `pause_after` (0.5 to 0.9) before a reveal or a punchline.
- Write numbers and names as they should appear on screen; the voice reads them correctly.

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

---
name: make-story-video
description: Turns a story idea or finished script into a vertical 1080x1920 animated video with original block-style characters, narration, captions and sound, using the Cubefable tools. Use when someone asks to make, film, animate or render a story video, a scary, funny, dramatic or educational short, or a TikTok, Reel or YouTube Short from a story.
---

# Make a story video

You write the story and plan the shots. The Cubefable tools store the project, draw it and return an MP4. Nothing renders without credits, so the user approves the amount first.

If the Cubefable tools are missing, say that the connector needs to be switched on for this chat or added from https://studio.example.com/install. You can still write the script meanwhile.

## Steps

1. **Settle the brief.** You need a story idea or script, a genre (horror, comedy, drama, educational) and a length. Infer what you can. Ask at most one question, and only if the genre or idea is truly unclear. Default to about 30 seconds.
2. **Read the catalog.** Call `get_studio_catalog` with the chosen template. Use only values it lists. Note `max_video_seconds`.
3. **Write the script.** If the user gave a script, keep their words and only split it into lines. Otherwise write one; follow the write-story-script skill if it is available. Show it and let the user react before going on.
4. **Save.** Call `create_project`, then `save_script`.
5. **Plan the cast and scenes.** Read [references/storyboard-guide.md](references/storyboard-guide.md) first. A full working example is in [references/example-storyboard.json](references/example-storyboard.json). Call `save_storyboard`. If it reports problems, fix exactly those and save again.
6. **Look before spending.** Call `preview_scene` for the opening, the reveal or punchline, and any scene with two or more characters. Look at each picture: are faces visible, is anyone cut off or hidden, does the light suit the mood? Fix with `update_scene`. Previews are free.
7. **Show the cost.** Call `estimate_render`. Tell the user the length, the estimated credits, what they have, and that `suggested_max_credits` is the most it can use. Ask for a clear yes.
8. **Render.** After the yes, call `start_render` with that maximum. Then call `get_render_status` until it is done; each call waits for news by itself. Give short progress updates.
9. **Hand over.** Share the video link, the captions link and the credits actually charged. Say the links last 24 hours. Offer one concrete improvement, not a list.

## Rules

- Never call `start_render` without the user's approval of the number in this conversation. An earlier approval does not cover a new render.
- If credits are short, say how many are needed and available, and offer a shorter version. Do not suggest buying, upgrading or any plan.
- Keep characters original. If asked for a celebrity, a film, game or cartoon character, or a copy of someone's game avatar, or a real private person, offer an original character with a similar role instead.
- Horror suggests harm; it does not show injury. No sexual content, and no cruelty toward real people or groups.
- Educational videos need true claims. Check facts you are unsure of, and tell the user which ones you could not confirm.
- Remind the user once, at hand-over, that some platforms ask for a label on AI-made content.

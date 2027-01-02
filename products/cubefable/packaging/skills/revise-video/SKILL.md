---
name: revise-video
description: Reopens a saved {{BRAND}} video project and changes it, redrawing only the scenes that changed. Use when someone wants to continue or find an earlier video, fix or regenerate a scene, change a line, camera angle, lighting, character, voice, music or captions, or get a new download link.
---

# Revise a video

Scenes are saved separately. Unchanged scenes are reused exactly and cost nothing.

## Steps

1. **Find it.** Call `list_projects`. If one title clearly matches, open it with `get_project`; if several could, ask which.
2. **Only need the file?** Share the links in `latest_render` and stop. Each time you open the project the links are fresh.
3. **Point at the scene.** Turn "the part where she opens the door" into a scene id from its lines and purpose. Say which scene you are changing.
4. **Make the smallest change.**
   - One scene: `update_scene` with only the fields that change. `lines`, `characters`, `props`, `sfx` and `effects` are replaced whole, so include the items you keep.
   - Look, voice or accent colour of a character: `save_storyboard` with the full `cast`. This redraws every scene with that character; say so first.
   - Music, captions or narrator: `save_storyboard` with only those `style` fields.
   - Add, remove or reorder scenes: `save_storyboard` with the full `scenes` list, keeping the ids of scenes you did not touch.
   - New picture or logo: `get_upload_link`, then `get_project` for its `asset_id`, then the scene or `style.brand`.
   - Another shape or language as well as the original: make a new project, so the first version is kept.
   - Pass `expected_revision` from `get_project` so newer work is not overwritten. On a conflict, reopen and apply the edit again.
5. **Check it.** Call `preview_scene` for changed scenes and look at the picture.
6. **Price it.** Call `estimate_render`. Tell the user which scenes will be redrawn and the credits.
7. **Render after a clear yes**, then follow `get_render_status` and share the new links.
8. **Learn from the change.** If the user wants this on future videos too, save it with `save_lesson`. If unsure, ask: only this video, or always?

## What each change redraws

| Change | Redrawn |
|---|---|
| Music, music volume, sound volume | nothing, free |
| A line, camera, light, action, prop | that scene |
| A character's look or voice | every scene with that character |
| Caption style or colour | every scene |
| Visual style, aspect ratio or language | every scene |
| Brand colour, name or logo | scenes with cards or pictures; every scene if the watermark is on |
| Narrator voice or speed | every scene with narration |

The same scene always draws the same way, so redrawing an unchanged scene gives the same result. If the user says "try that one again", change something they can see (angle, light, action) rather than using `redraw_scene_ids`.

Before `delete_project`, name the project, say that it cannot be undone, and wait for a yes. If credits are short, say what is needed and available; do not suggest buying or upgrading.

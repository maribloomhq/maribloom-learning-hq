# Cubefable

A general-purpose AI video creator that plugs into a buyer's own ChatGPT or Claude account. The AI writes and plans. Your hosted service draws, voices, captions and delivers the MP4.

## What buyers choose

| Choice | Options |
|---|---|
| Genre | Story, cinematic, commercial, educational, comedy, romance, drama, horror |
| Visual style | 3D block, toy, stickman, toon, clay, comic, cinematic. Any style with any genre |
| Language | English, Spanish, French, Italian, Brazilian Portuguese, Hindi. German, Dutch, Polish, Swedish, Turkish, Indonesian and Filipino (Tagalog or Taglish) with premium voices |
| Length | 5 seconds up to the plan limit (40 to 120 seconds) |
| Characters | 30 ready-made, their own designs, or none |
| Aspect ratio | 9:16 (1080x1920), 16:9 (1920x1080), 1:1 (1080x1080), 4:5 (1080x1350) |
| Brand | Uploaded product pictures and logo, brand colours, offers, call-to-action cards |

It makes animation, text cards and moving pictures. It does not generate live-action or photoreal footage.

"Cubefable" is a working name. Check trademarks before you sell under it.

## What is here

| Deliverable | Where |
|---|---|
| ChatGPT plugin for buyers | `dist/buyer-download/cubefable-chatgpt-plugin.zip` |
| ChatGPT plugin for OpenAI review | `dist/openai-submission/` |
| Claude plugin, and single skills | `dist/buyer-download/` |
| Buyer installation guide | `packaging/INSTALL.md` (also at `/install` on your site) |
| Remote MCP server, accounts, payments | `server/src/` |
| Rendering engine | `server/src/render/` |
| Automation API for n8n | [AUTOMATION-API.md](AUTOMATION-API.md) |
| License dashboard | `/admin` on your site |
| Asset license inventory | [ASSET-LICENSES.md](ASSET-LICENSES.md) |
| Sample videos | `samples/`: `sunfold` (commercial), `cafe` (romance, Spanish), `star` (cinematic), `ice` (educational), `one-door` (story), `two-cupcakes` (drama; also `-tagalog` and `-taglish`), `the-one-rule` (horror), `utang-sa-noo` and `noo-mo` (Filipino comedy-drama in the toy style) |
| Hosting and launch steps | [OWNER-GUIDE.md](OWNER-GUIDE.md) |
| Platform rules checked, with sources | [PLATFORM-NOTES.md](PLATFORM-NOTES.md) |

The packages in `dist/` point to a placeholder address. Rebuild them with your domain before giving them to anyone.

## What runs where

| In the buyer's AI chat (their subscription) | On your hosted service (your cost) |
|---|---|
| Turning an idea into a script | Accounts, sign-in, licenses, credits, payments |
| Planning scenes, cast, camera and sound cues | Saving and reopening private projects |
| Suggesting a genre, style, length and structure | Checking the plan, still previews, credit estimates |
| Deciding what to change after feedback | Voices, captions timed to the voice, sound effects, music |
| Saying what they liked, in their own words | Learning from their finished videos: usual choices, real lengths, what gets changed, and saved notes |
| | Drawing frames, redrawing changed scenes only, making the MP4 |

Learning is per buyer. It is never shared between accounts and trains no AI model. Buyers see, delete or switch it off at `/learning`. General craft tips for everyone are the `STUDIO_TIPS` list in `server/src/learn.js`.

Your server makes no calls to any chat AI, so you have no AI writing bill.

## Run it locally

Needs Node 22.13+, ffmpeg and Chromium (`CHROMIUM_PATH` if it is not in `/usr/bin/chromium`).

```
cd server
npm ci
npm run setup:voices
npm run admin -- you@example.com "Your name"
npm start
```

Open http://localhost:8787. Run `npm test` for all tests, and `npm run sample -- ../samples/one-door.json` to draw a sample again. After changing characters, voices or styles, run `node scripts/make-site-media.js` to refresh the website gallery.

# Cubefable

A story-video studio that plugs into a buyer's own ChatGPT or Claude account. The AI writes and plans. Your hosted service draws, voices, captions and delivers a vertical 1080x1920 MP4.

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
| License dashboard | `/admin` on your site |
| Asset license inventory | [ASSET-LICENSES.md](ASSET-LICENSES.md) |
| Sample videos | `samples/one-door.mp4` (bold look), `samples/the-one-rule.mp4` (toon look) |
| Hosting and launch steps | [OWNER-GUIDE.md](OWNER-GUIDE.md) |
| Platform rules checked, with sources | [PLATFORM-NOTES.md](PLATFORM-NOTES.md) |

The packages in `dist/` point to a placeholder address. Rebuild them with your domain before giving them to anyone.

## What runs where

| In the buyer's AI chat (their subscription) | On your hosted service (your cost) |
|---|---|
| Turning an idea into a script | Accounts, sign-in, licenses, credits, payments |
| Planning scenes, cast, camera and sound cues | Saving and reopening private projects |
| Choosing a horror, comedy, drama or educational structure | Checking the plan, still previews, credit estimates |
| Deciding what to change after feedback | Voices, captions timed to the voice, sound effects, music |
| | Drawing frames, redrawing changed scenes only, making the MP4 |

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

Open http://localhost:8787. Run `npm test` for all tests, and `npm run sample -- ../samples/one-door.json` to draw a sample again. After changing characters or voices, run `node scripts/make-site-media.js` to refresh the website gallery.

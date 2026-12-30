# Jarvis Lab

A small app that gets a young inventor building. Jarvis "calls", asks a design question, and gives a mission. A morning call gives the next project step and one small challenge. There is also a project list, an app idea mixer and answers about Project Nexus. English and Arabic.

It has **no AI, no login, no typing, no camera or microphone, and no outside connections**. Missions and ticked steps are saved only in the browser. It can't ring when it is closed, so use the tablet's own alarm for the morning call.

Everything Jarvis says is in `public/content.js`.

## Put it on Railway

1. **New Project**, then **Deploy from GitHub repo**, and pick this repo.
2. In **Settings**, choose the branch that has this folder and set **Root Directory** to `/jarvis-lab`.
3. No variables are needed. Deploy.
4. In **Settings, Networking**, click **Generate Domain**. That is the link.

Anyone with the link can open it, so keep names and personal details out of `content.js`.

## Run it on a computer

Needs Node 22 or later: `npm start`, then open http://localhost:3000. Tests: `npm test`.

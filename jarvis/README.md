# Jarvis

A private assistant you open in a browser on any device. It runs on Railway, so your laptop can be off.

It chats by voice or text, searches the web, remembers facts you tell it, and keeps a task list.
It does not send alerts at a set time or control your apps.

## Put it on Railway

1. In Railway: **New Project**, then **Deploy from GitHub repo**, and pick this repo.
2. In the service's **Settings**, set **Root Directory** to `/jarvis` and choose the branch that has this folder.
3. In **Variables**, add:
   - `APP_PASSWORD`: a long password only you know. Anyone who has it can use your Claude credit.
   - `ANTHROPIC_API_KEY`: from https://platform.claude.com (this is billed separately from a Claude subscription). Set a monthly spend limit there too.
4. Right-click the service, **Attach volume**, and use the mount path `/data`. This keeps your chats and memory between deploys.
5. In **Settings, Networking**, click **Generate Domain**. Open that link on your phone.
6. On the phone, use **Add to Home Screen** in the browser menu.

## Optional variables

| Name | What it does |
|---|---|
| `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` | Use an ElevenLabs voice. Uses your ElevenLabs credits. Without both, the device's own voice is used. |
| `MODEL` | Claude model. Default `claude-opus-5-6`. `claude-sonnet-5-6` costs about half as much. |

## Run it on a computer

Needs Node 22 or later.

```sh
npm install
cp .env.example .env   # fill in the two required values
npm run dev            # http://localhost:3000
npm test
```

Data is one file, `jarvis.json`, on the volume. Run a single replica only.
